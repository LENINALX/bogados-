import { describe, expect, it } from "vitest";
import { nestApiUrl, safePathSegments } from "./nest-proxy";

describe("safePathSegments", () => {
  it("acepta rutas normales de la API", () => {
    expect(safePathSegments(["cases", "c1", "documents"])).toEqual(["cases", "c1", "documents"]);
  });

  it("rechaza lo que intenta salir de /api/v1", () => {
    expect(safePathSegments(undefined)).toBeNull();
    expect(safePathSegments([])).toBeNull();
    expect(safePathSegments(["..", "health"])).toBeNull();
    expect(safePathSegments(["cases", "."])).toBeNull();
    expect(safePathSegments(["a/b"])).toBeNull();
    expect(safePathSegments(["a\\b"])).toBeNull();
    expect(safePathSegments(["cases", ""])).toBeNull();
  });
});

describe("nestApiUrl", () => {
  it("codifica cada segmento y conserva la query", () => {
    expect(nestApiUrl(["search"], "?q=caso%20uno", "http://api/api/v1")).toBe("http://api/api/v1/search?q=caso%20uno");
    expect(nestApiUrl(["documents", "a b"], "", "http://api/api/v1")).toBe("http://api/api/v1/documents/a%20b");
  });
});
