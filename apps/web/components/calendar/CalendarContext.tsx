"use client";

import { type ReactNode, createContext, useContext, useEffect, useState } from "react";
import { CalendarOff, Clock, Plus, UserRound } from "lucide-react";
import type { CalendarEvent } from "@/lib/calendar-types";
import { addDays, dayLabel } from "@/lib/calendar";
import { type SlotsResponse, dayKey, formatTime } from "@/lib/appointments";
import { nestFetch } from "@/lib/nest-api";
import { BADGE_TONE } from "@/components/staff/primitives";
import { Drawer } from "./Drawer";
import { EventDetail } from "./EventDetail";

type Ctx = {
  timeZone: string;
  /** Hoy en la hora de la firma: no se crea nada en días pasados */
  today: string;
  openEvent: (e: CalendarEvent) => void;
  /** Crear algo en un día (cita en Agenda, plazo en Tareas). Sin él, el calendario es de solo lectura */
  newOnDay?: (day: string) => void;
  /** «Programar cita», «Nuevo plazo» */
  newLabel?: string;
  /** Huecos libres por día (horas de inicio en ISO), si el calendario muestra la disponibilidad */
  slotsByDay?: Record<string, string[]>;
  /** Fechas con horario propio: día → franjas («[]» = no atiende) */
  specialDays?: Record<string, DayBlock[]>;
  pickSlot?: (day: string, startsAt: string) => void;
  editDate?: (day: string) => void;
};

type DayBlock = { start: string; end: string };
type DateAvailability = { date: string; blocks: DayBlock[] };

const CalendarCtx = createContext<Ctx | null>(null);

/** La API da como mucho 31 días de huecos por petición */
const SLOT_CHUNK_DAYS = 31;

/** Días [from, to] partidos en tramos de 31 */
function chunks(from: string, to: string): { from: string; days: number }[] {
  const out: { from: string; days: number }[] = [];
  for (let start = from; start <= to; start = addDays(start, SLOT_CHUNK_DAYS)) {
    const end = addDays(start, SLOT_CHUNK_DAYS - 1) < to ? addDays(start, SLOT_CHUNK_DAYS - 1) : to;
    const days = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86_400_000) + 1;
    out.push({ from: start, days });
  }
  return out;
}

/** Huecos libres y fechas con horario propio del abogado en los días visibles. */
function useAvailability(availability: AvailabilityConfig | undefined, timeZone: string) {
  const [slotsByDay, setSlotsByDay] = useState<Record<string, string[]>>({});
  const [specialDays, setSpecialDays] = useState<Record<string, DayBlock[]>>({});

  useEffect(() => {
    if (!availability || availability.to < availability.from) return;
    let cancelled = false;
    const { lawyerId, from, to } = availability;
    const id = encodeURIComponent(lawyerId);
    Promise.all([
      Promise.all(
        chunks(from, to).map((c) =>
          nestFetch<SlotsResponse>(`/appointments/slots?lawyerId=${id}&from=${c.from}&days=${c.days}`),
        ),
      ),
      nestFetch<DateAvailability[]>(`/lawyers/${id}/availability/dates?from=${from}&to=${to}`),
    ])
      .then(([slotResponses, dates]) => {
        if (cancelled) return;
        const byDay: Record<string, string[]> = {};
        for (const s of slotResponses.flatMap((r) => r.slots)) {
          (byDay[dayKey(s.startsAt, timeZone)] ??= []).push(s.startsAt);
        }
        setSlotsByDay(byDay);
        setSpecialDays(Object.fromEntries(dates.map((d) => [d.date, d.blocks])));
      })
      // Sin huecos visibles si falla: el calendario de citas y plazos sigue funcionando
      .catch(() => !cancelled && (setSlotsByDay({}), setSpecialDays({})));
    return () => {
      cancelled = true;
    };
  }, [availability?.lawyerId, availability?.from, availability?.to, availability?.reloadKey, timeZone]); // eslint-disable-line react-hooks/exhaustive-deps

  return availability ? { slotsByDay, specialDays } : {};
}

export type AvailabilityConfig = {
  /** De quién son los huecos que se muestran */
  lawyerId: string;
  /** Primer y último día visibles, «AAAA-MM-DD» (de hoy en adelante) */
  from: string;
  to: string;
  /** Cambiarlo vuelve a pedir los huecos (tras crear una cita o cambiar la disponibilidad) */
  reloadKey: number;
};

/**
 * Hace interactivo el calendario (que se pinta en el servidor): al pulsar una cita o un plazo
 * abre su panel de detalle, y el botón «+» de cada día llama a `onNewDay`. Con `availability`,
 * cada día muestra sus huecos libres: pulsar uno llama a `onPickSlot`.
 */
export function CalendarProvider({
  timeZone,
  today,
  onNewDay,
  newLabel,
  availability,
  onPickSlot,
  onEditDate,
  children,
}: {
  timeZone: string;
  today: string;
  onNewDay?: (day: string) => void;
  newLabel?: string;
  availability?: AvailabilityConfig;
  onPickSlot?: (day: string, startsAt: string) => void;
  /** Editar el horario propio de una fecha */
  onEditDate?: (day: string) => void;
  children: ReactNode;
}) {
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const close = () => setEvent(null);
  const { slotsByDay, specialDays } = useAvailability(availability, timeZone);

  return (
    <CalendarCtx.Provider
      value={{
        timeZone,
        today,
        openEvent: setEvent,
        newOnDay: onNewDay,
        newLabel,
        slotsByDay,
        specialDays,
        pickSlot: onPickSlot,
        editDate: onEditDate,
      }}
    >
      {children}
      <Drawer open={!!event} onClose={close} title={event?.kind === "cita" ? "Cita" : "Plazo"}>
        {event && <EventDetail key={`${event.kind}-${event.id}`} event={event} timeZone={timeZone} onDone={close} />}
      </Drawer>
    </CalendarCtx.Provider>
  );
}

const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

/** Cita o plazo dentro del calendario: abre su panel de detalle. */
export function EventPill({
  event: e,
  roomy = false,
  borderClass,
}: {
  event: CalendarEvent;
  roomy?: boolean;
  /** Franja de color del tono */
  borderClass: string;
}) {
  const ctx = useContext(CalendarCtx);
  const label = `${e.kind === "cita" ? "Cita" : "Plazo"} ${e.time}: ${e.title}${e.detail ? ` · ${e.detail}` : ""}`;
  const cls = `block w-full rounded-[5px] border-l-[3px] py-0.5 pl-1 pr-1.5 text-left font-medium transition-[filter] duration-150 hover:brightness-95 ${
    roomy ? "text-[13px] leading-5" : "truncate text-[11px] leading-4"
  } ${BADGE_TONE[e.tone]} ${borderClass} ${e.struck ? "opacity-60" : ""}`;
  const body = (
    <>
      {e.kind === "cita" && <UserRound className="mr-0.5 inline h-3 w-3 -translate-y-px" aria-hidden />}
      <span className="tabular-nums opacity-80">{e.time}</span>{" "}
      <span className={e.struck ? "line-through" : ""}>{e.title}</span>
      {roomy && e.detail && <span className="block truncate font-normal opacity-80">{e.detail}</span>}
    </>
  );

  if (!ctx) {
    // Sin proveedor: elemento estático
    return (
      <span title={label} className={cls}>
        <span className="sr-only">{label}</span>
        <span aria-hidden>{body}</span>
      </span>
    );
  }
  return (
    <button
      type="button"
      title={label}
      aria-label={`${label}. Abrir detalle`}
      aria-haspopup="dialog"
      onClick={() => ctx.openEvent(e)}
      className={cls}
    >
      {body}
    </button>
  );
}

/** «+» de un día: crea una cita o un plazo con esa fecha. No aparece en días pasados. */
export function DayAddButton({ day, className = "" }: { day: string; className?: string }) {
  const ctx = useContext(CalendarCtx);
  if (!ctx?.newOnDay || !ctx.newLabel || day < ctx.today) return null;
  const label = `${ctx.newLabel} el ${lower(dayLabel(day))}`;
  return (
    <button
      type="button"
      onClick={() => ctx.newOnDay!(day)}
      aria-label={label}
      title={label}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-slate-500 transition-[opacity,background-color,color] duration-150 hover:bg-slate-900/[0.06] hover:text-slate-900 ${className}`}
    >
      <Plus className="h-3.5 w-3.5" aria-hidden />
    </button>
  );
}

/** Botón de la cabecera del calendario: crear para hoy (también es la vía en móvil). */
export function CalendarNewButton() {
  const ctx = useContext(CalendarCtx);
  if (!ctx?.newOnDay || !ctx.newLabel) return null;
  return (
    <button type="button" onClick={() => ctx.newOnDay!(ctx.today)} className="btn-primary h-8 px-3 text-[13px]">
      <Plus className="h-3.5 w-3.5" aria-hidden />
      {ctx.newLabel}
    </button>
  );
}

/** Cuántos huecos se ven en la casilla; el resto se abre con «+N» (Programar cita en ese día) */
const MAX_SLOT_CHIPS = 3;

/**
 * Disponibilidad de un día dentro del calendario: aviso de horario propio («Horario especial»,
 * «No atiende») y los huecos libres, que se pulsan para programar la cita en esa hora.
 */
export function DayAvailability({ day, compact = true }: { day: string; compact?: boolean }) {
  const ctx = useContext(CalendarCtx);
  if (!ctx?.slotsByDay || day < ctx.today) return null;
  const slots = ctx.slotsByDay[day] ?? [];
  const special = ctx.specialDays?.[day];
  if (!slots.length && !special) return null;

  const when = lower(dayLabel(day));
  const shown = compact ? slots.slice(0, MAX_SLOT_CHIPS) : slots;
  const rest = slots.length - shown.length;
  const specialText = special
    ? special.length
      ? `Horario especial ${special.map((b) => `${b.start}–${b.end}`).join(", ")}`
      : "No atiende"
    : null;

  return (
    <div className="mt-1 space-y-1">
      {special && specialText && (
        <SpecialBadge
          closed={special.length === 0}
          text={specialText}
          onEdit={ctx.editDate ? () => ctx.editDate!(day) : undefined}
          label={`${specialText} el ${when}`}
        />
      )}
      {slots.length > 0 && (
        <ul className="flex flex-wrap gap-0.5" aria-label={`Huecos libres el ${when}`}>
          {shown.map((s) => {
            const time = formatTime(s, ctx.timeZone);
            return (
              <li key={s}>
                <button
                  type="button"
                  disabled={!ctx.pickSlot}
                  onClick={() => ctx.pickSlot?.(day, s)}
                  aria-label={`Hueco libre a las ${time} el ${when}: programar cita`}
                  title={`Libre a las ${time} · programar cita`}
                  className="rounded border border-dashed border-emerald-600/50 px-1 text-[10px] font-medium leading-4 tabular-nums text-emerald-800 transition-colors duration-150 hover:border-solid hover:bg-emerald-50 disabled:cursor-default"
                >
                  {time}
                </button>
              </li>
            );
          })}
          {rest > 0 && (
            <li>
              <button
                type="button"
                onClick={() => ctx.newOnDay?.(day)}
                aria-label={`${rest} huecos libres más el ${when}: ver todos`}
                title="Ver todos los huecos de ese día"
                className="rounded px-1 text-[10px] font-medium leading-4 text-emerald-800 underline-offset-2 hover:underline"
              >
                +{rest}
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  );
}

function SpecialBadge({
  closed,
  text,
  label,
  onEdit,
}: {
  closed: boolean;
  text: string;
  label: string;
  onEdit?: () => void;
}) {
  const Icon = closed ? CalendarOff : Clock;
  const cls = `inline-flex max-w-full items-center gap-1 truncate rounded px-1 text-[10px] font-medium leading-4 ${
    closed ? BADGE_TONE.slate : BADGE_TONE.sky
  }`;
  const body = (
    <>
      <Icon className="h-2.5 w-2.5 shrink-0" aria-hidden />
      <span className="truncate">{closed ? "No atiende" : "Horario especial"}</span>
    </>
  );
  return onEdit ? (
    <button type="button" onClick={onEdit} title={`${text} · cambiar`} aria-label={`${label}: cambiar`} className={`${cls} hover:brightness-95`}>
      {body}
    </button>
  ) : (
    <span title={text} className={cls}>
      <span className="sr-only">{label}</span>
      <span aria-hidden className="inline-flex items-center gap-1">{body}</span>
    </span>
  );
}

/** Entradas de la leyenda para la disponibilidad (solo si el calendario la muestra) */
export function AvailabilityLegend() {
  const ctx = useContext(CalendarCtx);
  if (!ctx?.slotsByDay) return null;
  return (
    <>
      <span className="inline-flex items-center gap-1.5">
        <span aria-hidden className="h-2.5 w-3.5 rounded-sm border border-dashed border-emerald-600/60" />
        Hueco libre (púlsalo para programar)
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Clock className="h-3 w-3 text-sky-700" aria-hidden />
        Horario especial
      </span>
      <span className="inline-flex items-center gap-1.5">
        <CalendarOff className="h-3 w-3 text-slate-500" aria-hidden />
        No atiende
      </span>
    </>
  );
}

/**
 * Lista móvil: un día que solo tendría huecos libres (sabidos en el navegador) se muestra si los
 * tiene; si no tiene nada, no ocupa sitio.
 */
export function MobileDayGate({ day, hasContent, children }: { day: string; hasContent: boolean; children: ReactNode }) {
  const ctx = useContext(CalendarCtx);
  if (hasContent) return <>{children}</>;
  const slots = ctx?.slotsByDay?.[day]?.length ?? 0;
  const special = ctx?.specialDays?.[day];
  return slots || special ? <>{children}</> : null;
}
