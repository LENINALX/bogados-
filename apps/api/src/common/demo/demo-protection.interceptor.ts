import { CallHandler, ExecutionContext, ForbiddenException, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';

export const DEMO_BLOCKED_MESSAGE =
  'En el entorno de demostración esta acción está desactivada, para que la demo siga funcionando para todos.';

/**
 * Acciones que, en una demo con las contraseñas a la vista, dejarían a los demás fuera o vaciarían
 * los datos de ejemplo: cuentas y seguridad (contraseña, verificación en dos pasos, cerrar todas las
 * sesiones), ajustes de la firma, gestión de usuarios y cualquier borrado. El resto (casos,
 * movimientos, notas, mensajes, tareas, citas, documentos) sigue funcionando para poder enseñarlo.
 */
const BLOCKED: { method: string | '*'; path: RegExp }[] = [
  { method: 'DELETE', path: /.*/ },
  { method: 'PATCH', path: /^\/auth\/two-factor$/ },
  { method: 'POST', path: /^\/auth\/(change-password|logout-all)$/ },
  { method: '*', path: /^\/tenants(\/|$)/ },
  { method: '*', path: /^\/users(\/|$)/ },
];

const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** «/api/v1/users/abc?x=1» → «/users/abc» */
export function routePath(url: string): string {
  const path = url.split('?')[0] ?? '';
  return path.replace(/^\/api\/v\d+/, '') || '/';
}

export function isBlockedInDemo(method: string, url: string): boolean {
  const m = method.toUpperCase();
  if (READ_METHODS.has(m)) return false;
  const path = routePath(url);
  return BLOCKED.some((rule) => (rule.method === '*' || rule.method === m) && rule.path.test(path));
}

type Req = { method?: string; originalUrl?: string; url?: string; user?: { tenantId?: string } };

/**
 * Protege la firma de demostración cuando la API está publicada con las cuentas demo a la vista.
 * Se activa con DEMO_TENANT_SLUG (p. ej. «firma-demo»); sin esa variable no hace nada. Corre como
 * interceptor global, después de los guards, así que ya se sabe de qué firma es quien llama.
 */
@Injectable()
export class DemoProtectionInterceptor implements NestInterceptor {
  private demoTenantId: Promise<string | null> | null = null;
  private fetchedAt = 0;

  constructor(
    private readonly demoSlug: string,
    private readonly findTenantId: (slug: string) => Promise<string | null>,
    private readonly ttlMs = 60_000,
  ) {}

  async intercept(context: ExecutionContext, next: CallHandler): Promise<Observable<unknown>> {
    if (!this.demoSlug || context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<Req>();
    const tenantId = req.user?.tenantId;
    if (!tenantId || !isBlockedInDemo(req.method ?? 'GET', req.originalUrl ?? req.url ?? '')) return next.handle();
    if (tenantId === (await this.demoId())) throw new ForbiddenException(DEMO_BLOCKED_MESSAGE);
    return next.handle();
  }

  /**
   * Se guarda un minuto: el seed borra y vuelve a crear la firma demo con otro id. Si la consulta
   * falla, se vuelve a intentar en la siguiente petición.
   */
  private demoId(): Promise<string | null> {
    const now = Date.now();
    if (!this.demoTenantId || now - this.fetchedAt > this.ttlMs) {
      this.fetchedAt = now;
      this.demoTenantId = this.findTenantId(this.demoSlug).catch(() => {
        this.demoTenantId = null;
        return null;
      });
    }
    return this.demoTenantId;
  }
}
