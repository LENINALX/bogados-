import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { of } from 'rxjs';
import { DemoProtectionInterceptor, isBlockedInDemo, routePath } from './demo-protection.interceptor';

function ctx(method: string, url: string, tenantId?: string): ExecutionContext {
  return {
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ method, originalUrl: url, user: tenantId ? { tenantId } : undefined }) }),
  } as unknown as ExecutionContext;
}
const next = { handle: () => of('ok') };

describe('isBlockedInDemo', () => {
  it('quita el prefijo de la API y la consulta', () => {
    expect(routePath('/api/v1/users/abc?x=1')).toBe('/users/abc');
  });

  it.each([
    ['DELETE', '/api/v1/cases/c1'],
    ['DELETE', '/api/v1/holidays/h1'],
    ['POST', '/api/v1/auth/change-password'],
    ['POST', '/api/v1/auth/logout-all'],
    ['PATCH', '/api/v1/auth/two-factor'],
    ['PATCH', '/api/v1/tenants/t1'],
    ['POST', '/api/v1/tenants/t1/logo'],
    ['POST', '/api/v1/users'],
    ['PATCH', '/api/v1/users/u1'],
    ['POST', '/api/v1/users/u1/invite'],
  ])('bloquea %s %s', (method, url) => {
    expect(isBlockedInDemo(method, url)).toBe(true);
  });

  it.each([
    ['GET', '/api/v1/users'],
    ['GET', '/api/v1/tenants/t1'],
    ['POST', '/api/v1/auth/login'],
    ['POST', '/api/v1/auth/logout'],
    ['POST', '/api/v1/cases'],
    ['PATCH', '/api/v1/cases/c1/status'],
    ['POST', '/api/v1/cases/c1/movements'],
    ['POST', '/api/v1/cases/c1/messages'],
    ['POST', '/api/v1/appointments'],
    ['PUT', '/api/v1/lawyers/l1/availability'],
  ])('deja pasar %s %s', (method, url) => {
    expect(isBlockedInDemo(method, url)).toBe(false);
  });
});

describe('DemoProtectionInterceptor', () => {
  const find = jest.fn(async () => 'demo-id');
  beforeEach(() => find.mockClear());

  it('rechaza una acción bloqueada de la firma demo', async () => {
    const i = new DemoProtectionInterceptor('firma-demo', find);
    await expect(i.intercept(ctx('POST', '/api/v1/auth/change-password', 'demo-id'), next)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('deja a las demás firmas hacer lo mismo', async () => {
    const i = new DemoProtectionInterceptor('firma-demo', find);
    await expect(i.intercept(ctx('POST', '/api/v1/auth/change-password', 'otra'), next)).resolves.toBeDefined();
  });

  it('sin DEMO_TENANT_SLUG no protege nada ni consulta la base', async () => {
    const i = new DemoProtectionInterceptor('', find);
    await expect(i.intercept(ctx('DELETE', '/api/v1/cases/c1', 'demo-id'), next)).resolves.toBeDefined();
    expect(find).not.toHaveBeenCalled();
  });

  it('las acciones permitidas no consultan la base', async () => {
    const i = new DemoProtectionInterceptor('firma-demo', find);
    await i.intercept(ctx('POST', '/api/v1/cases', 'demo-id'), next);
    expect(find).not.toHaveBeenCalled();
  });

  it('vuelve a buscar la firma demo cuando caduca la caché (el seed la recrea con otro id)', async () => {
    const lookup = jest.fn().mockResolvedValueOnce('viejo').mockResolvedValueOnce('nuevo');
    const i = new DemoProtectionInterceptor('firma-demo', lookup, 0);
    await expect(i.intercept(ctx('DELETE', '/api/v1/cases/c1', 'nuevo'), next)).resolves.toBeDefined();
    await new Promise((r) => setTimeout(r, 2));
    await expect(i.intercept(ctx('DELETE', '/api/v1/cases/c1', 'nuevo'), next)).rejects.toBeInstanceOf(ForbiddenException);
  });
});
