import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { getAccessibleCase } from '../common/utils/case-access';
import { isStaff } from '../common/utils/permissions';
import { ActivityService } from '../activity/activity.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ClientUpdatesService } from '../notifications/client-updates.service';
import { formatLongYmd } from '../notifications/client-update-emails';
import { TermsService } from '../terms/terms.service';
import { localYmd } from '../appointments/time';
import { CreateMovementDto, MOVEMENT_KIND_LABELS, MovementKind, VoidMovementDto } from './dto/movement.dto';

const ymdOf = (d: Date) => d.toISOString().slice(0, 10);
const STAFF_INCLUDE = {
  author: { select: { id: true, name: true } },
  voidedBy: { select: { id: true, name: true } },
  task: { select: { id: true, title: true, dueAt: true, done: true, termDays: true } },
} as const;

/** «Providencia notificada», «Auto notificado» */
const FEMININE = new Set<string>(['providencia', 'sentencia', 'razon']);

export function movementLabel(kind: string): string {
  return MOVEMENT_KIND_LABELS[kind as MovementKind] ?? 'Movimiento';
}

/**
 * Movimientos del proceso judicial: el despacho registra la providencia que vio en el SATJE
 * o le llegó al casillero electrónico. Si abre un término, se crea la tarea con el vencimiento
 * en días hábiles (calculado aquí, igual que en las tareas); si el abogado escribe una
 * explicación, el cliente la ve en su portal y, si se pide, le llega por email.
 */
@Injectable()
export class MovementsService {
  constructor(
    private prisma: PrismaService,
    private terms: TermsService,
    private activity: ActivityService,
    private notifications: NotificationsService,
    private clientUpdates: ClientUpdatesService,
  ) {}

  async list(caseId: string, user: JwtPayloadUser) {
    const c = await getAccessibleCase(this.prisma, caseId, user);
    const orderBy = [{ notifiedOn: 'desc' as const }, { createdAt: 'desc' as const }];
    if (!isStaff(user.role)) {
      // El cliente solo ve lo que su abogado decidió contarle, y nunca el texto procesal
      const items = await this.prisma.processMovement.findMany({
        where: { tenantId: user.tenantId, caseId: c.id, clientSummary: { not: null }, voidedAt: null },
        select: { id: true, kind: true, notifiedOn: true, clientSummary: true, createdAt: true },
        orderBy,
      });
      return items.map((m) => ({ ...m, notifiedOn: ymdOf(m.notifiedOn), label: movementLabel(m.kind) }));
    }
    const items = await this.prisma.processMovement.findMany({
      where: { tenantId: user.tenantId, caseId: c.id },
      include: STAFF_INCLUDE,
      orderBy,
    });
    return items.map((m) => ({ ...m, notifiedOn: ymdOf(m.notifiedOn), label: movementLabel(m.kind) }));
  }

  async create(caseId: string, dto: CreateMovementDto, user: JwtPayloadUser) {
    if (!isStaff(user.role)) throw new ForbiddenException('Solo el despacho registra movimientos del proceso');
    const c = await getAccessibleCase(this.prisma, caseId, user);

    const tenant = await this.prisma.tenant.findUniqueOrThrow({
      where: { id: user.tenantId },
      select: { timezone: true },
    });
    if (dto.notifiedOn > localYmd(new Date(), tenant.timezone)) {
      throw new BadRequestException('La fecha de notificación no puede ser futura.');
    }

    // Término: mismo cálculo que la vista previa que vio el abogado (nunca una fecha del cliente)
    let dueAt: Date | null = null;
    let assigneeId: string | null = null;
    if (dto.termDays !== undefined) {
      dueAt = new Date((await this.terms.deadline(user.tenantId, dto.notifiedOn, dto.termDays)).dueAt);
      assigneeId = dto.assigneeId ?? c.lawyerId ?? user.id;
      const assignee = await this.prisma.user.findFirst({
        where: { id: assigneeId, tenantId: user.tenantId, active: true, role: { in: [Role.ADMIN, Role.ABOGADO] } },
        select: { id: true },
      });
      if (!assignee) throw new BadRequestException('Responsable del término no válido');
    }

    const label = movementLabel(dto.kind);
    const summary = dto.clientSummary?.trim() || null;
    const clientId = summary && c.clientId && c.clientId !== user.id ? c.clientId : null;
    const emailClient = Boolean(clientId) && dto.notifyClient !== false;

    const movement = await this.prisma.$transaction(async (tx) => {
      const task =
        dueAt && dto.taskTitle
          ? await tx.caseTask.create({
              data: {
                tenantId: user.tenantId,
                caseId: c.id,
                title: dto.taskTitle,
                dueAt,
                termDays: dto.termDays ?? null,
                notifiedOn: new Date(`${dto.notifiedOn}T00:00:00.000Z`),
                assigneeId,
              },
            })
          : null;

      const movement = await tx.processMovement.create({
        data: {
          tenantId: user.tenantId,
          caseId: c.id,
          authorId: user.id,
          kind: dto.kind,
          notifiedOn: new Date(`${dto.notifiedOn}T00:00:00.000Z`),
          text: dto.text,
          clientSummary: summary,
          taskId: task?.id ?? null,
        },
        include: STAFF_INCLUDE,
      });

      await this.activity.log(
        {
          tenantId: user.tenantId,
          caseId: c.id,
          actorId: user.id,
          type: 'MOVEMENT_ADDED',
          summary: `${label} ${FEMININE.has(dto.kind) ? 'notificada' : 'notificado'} el ${formatLongYmd(dto.notifiedOn)}`,
          meta: {
            movementId: movement.id,
            kind: dto.kind,
            notifiedOn: dto.notifiedOn,
            sharedWithClient: Boolean(summary),
            ...(summary ? { message: summary } : {}),
            ...(task ? { taskId: task.id, termDays: dto.termDays } : {}),
            ...(emailClient ? { emailedClient: true } : {}),
          },
        },
        tx,
      );

      if (clientId && summary) {
        await this.notifications.create(
          {
            userId: clientId,
            title: 'Movimiento en tu proceso',
            body: `"${c.title}": ${summary.length > 120 ? `${summary.slice(0, 117)}...` : summary}`,
            meta: { type: 'CASE_UPDATE', caseId: c.id, movementId: movement.id },
          },
          tx,
        );
      }
      return movement;
    });

    if (emailClient && summary) {
      await this.clientUpdates.email(c.id, { kind: 'movement', label, notifiedOn: dto.notifiedOn, summary });
    }
    return { ...movement, notifiedOn: dto.notifiedOn, label };
  }

  /**
   * Anular un movimiento registrado por error (caso equivocado, fecha mal puesta…): no se borra,
   * queda en el despacho con su motivo y deja de verse en el portal del cliente. Puede hacerlo
   * quien lo registró o un administrador.
   */
  async void(caseId: string, id: string, dto: VoidMovementDto, user: JwtPayloadUser) {
    if (!isStaff(user.role)) throw new ForbiddenException('Solo el despacho anula movimientos');
    const c = await getAccessibleCase(this.prisma, caseId, user);
    const m = await this.prisma.processMovement.findFirst({
      where: { id, caseId: c.id, tenantId: user.tenantId },
      include: { task: { select: { id: true, done: true } } },
    });
    if (!m) throw new NotFoundException('Movimiento no encontrado');
    if (m.authorId !== user.id && user.role !== Role.ADMIN) {
      throw new ForbiddenException('Solo quien registró el movimiento o un administrador puede anularlo');
    }
    if (m.voidedAt) throw new ConflictException('Este movimiento ya está anulado');

    const removeTask = Boolean(dto.deleteTask && m.task && !m.task.done);
    const label = movementLabel(m.kind);
    const updated = await this.prisma.$transaction(async (tx) => {
      // Solo si nadie lo anuló entre medias (dos clics, dos pestañas)
      const { count } = await tx.processMovement.updateMany({
        where: { id: m.id, voidedAt: null },
        data: { voidedAt: new Date(), voidedById: user.id, voidReason: dto.reason },
      });
      if (count === 0) throw new ConflictException('Este movimiento ya está anulado');
      if (removeTask && m.task) await tx.caseTask.delete({ where: { id: m.task.id } });
      await this.activity.log(
        {
          tenantId: user.tenantId,
          caseId: c.id,
          actorId: user.id,
          type: 'MOVEMENT_VOIDED',
          summary: `${label} del ${formatLongYmd(ymdOf(m.notifiedOn))} anulado: ${dto.reason}`,
          meta: { movementId: m.id, reason: dto.reason, ...(removeTask ? { taskDeleted: true } : {}) },
        },
        tx,
      );
      return tx.processMovement.findUniqueOrThrow({ where: { id: m.id }, include: STAFF_INCLUDE });
    });
    return { ...updated, notifiedOn: ymdOf(updated.notifiedOn), label };
  }
}
