import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppointmentStatus, Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from '../mail/mail.service';
import { NotificationsService } from '../notifications/notifications.service';
import { recordActivity } from '../activity/activity.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';
import {
  CreateAppointmentDto,
  ListAppointmentsQueryDto,
  DateAvailabilityQueryDto,
  SetAvailabilityDto,
  SetDateAvailabilityDto,
  SlotsQueryDto,
  UpdateAppointmentStatusDto,
} from './dto/appointment.dto';
import {
  addDaysYmd,
  computeSlots,
  type DayBlock,
  formatHHMM,
  localYmd,
  parseHHMM,
  validateBlocks,
  zonedToUtc,
} from './time';
import { AppointmentEmailKind, buildAppointmentEmail } from './appointment-emails';
import { buildAppointmentCalendar } from './appointment-calendar';
import { logEmail } from '../common/utils/log-safe';
import { isValidYmd } from '../common/validation/validators';

/** Estados que ocupan la agenda del abogado */
export const ACTIVE_STATUSES: AppointmentStatus[] = [
  AppointmentStatus.pendiente,
  AppointmentStatus.confirmada,
];

/** Citas futuras activas que puede tener a la vez un cliente (evita llenar la agenda) */
export const MAX_ACTIVE_PER_CLIENT = 3;

export const SLOT_TAKEN_MESSAGE = 'Ese horario acaba de ocuparse. Elige otro.';

const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000;

/** Hasta cuándo se puede agendar: más allá es casi seguro un error de fecha. */
export const MAX_BOOKING_AHEAD_DAYS = 365;
const MAX_BOOKING_AHEAD_MS = MAX_BOOKING_AHEAD_DAYS * 24 * 60 * 60 * 1000;

const appointmentInclude = {
  lawyer: { select: { id: true, name: true, email: true } },
  client: { select: { id: true, name: true, email: true } },
  case: { select: { id: true, title: true } },
} satisfies Prisma.AppointmentInclude;

/** Cambios de estado que quedan en Admin › Actividad */
const STATUS_ACTIVITY: Partial<Record<AppointmentStatus, { type: string; verb: string }>> = {
  confirmada: { type: 'APPOINTMENT_CONFIRMED', verb: 'confirmada' },
  cancelada: { type: 'APPOINTMENT_CANCELLED', verb: 'cancelada' },
  completada: { type: 'APPOINTMENT_COMPLETED', verb: 'completada' },
};

type AppointmentWithPeople = Prisma.AppointmentGetPayload<{ include: typeof appointmentInclude }>;
type Person = { id: string; name: string; email: string };

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger('Appointments');
  private readonly appUrl: string;

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
    private mail: MailService,
    config: ConfigService,
  ) {
    this.appUrl = config.get<string>('appUrl', 'http://localhost:3000');
  }

  // ─── Disponibilidad ────────────────────────────────────────────────────────

  async getAvailability(lawyerId: string, actor: JwtPayloadUser) {
    await this.assertLawyer(lawyerId, actor.tenantId);
    const rows = await this.prisma.availability.findMany({
      where: { tenantId: actor.tenantId, lawyerId },
      orderBy: [{ weekday: 'asc' }, { startMin: 'asc' }],
    });
    return rows.map((r) => ({
      weekday: r.weekday,
      start: formatHHMM(r.startMin),
      end: formatHHMM(r.endMin),
    }));
  }

  /** Reemplaza la disponibilidad semanal completa del abogado. */
  async setAvailability(lawyerId: string, dto: SetAvailabilityDto, actor: JwtPayloadUser) {
    if (actor.role === Role.ABOGADO && lawyerId !== actor.id) {
      throw new ForbiddenException('Solo puedes editar tu propia disponibilidad');
    }
    await this.assertLawyer(lawyerId, actor.tenantId);
    const blocks = dto.blocks.map((b) => ({
      weekday: b.weekday,
      startMin: parseHHMM(b.start) ?? -1,
      endMin: parseHHMM(b.end) ?? -1,
    }));
    const error = validateBlocks(blocks);
    if (error) throw new BadRequestException(error);

    await this.prisma.$transaction([
      this.prisma.availability.deleteMany({ where: { tenantId: actor.tenantId, lawyerId } }),
      this.prisma.availability.createMany({
        data: blocks.map((b) => ({ ...b, tenantId: actor.tenantId, lawyerId })),
      }),
    ]);
    return this.getAvailability(lawyerId, actor);
  }

  // ─── Disponibilidad por fechas ─────────────────────────────────────────────

  /** Fechas con disponibilidad propia entre `from` y `to` (incluido). `blocks` vacío = ese día no atiende. */
  async getDateAvailability(lawyerId: string, query: DateAvailabilityQueryDto, actor: JwtPayloadUser, now = new Date()) {
    await this.assertLawyer(lawyerId, actor.tenantId);
    const tenant = await this.tenantSettings(actor.tenantId);
    const fromYmd = query.from ?? localYmd(now, tenant.timezone);
    const toYmd = query.to ?? addDaysYmd(fromYmd, 90);
    if (toYmd < fromYmd) throw new BadRequestException('«to» debe ser igual o posterior a «from»');
    if (toYmd > addDaysYmd(fromYmd, 400)) throw new BadRequestException('El intervalo no puede pasar de 400 días');
    const map = await this.dateBlocks(actor.tenantId, lawyerId, fromYmd, addDaysYmd(toYmd, 1));
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, blocks]) => ({
        date,
        blocks: blocks.map((b) => ({ start: formatHHMM(b.startMin), end: formatHHMM(b.endMin) })),
      }));
  }

  /** Fija la disponibilidad de una fecha (sustituye a la semanal ese día). Sin franjas = no atiende. */
  async setDateAvailability(
    lawyerId: string,
    date: string,
    dto: SetDateAvailabilityDto,
    actor: JwtPayloadUser,
    now = new Date(),
  ) {
    await this.assertCanEditAvailability(lawyerId, actor);
    const tenant = await this.tenantSettings(actor.tenantId);
    this.assertEditableDate(date, tenant.timezone, now);
    const blocks = dto.blocks.map((b) => ({
      weekday: 0,
      startMin: parseHHMM(b.start) ?? -1,
      endMin: parseHHMM(b.end) ?? -1,
    }));
    const error = validateBlocks(blocks);
    if (error) throw new BadRequestException(error);

    const day = new Date(`${date}T00:00:00.000Z`);
    const where = { tenantId: actor.tenantId, lawyerId, date: day };
    await this.prisma.$transaction([
      this.prisma.availabilityDate.deleteMany({ where }),
      this.prisma.availabilityDate.createMany({
        data: blocks.length
          ? blocks.map((b) => ({ ...where, startMin: b.startMin, endMin: b.endMin }))
          : [{ ...where, startMin: null, endMin: null }],
      }),
    ]);
    return {
      date,
      blocks: [...blocks]
        .sort((a, b) => a.startMin - b.startMin)
        .map((b) => ({ start: formatHHMM(b.startMin), end: formatHHMM(b.endMin) })),
    };
  }

  /** Quita la disponibilidad propia de una fecha: vuelve a regir la semanal. */
  async clearDateAvailability(lawyerId: string, date: string, actor: JwtPayloadUser, now = new Date()) {
    await this.assertCanEditAvailability(lawyerId, actor);
    const tenant = await this.tenantSettings(actor.tenantId);
    this.assertEditableDate(date, tenant.timezone, now);
    await this.prisma.availabilityDate.deleteMany({
      where: { tenantId: actor.tenantId, lawyerId, date: new Date(`${date}T00:00:00.000Z`) },
    });
    return { date, cleared: true };
  }

  private async assertCanEditAvailability(lawyerId: string, actor: JwtPayloadUser) {
    if (actor.role === Role.ABOGADO && lawyerId !== actor.id) {
      throw new ForbiddenException('Solo puedes editar tu propia disponibilidad');
    }
    await this.assertLawyer(lawyerId, actor.tenantId);
  }

  /** Solo de hoy en adelante y dentro del horizonte de reservas. */
  private assertEditableDate(date: string, timeZone: string, now: Date) {
    if (!isValidYmd(date)) throw new BadRequestException('La fecha debe tener formato AAAA-MM-DD');
    const today = localYmd(now, timeZone);
    if (date < today) throw new BadRequestException('No puedes cambiar la disponibilidad de un día pasado');
    if (date > addDaysYmd(today, MAX_BOOKING_AHEAD_DAYS)) {
      throw new BadRequestException(`Solo puedes fijar fechas hasta ${MAX_BOOKING_AHEAD_DAYS} días vista`);
    }
  }

  /** Disponibilidad propia de cada fecha entre dos días (el segundo excluido). Lista vacía = no atiende. */
  private async dateBlocks(
    tenantId: string,
    lawyerId: string,
    fromYmd: string,
    toYmd: string,
  ): Promise<Map<string, DayBlock[]>> {
    const rows = await this.prisma.availabilityDate.findMany({
      where: {
        tenantId,
        lawyerId,
        date: { gte: new Date(`${fromYmd}T00:00:00.000Z`), lt: new Date(`${toYmd}T00:00:00.000Z`) },
      },
      select: { date: true, startMin: true, endMin: true },
      orderBy: [{ date: 'asc' }, { startMin: 'asc' }],
    });
    const map = new Map<string, DayBlock[]>();
    for (const r of rows) {
      const ymd = r.date.toISOString().slice(0, 10);
      const list = map.get(ymd) ?? [];
      if (r.startMin !== null && r.endMin !== null) list.push({ startMin: r.startMin, endMin: r.endMin });
      map.set(ymd, list);
    }
    return map;
  }

  /** Staff de la firma con disponibilidad configurada (a quién se puede pedir cita). */
  bookableLawyers(actor: JwtPayloadUser, now = new Date()) {
    // Semanal, o alguna fecha futura con franjas (comparar como DATE: medianoche UTC de hoy menos un día cubre todos los husos)
    const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    return this.prisma.user.findMany({
      where: {
        tenantId: actor.tenantId,
        active: true,
        role: { in: [Role.ADMIN, Role.ABOGADO] },
        OR: [
          { availability: { some: {} } },
          { availabilityDates: { some: { date: { gte: since }, startMin: { not: null } } } },
        ],
      },
      select: { id: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  // ─── Huecos libres ─────────────────────────────────────────────────────────

  async slots(query: SlotsQueryDto, actor: JwtPayloadUser, now = new Date()) {
    await this.assertLawyer(query.lawyerId, actor.tenantId);
    const tenant = await this.tenantSettings(actor.tenantId);
    const today = localYmd(now, tenant.timezone);
    // Nunca se ofrecen días pasados aunque se pidan
    const fromYmd = query.from && query.from > today ? query.from : today;
    const days = query.days ?? 14;

    const rangeStart = zonedToUtc(fromYmd, 0, tenant.timezone);
    const rangeEnd = zonedToUtc(addDaysYmd(fromYmd, days), 0, tenant.timezone);
    const [blocks, busy, closedDays, dateBlocks] = await Promise.all([
      this.prisma.availability.findMany({ where: { tenantId: actor.tenantId, lawyerId: query.lawyerId } }),
      this.busy(query.lawyerId, rangeStart, rangeEnd),
      this.holidays(actor.tenantId, fromYmd, addDaysYmd(fromYmd, days)),
      this.dateBlocks(actor.tenantId, query.lawyerId, fromYmd, addDaysYmd(fromYmd, days)),
    ]);

    const slots = computeSlots({
      blocks,
      busy,
      fromYmd,
      days,
      timeZone: tenant.timezone,
      slotMinutes: tenant.appointmentMinutes,
      now,
      closedDays,
      dateBlocks,
    });
    return {
      timeZone: tenant.timezone,
      slotMinutes: tenant.appointmentMinutes,
      slots: slots.map((s) => ({ startsAt: s.startsAt.toISOString(), endsAt: s.endsAt.toISOString() })),
    };
  }

  // ─── Crear ─────────────────────────────────────────────────────────────────

  async create(dto: CreateAppointmentDto, actor: JwtPayloadUser, now = new Date()) {
    const tenant = await this.tenantSettings(actor.tenantId);
    const byClient = actor.role === Role.CLIENTE;

    const lawyerId = byClient ? dto.lawyerId : (dto.lawyerId ?? actor.id);
    if (!lawyerId) throw new BadRequestException('Elige un abogado');
    if (actor.role === Role.ABOGADO && lawyerId !== actor.id) {
      throw new ForbiddenException('Solo puedes crear citas en tu propia agenda');
    }
    const lawyer = await this.assertLawyer(lawyerId, actor.tenantId);

    const client = byClient
      ? { id: actor.id, name: actor.name, email: actor.email }
      : await this.findClient(dto.clientId, actor.tenantId);

    if (dto.caseId) await this.assertCase(dto.caseId, client.id, actor);
    else if (actor.role === Role.ABOGADO) await this.assertClientHasLawyerCase(client.id, actor);

    const startsAt = new Date(dto.startsAt);
    if (Number.isNaN(startsAt.getTime())) throw new BadRequestException('Fecha de la cita no válida');
    if (startsAt <= now) throw new BadRequestException('La cita debe ser en el futuro');
    if (startsAt.getTime() - now.getTime() > MAX_BOOKING_AHEAD_MS) {
      throw new BadRequestException(`La cita no puede ser a más de ${MAX_BOOKING_AHEAD_DAYS} días`);
    }
    const minutes = byClient ? tenant.appointmentMinutes : (dto.durationMinutes ?? tenant.appointmentMinutes);
    const endsAt = new Date(startsAt.getTime() + minutes * 60_000);

    if (byClient) {
      await this.assertOfferedSlot(lawyerId, startsAt, tenant, actor.tenantId, now);
    }

    // Comprobar y reservar en la misma transacción serializable: si dos personas
    // piden el mismo hueco a la vez, Postgres aborta una de las dos (P2034).
    const recipient = byClient ? lawyer : client;
    let appointment: AppointmentWithPeople;
    try {
      appointment = await this.prisma.$transaction(
        async (tx) => {
          // Dentro de la transacción serializable: dos reservas a la vez no superan el tope
          if (byClient) {
            const active = await tx.appointment.count({
              where: { clientId: client.id, status: { in: ACTIVE_STATUSES }, startsAt: { gt: now } },
            });
            if (active >= MAX_ACTIVE_PER_CLIENT) {
              throw new BadRequestException(
                `Ya tienes ${MAX_ACTIVE_PER_CLIENT} citas pendientes o confirmadas. Cancela alguna para pedir otra.`,
              );
            }
          }
          const clash = await tx.appointment.count({
            where: {
              lawyerId,
              status: { in: ACTIVE_STATUSES },
              startsAt: { lt: endsAt },
              endsAt: { gt: startsAt },
            },
          });
          if (clash > 0) throw new ConflictException(SLOT_TAKEN_MESSAGE);

          const created = await tx.appointment.create({
            data: {
              tenantId: actor.tenantId,
              lawyerId,
              clientId: client.id,
              caseId: dto.caseId ?? null,
              startsAt,
              endsAt,
              status: byClient ? AppointmentStatus.pendiente : AppointmentStatus.confirmada,
              reason: dto.reason?.trim() || null,
              createdById: actor.id,
            },
            include: appointmentInclude,
          });

          if (recipient.id !== actor.id) {
            await this.notifications.create(
              {
                userId: recipient.id,
                title: byClient ? 'Nueva solicitud de cita' : 'Cita programada',
                body: `${actor.name}: ${this.when(startsAt, tenant.timezone)}`,
                meta: { type: byClient ? 'APPOINTMENT_REQUESTED' : 'APPOINTMENT_SCHEDULED', appointmentId: created.id },
              },
              tx,
            );
          }
          await recordActivity(tx, {
            tenantId: actor.tenantId,
            // Con caso, la cita sale también en la línea de tiempo del expediente
            caseId: created.caseId,
            actorId: actor.id,
            type: 'APPOINTMENT_CREATED',
            summary: `${byClient ? 'Cita solicitada' : 'Cita programada'}: ${created.client.name} con ${created.lawyer.name}, ${this.when(startsAt, tenant.timezone)}`,
            meta: { appointmentId: created.id, caseId: created.caseId },
          });
          return created;
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2034') {
        throw new ConflictException(SLOT_TAKEN_MESSAGE);
      }
      throw err;
    }

    // El email va fuera de la transacción: si falla, la cita sigue creada
    if (recipient.id !== actor.id) {
      await this.sendEmail(byClient ? 'requested' : 'confirmed', recipient, actor.name, appointment, tenant, byClient);
    }
    return appointment;
  }

  // ─── Listar ────────────────────────────────────────────────────────────────

  list(query: ListAppointmentsQueryDto, actor: JwtPayloadUser, now = new Date()) {
    if (query.from && query.to && new Date(query.to) <= new Date(query.from)) {
      throw new BadRequestException('«to» debe ser posterior a «from»');
    }
    const where: Prisma.AppointmentWhereInput = { tenantId: actor.tenantId };
    if (actor.role === Role.CLIENTE) where.clientId = actor.id;
    else if (actor.role === Role.ABOGADO) where.lawyerId = actor.id;
    else if (query.lawyerId) where.lawyerId = query.lawyerId;

    // Por defecto: las que aún no han terminado
    where.endsAt = { gt: query.from ? new Date(query.from) : now };
    if (query.to) where.startsAt = { lt: new Date(query.to) };
    if (query.status) where.status = query.status;

    return this.prisma.appointment.findMany({
      where,
      include: appointmentInclude,
      orderBy: { startsAt: 'asc' },
      take: 200,
    });
  }

  async calendar(id: string, actor: JwtPayloadUser) {
    const where: Prisma.AppointmentWhereInput = { id, tenantId: actor.tenantId };
    if (actor.role === Role.CLIENTE) where.clientId = actor.id;
    else if (actor.role === Role.ABOGADO) where.lawyerId = actor.id;

    const appointment = await this.prisma.appointment.findFirst({
      where,
      include: appointmentInclude,
    });
    if (!appointment) throw new NotFoundException('Cita no encontrada');

    const tenant = await this.tenantSettings(actor.tenantId);
    return {
      fileName: `cita-${appointment.id}.ics`,
      buffer: buildAppointmentCalendar(appointment, tenant),
    };
  }

  // ─── Cambiar estado ────────────────────────────────────────────────────────

  async updateStatus(id: string, dto: UpdateAppointmentStatusDto, actor: JwtPayloadUser, now = new Date()) {
    const where: Prisma.AppointmentWhereInput = { id, tenantId: actor.tenantId };
    if (actor.role === Role.CLIENTE) where.clientId = actor.id;
    if (actor.role === Role.ABOGADO) where.lawyerId = actor.id;
    const current = await this.prisma.appointment.findFirst({ where, include: appointmentInclude });
    if (!current) throw new NotFoundException('Cita no encontrada');

    this.assertTransition(current, dto.status, actor, now);

    const tenant = await this.tenantSettings(actor.tenantId);
    const byClient = actor.role === Role.CLIENTE;
    const recipient: Person | null =
      dto.status === AppointmentStatus.completada ? null : byClient ? current.lawyer : current.client;

    const updated = await this.prisma.$transaction(async (tx) => {
      // Condicional sobre el estado leído: si otro usuario la cambió entre medias, no se pisa
      const { count } = await tx.appointment.updateMany({
        where: { id, status: current.status },
        data: { status: dto.status, note: dto.note?.trim() || current.note },
      });
      if (count === 0) throw new ConflictException('La cita cambió mientras tanto. Recarga la página.');

      if (recipient && recipient.id !== actor.id) {
        await this.notifications.create(
          {
            userId: recipient.id,
            title: dto.status === AppointmentStatus.confirmada ? 'Cita confirmada' : 'Cita cancelada',
            body: `${actor.name}: ${this.when(current.startsAt, tenant.timezone)}`,
            meta: { type: `APPOINTMENT_${dto.status.toUpperCase()}`, appointmentId: id },
          },
          tx,
        );
      }
      const logged = STATUS_ACTIVITY[dto.status];
      if (logged) {
        await recordActivity(tx, {
          tenantId: actor.tenantId,
          caseId: current.caseId,
          actorId: actor.id,
          type: logged.type,
          summary: `Cita ${logged.verb}: ${current.client.name} con ${current.lawyer.name}, ${this.when(current.startsAt, tenant.timezone)}`,
          meta: { appointmentId: id, caseId: current.caseId },
        });
      }
      return tx.appointment.findUniqueOrThrow({ where: { id }, include: appointmentInclude });
    });

    if (recipient && recipient.id !== actor.id) {
      const kind: AppointmentEmailKind = dto.status === AppointmentStatus.confirmada ? 'confirmed' : 'cancelled';
      await this.sendEmail(kind, recipient, actor.name, updated, tenant, byClient);
    }
    return updated;
  }

  /** Reglas de transición; lanza 400/403 si no se permite. */
  private assertTransition(
    current: { status: AppointmentStatus; startsAt: Date },
    next: AppointmentStatus,
    actor: JwtPayloadUser,
    now: Date,
  ) {
    const from = current.status;
    const active = ACTIVE_STATUSES.includes(from);

    if (actor.role === Role.CLIENTE) {
      if (next !== AppointmentStatus.cancelada) {
        throw new ForbiddenException('Solo puedes cancelar tus citas');
      }
      if (!active || current.startsAt <= now) {
        throw new BadRequestException('Esta cita ya no se puede cancelar');
      }
      return;
    }

    const allowed =
      (next === AppointmentStatus.confirmada && from === AppointmentStatus.pendiente) ||
      (next === AppointmentStatus.cancelada && active) ||
      (next === AppointmentStatus.completada && from === AppointmentStatus.confirmada && current.startsAt <= now);
    if (!allowed) {
      throw new BadRequestException(
        next === AppointmentStatus.completada && from === AppointmentStatus.confirmada
          ? 'Solo se puede completar una cita que ya empezó'
          : `No se puede pasar de "${from}" a "${next}"`,
      );
    }
  }

  // ─── Recordatorios ─────────────────────────────────────────────────────────

  /**
   * Recordatorio de las citas confirmadas de las próximas 24 h. Cada cita se
   * "reclama" con un update condicional: con varias instancias de la API, solo
   * una envía el recordatorio.
   */
  async sendReminders(now = new Date()): Promise<number> {
    const due = await this.prisma.appointment.findMany({
      where: {
        status: AppointmentStatus.confirmada,
        reminderSentAt: null,
        startsAt: { gt: now, lte: new Date(now.getTime() + REMINDER_WINDOW_MS) },
      },
      include: { ...appointmentInclude, tenant: { select: { name: true, timezone: true } } },
      orderBy: { startsAt: 'asc' },
      take: 200,
    });

    let sent = 0;
    for (const appt of due) {
      const { count } = await this.prisma.appointment.updateMany({
        where: { id: appt.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (count === 0) continue;

      await this.notifications.create({
        userId: appt.clientId,
        title: 'Recordatorio de cita',
        body: `Con ${appt.lawyer.name}: ${this.when(appt.startsAt, appt.tenant.timezone)}`,
        meta: { type: 'APPOINTMENT_REMINDER', appointmentId: appt.id },
      });
      await this.sendEmail('reminder', appt.client, appt.lawyer.name, appt, appt.tenant, false);
      sent++;
    }
    return sent;
  }

  // ─── Auxiliares ────────────────────────────────────────────────────────────

  private tenantSettings(tenantId: string) {
    return this.prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { name: true, timezone: true, appointmentMinutes: true },
    });
  }

  private async assertLawyer(lawyerId: string, tenantId: string): Promise<Person> {
    const lawyer = await this.prisma.user.findFirst({
      where: { id: lawyerId, tenantId, active: true, role: { in: [Role.ADMIN, Role.ABOGADO] } },
      select: { id: true, name: true, email: true },
    });
    if (!lawyer) throw new BadRequestException('Abogado no válido');
    return lawyer;
  }

  private async findClient(clientId: string | undefined, tenantId: string): Promise<Person> {
    if (!clientId) throw new BadRequestException('Elige un cliente');
    const client = await this.prisma.user.findFirst({
      where: { id: clientId, tenantId, active: true, role: Role.CLIENTE },
      select: { id: true, name: true, email: true },
    });
    if (!client) throw new BadRequestException('Cliente no válido');
    return client;
  }

  private async assertCase(caseId: string, clientId: string, actor: JwtPayloadUser) {
    const c = await this.prisma.case.findFirst({
      where: { id: caseId, tenantId: actor.tenantId, clientId },
      select: { lawyerId: true },
    });
    if (!c) throw new BadRequestException('El caso no corresponde a ese cliente');
    if (actor.role === Role.ABOGADO && c.lawyerId !== actor.id) {
      throw new ForbiddenException('Sin acceso a ese caso');
    }
  }

  private async assertClientHasLawyerCase(clientId: string, actor: JwtPayloadUser) {
    const c = await this.prisma.case.findFirst({
      where: { tenantId: actor.tenantId, clientId, lawyerId: actor.id },
      select: { id: true },
    });
    if (!c) throw new BadRequestException('Cliente no válido');
  }

  /** El cliente solo puede reservar exactamente un hueco de la disponibilidad. */
  private async assertOfferedSlot(
    lawyerId: string,
    startsAt: Date,
    tenant: { timezone: string; appointmentMinutes: number },
    tenantId: string,
    now: Date,
  ) {
    const ymd = localYmd(startsAt, tenant.timezone);
    const [blocks, closedDays, dateBlocks] = await Promise.all([
      this.prisma.availability.findMany({ where: { tenantId, lawyerId } }),
      this.holidays(tenantId, ymd, addDaysYmd(ymd, 1)),
      this.dateBlocks(tenantId, lawyerId, ymd, addDaysYmd(ymd, 1)),
    ]);
    const offered = computeSlots({
      blocks,
      busy: [],
      fromYmd: ymd,
      days: 1,
      timeZone: tenant.timezone,
      slotMinutes: tenant.appointmentMinutes,
      now,
      closedDays,
      dateBlocks,
    });
    if (!offered.some((s) => s.startsAt.getTime() === startsAt.getTime())) {
      throw new BadRequestException('Ese horario no está dentro de la disponibilidad del abogado');
    }
  }

  /** Feriados de la firma entre dos días (el segundo excluido). Se guardan como medianoche UTC. */
  private async holidays(tenantId: string, fromYmd: string, toYmd: string): Promise<Set<string>> {
    const rows = await this.prisma.holiday.findMany({
      where: { tenantId, date: { gte: new Date(`${fromYmd}T00:00:00.000Z`), lt: new Date(`${toYmd}T00:00:00.000Z`) } },
      select: { date: true },
    });
    return new Set(rows.map((h) => h.date.toISOString().slice(0, 10)));
  }

  private busy(lawyerId: string, from: Date, to: Date) {
    return this.prisma.appointment.findMany({
      where: {
        lawyerId,
        status: { in: ACTIVE_STATUSES },
        startsAt: { lt: to },
        endsAt: { gt: from },
      },
      select: { startsAt: true, endsAt: true },
    });
  }

  private when(at: Date, timeZone: string) {
    return new Intl.DateTimeFormat('es-EC', { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(at);
  }

  /** Nunca lanza: un fallo de correo se registra y la operación sigue. */
  private async sendEmail(
    kind: AppointmentEmailKind,
    recipient: Person,
    counterpartName: string,
    appt: { tenantId: string; startsAt: Date; reason: string | null; note: string | null },
    tenant: { name: string; timezone: string },
    recipientIsStaff: boolean,
  ) {
    try {
      const email = buildAppointmentEmail({
        kind,
        recipientName: recipient.name,
        tenantName: tenant.name,
        counterpartName,
        startsAt: appt.startsAt,
        timeZone: tenant.timezone,
        reason: appt.reason,
        note: appt.note,
        link: `${this.appUrl}${recipientIsStaff ? '/agenda' : '/portal/citas'}`,
      });
      await this.mail.send({ to: recipient.email, ...email, tenantId: appt.tenantId });
    } catch (err) {
      this.logger.error(
        `No se pudo enviar el email "${kind}" a ${logEmail(recipient.email)}`,
        err instanceof Error ? err.stack : String(err),
      );
    }
  }
}
