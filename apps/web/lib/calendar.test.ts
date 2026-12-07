import { describe, expect, it } from "vitest";
import {
  addDays,
  dayLabel,
  formatMonthParam,
  monthLabel,
  monthWeeks,
  parseMonth,
  shiftMonth,
  visibleRange,
  weekdayMon,
} from "./calendar";

const TZ = "America/Guayaquil";

describe("parseMonth", () => {
  it("lee «AAAA-MM» de la URL", () => {
    expect(parseMonth("2026-02", TZ)).toEqual({ year: 2026, month: 2 });
  });

  it("usa el mes actual de la firma si falta o no es válido", () => {
    // 1 de enero a las 03:00 UTC sigue siendo 31 de diciembre en Guayaquil (UTC-5)
    const now = new Date("2027-01-01T03:00:00Z");
    expect(parseMonth(undefined, TZ, now)).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("2026-13", TZ, now)).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("hola", TZ, now)).toEqual({ year: 2026, month: 12 });
    expect(parseMonth("1800-01", TZ, now)).toEqual({ year: 2026, month: 12 });
  });
});

describe("shiftMonth / formatMonthParam", () => {
  it("cruza el cambio de año en los dos sentidos", () => {
    expect(shiftMonth({ year: 2026, month: 12 }, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth({ year: 2026, month: 1 }, -1)).toEqual({ year: 2025, month: 12 });
    expect(formatMonthParam({ year: 2027, month: 3 })).toBe("2027-03");
  });
});

describe("monthWeeks", () => {
  it("empieza en lunes y termina en domingo", () => {
    // Diciembre de 2026: el 1 es martes, el 31 jueves
    const weeks = monthWeeks({ year: 2026, month: 12 });
    expect(weeks[0][0]).toBe("2026-11-30");
    expect(weeks[weeks.length - 1][6]).toBe("2027-01-03");
    expect(weeks).toHaveLength(5);
    for (const w of weeks) expect(w).toHaveLength(7);
  });

  it("un febrero que empieza en lunes cabe en cuatro semanas", () => {
    const weeks = monthWeeks({ year: 2027, month: 2 });
    expect(weeks[0][0]).toBe("2027-02-01");
    expect(weeks).toHaveLength(4);
  });

  it("año bisiesto", () => {
    const days = monthWeeks({ year: 2028, month: 2 }).flat();
    expect(days).toContain("2028-02-29");
  });
});

describe("visibleRange", () => {
  it("cubre la cuadrícula en la hora de la firma", () => {
    const { from, to, dateFrom, dateTo } = visibleRange({ year: 2026, month: 12 }, TZ);
    expect(from.toISOString()).toBe("2026-11-30T05:00:00.000Z");
    expect(to.toISOString()).toBe("2027-01-04T05:00:00.000Z");
    expect(dateFrom.toISOString()).toBe("2026-11-30T00:00:00.000Z");
    expect(dateTo.toISOString()).toBe("2027-01-04T00:00:00.000Z");
  });
});

describe("utilidades de día", () => {
  it("addDays y weekdayMon", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(weekdayMon("2026-12-07")).toBe(0); // lunes
    expect(weekdayMon("2026-12-13")).toBe(6); // domingo
  });

  it("etiquetas en español", () => {
    expect(dayLabel("2026-12-14")).toBe("Lunes, 14 de diciembre");
    expect(monthLabel({ year: 2026, month: 12 })).toBe("Diciembre de 2026");
  });
});
