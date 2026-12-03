import { describe, expect, it } from "vitest";
import { caseHref, clientHref, documentHref, formatBytes, type SearchClient } from "./global-search";

const client = (over: Partial<SearchClient> = {}): SearchClient => ({
  id: "u1",
  name: "Ana",
  email: "ana@example.com",
  active: true,
  caseCount: 1,
  latestCase: { id: "c1", title: "Divorcio" },
  ...over,
});

describe("global-search: enlaces por rol", () => {
  it("el cliente va siempre al portal", () => {
    expect(caseHref("CLIENTE", "c1")).toBe("/portal/casos/c1");
    expect(documentHref("CLIENTE", "c1")).toBe("/portal/casos/c1#documentos");
    expect(clientHref("CLIENTE", client())).toBe("/portal");
    expect(clientHref("CLIENTE", client({ caseCount: 3 }))).not.toMatch(/^\/(casos|admin|dashboard)/);
  });

  it("el despacho usa sus rutas", () => {
    expect(caseHref("ABOGADO", "c1")).toBe("/casos/c1");
    expect(documentHref("ADMIN", "c1")).toBe("/casos/c1#documentos");
    expect(clientHref("ABOGADO", client({ caseCount: 2 }))).toBe("/casos/c1");
    expect(clientHref("ADMIN", client({ caseCount: 2 }))).toBe("/admin/usuarios?role=CLIENTE&q=ana%40example.com");
    expect(clientHref("ABOGADO", client({ caseCount: 0, latestCase: null }))).toBe("/dashboard");
  });

  it("formatBytes", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(2048)).toBe("2 KB");
    expect(formatBytes(1.5 * 1024 * 1024)).toBe("1,5 MB");
  });
});
