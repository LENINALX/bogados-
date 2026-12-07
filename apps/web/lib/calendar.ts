import { dayKey, zonedLocalToIso } from "./appointments";

/**
 * Cálculos del calendario mensual (Agenda y Tareas). Todo se razona en días «AAAA-MM-DD» de la
 * firma: la cuadrícula no depende del huso del servidor ni del navegador.
 */

export type YearMonth = { year: number; month: number }; // month: 1-12

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Mes pedido en la URL («2026-12»), o el mes actual de la firma si falta o no es válido. */
export function parseMonth(param: string | undefined, timeZone: string, now = new Date()): YearMonth {
  const m = param ? MONTH_RE.exec(param) : null;
  if (m) {
    const year = Number(m[1]);
    if (year >= 2000 && year <= 2100) return { year, month: Number(m[2]) };
  }
  const [y, mo] = dayKey(now.toISOString(), timeZone).split("-").map(Number);
  return { year: y, month: mo };
}

export function formatMonthParam({ year, month }: YearMonth): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function shiftMonth({ year, month }: YearMonth, delta: number): YearMonth {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** «Diciembre de 2026» */
export function monthLabel({ year, month }: YearMonth): string {
  const s = new Intl.DateTimeFormat("es-EC", { timeZone: "UTC", month: "long", year: "numeric" }).format(
    new Date(Date.UTC(year, month - 1, 1, 12)),
  );
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function ymdFromUtc(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

function utcFromYmd(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function addDays(ymd: string, days: number): string {
  return ymdFromUtc(utcFromYmd(ymd) + days * 86_400_000);
}

/** 0 = lunes … 6 = domingo */
export function weekdayMon(ymd: string): number {
  return (new Date(utcFromYmd(ymd)).getUTCDay() + 6) % 7;
}

/**
 * Semanas visibles del mes, de lunes a domingo. Incluye los días del mes anterior y del siguiente
 * que completan la primera y la última semana.
 */
export function monthWeeks({ year, month }: YearMonth): string[][] {
  const first = `${year}-${String(month).padStart(2, "0")}-01`;
  const start = addDays(first, -weekdayMon(first));
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const last = `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;
  const end = addDays(last, 6 - weekdayMon(last));

  const weeks: string[][] = [];
  for (let day = start; day <= end; ) {
    const week: string[] = [];
    for (let i = 0; i < 7; i++) {
      week.push(day);
      day = addDays(day, 1);
    }
    weeks.push(week);
  }
  return weeks;
}

/**
 * Intervalo [from, to) en UTC que cubre toda la cuadrícula visible, medido en la hora de la firma:
 * un plazo que vence a las 23:30 de Guayaquil cae en su día aunque en UTC ya sea el siguiente.
 */
export function visibleRange(
  ym: YearMonth,
  timeZone: string,
): { from: Date; to: Date; dateFrom: Date; dateTo: Date } {
  const weeks = monthWeeks(ym);
  const firstDay = weeks[0][0];
  const afterLast = addDays(weeks[weeks.length - 1][6], 1);
  return {
    from: new Date(zonedLocalToIso(`${firstDay}T00:00`, timeZone)!),
    to: new Date(zonedLocalToIso(`${afterLast}T00:00`, timeZone)!),
    // Para columnas DATE (feriados): se guardan a medianoche UTC
    dateFrom: new Date(`${firstDay}T00:00:00Z`),
    dateTo: new Date(`${afterLast}T00:00:00Z`),
  };
}

/** «Lunes, 14 de diciembre» para un día «AAAA-MM-DD». */
export function dayLabel(ymd: string): string {
  const s = new Intl.DateTimeFormat("es-EC", {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date(utcFromYmd(ymd) + 12 * 3_600_000));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
