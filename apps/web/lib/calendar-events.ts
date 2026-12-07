import { APPOINTMENT_STATUS_LABELS, type AppointmentStatus } from "@bogados/shared";
import type { CalendarEvent } from "@/components/calendar/MonthCalendar";
import type { Tone } from "@/components/staff/primitives";
import { dayKey, formatTime } from "./appointments";
import { dueState, type DueState } from "./tasks";

/** Color de un plazo en el calendario según su vencimiento (mismo criterio que DueBadge). */
export const DUE_TONE: Record<DueState, Tone> = {
  overdue: "red",
  soon: "amber",
  ok: "brand",
  done: "slate",
};

const APPOINTMENT_TONE: Record<AppointmentStatus, Tone> = {
  pendiente: "amber",
  confirmada: "emerald",
  completada: "sky",
  cancelada: "slate",
};

type TaskLike = {
  id: string;
  title: string;
  dueAt: Date;
  done: boolean;
  case: { id: string; title: string };
  assignee?: { name: string } | null;
};

export function taskEvents(
  tasks: TaskLike[],
  timeZone: string,
  now: number,
  { showAssignee = false }: { showAssignee?: boolean } = {},
): CalendarEvent[] {
  return tasks.map((t) => {
    const iso = t.dueAt.toISOString();
    const state = dueState(t.dueAt, t.done, now);
    const detail = showAssignee ? `${t.case.title} · ${t.assignee?.name ?? "Sin asignar"}` : t.case.title;
    return {
      id: t.id,
      day: dayKey(iso, timeZone),
      time: formatTime(iso, timeZone),
      title: t.title,
      detail,
      kind: "plazo",
      tone: DUE_TONE[state],
      struck: t.done,
      href: `/casos/${t.case.id}`,
    };
  });
}

type AppointmentLike = {
  id: string;
  startsAt: Date;
  status: AppointmentStatus;
  client: { name: string };
  lawyer: { name: string };
  case: { id: string; title: string } | null;
};

export function appointmentEvents(
  appointments: AppointmentLike[],
  timeZone: string,
  { showLawyer = false }: { showLawyer?: boolean } = {},
): CalendarEvent[] {
  return appointments.map((a) => {
    const iso = a.startsAt.toISOString();
    const parts = [a.case?.title, showLawyer ? `con ${a.lawyer.name}` : null, APPOINTMENT_STATUS_LABELS[a.status]].filter(Boolean);
    return {
      id: a.id,
      day: dayKey(iso, timeZone),
      time: formatTime(iso, timeZone),
      title: a.client.name,
      detail: parts.join(" · "),
      kind: "cita",
      tone: APPOINTMENT_TONE[a.status],
      struck: a.status === "cancelada",
      href: a.case ? `/casos/${a.case.id}` : undefined,
    };
  });
}

/** Feriados de la firma (columna DATE: medianoche UTC) → día «AAAA-MM-DD». */
export function holidayMap(holidays: { date: Date; name: string }[]): Record<string, string> {
  return Object.fromEntries(holidays.map((h) => [h.date.toISOString().slice(0, 10), h.name]));
}
