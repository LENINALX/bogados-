import { describe, expect, it } from "vitest";
import { dayKey, formatDay, formatShortDay, formatTime, groupByDay, zonedLocalToIso } from "./appointments";

const GYE = "America/Guayaquil";

describe("formato de citas en la zona de la firma", () => {
  it("14:00 UTC son las 09:00 en Guayaquil", () => {
    expect(formatTime("2026-10-05T14:00:00Z", GYE)).toBe("09:00");
  });

  it("las 03:00 UTC aún son el día anterior en Guayaquil", () => {
    expect(dayKey("2026-10-06T03:00:00Z", GYE)).toBe("2026-10-05");
  });

  it("formatDay en español y con mayúscula inicial", () => {
    expect(formatDay("2026-10-05T14:00:00Z", GYE)).toBe("Lunes, 5 de octubre");
  });

  it("groupByDay agrupa por día local respetando el orden", () => {
    const items = [
      { id: "a", startsAt: "2026-10-05T14:00:00Z" },
      { id: "b", startsAt: "2026-10-06T02:00:00Z" }, // 21:00 del lunes en Guayaquil
      { id: "c", startsAt: "2026-10-06T14:00:00Z" },
    ];
    const groups = groupByDay(items, GYE);
    expect(groups.map((g) => [g.day, g.items.map((i) => i.id)])).toEqual([
      ["2026-10-05", ["a", "b"]],
      ["2026-10-06", ["c"]],
    ]);
  });
});

describe("formatShortDay", () => {
  it("fecha corta en la zona de la firma, sin puntos ni comas", () => {
    // 23 oct 2026, 02:00 UTC = jueves 22 en Guayaquil
    expect(formatShortDay("2026-10-23T02:00:00Z", "America/Guayaquil")).toBe("jue 22 oct");
    expect(formatShortDay("2026-10-23T15:00:00Z", "America/Guayaquil")).toBe("vie 23 oct");
  });
});

describe("zonedLocalToIso", () => {
  it("lee la hora del formulario en la zona de la firma, no en la del navegador", () => {
    expect(zonedLocalToIso("2026-12-04T09:30", "America/Guayaquil")).toBe("2026-12-04T14:30:00.000Z");
    expect(zonedLocalToIso("2026-07-01T09:00", "Europe/Madrid")).toBe("2026-07-01T07:00:00.000Z");
    expect(zonedLocalToIso("2026-01-15T09:00", "Europe/Madrid")).toBe("2026-01-15T08:00:00.000Z");
  });

  it("texto no válido → null", () => {
    expect(zonedLocalToIso("", "America/Guayaquil")).toBeNull();
    expect(zonedLocalToIso("mañana", "America/Guayaquil")).toBeNull();
  });
});
