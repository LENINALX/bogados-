import { describe, expect, it } from "vitest";
import { appointmentEvents, holidayMap, taskEvents } from "./calendar-events";

const TZ = "America/Guayaquil";
const NOW = new Date("2026-12-07T15:00:00Z").getTime();
const kase = { id: "c1", title: "Pérez c. Gómez" };

describe("taskEvents", () => {
  it("pone el plazo en su día de la firma, no en el de UTC", () => {
    // 23:30 en Guayaquil del día 9 = 04:30 UTC del día 10
    const [e] = taskEvents(
      [{ id: "t1", title: "Contestar demanda", dueAt: new Date("2026-12-10T04:30:00Z"), done: false, case: kase }],
      TZ,
      NOW,
    );
    expect(e.day).toBe("2026-12-09");
    expect(e.time).toBe("23:30");
    expect(e.tone).toBe("amber"); // vence en menos de 3 días
    expect(e.href).toBe("/casos/c1");
  });

  it("colorea según el estado del vencimiento", () => {
    const tones = taskEvents(
      [
        { id: "a", title: "Vencida", dueAt: new Date("2026-12-01T17:00:00Z"), done: false, case: kase },
        { id: "b", title: "Lejana", dueAt: new Date("2026-12-28T17:00:00Z"), done: false, case: kase },
        { id: "c", title: "Hecha", dueAt: new Date("2026-12-01T17:00:00Z"), done: true, case: kase },
      ],
      TZ,
      NOW,
    ).map((e) => [e.tone, e.struck]);
    expect(tones).toEqual([
      ["red", false],
      ["brand", false],
      ["slate", true],
    ]);
  });

  it("muestra el asignado cuando se ve toda la firma", () => {
    const [e] = taskEvents(
      [{ id: "t", title: "x", dueAt: new Date(NOW), done: false, case: kase, assignee: null }],
      TZ,
      NOW,
      { showAssignee: true },
    );
    expect(e.detail).toBe("Pérez c. Gómez · Sin asignar");
  });
});

describe("appointmentEvents", () => {
  it("cita con caso enlaza al caso; cancelada va tachada", () => {
    const [withCase, cancelled] = appointmentEvents(
      [
        {
          id: "a1",
          startsAt: new Date("2026-12-14T14:00:00Z"),
          status: "confirmada" as const,
          client: { name: "Ana" },
          lawyer: { name: "Luis" },
          case: kase,
        },
        {
          id: "a2",
          startsAt: new Date("2026-12-14T16:00:00Z"),
          status: "cancelada" as const,
          client: { name: "Bea" },
          lawyer: { name: "Luis" },
          case: null,
        },
      ],
      TZ,
      { showLawyer: true },
    );
    expect(withCase).toMatchObject({ day: "2026-12-14", time: "09:00", tone: "emerald", href: "/casos/c1" });
    expect(withCase.detail).toBe("Pérez c. Gómez · con Luis · Confirmada");
    expect(cancelled).toMatchObject({ struck: true, tone: "slate", href: undefined });
  });
});

describe("holidayMap", () => {
  it("usa la fecha DATE tal cual", () => {
    expect(holidayMap([{ date: new Date("2026-12-25T00:00:00Z"), name: "Navidad" }])).toEqual({
      "2026-12-25": "Navidad",
    });
  });
});
