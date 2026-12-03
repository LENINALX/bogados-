import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { getAccessibleCase } from '../common/utils/case-access';
import {
  paginateParams,
  toPaginated,
} from '../common/dto/pagination.dto';
import { CreateTaskDto, ListTasksQueryDto, UpdateTaskDto } from './dto/task.dto';
import { TermsService } from '../terms/terms.service';
import { recordActivity } from '../activity/activity.service';

const taskInclude = {
  assignee: { select: { id: true, name: true, email: true } },
  case: { select: { id: true, title: true, status: true } },
} as const;

@Injectable()
export class TasksService {
  constructor(
    private prisma: PrismaService,
    private terms: TermsService,
  ) {}

  async list(user: JwtPayloadUser, query: ListTasksQueryDto) {
    const { page, pageSize, skip, take } = paginateParams(query);
    const where: Prisma.CaseTaskWhereInput = { tenantId: user.tenantId };

    if (query.caseId) {
      await getAccessibleCase(this.prisma, query.caseId, user);
      where.caseId = query.caseId;
    } else if (user.role === Role.ABOGADO) {
      where.OR = [
        { assigneeId: user.id },
        { case: { lawyerId: user.id } },
      ];
    } else if (user.role === Role.CLIENTE) {
      where.case = { clientId: user.id };
    }

    if (query.done !== undefined) where.done = query.done;
    if (query.overdue) {
      where.done = false;
      where.dueAt = { lt: new Date() };
    }

    const [total, items] = await this.prisma.$transaction([
      this.prisma.caseTask.count({ where }),
      this.prisma.caseTask.findMany({
        where,
        include: taskInclude,
        orderBy: [{ done: 'asc' }, { dueAt: 'asc' }],
        skip,
        take,
      }),
    ]);

    return toPaginated(items, total, page, pageSize);
  }

  async listByCase(caseId: string, user: JwtPayloadUser, query: ListTasksQueryDto) {
    return this.list(user, { ...query, caseId });
  }

  async listOverdue(user: JwtPayloadUser, query: ListTasksQueryDto) {
    return this.list(user, { ...query, overdue: true });
  }

  async create(dto: CreateTaskDto, user: JwtPayloadUser, caseIdParam?: string) {
    const caseId = caseIdParam || dto.caseId;
    if (!caseId) throw new BadRequestException('caseId es requerido');

    const c = await getAccessibleCase(this.prisma, caseId, user);

    if (dto.assigneeId) {
      const assignee = await this.prisma.user.findFirst({
        where: {
          id: dto.assigneeId,
          tenantId: user.tenantId,
          active: true,
          role: { in: [Role.ADMIN, Role.ABOGADO] },
        },
      });
      if (!assignee) throw new BadRequestException('Asignatario no válido');
    }

    // Término procesal: el vencimiento se calcula aquí (días hábiles y feriados del bufete),
    // nunca se acepta del cliente, para que coincida con el desglose que vio el abogado
    let dueAt: Date;
    if (dto.termDays !== undefined && dto.notifiedOn) {
      dueAt = new Date((await this.terms.deadline(user.tenantId, dto.notifiedOn, dto.termDays)).dueAt);
    } else if (dto.dueAt) {
      dueAt = new Date(dto.dueAt);
    } else {
      throw new BadRequestException('Indica la fecha de vencimiento o el término en días hábiles');
    }

    return this.prisma.caseTask.create({
      data: {
        tenantId: user.tenantId,
        caseId: c.id,
        title: dto.title,
        dueAt,
        termDays: dto.termDays ?? null,
        notifiedOn: dto.termDays !== undefined && dto.notifiedOn ? new Date(`${dto.notifiedOn}T00:00:00.000Z`) : null,
        assigneeId: dto.assigneeId ?? user.id,
      },
      include: taskInclude,
    });
  }

  async update(id: string, dto: UpdateTaskDto, user: JwtPayloadUser) {
    // Solo marcar hecha/pendiente: le basta con ser el responsable de la tarea
    const onlyDone = dto.done !== undefined && Object.keys(dto).every((k) => k === 'done' || (dto as Record<string, unknown>)[k] === undefined);
    const task = await this.findAccessibleTask(id, user, onlyDone);
    const data: Prisma.CaseTaskUpdateInput = {};
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.dueAt !== undefined) {
      data.dueAt = new Date(dto.dueAt);
      // Fecha puesta a mano: deja de ser un término calculado
      data.termDays = null;
      data.notifiedOn = null;
    }
    if (dto.done !== undefined) data.done = dto.done;
    if (dto.assigneeId !== undefined) {
      if (dto.assigneeId) {
        const assignee = await this.prisma.user.findFirst({
          where: {
            id: dto.assigneeId,
            tenantId: user.tenantId,
            active: true,
            role: { in: [Role.ADMIN, Role.ABOGADO] },
          },
        });
        if (!assignee) throw new BadRequestException('Asignatario no válido');
        data.assignee = { connect: { id: dto.assigneeId } };
      } else {
        data.assignee = { disconnect: true };
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.caseTask.update({
        where: { id: task.id },
        data,
        include: taskInclude,
      });

      // La tarea completada entra en la línea de tiempo del caso (y del cliente, según su lista blanca).
      // Solo al pasar de pendiente a hecha: volver a marcarla hecha no duplica el evento
      if (dto.done === true && !task.done) {
        await recordActivity(tx, {
          tenantId: task.tenantId,
          caseId: task.caseId,
          actorId: user.id,
          type: 'TASK_COMPLETED',
          summary: `Tarea completada: ${task.title}`,
          meta: { caseId: task.caseId, taskId: task.id, done: true },
        });
      }

      return updated;
    });
  }

  async remove(id: string, user: JwtPayloadUser) {
    const task = await this.findAccessibleTask(id, user);
    await this.prisma.caseTask.delete({ where: { id: task.id } });
    return { ok: true };
  }

  /**
   * Acceso a una tarea: el del caso. Además, quien la tiene asignada (aunque el caso lo lleve otro
   * abogado) la ve en su lista y puede completarla (`asAssignee`), pero no editarla ni borrarla.
   */
  private async findAccessibleTask(id: string, user: JwtPayloadUser, asAssignee = false) {
    const task = await this.prisma.caseTask.findFirst({
      where: { id, tenantId: user.tenantId },
    });
    if (!task) throw new NotFoundException('Tarea no encontrada');
    if (asAssignee && user.role !== Role.CLIENTE && task.assigneeId === user.id) return task;
    await getAccessibleCase(this.prisma, task.caseId, user);
    return task;
  }
}
