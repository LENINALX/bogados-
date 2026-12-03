import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { NotesService } from './notes.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';

describe('NotesService.create (aviso al cliente)', () => {
  let prisma: {
    case: { findFirst: jest.Mock };
    caseNote: { create: jest.Mock };
    $transaction: jest.Mock;
  };
  let activity: { log: jest.Mock };
  let notifications: { create: jest.Mock };
  let clientUpdates: { email: jest.Mock };
  let service: NotesService;

  const lawyer: JwtPayloadUser = {
    id: 'law1',
    email: 'abogado@demo.bogados',
    role: Role.ABOGADO,
    tenantId: 't1',
    name: 'Lawyer',
  };

  beforeEach(() => {
    prisma = {
      case: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'Desalojo', lawyerId: 'law1', clientId: 'cli1' }),
      },
      caseNote: {
        create: jest.fn(async ({ data }) => ({ id: 'n1', ...data, author: { id: 'law1', name: 'Lawyer' } })),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    activity = { log: jest.fn() };
    notifications = { create: jest.fn() };
    clientUpdates = { email: jest.fn().mockResolvedValue(true) };
    service = new NotesService(
      prisma as never,
      activity as never,
      notifications as never,
      clientUpdates as never,
    );
  });

  it('nota interna (por defecto): ni notificación ni email al cliente', async () => {
    await service.create('c1', { body: 'Revisar escrito' }, lawyer);
    expect(prisma.caseNote.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ isInternal: true }) }),
    );
    expect(notifications.create).not.toHaveBeenCalled();
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('nota visible: notifica al cliente en la app y le envía el email', async () => {
    await service.create('c1', { body: 'Se fijó la audiencia para el 20 de octubre.', isInternal: false }, lawyer);
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'cli1',
        body: '"Desalojo": Se fijó la audiencia para el 20 de octubre.',
        meta: expect.objectContaining({ type: 'CASE_UPDATE', caseId: 'c1' }),
      }),
      prisma,
    );
    expect(activity.log.mock.calls[0][0].meta).toMatchObject({ isInternal: false, emailedClient: true });
    expect(clientUpdates.email).toHaveBeenCalledWith('c1', {
      kind: 'note',
      body: 'Se fijó la audiencia para el 20 de octubre.',
    });
  });

  it('nota visible con notifyClient: false: notificación en la app, sin email', async () => {
    await service.create('c1', { body: 'Avance', isInternal: false, notifyClient: false }, lawyer);
    expect(notifications.create).toHaveBeenCalled();
    expect(clientUpdates.email).not.toHaveBeenCalled();
    expect(activity.log.mock.calls[0][0].meta).not.toHaveProperty('emailedClient');
  });

  it('caso sin cliente: no hay a quién avisar', async () => {
    prisma.case.findFirst.mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'X', lawyerId: 'law1', clientId: null });
    await service.create('c1', { body: 'Avance', isInternal: false }, lawyer);
    expect(notifications.create).not.toHaveBeenCalled();
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('si la transacción falla no se envía el email', async () => {
    activity.log.mockRejectedValueOnce(new Error('db caída'));
    await expect(service.create('c1', { body: 'Avance', isInternal: false }, lawyer)).rejects.toThrow('db caída');
    expect(clientUpdates.email).not.toHaveBeenCalled();
  });

  it('un cliente no puede crear notas', async () => {
    await expect(
      service.create('c1', { body: 'Hola' }, { ...lawyer, id: 'cli1', role: Role.CLIENTE }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('NotesService: lectura y borrado', () => {
  const lawyer: JwtPayloadUser = { id: 'law1', email: 'a@b.ec', role: Role.ABOGADO, tenantId: 't1', name: 'L' };
  let prisma: {
    case: { findFirst: jest.Mock };
    caseNote: { findMany: jest.Mock; findFirst: jest.Mock; delete: jest.Mock };
    notification: { deleteMany: jest.Mock };
    $transaction: jest.Mock;
  };
  let activity: { log: jest.Mock };
  let service: NotesService;

  beforeEach(() => {
    prisma = {
      case: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', tenantId: 't1', title: 'X', lawyerId: 'law1', clientId: 'cli1' }) },
      caseNote: {
        findMany: jest.fn().mockResolvedValue([]),
        findFirst: jest.fn().mockResolvedValue({ id: 'n1', authorId: 'law1', isInternal: false }),
        delete: jest.fn(),
      },
      notification: { deleteMany: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
    };
    activity = { log: jest.fn() };
    service = new NotesService(prisma as never, activity as never, {} as never, {} as never);
  });

  it('el cliente nunca recibe notas internas; el despacho, todas', async () => {
    await service.list('c1', { ...lawyer, id: 'cli1', role: Role.CLIENTE });
    expect(prisma.caseNote.findMany.mock.calls[0][0].where).toMatchObject({ isInternal: false, caseId: 'c1', tenantId: 't1' });
    await service.list('c1', lawyer);
    expect(prisma.caseNote.findMany.mock.calls[1][0].where).not.toHaveProperty('isInternal');
  });

  it('el autor borra su nota visible: se quita también la notificación del cliente', async () => {
    await service.remove('c1', 'n1', lawyer);
    expect(prisma.caseNote.delete).toHaveBeenCalledWith({ where: { id: 'n1' } });
    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { userId: 'cli1', meta: { path: ['noteId'], equals: 'n1' } },
    });
    expect(activity.log.mock.calls[0][0]).toMatchObject({ type: 'NOTE_DELETED', meta: { noteId: 'n1', isInternal: false } });
  });

  it('nota interna: no toca las notificaciones del cliente', async () => {
    prisma.caseNote.findFirst.mockResolvedValue({ id: 'n1', authorId: 'law1', isInternal: true });
    await service.remove('c1', 'n1', lawyer);
    expect(prisma.notification.deleteMany).not.toHaveBeenCalled();
  });

  it('otro abogado no puede borrar una nota ajena; un admin sí', async () => {
    prisma.caseNote.findFirst.mockResolvedValue({ id: 'n1', authorId: 'otro', isInternal: true });
    await expect(service.remove('c1', 'n1', lawyer)).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.remove('c1', 'n1', { ...lawyer, id: 'adm', role: Role.ADMIN })).resolves.toEqual({ ok: true });
  });

  it('una nota de otro caso o firma → 404; un cliente → 403', async () => {
    prisma.caseNote.findFirst.mockResolvedValue(null);
    await expect(service.remove('c1', 'nX', lawyer)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.caseNote.findFirst.mock.calls[0][0].where).toMatchObject({ id: 'nX', caseId: 'c1', tenantId: 't1' });
    await expect(service.remove('c1', 'n1', { ...lawyer, role: Role.CLIENTE })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
