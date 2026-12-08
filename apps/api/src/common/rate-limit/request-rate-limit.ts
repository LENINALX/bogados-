import {
  CallHandler,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { readClientMeta } from '../../auth/client-meta';

/**
 * Límite de peticiones en toda la API.
 *
 * Cada petición cuenta en el cupo general de quien la hace y, si la ruta es costosa, también en el
 * cupo de su tipo (`@RateLimit('upload')`, etc.). Se aplica como interceptor global porque así corre
 * DESPUÉS de los guards (ya se sabe quién es el usuario y se cuenta por persona, no por la IP del
 * servidor de Next, que es la misma para toda la firma) y ANTES de los interceptores de la ruta
 * (una subida rechazada no llega a leerse con multer).
 *
 * Sin sesión (login, consulta pública de la firma) se cuenta por la IP del visitante que reenvía la
 * web con su secreto, como en `IpRateLimit`. Los contadores viven en memoria: con varias instancias
 * de la API, el límite efectivo se multiplica (ver la tarjeta «Límite de intentos de login con Redis»).
 */
export const RATE_LIMITS = {
  /** Cualquier ruta: muy por encima del uso normal (una pantalla hace unas pocas llamadas) */
  general: { limit: 300, windowMs: 60_000 },
  /** Subida de documentos y del logo */
  upload: { limit: 30, windowMs: 60_000 },
  /** Búsqueda global (la web ya espera a que se deje de teclear) */
  search: { limit: 60, windowMs: 60_000 },
  /** Exportaciones a PDF y Excel de toda la firma */
  export: { limit: 10, windowMs: 60_000 },
  /** Generación de escritos en Word o PDF */
  generate: { limit: 10, windowMs: 60_000 },
} as const;

export type RateLimitTier = Exclude<keyof typeof RATE_LIMITS, 'general'>;

export const RATE_LIMIT_KEY = 'rateLimitTier';
export const SKIP_RATE_LIMIT_KEY = 'skipRateLimit';

/** Añade a la ruta (o a todo el controlador) el cupo más estricto de su tipo. */
export const RateLimit = (tier: RateLimitTier) => SetMetadata(RATE_LIMIT_KEY, tier);

/** Deja la ruta fuera del límite (solo comprobaciones de salud del servidor). */
export const SkipRateLimit = () => SetMetadata(SKIP_RATE_LIMIT_KEY, true);

export const RATE_LIMIT_MESSAGE = 'Demasiadas peticiones seguidas. Espera un momento e inténtalo de nuevo.';

type Bucket = { count: number; resetAt: number };
type Req = {
  user?: { id?: string; tenantId?: string };
  ip?: string;
  headers?: Record<string, unknown>;
  socket?: { remoteAddress?: string };
};

@Injectable()
export class RequestRateLimitInterceptor implements NestInterceptor {
  private readonly buckets = new Map<string, Bucket>();
  private lastSweep = 0;

  constructor(
    private readonly reflector: Reflector,
    private readonly enabled = true,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (!this.enabled || context.getType() !== 'http') return next.handle();
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(SKIP_RATE_LIMIT_KEY, targets)) return next.handle();

    const http = context.switchToHttp();
    const req = http.getRequest<Req>();
    const res = http.getResponse<{ setHeader?: (k: string, v: string) => void }>();
    const who = this.tracker(req);
    const now = Date.now();
    this.sweep(now);

    // Primero el cupo del tipo (el más estricto); así el aviso dice cuánto esperar por ese límite
    const tier = this.reflector.getAllAndOverride<RateLimitTier | undefined>(RATE_LIMIT_KEY, targets);
    if (tier) this.consume(`${tier}:${who}`, RATE_LIMITS[tier], now, res);
    this.consume(`general:${who}`, RATE_LIMITS.general, now, res);
    return next.handle();
  }

  /** Por persona si hay sesión (id dentro de su firma); si no, por la IP del visitante. */
  private tracker(req: Req): string {
    if (req.user?.id) return `user:${req.user.tenantId ?? ''}:${req.user.id}`;
    const ip = readClientMeta(req).ip ?? req.socket?.remoteAddress ?? 'desconocida';
    return `ip:${ip}`;
  }

  private consume(
    key: string,
    { limit, windowMs }: { limit: number; windowMs: number },
    now: number,
    res: { setHeader?: (k: string, v: string) => void },
  ) {
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      this.buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > limit) {
      const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.setHeader?.('Retry-After', String(retryAfter));
      throw new HttpException(
        { message: RATE_LIMIT_MESSAGE, error: { retryAfterSeconds: retryAfter } },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  /** Olvida los contadores cuya ventana ya pasó (como mucho, una vez por minuto). */
  private sweep(now: number) {
    if (now - this.lastSweep < 60_000) return;
    this.lastSweep = now;
    for (const [key, b] of this.buckets) if (b.resetAt <= now) this.buckets.delete(key);
  }
}
