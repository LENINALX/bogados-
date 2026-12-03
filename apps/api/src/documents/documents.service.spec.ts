import { BadRequestException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { DocumentsService, toPdfText } from './documents.service';
import { JwtPayloadUser } from '../common/decorators/current-user.decorator';

const user = (id: string, role: Role): JwtPayloadUser => ({
  id,
  role,
  email: `${id}@demo.bogados`,
  tenantId: 't1',
  name: id,
});

const admin = user('admin1', Role.ADMIN);
const lawyer = user('law1', Role.ABOGADO);
const client = user('cli1', Role.CLIENTE);

const file = {
  originalname: 'contrato.pdf',
  mimetype: 'application/pdf',
  size: 1024,
  buffer: Buffer.from('%PDF-1.4 contenido'),
} as Express.Multer.File;

describe('DocumentsService.upload', () => {
  let tx: { document: { create: jest.Mock } };
  let prisma: { case: { findFirst: jest.Mock }; user: { findUnique: jest.Mock }; $transaction: jest.Mock };
  let storage: { save: jest.Mock; remove: jest.Mock };
  let activity: { log: jest.Mock };
  let notifications: { create: jest.Mock };
  let service: DocumentsService;

  beforeEach(() => {
    tx = {
      document: {
        create: jest.fn(async ({ data }) => ({ id: 'd1', fileName: data.fileName })),
      },
    };
    prisma = {
      case: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'c1',
          tenantId: 't1',
          title: 'Caso',
          lawyerId: 'law1',
          clientId: 'cli1',
        }),
      },
      user: { findUnique: jest.fn().mockResolvedValue({ name: 'Abogada Demo' }) },
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    };
    storage = {
      save: jest.fn().mockResolvedValue({ storagePath: 't1/c1/contrato.pdf' }),
      remove: jest.fn(),
    };
    activity = { log: jest.fn() };
    notifications = { create: jest.fn() };
    service = new DocumentsService(
      prisma as never,
      storage as never,
      activity as never,
      notifications as never,
    );
  });

  const notifiedUser = () => notifications.create.mock.calls[0]?.[0]?.userId;

  it('el cliente sube → se notifica al abogado', async () => {
    await service.upload('c1', file, undefined, client);
    expect(notifiedUser()).toBe('law1');
    expect(tx.document.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ sharedWithClient: true }) }),
    );
  });

  it('staff comparte con el cliente → se notifica al cliente', async () => {
    await service.upload('c1', file, 'true', admin);
    expect(notifiedUser()).toBe('cli1');
    expect(notifications.create.mock.calls[0][0].meta.type).toBe('DOC_SHARED');
  });

  it('admin sube un documento interno → se notifica al abogado', async () => {
    await service.upload('c1', file, 'false', admin);
    expect(notifiedUser()).toBe('law1');
  });

  it('el abogado sube un documento interno → nadie (no se notifica a sí mismo)', async () => {
    await service.upload('c1', file, 'false', lawyer);
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it('actividad y notificación usan la transacción', async () => {
    await service.upload('c1', file, 'true', admin);
    expect(activity.log).toHaveBeenCalledWith(expect.anything(), tx);
    expect(notifications.create).toHaveBeenCalledWith(expect.anything(), tx);
  });

  it('si la transacción falla, borra el archivo guardado y propaga el error', async () => {
    activity.log.mockRejectedValueOnce(new Error('db caída'));
    await expect(service.upload('c1', file, 'true', admin)).rejects.toThrow('db caída');
    expect(storage.remove).toHaveBeenCalledWith('t1/c1/contrato.pdf');
  });

  it('si todo va bien, no borra el archivo', async () => {
    await service.upload('c1', file, 'true', admin);
    expect(storage.remove).not.toHaveBeenCalled();
  });

  describe('generateFromTemplate', () => {
    const input = { template: 'impulso' as const, court: 'Unidad Judicial Civil', opposingParty: 'Parte contraria' };

    it.each(['docx', 'pdf'] as const)('genera %s y lo guarda como documento interno', async (format) => {
      await service.generateFromTemplate('c1', { ...input, format }, lawyer);

      const saved = storage.save.mock.calls[0];
      expect(saved[0]).toBe('t1');
      expect(saved[1]).toBe('c1');
      expect(saved[2]).toMatch(new RegExp(`^escrito-impulso-\\d{4}-\\d{2}-\\d{2}\\.${format}$`));
      expect(format === 'docx' ? saved[3].subarray(0, 2).toString() : saved[3].subarray(0, 5).toString()).toBe(
        format === 'docx' ? 'PK' : '%PDF-',
      );
      expect(tx.document.create.mock.calls[0][0].data.sharedWithClient).toBe(false);
    });

    it('genera el PDF aunque el juzgado o el cliente lleven tildes, ñ, emojis o letras fuera de WinAnsi', async () => {
      prisma.user.findUnique.mockResolvedValue({ name: 'José Ñandú Őrs 😀' });
      await service.generateFromTemplate('c1', { ...input, court: 'Unidad Judicial de Peñas «Nº 1» – 中', format: 'pdf' }, lawyer);
      expect(storage.save.mock.calls[0][3].subarray(0, 5).toString()).toBe('%PDF-');
    });

    it('el nombre del archivo usa la fecha de Ecuador, no la UTC', async () => {
      jest.useFakeTimers({ now: new Date('2026-12-04T02:30:00Z'), doNotFake: ['nextTick', 'setImmediate'] });
      try {
        await service.generateFromTemplate('c1', { ...input, format: 'docx' }, lawyer);
      } finally {
        jest.useRealTimers();
      }
      expect(storage.save.mock.calls[0][2]).toBe('escrito-impulso-2026-12-03.docx');
    });

    it('solo permite generar al equipo del caso', async () => {
      await expect(service.generateFromTemplate('c1', { ...input, format: 'pdf' }, client)).rejects.toThrow(
        'Solo el equipo puede generar escritos',
      );
    });
  });

  describe('toPdfText', () => {
    it('conserva tildes, ñ y signos de WinAnsi', () => {
      expect(toPdfText('SEÑOR/A JUEZ/A — «Nº 1» “Peñas” 5 €')).toBe('SEÑOR/A JUEZ/A — «Nº 1» “Peñas” 5 €');
    });

    it('une la tilde combinante (NFD) en un solo carácter', () => {
      expect(toPdfText('José')).toBe('José');
    });

    it('cambia por «?» lo que la fuente estándar no puede dibujar', () => {
      expect(toPdfText('Őrs 😀 中')).toBe('?rs ? ?');
    });
  });

  describe('validación del archivo', () => {
    const data = () => tx.document.create.mock.calls[0][0].data;

    it('guarda el tipo según la extensión, no el que declara el navegador', async () => {
      await service.upload('c1', { ...file, mimetype: 'application/octet-stream' }, 'true', admin);
      expect(data().mimeType).toBe('application/pdf');
    });

    it('un HTML renombrado a .pdf no se guarda', async () => {
      const html = { ...file, buffer: Buffer.from('<html><script>alert(1)</script></html>') };
      await expect(service.upload('c1', html, 'true', admin)).rejects.toBeInstanceOf(BadRequestException);
      expect(storage.save).not.toHaveBeenCalled();
    });

    it('un .pdf declarado como text/html no se guarda', async () => {
      await expect(service.upload('c1', { ...file, mimetype: 'text/html' }, 'true', admin)).rejects.toThrow(
        'El tipo del archivo no coincide con su extensión',
      );
    });

    it('un archivo vacío no se guarda', async () => {
      await expect(
        service.upload('c1', { ...file, size: 0, buffer: Buffer.alloc(0) }, 'true', admin),
      ).rejects.toThrow('El archivo está vacío');
    });

    it('sanea el nombre aunque se llame al servicio sin el interceptor', async () => {
      await service.upload('c1', { ...file, originalname: '../../x/\u0007contrato.pdf' }, 'true', admin);
      expect(data().fileName).toBe('contrato.pdf');
      expect(storage.save).toHaveBeenCalledWith('t1', 'c1', 'contrato.pdf', file.buffer);
    });

    it('rechaza extensiones activas (.html, .svg)', async () => {
      for (const originalname of ['x.html', 'x.svg']) {
        await expect(service.upload('c1', { ...file, originalname }, 'true', admin)).rejects.toThrow(
          'Tipo de archivo no permitido',
        );
      }
    });
  });
});

describe('DocumentsService.download', () => {
  it('sirve un documento antiguo guardado como text/html con el tipo de su extensión y como adjunto', async () => {
    const prisma = {
      document: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'd1',
          tenantId: 't1',
          caseId: 'c1',
          fileName: 'informe.pdf',
          mimeType: 'text/html',
          sizeBytes: 10,
          storagePath: 't1/c1/informe.pdf',
          sharedWithClient: true,
        }),
      },
      case: { findFirst: jest.fn().mockResolvedValue({ id: 'c1', tenantId: 't1' }) },
    };
    const storage = {
      exists: jest.fn().mockResolvedValue(true),
      // Un archivo que existe seguro: el stream no se llega a leer en la prueba
      resolvePath: jest.fn().mockReturnValue(__filename),
    };
    const service = new DocumentsService(prisma as never, storage as never, {} as never, {} as never);
    const result = await service.download('d1', admin);
    const headers = result.getHeaders();
    result.getStream().destroy();
    expect(headers.type).toBe('application/pdf');
    expect(headers.disposition).toMatch(/^attachment;/);
  });
});
