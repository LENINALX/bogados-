import { describe, expect, it } from "vitest";
import { firstCompletions, formatRate, perProcess, termCompliance } from "./pilot-metrics";

const d = (iso: string) => new Date(iso);
const now = d("2026-12-04T12:00:00Z");

describe("termCompliance", () => {
  it("clasifica a tiempo, tarde, vencidos y en plazo", () => {
    const tasks = [
      { id: "a", dueAt: d("2026-12-01T04:59:00Z"), done: true },
      { id: "b", dueAt: d("2026-12-01T04:59:00Z"), done: true },
      { id: "c", dueAt: d("2026-12-02T04:59:00Z"), done: false },
      { id: "e", dueAt: d("2026-12-10T04:59:00Z"), done: false },
    ];
    const done = new Map([
      ["a", d("2026-11-30T20:00:00Z")],
      ["b", d("2026-12-01T15:00:00Z")],
    ]);
    const r = termCompliance(tasks, done, now);
    expect(r).toMatchObject({ onTime: 1, late: 1, missed: 1, pending: 1 });
    expect(r.rate).toBeCloseTo(1 / 3);
  });

  it("sin términos vencidos no hay porcentaje; una tarea hecha sin registro no cuenta", () => {
    const r = termCompliance([{ id: "x", dueAt: d("2026-11-01T00:00:00Z"), done: true }], new Map(), now);
    expect(r.rate).toBeNull();
    expect(r.onTime + r.late).toBe(0);
  });
});

describe("firstCompletions", () => {
  it("se queda con la primera vez que se completó (si se desmarcó y volvió a marcar)", () => {
    const map = firstCompletions([
      { createdAt: d("2026-12-03T10:00:00Z"), meta: { taskId: "a" } },
      { createdAt: d("2026-12-01T10:00:00Z"), meta: { taskId: "a" } },
      { createdAt: d("2026-12-02T10:00:00Z"), meta: null },
    ]);
    expect(map.get("a")).toEqual(d("2026-12-01T10:00:00Z"));
    expect(map.size).toBe(1);
  });
});

describe("formato", () => {
  it("porcentaje y avisos por proceso", () => {
    expect(formatRate(null)).toBe("—");
    expect(formatRate(0.925)).toBe("93 %");
    expect(perProcess(3, 0)).toBe("—");
    expect(perProcess(3, 2)).toBe("1,5");
  });
});
