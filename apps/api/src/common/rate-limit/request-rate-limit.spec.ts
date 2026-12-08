import { CallHandler, ExecutionContext, HttpException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { of } from 'rxjs';
import {
  RATE_LIMITS,
  RATE_LIMIT_KEY,
  RATE_LIMIT_MESSAGE,
  RateLimitTier,
  RequestRateLimitInterceptor,
  SKIP_RATE_LIMIT_KEY,
} from './request-rate-limit';
import { ExportsController } from '../../exports/exports.controller';
import { SearchController } from '../../search/search.controller';
import { DocumentsController } from '../../documents/documents.controller';
import { TenantsController } from '../../tenants/tenants.controller';
import { HealthController } from '../../health/health.controller';

type Req = { user?: { id: string; tenantId: string }; ip?: string; headers?: Record<string, string> };

class AnyController {}

/** Contexto HTTP con metadatos de ruta opcionales (tipo de cupo o exclusión). */
function ctx(req: Req, meta: { tier?: RateLimitTier; skip?: boolean } = {}, setHeader = jest.fn()) {
  const h = function route() {};
  if (meta.tier) Reflect.defineMetadata(RATE_LIMIT_KEY, meta.tier, h);
  if (meta.skip) Reflect.defineMetadata(SKIP_RATE_LIMIT_KEY, true, h);
  return {
    getType: () => 'http',
    getHandler: () => h,
    getClass: () => AnyController,
    switchToHttp: () => ({ getRequest: () => req, getResponse: () => ({ setHeader }) }),
  } as unknown as ExecutionContext;
}

const next: CallHandler = { handle: () => of('ok') };
const ana = { user: { id: 'u-ana', tenantId: 't1' } };
const luis = { user: { id: 'u-luis', tenantId: 't1' } };

function hit(i: RequestRateLimitInterceptor, c: ExecutionContext) {
  i.intercept(c, next);
}

function catch429(fn: () => void) {
  try {
    fn();
  } catch (e) {
    return e as HttpException;
  }
  return undefined;
}

describe('RequestRateLimitInterceptor', () => {
  let interceptor: RequestRateLimitInterceptor;

  beforeEach(() => {
    interceptor = new RequestRateLimitInterceptor(new Reflector());
  });
  afterEach(() => jest.useRealTimers());

  it('el uso normal no se ve afectado: una sesión intensa de trabajo cabe de sobra en el cupo general', () => {
    // ~5 llamadas por pantalla, 40 pantallas en un minuto: muy por encima de lo que hace una persona
    for (let n = 0; n < 200; n++) expect(() => hit(interceptor, ctx(ana))).not.toThrow();
  });

  it('pasado el cupo general responde 429 con mensaje en español y Retry-After', () => {
    for (let n = 0; n < RATE_LIMITS.general.limit; n++) hit(interceptor, ctx(ana));
    const setHeader = jest.fn();
    const err = catch429(() => hit(interceptor, ctx(ana, {}, setHeader)));
    expect(err?.getStatus()).toBe(429);
    expect(err?.getResponse()).toMatchObject({ message: RATE_LIMIT_MESSAGE, error: { retryAfterSeconds: expect.any(Number) } });
    expect(setHeader).toHaveBeenCalledWith('Retry-After', expect.stringMatching(/^\d+$/));
  });

  it.each<[RateLimitTier]>([['upload'], ['search'], ['export'], ['generate']])(
    'la ruta de tipo «%s» tiene su propio cupo, más estricto que el general',
    (tier) => {
      const { limit } = RATE_LIMITS[tier];
      expect(limit).toBeLessThan(RATE_LIMITS.general.limit);
      for (let n = 0; n < limit; n++) hit(interceptor, ctx(ana, { tier }));
      expect(catch429(() => hit(interceptor, ctx(ana, { tier })))?.getStatus()).toBe(429);
      // Agotar ese cupo no bloquea el resto de la app
      expect(() => hit(interceptor, ctx(ana))).not.toThrow();
    },
  );

  it('cuenta por persona: que un abogado agote su cupo no afecta a otro de la misma firma', () => {
    for (let n = 0; n < RATE_LIMITS.export.limit; n++) hit(interceptor, ctx(ana, { tier: 'export' }));
    expect(catch429(() => hit(interceptor, ctx(ana, { tier: 'export' })))?.getStatus()).toBe(429);
    expect(() => hit(interceptor, ctx(luis, { tier: 'export' }))).not.toThrow();
  });

  it('sin sesión cuenta por IP del visitante: cada IP tiene su contador', () => {
    const { limit } = RATE_LIMITS.search;
    for (let n = 0; n < limit; n++) hit(interceptor, ctx({ ip: '1.1.1.1' }, { tier: 'search' }));
    expect(catch429(() => hit(interceptor, ctx({ ip: '1.1.1.1' }, { tier: 'search' })))?.getStatus()).toBe(429);
    expect(() => hit(interceptor, ctx({ ip: '2.2.2.2' }, { tier: 'search' }))).not.toThrow();
  });

  it('al pasar la ventana se vuelve a permitir', () => {
    jest.useFakeTimers();
    for (let n = 0; n < RATE_LIMITS.generate.limit; n++) hit(interceptor, ctx(ana, { tier: 'generate' }));
    expect(catch429(() => hit(interceptor, ctx(ana, { tier: 'generate' })))?.getStatus()).toBe(429);
    jest.advanceTimersByTime(RATE_LIMITS.generate.windowMs + 1);
    expect(() => hit(interceptor, ctx(ana, { tier: 'generate' }))).not.toThrow();
  });

  it('las rutas marcadas con @SkipRateLimit no cuentan', () => {
    for (let n = 0; n < RATE_LIMITS.general.limit + 50; n++) {
      expect(() => hit(interceptor, ctx(ana, { skip: true }))).not.toThrow();
    }
    expect(() => hit(interceptor, ctx(ana))).not.toThrow();
  });

  it('apagado con RATE_LIMIT_ENABLED=false no limita nada', () => {
    const off = new RequestRateLimitInterceptor(new Reflector(), false);
    for (let n = 0; n < RATE_LIMITS.export.limit + 5; n++) {
      expect(() => hit(off, ctx(ana, { tier: 'export' }))).not.toThrow();
    }
  });
});

describe('Rutas con cupo propio', () => {
  const reflector = new Reflector();
  const tierOf = (target: object) => reflector.get<RateLimitTier | undefined>(RATE_LIMIT_KEY, target as never);
  const proto = <T>(c: { prototype: T }) => c.prototype as Record<string, object>;

  it('subidas de documentos y del logo → upload', () => {
    expect(tierOf(proto(DocumentsController).upload)).toBe('upload');
    expect(tierOf(proto(TenantsController).setLogo)).toBe('upload');
  });

  it('generar escritos → generate', () => {
    expect(tierOf(proto(DocumentsController).generate)).toBe('generate');
  });

  it('exportaciones y búsqueda, en todo su controlador', () => {
    expect(tierOf(ExportsController)).toBe('export');
    expect(tierOf(SearchController)).toBe('search');
  });

  it('las sondas de salud quedan fuera', () => {
    expect(reflector.get<boolean>(SKIP_RATE_LIMIT_KEY, HealthController)).toBe(true);
  });
});
