/**
 * Indicadores del piloto (propuesta, sección 8): si el núcleo de Bogados se usa y funciona.
 * Funciones puras: la página trae los datos con el alcance de cada rol y aquí solo se cuentan.
 */

export type TermTask = { id: string; dueAt: Date; done: boolean };

export type TermCompliance = {
  /** Cumplidos el día del vencimiento o antes */
  onTime: number;
  /** Cumplidos después del vencimiento */
  late: number;
  /** Vencidos sin cumplir */
  missed: number;
  /** Aún en plazo */
  pending: number;
  /** onTime / (onTime + late + missed); null si todavía no venció ninguno */
  rate: number | null;
};

/**
 * Términos procesales cumplidos a tiempo. `completedAt`: primera vez que se marcó hecha cada tarea
 * (evento TASK_COMPLETED). Una tarea hecha sin ese registro (datos antiguos) no se cuenta: no se sabe cuándo.
 */
export function termCompliance(tasks: TermTask[], completedAt: Map<string, Date>, now: Date): TermCompliance {
  const r = { onTime: 0, late: 0, missed: 0, pending: 0 };
  for (const t of tasks) {
    if (t.done) {
      const at = completedAt.get(t.id);
      if (!at) continue;
      if (at.getTime() <= t.dueAt.getTime()) r.onTime++;
      else r.late++;
    } else if (t.dueAt.getTime() < now.getTime()) {
      r.missed++;
    } else {
      r.pending++;
    }
  }
  const closed = r.onTime + r.late + r.missed;
  return { ...r, rate: closed > 0 ? r.onTime / closed : null };
}

/** Primera fecha de cada tarea completada, a partir de sus eventos TASK_COMPLETED. */
export function firstCompletions(events: { createdAt: Date; meta: unknown }[]): Map<string, Date> {
  const map = new Map<string, Date>();
  for (const e of events) {
    const taskId = (e.meta as { taskId?: unknown } | null)?.taskId;
    if (typeof taskId !== "string") continue;
    const prev = map.get(taskId);
    if (!prev || e.createdAt < prev) map.set(taskId, e.createdAt);
  }
  return map;
}

/** «92 %», o «—» si no hay datos. */
export function formatRate(rate: number | null): string {
  return rate === null ? "—" : `${Math.round(rate * 100)} %`;
}

/** Avisos por proceso, con un decimal («1,5»); «—» sin procesos vigilados. */
export function perProcess(total: number, processes: number): string {
  if (processes === 0) return "—";
  return (total / processes).toLocaleString("es-EC", { maximumFractionDigits: 1 });
}
