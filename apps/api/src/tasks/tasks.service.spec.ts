import { Role } from '@prisma/client';
import { TasksService } from './tasks.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';

describe('TasksService.update (actividad TASK_COMPLETED)', () => {
  const lawyer: JwtPayloadUser = {
    id: 'law1',
    email: 'abogado@demo.bogados',
    role: Role.ABOGADO,
    tenantId: 't1',
    name: 'Lawyer',
  };

  function setup(task: { done: boolean }) {
    const prisma = {
      case: {
        findFirst: jest.fn().mockResolvedValue({ id: 'c1', tenantId: 't1', lawyerId: 'law1', clientId: 'cli1' }),
      },
      caseTask: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'task1',
          tenantId: 't1',
          caseId: 'c1',
          title: 'Presentar escrito',
          assigneeId: 'law1',
          done: task.done,
        }),
        update: jest.fn(async ({ data }) => ({ id: 'task1', ...data })),
      },
      activityEvent: { create: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    const service = new TasksService(prisma as never, {} as never);
    return { prisma, service };
  }

  it('registra TASK_COMPLETED con el caseId al pasar de pendiente a hecha', async () => {
    const { prisma, service } = setup({ done: false });
    await service.update('task1', { done: true }, lawyer);
    expect(prisma.$transaction).toHaveBeenCalled();
    expect(prisma.activityEvent.create).toHaveBeenCalledTimes(1);
    expect(prisma.activityEvent.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ type: 'TASK_COMPLETED', caseId: 'c1', tenantId: 't1', actorId: 'law1' }),
    });
  });

  it('no duplica el evento si la tarea ya estaba hecha', async () => {
    const { prisma, service } = setup({ done: true });
    await service.update('task1', { done: true }, lawyer);
    expect(prisma.caseTask.update).toHaveBeenCalled();
    expect(prisma.activityEvent.create).not.toHaveBeenCalled();
  });

  it('reabrir una tarea no registra TASK_COMPLETED', async () => {
    const { prisma, service } = setup({ done: true });
    await service.update('task1', { done: false }, lawyer);
    expect(prisma.activityEvent.create).not.toHaveBeenCalled();
  });
});
