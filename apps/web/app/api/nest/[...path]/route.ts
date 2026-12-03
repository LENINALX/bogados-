import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { getToken } from "next-auth/jwt";
import { authOptions } from "@/lib/auth";
import { BFF_HEADER, nestApiUrl, safePathSegments } from "@/lib/nest-proxy";

/**
 * Pasarela hacia la API Nest (BFF). El navegador ya no recibe el JWT de la API: llama aquí con la
 * cookie de sesión y este servidor añade el token, que solo vive dentro de la cookie cifrada.
 * Así un XSS no puede llevarse el token para usarlo desde otro sitio.
 */
export const dynamic = "force-dynamic";

/** Cabeceras de la respuesta de la API que interesan al navegador (descargas incluidas). */
const PASS_RESPONSE_HEADERS = ["content-type", "content-disposition", "content-length", "retry-after"];

function failure(status: number, error: string) {
  return NextResponse.json({ success: false, statusCode: status, error }, { status, headers: { "Cache-Control": "no-store" } });
}

async function proxy(req: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  // Solo la propia web: otra página no puede poner esta cabecera sin un preflight CORS que no se
  // concede, así que la cookie de sesión no sirve para lanzar peticiones desde otro sitio (CSRF).
  if (req.headers.get(BFF_HEADER) !== "1") return failure(403, "Petición no permitida");

  const segments = safePathSegments((await context.params).path);
  if (!segments) return failure(404, "Ruta no encontrada");

  // getServerSession pasa por el callback jwt: usuario activo, rol, contraseña cambiada y token revocado
  const session = await getServerSession(authOptions);
  if (!session || session.error) return failure(401, "Tu sesión ha caducado. Vuelve a iniciar sesión.");
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.accessToken) return failure(401, "Tu sesión ha caducado. Vuelve a iniciar sesión.");

  const headers = new Headers({ Authorization: `Bearer ${token.accessToken}`, Accept: req.headers.get("accept") ?? "*/*" });
  const contentType = req.headers.get("content-type");
  if (contentType) headers.set("Content-Type", contentType);
  // Navegador (e IP, solo con un proxy de confianza delante) reales para el registro de la API
  const userAgent = req.headers.get("user-agent");
  if (userAgent) headers.set("x-client-user-agent", userAgent);
  const forwarded =
    process.env.TRUSTED_PROXY === "true" ? req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() : undefined;
  if (forwarded) headers.set("x-client-ip", forwarded);
  if (process.env.CLIENT_FORWARD_SECRET) headers.set("x-client-forward-secret", process.env.CLIENT_FORWARD_SECRET);

  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  let upstream: Response;
  try {
    upstream = await fetch(nestApiUrl(segments, req.nextUrl.search), {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      cache: "no-store",
      redirect: "manual",
    });
  } catch {
    return failure(502, "No se pudo conectar con el servidor. Inténtalo de nuevo en unos segundos.");
  }

  const out = new Headers({ "Cache-Control": "no-store" });
  for (const name of PASS_RESPONSE_HEADERS) {
    const value = upstream.headers.get(name);
    if (value) out.set(name, value);
  }
  return new Response(upstream.body, { status: upstream.status, headers: out });
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
