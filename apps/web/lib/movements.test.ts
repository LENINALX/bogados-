import { describe, expect, it } from "vitest";
import { parseSpanishNumber, suggestKind, suggestTermDays } from "./movements";

describe("parseSpanishNumber", () => {
  it("lee cifras y números en letras", () => {
    expect(parseSpanishNumber("3")).toBe(3);
    expect(parseSpanishNumber("tres")).toBe(3);
    expect(parseSpanishNumber("Dieciséis")).toBe(16);
    expect(parseSpanishNumber("treinta y uno")).toBe(31);
    expect(parseSpanishNumber("veintidós")).toBe(22);
  });
  it("devuelve null si no es un número", () => {
    expect(parseSpanishNumber("legal")).toBeNull();
    expect(parseSpanishNumber("treinta y diez")).toBeNull();
  });
});

describe("suggestTermDays", () => {
  it("encuentra el término en una providencia típica", () => {
    expect(
      suggestTermDays("Agréguese al proceso... se concede a la parte actora el término de tres (3) días para que complete la demanda."),
    ).toBe(3);
  });
  it("la cifra entre paréntesis manda sobre las letras", () => {
    expect(suggestTermDays("en el término de cinco (10) días")).toBe(10);
  });
  it("admite plazo, dentro de y números en letras compuestos", () => {
    expect(suggestTermDays("conteste dentro de quince días")).toBe(15);
    expect(suggestTermDays("en el plazo de treinta y un días")).toBe(31);
    expect(suggestTermDays("en el TÉRMINO LEGAL DE 10 DÍAS")).toBe(10);
  });
  it("no convierte horas ni textos sin término", () => {
    expect(suggestTermDays("en el término de cuarenta y ocho horas")).toBeNull();
    expect(suggestTermDays("Téngase en cuenta el casillero judicial señalado.")).toBeNull();
  });
});

describe("suggestKind", () => {
  it("reconoce el tipo por el encabezado", () => {
    expect(suggestKind("SENTENCIA. Quito, 12 de noviembre de 2026")).toBe("sentencia");
    expect(suggestKind("AUTO INTERLOCUTORIO: Vistos...")).toBe("auto");
    expect(suggestKind("Razón: Siento por tal que...")).toBe("razon");
    expect(suggestKind("PROVIDENCIA GENERAL. Agréguese...")).toBe("providencia");
    expect(suggestKind("Agréguese al proceso el escrito presentado")).toBeNull();
  });
});
