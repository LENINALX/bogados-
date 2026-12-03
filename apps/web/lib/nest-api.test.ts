import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next-auth/react", () => ({ getSession: vi.fn(), signOut: vi.fn() }));

import { getSession, signOut } from "next-auth/react";

const fetchMock = vi.fn();

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** nest-api guarda en memoria si ya está cerrando la sesión: módulo nuevo por test. */
async function load() {
  vi.resetModules();
  return import("./nest-api");
}

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("nestFetch", () => {
  it("va por la pasarela del servidor, sin token en el navegador, y desenvuelve `data`", async () => {
    const { nestFetch } = await load();
    fetchMock.mockResolvedValue(json(200, { success: true, data: { id: "c1" } }));

    await expect(nestFetch("/cases/c1")).resolves.toEqual({ id: "c1" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/nest/cases/c1");
    const headers = init.headers as Headers;
    expect(headers.get("Authorization")).toBeNull();
    expect(headers.get("x-bogados-bff")).toBe("1");
    expect(getSession).not.toHaveBeenCalled();
  });

  it("401 → cierra la sesión una sola vez aunque fallen varias peticiones", async () => {
    const { nestFetch, NestApiError } = await load();
    fetchMock.mockImplementation(async () => json(401, { error: "Token inválido" }));

    const results = await Promise.allSettled([nestFetch("/a"), nestFetch("/b")]);
    for (const r of results) {
      expect(r.status).toBe("rejected");
      expect((r as PromiseRejectedResult).reason).toBeInstanceOf(NestApiError);
      expect((r as PromiseRejectedResult).reason.status).toBe(401);
    }
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/login?error=expired" });
  });

  it("otros errores → NestApiError con el mensaje de la API, sin cerrar sesión", async () => {
    const { nestFetch } = await load();
    fetchMock.mockResolvedValue(json(400, { error: "Tipo de archivo no permitido" }));

    await expect(nestFetch("/cases/c1/documents")).rejects.toMatchObject({
      message: "Tipo de archivo no permitido",
      status: 400,
    });
    expect(signOut).not.toHaveBeenCalled();
  });
});

describe("nestPublicFetch", () => {
  it("va directo a la API pública, sin pasarela ni sesión", async () => {
    const { nestPublicFetch } = await load();
    fetchMock.mockResolvedValue(json(200, { data: { ok: true } }));

    await expect(nestPublicFetch("/auth/forgot-password", { email: "a@b.co" })).resolves.toEqual({ ok: true });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/^https?:\/\/.+\/auth\/forgot-password$/);
    expect(init.method).toBe("POST");
    expect(JSON.stringify(init.headers ?? {})).not.toContain("Authorization");
    expect(getSession).not.toHaveBeenCalled();
  });
});
