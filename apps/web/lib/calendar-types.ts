import type { AppointmentStatus } from "@bogados/shared";
import type { Tone } from "@/components/staff/primitives";

/** Datos de una cita que necesita el panel de detalle (todo serializable: viaja del servidor al cliente). */
export type CitaData = {
  kind: "cita";
  id: string;
  startsAt: string;
  endsAt: string;
  status: AppointmentStatus;
  clientName: string;
  lawyerName: string;
  case: { id: string; title: string } | null;
  reason: string | null;
  note: string | null;
};

/** Datos de un plazo que necesita el panel de detalle. */
export type PlazoData = {
  kind: "plazo";
  id: string;
  title: string;
  dueAt: string;
  done: boolean;
  case: { id: string; title: string };
  assigneeName: string | null;
  /** Término procesal: días hábiles y fecha de notificación «AAAA-MM-DD» */
  termDays: number | null;
  notifiedOn: string | null;
};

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
  data: CitaData | PlazoData;
};

export type CalendarLegendItem = { tone: Tone; label: string };
