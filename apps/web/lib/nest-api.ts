/**
 * Cliente hacia el backend NestJS (fuente de verdad para casos/docs/mensajes/usuarios).
 * Las llamadas con sesión pasan por la pasarela del servidor de Next (/api/nest), que añade el
 * JWT de Nest desde la cookie cifrada: el navegador nunca ve el token.
 */
import { signOut } from "next-auth/react";
import { BFF_HEADER } from "./nest-proxy";

/** API pública (sin sesión): recuperar contraseña, activar cuenta, registro de firmas. */
const API_BASE =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ||
  "http://localhost:3001/api/v1";
/** Pasarela con sesión del propio servidor de Next. */
const BFF_BASE = "/api/nest";

export class NestApiError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = "NestApiError";
  }
}

let signingOut = false;

/** Se mantiene por compatibilidad: ya no hay token en memoria que olvidar. */
export function clearNestToken() {}

/** Sesión caducada, revocada o rechazada por la API: volver al login una sola vez. */
function sessionExpired(): never {
  if (!signingOut) {
    signingOut = true;
    signOut({ callbackUrl: "/login?error=expired" });
  }
  throw new NestApiError("Tu sesión ha caducado. Vuelve a iniciar sesión.", 401);
}

async function authorizedFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers || {});
  headers.set(BFF_HEADER, "1");
  const res = await fetch(`${BFF_BASE}${path.startsWith("/") ? path : `/${path}`}`, {
    ...init,
    headers,
    credentials: "same-origin",
  });
  if (res.status === 401) sessionExpired();
  return res;
}

/** Llamada sin sesión (recuperar contraseña, activar cuenta). Lanza NestApiError si falla. */
export async function nestPublicFetch<T = unknown>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new NestApiError(json.error || `Error API ${res.status}`, res.status);
  return (json.data !== undefined ? json.data : json) as T;
}

type NestOptions = RequestInit & { formData?: FormData };

export async function nestFetch<T = unknown>(
  path: string,
  options: NestOptions = {},
): Promise<T> {
  const headers = new Headers(options.headers || {});

  let body = options.body;
  if (options.formData) {
    body = options.formData;
  }
  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await authorizedFetch(path, { ...options, headers, body });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new NestApiError(err.error || `Error API ${res.status}`, res.status);
  }

  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = await res.json();
    return (json.data !== undefined ? json.data : json) as T;
  }
  return res as unknown as T;
}

function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  // Revocar en el acto puede cortar la descarga en algunos navegadores
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function nestDownloadBlob(documentId: string, fileName: string) {
  const res = await authorizedFetch(`/documents/${documentId}/download`);
  if (!res.ok) throw new NestApiError("No se pudo descargar", res.status);
  saveBlob(await res.blob(), fileName);
}

/** Descarga un archivo que genera la API (exportaciones) y lo guarda con ese nombre. */
export async function nestDownloadFile(path: string, fileName: string) {
  const res = await authorizedFetch(path);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new NestApiError(err.error || `Error API ${res.status}`, res.status);
  }
  saveBlob(await res.blob(), fileName);
}

export { API_BASE as NEST_API_BASE };
