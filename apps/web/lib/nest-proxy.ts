/** Utilidades de la pasarela /api/nest (servidor de Next → API Nest). */

/** Cabecera que solo pone la propia web: sin ella, la pasarela no responde (protección CSRF). */
export const BFF_HEADER = "x-bogados-bff";

/** URL de la API Nest vista desde el servidor de Next (en Docker puede diferir de la pública). */
export const NEST_SERVER_URL = (
  process.env.NEST_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  "http://localhost:3001/api/v1"
).replace(/\/$/, "");

/**
 * Los segmentos de la ruta, o null si alguno intenta salir de la API (`..`, barras codificadas,
 * vacíos): la pasarela solo debe llegar a rutas de /api/v1.
 */
export function safePathSegments(path: string[] | undefined): string[] | null {
  if (!path?.length) return null;
  for (const segment of path) {
    if (!segment || segment === "." || segment === ".." || /[\\/]/.test(segment)) return null;
  }
  return path;
}

export function nestApiUrl(segments: string[], search = "", base = NEST_SERVER_URL): string {
  return `${base}/${segments.map(encodeURIComponent).join("/")}${search}`;
}
