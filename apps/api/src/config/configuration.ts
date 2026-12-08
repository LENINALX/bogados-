export const DEV_JWT_SECRET = 'dev-only-change-me';

/** En producción no hay secreto por defecto: la API no arranca sin JWT_SECRET. */
export function resolveJwtSecret(env: NodeJS.ProcessEnv = process.env): string {
  if (env.JWT_SECRET) return env.JWT_SECRET;
  if (env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET es obligatorio con NODE_ENV=production');
  }
  return DEV_JWT_SECRET;
}

/**
 * Las comodidades de desarrollo (Swagger, correos escritos en el log) solo con NODE_ENV=development
 * o test dichos de forma explícita: si en un servidor se olvida NODE_ENV, la API se comporta como
 * en producción en vez de abrir esas puertas.
 */
export function isDevMode(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.NODE_ENV === 'development' || env.NODE_ENV === 'test';
}

export default () => ({
  port: parseInt(process.env.PORT || '3001', 10),
  databaseUrl: process.env.DATABASE_URL,
  jwt: {
    secret: resolveJwtSecret(),
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  uploadDir: process.env.UPLOAD_DIR || './uploads',
  /** Firma de demostración protegida (sin cambios de cuenta, ajustes, usuarios ni borrados). Vacío = sin protección. */
  demoTenantSlug: (process.env.DEMO_TENANT_SLUG || '').trim(),
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  /** URL pública de la web: base de los enlaces que se envían por email. */
  appUrl: (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, ''),
  mail: {
    /** p. ej. smtp://usuario:clave@smtp.proveedor.com:587 · vacío = sin envío real */
    smtpUrl: process.env.SMTP_URL || '',
    from: process.env.MAIL_FROM || 'Bogados <no-reply@bogados.local>',
  },
  reminders: {
    /** Recordatorios de citas cada 30 min. Apagados en tests. */
    enabled: process.env.REMINDERS_ENABLED !== 'false' && process.env.NODE_ENV !== 'test',
  },
  /** Documentación interactiva en /api/docs: en producción, solo si se pide (enseña el mapa de la API). */
  swagger: process.env.SWAGGER_ENABLED === 'true' || isDevMode(),
  signup: {
    /** Alta pública de nuevas firmas en /registro. SIGNUP_ENABLED=false la cierra (p. ej. durante el piloto). */
    enabled: process.env.SIGNUP_ENABLED !== 'false',
  },
  rateLimit: {
    /** Límite de peticiones en toda la API (common/rate-limit). RATE_LIMIT_ENABLED=false lo apaga (p. ej. pruebas de carga). */
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
  },
  nodeEnv: process.env.NODE_ENV || '',
  devMode: isDevMode(),
});
