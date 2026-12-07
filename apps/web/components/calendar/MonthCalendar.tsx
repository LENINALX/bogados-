import Link from "next/link";
import { CalendarDays, ChevronLeft, ChevronRight, UserRound } from "lucide-react";
import { type YearMonth, dayLabel, monthLabel, monthWeeks } from "@/lib/calendar";
import { BADGE_TONE, type Tone } from "@/components/staff/primitives";
import { EmptyState } from "@/components/ui";

/** Un elemento del calendario: una cita o el vencimiento de un plazo. */
export type CalendarEvent = {
  id: string;
  /** Día en la hora de la firma, «AAAA-MM-DD» */
  day: string;
  /** «09:00» en la hora de la firma */
  time: string;
  title: string;
  /** Texto secundario: caso, cliente, abogado… */
  detail?: string;
  kind: "cita" | "plazo";
  tone: Tone;
  /** Tachado: plazo hecho o cita cancelada */
  struck?: boolean;
  href?: string;
};

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const WEEKDAYS_LONG = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];

const KIND_LABEL: Record<CalendarEvent["kind"], string> = { cita: "Cita", plazo: "Plazo" };

/** Color intenso de cada tono: franja de los elementos y puntos de la leyenda. */
const TONE_SOLID: Record<Tone, { border: string; dot: string }> = {
  brand: { border: "border-l-brand-600", dot: "bg-brand-600" },
  emerald: { border: "border-l-emerald-600", dot: "bg-emerald-600" },
  amber: { border: "border-l-amber-500", dot: "bg-amber-500" },
  red: { border: "border-l-red-600", dot: "bg-red-600" },
  sky: { border: "border-l-sky-600", dot: "bg-sky-600" },
  slate: { border: "border-l-slate-400", dot: "bg-slate-400" },
};

export type CalendarLegendItem = { tone: Tone; label: string };

/**
 * Calendario mensual de lunes a domingo, pintado en el servidor. En escritorio es una cuadrícula;
 * en móvil, una lista de los días con algo. Los feriados de la firma se marcan: no cuentan para
 * los términos en días hábiles.
 */
export function MonthCalendar({
  month,
  today,
  events,
  holidays,
  prevHref,
  nextHref,
  todayHref,
  legend,
  emptyHint,
}: {
  month: YearMonth;
  /** Hoy en la hora de la firma, «AAAA-MM-DD» */
  today: string;
  events: CalendarEvent[];
  /** Feriados visibles: día «AAAA-MM-DD» → nombre */
  holidays: Record<string, string>;
  prevHref: string;
  nextHref: string;
  todayHref: string;
  legend: CalendarLegendItem[];
  emptyHint: string;
}) {
  const weeks = monthWeeks(month);
  const monthPrefix = `${month.year}-${String(month.month).padStart(2, "0")}`;
  const title = monthLabel(month);

  const byDay = new Map<string, CalendarEvent[]>();
  for (const e of [...events].sort((a, b) => a.time.localeCompare(b.time))) {
    const list = byDay.get(e.day);
    if (list) list.push(e);
    else byDay.set(e.day, [e]);
  }

  const inMonth = (day: string) => day.startsWith(monthPrefix);
  const listDays = weeks.flat().filter((d) => inMonth(d) && (byDay.has(d) || holidays[d]));
  const monthHasEvents = listDays.some((d) => byDay.has(d));
  const hasCitas = events.some((e) => e.kind === "cita");

  return (
    <section aria-labelledby="calendar-title" className="card overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-900/[0.08] px-4 py-3 sm:px-5">
        <h2 id="calendar-title" className="font-display text-[1.25rem] font-medium tracking-[-0.015em] text-slate-900">
          {title}
        </h2>
        <nav aria-label="Cambiar de mes" className="flex items-center gap-1">
          <Link href={todayHref} className="btn-secondary h-8 px-3 text-[13px]">
            Hoy
          </Link>
          <Link href={prevHref} className="btn-ghost h-8 w-8 p-0" aria-label="Mes anterior">
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Link>
          <Link href={nextHref} className="btn-ghost h-8 w-8 p-0" aria-label="Mes siguiente">
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        </nav>
      </header>

      {/* Escritorio: cuadrícula */}
      <div className="hidden md:block">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">{title}</caption>
          <thead>
            <tr className="border-b border-slate-900/[0.08] bg-slate-900/[0.015]">
              {WEEKDAYS.map((d, i) => (
                <th
                  key={d}
                  scope="col"
                  abbr={WEEKDAYS_LONG[i]}
                  className="px-2 py-2 text-[11px] font-medium uppercase tracking-[0.06em] text-slate-500"
                >
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={week[0]} className="border-b border-slate-900/[0.06] last:border-b-0">
                {week.map((day, i) => {
                  const dayEvents = byDay.get(day) ?? [];
                  const holiday = holidays[day];
                  const isToday = day === today;
                  const outside = !inMonth(day);
                  const weekend = i >= 5;
                  return (
                    <td
                      key={day}
                      aria-current={isToday ? "date" : undefined}
                      className={`h-28 border-l border-slate-900/[0.06] p-1.5 align-top first:border-l-0 ${
                        holiday ? "bg-amber-50/60" : weekend ? "bg-slate-900/[0.02]" : ""
                      }`}
                    >
                      <div className="mb-1 flex items-start justify-between gap-1">
                        <time
                          dateTime={day}
                          className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1 text-xs tabular-nums ${
                            isToday
                              ? "bg-brand-600 font-semibold text-white"
                              : outside
                                ? "text-slate-400"
                                : "font-medium text-slate-700"
                          }`}
                        >
                          <span className="sr-only">{dayLabel(day)}</span>
                          <span aria-hidden>{Number(day.slice(8))}</span>
                        </time>
                        {holiday && (
                          <span className="truncate pt-1 text-[10px] font-medium text-amber-800" title={`Feriado: ${holiday}`}>
                            {holiday}
                          </span>
                        )}
                      </div>
                      {dayEvents.length > 0 && (
                        <ul className={`space-y-0.5 ${outside ? "opacity-60" : ""}`}>
                          {dayEvents.map((e) => (
                            <li key={`${e.kind}-${e.id}`}>
                              <EventPill event={e} />
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Móvil: lista de los días con algo */}
      <div className="md:hidden">
        {listDays.length === 0 ? (
          <EmptyState icon={CalendarDays} title="Nada este mes" hint={emptyHint} />
        ) : (
          <ol className="divide-y divide-slate-900/[0.06]">
            {listDays.map((day) => (
              <li key={day} className="px-4 py-3" aria-current={day === today ? "date" : undefined}>
                <div className="mb-1.5 flex flex-wrap items-center gap-2 text-[13px] font-medium text-slate-900">
                  <time dateTime={day}>{dayLabel(day)}</time>
                  {day === today && (
                    <span className={`rounded-md px-1.5 text-[11px] ${BADGE_TONE.brand}`}>Hoy</span>
                  )}
                  {holidays[day] && (
                    <span className={`rounded-md px-1.5 text-[11px] ${BADGE_TONE.amber}`}>Feriado: {holidays[day]}</span>
                  )}
                </div>
                <ul className="space-y-1">
                  {(byDay.get(day) ?? []).map((e) => (
                    <li key={`${e.kind}-${e.id}`}>
                      <EventPill event={e} roomy />
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        )}
      </div>

      <footer className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-900/[0.08] px-4 py-2.5 text-xs text-slate-600 sm:px-5">
        {legend.map((l) => (
          <span key={l.label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={`h-2.5 w-2.5 rounded-full ${TONE_SOLID[l.tone].dot}`} />
            {l.label}
          </span>
        ))}
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-sm bg-amber-50 ring-1 ring-amber-300" />
          Feriado
        </span>
        {hasCitas && (
          <span className="inline-flex items-center gap-1.5">
            <UserRound className="h-3 w-3" aria-hidden />
            Cita con cliente
          </span>
        )}
        {!monthHasEvents && <span className="hidden text-slate-500 md:inline">· {emptyHint}</span>}
      </footer>
    </section>
  );
}

function EventPill({ event: e, roomy = false }: { event: CalendarEvent; roomy?: boolean }) {
  const label = `${KIND_LABEL[e.kind]} ${e.time}: ${e.title}${e.detail ? ` · ${e.detail}` : ""}`;
  const body = (
    <>
      {e.kind === "cita" && <UserRound className="mr-0.5 inline h-3 w-3 -translate-y-px" aria-hidden />}
      <span className="tabular-nums opacity-80">{e.time}</span>{" "}
      <span className={e.struck ? "line-through" : ""}>{e.title}</span>
      {roomy && e.detail && <span className="block truncate font-normal opacity-80">{e.detail}</span>}
    </>
  );
  const cls = `block rounded-[5px] border-l-[3px] py-0.5 pl-1 pr-1.5 font-medium ${
    roomy ? "text-[13px] leading-5" : "truncate text-[11px] leading-4"
  } ${BADGE_TONE[e.tone]} ${TONE_SOLID[e.tone].border} ${e.struck ? "opacity-60" : ""}`;

  return e.href ? (
    <Link
      href={e.href}
      title={label}
      aria-label={label}
      className={`${cls} transition-[filter] duration-150 hover:brightness-95`}
    >
      {body}
    </Link>
  ) : (
    <span title={label} className={cls}>
      <span className="sr-only">{label}</span>
      <span aria-hidden>{body}</span>
    </span>
  );
}
