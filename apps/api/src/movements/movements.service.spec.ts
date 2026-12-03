import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { MovementsService } from './movements.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';
import { buildClientUpdateEmail } from '../notifications/client-update-emails';

describe('MovementsService', () => {
  let prisma: {
    case: { findFirst: jest.Mock };
    tenant: { findUniqueOrThrow: jest.Mock };
    user: { findFirst: jest.Mock };
    caseTask: { create: jest.Mock; delete: jest.Mock };
    processMovement: {
      create: jest.Mock;
      findMany: jest.Mock;
      findFirst: jest.Mock;
      updateMany: jest.Mock;
      findUniqueOrThrow: jest.Mock;
    };
    $transaction: jest.Mock;
  };
  let terms: { deadline: jest.Mock };
  let activity: { log: jest.Mock };
  let notifications: { create: jest.Mock };
  let clientUpdates: { email: jest.Mock };
  let service: MovementsService;

  const lawyer: JwtPayloadUser = {
    id: 'law1',
    email: 'abogado@demo.bogados',
    role: Role.ABOGADO,
    tenantId: 't1',
    name: 'Lawyer',
  };
  const base = { kind: 'providencia' as const, notifiedOn: '2026-11-12', text: 'Téngase en cuenta... en el término de tres días.' };

  beforeEach(() => {
    prisma = {
      case: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'Desalojo', lawyerId: 'law1', clientId: 'cli1' }),
      },
      tenant: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timezone: 'America/Guayaquil' }) },
      user: { findFirst: jest.fn().mockResolvedValue({ id: 'law1' }) },
      caseTask: { create: jest.fn(async ({ data }) => ({ id: 'task1', ...data })), delete: jest.fn() },
      processMovement: {
        create: jest.fn(async ({ data }) => ({ id: 'm1', ...data, author: { id: 'law1', name: 'Lawyer' }, task: null })),
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn(async () => ({ id: 'm1', kind: 'auto', notifiedOn: new Date('2026-11-12T00:00:00Z') })),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    terms = { deadline: jest.fn().mockResolvedValue({ dueAt: '2026-11-18T04:59:00.000Z' }) };
    activity = { log: jest.fn() };
    notifications = { create: jest.fn() };
    clientUpdates = { email: jest.fn().mockResolvedValue(true) };
    service = new MovementsService(
      prisma as never,
      terms as never,
      activity as never,
      notifications as never,
      clientUpdates as never,
    );
  });

  it('sin término ni explicación: solo el registro, el cliente no se entera', async () => {
    await service.create('c1', base, lawyer);
    expect(prisma.caseTask.create).not.toHaveBeenCalled();
    expect(prisma.processMovement.create.mock.calls[0][0].data).toMatchObject({ clientSummary: null, taskId: null });
    expect(activity.log.mock.calls[0][0]).toMatchObject({
      type: 'MOVEMENT_ADDED',
      summary: 'Providencia notificada el 12 de noviembre de 2026',
      meta: expect.objectContaining({ sharedWithClient: false }),
    });
    expect(notifications.create).not.toHaveBeenCalled();
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('con término: crea la tarea con el vencimiento calculado en el servidor, a nombre del abogado del caso', async () => {
    await service.create('c1', { ...base, termDays: 3, taskTitle: 'Contestar la demanda' }, lawyer);
    expect(terms.deadline).toHaveBeenCalledWith('t1', '2026-11-12', 3);
    expect(prisma.caseTask.create.mock.calls[0][0].data).toMatchObject({
      title: 'Contestar la demanda',
      dueAt: new Date('2026-11-18T04:59:00.000Z'),
      termDays: 3,
      assigneeId: 'law1',
    });
    expect(prisma.processMovement.create.mock.calls[0][0].data.taskId).toBe('task1');
  });

  it('con explicación: el cliente la recibe en la app y por email', async () => {
    await service.create('c1', { ...base, clientSummary: 'El juez pidió un documento; ya lo estamos preparando.' }, lawyer);
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ userId: 'cli1', title: 'Movimiento en tu proceso' }),
      prisma,
    );
    expect(activity.log.mock.calls[0][0].meta).toMatchObject({
      sharedWithClient: true,
      message: 'El juez pidió un documento; ya lo estamos preparando.',
      emailedClient: true,
    });
    expect(clientUpdates.email).toHaveBeenCalledWith('c1', {
      kind: 'movement',
      label: 'Providencia',
      notifiedOn: '2026-11-12',
      summary: 'El juez pidió un documento; ya lo estamos preparando.',
    });
  });

  it('explicación con notifyClient: false: en el portal, sin email', async () => {
    await service.create('c1', { ...base, clientSummary: 'Avance', notifyClient: false }, lawyer);
    expect(notifications.create).toHaveBeenCalled();
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('rechaza una fecha de notificación futura', async () => {
    await expect(service.create('c1', { ...base, notifiedOn: '2099-01-01' }, lawyer)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.processMovement.create).not.toHaveBeenCalled();
  });

  it('rechaza un responsable que no es del despacho', async () => {
    prisma.user.findFirst.mockResolvedValue(null);
    await expect(
      service.create('c1', { ...base, termDays: 3, taskTitle: 'Contestar', assigneeId: 'cli1' }, lawyer),
    ).rejects.toThrow('Responsable del término no válido');
  });

  it('si la transacción falla no se envía el email', async () => {
    activity.log.mockRejectedValueOnce(new Error('db caída'));
    await expect(service.create('c1', { ...base, clientSummary: 'Avance' }, lawyer)).rejects.toThrow('db caída');
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('un cliente no puede registrar movimientos', async () => {
    await expect(service.create('c1', base, { ...lawyer, id: 'cli1', role: Role.CLIENTE })).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('el cliente solo lista los movimientos explicados y sin el texto procesal', async () => {
    prisma.case.findFirst.mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'X', lawyerId: 'law1', clientId: 'cli1' });
    await service.list('c1', { ...lawyer, id: 'cli1', role: Role.CLIENTE });
    const args = prisma.processMovement.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({ clientSummary: { not: null }, voidedAt: null });
    expect(args.select).not.toHaveProperty('text');
    expect(args.select).not.toHaveProperty('author');
  });
});

describe('MovementsService.void (anular)', () => {
  const lawyer: JwtPayloadUser = { id: 'law1', email: 'a@b.ec', role: Role.ABOGADO, tenantId: 't1', name: 'L' };
  let prisma: {
    case: { findFirst: jest.Mock };
    processMovement: { findFirst: jest.Mock; updateMany: jest.Mock; findUniqueOrThrow: jest.Mock };
    caseTask: { delete: jest.Mock };
    $transaction: jest.Mock;
  };
  let activity: { log: jest.Mock };
  let service: MovementsService;
  const movement = (over: Record<string, unknown> = {}) => ({
    id: 'm1',
    caseId: 'c1',
    authorId: 'law1',
    kind: 'auto',
    notifiedOn: new Date('2026-11-12T00:00:00Z'),
    voidedAt: null,
    task: { id: 'task1', done: false },
    ...over,
  });

  beforeEach(() => {
    prisma = {
      case: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'X', lawyerId: 'law1', clientId: 'cli1' }) },
      processMovement: {
        findFirst: jest.fn().mockResolvedValue(movement()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue(movement({ voidedAt: new Date() })),
      },
      caseTask: { delete: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    activity = { log: jest.fn() };
    service = new MovementsService(prisma as never, {} as never, activity as never, {} as never, {} as never);
  });

  it('el autor lo anula con motivo; queda en la actividad', async () => {
    await service.void('c1', 'm1', { reason: 'Caso equivocado' }, lawyer);
    expect(prisma.processMovement.updateMany).toHaveBeenCalledWith({
      where: { id: 'm1', voidedAt: null },
      data: expect.objectContaining({ voidedById: 'law1', voidReason: 'Caso equivocado' }),
    });
    expect(activity.log.mock.calls[0][0]).toMatchObject({
      type: 'MOVEMENT_VOIDED',
      summary: 'Auto del 12 de noviembre de 2026 anulado: Caso equivocado',
      meta: { movementId: 'm1' },
    });
    expect(prisma.caseTask.delete).not.toHaveBeenCalled();
  });

  it('con deleteTask borra el término pendiente, pero no uno ya cumplido', async () => {
    await service.void('c1', 'm1', { reason: 'Caso equivocado', deleteTask: true }, lawyer);
    expect(prisma.caseTask.delete).toHaveBeenCalledWith({ where: { id: 'task1' } });

    prisma.caseTask.delete.mockClear();
    prisma.processMovement.findFirst.mockResolvedValue(movement({ task: { id: 'task1', done: true } }));
    await service.void('c1', 'm1', { reason: 'Caso equivocado', deleteTask: true }, lawyer);
    expect(prisma.caseTask.delete).not.toHaveBeenCalled();
  });

  it('otro abogado no puede anular un movimiento ajeno; un admin sí', async () => {
    prisma.processMovement.findFirst.mockResolvedValue(movement({ authorId: 'otro' }));
    await expect(service.void('c1', 'm1', { reason: 'Caso equivocado' }, lawyer)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.void('c1', 'm1', { reason: 'Caso equivocado' }, { ...lawyer, id: 'adm', role: Role.ADMIN }),
    ).resolves.toBeDefined();
  });

  it('ya anulado (o anulado a la vez en otra pestaña) → 409', async () => {
    prisma.processMovement.findFirst.mockResolvedValue(movement({ voidedAt: new Date() }));
    await expect(service.void('c1', 'm1', { reason: 'Caso equivocado' }, lawyer)).rejects.toBeInstanceOf(ConflictException);
    prisma.processMovement.findFirst.mockResolvedValue(movement());
    prisma.processMovement.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.void('c1', 'm1', { reason: 'Caso equivocado' }, lawyer)).rejects.toBeInstanceOf(ConflictException);
    expect(activity.log).not.toHaveBeenCalled();
  });

  it('un movimiento de otro caso o firma → 404', async () => {
    prisma.processMovement.findFirst.mockResolvedValue(null);
    await expect(service.void('c1', 'mX', { reason: 'Caso equivocado' }, lawyer)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.processMovement.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'mX', caseId: 'c1', tenantId: 't1' });
  });

  it('el cliente no puede anular', async () => {
    await expect(
      service.void('c1', 'm1', { reason: 'Caso equivocado' }, { ...lawyer, role: Role.CLIENTE }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('email al cliente de un movimiento', () => {
  it('explica el movimiento con la fecha y con el texto del abogado escapado en el HTML', () => {
    const email = buildClientUpdateEmail({
      update: { kind: 'movement', label: 'Auto', notifiedOn: '2026-11-12', summary: 'Hay audiencia el <martes>.' },
      recipientName: 'Ana',
      tenantName: 'Firma',
      caseTitle: 'Desalojo',
      link: 'http://localhost:3000/portal/casos/c1',
    });
    expect(email.subject).toBe('Movimiento en el proceso de tu caso «Desalojo» · Firma');
    expect(email.text).toContain('Movimiento: Auto');
    expect(email.text).toContain('Notificado el 12 de noviembre de 2026');
    expect(email.text).toContain('Qué significa:');
    expect(email.html).toContain('Hay audiencia el &#60;martes&#62;.');
  });
});
