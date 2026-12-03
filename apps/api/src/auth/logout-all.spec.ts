import { AuthService } from './auth.service';
import { issuedBeforeInvalidation } from './strategies/jwt.strategy';

describe('Cerrar sesión en todos los dispositivos', () => {
  it('marca la cuenta y revoca también el token de esta petición', async () => {
    const prisma = {
      user: { update: jest.fn().mockResolvedValue({}) },
      revokedToken: { upsert: jest.fn(), deleteMany: jest.fn() },
      $transaction: jest.fn(async (ops: unknown[]) => ops),
    };
    const service = new AuthService(prisma as never, {} as never, {} as never, {} as never, {} as never, {} as never);
    const actor = { id: 'u1', role: 'ABOGADO', tenantId: 't1', email: 'a@b.ec', name: 'A', jti: 'j1', tokenExp: 2_000_000_000 };

    await expect(service.logoutAll(actor as never)).resolves.toEqual({ ok: true });
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { sessionsRevokedAt: expect.any(Date) } });
    expect(prisma.revokedToken.upsert).toHaveBeenCalledWith(expect.objectContaining({ where: { jti: 'j1' } }));
  });

  it('la API rechaza los tokens emitidos antes del cierre y acepta los posteriores', () => {
    const closedAt = new Date('2026-12-03T20:00:00Z');
    const before = Math.floor(closedAt.getTime() / 1000) - 10;
    const after = Math.floor(closedAt.getTime() / 1000) + 10;
    expect(issuedBeforeInvalidation(before, { passwordChangedAt: null, sessionsRevokedAt: closedAt })).toBe(true);
    expect(issuedBeforeInvalidation(after, { passwordChangedAt: null, sessionsRevokedAt: closedAt })).toBe(false);
    expect(issuedBeforeInvalidation(before, { passwordChangedAt: null })).toBe(false);
  });
});
