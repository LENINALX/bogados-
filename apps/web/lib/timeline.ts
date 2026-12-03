import { ActivityEvent, Prisma } from "@prisma/client";
import { CASE_STATUS_LABELS, CaseStatus } from "@bogados/shared";

export type TimelineNote = {
  kind: "note";
  id: string;
  createdAt: string;
  author: string;
  /** Solo despacho: para saber si quien mira puede borrarla */
  authorId?: string;
  body: string;
  isInternal: boolean;
  /** Solo despacho: se avisó al cliente por email al publicarla. */
  emailedClient?: boolean;
};

export type TimelineEvent = {
  kind: "event";
  id: string;
  createdAt: string;
  actor: string | null;
  type: string;
  summary: string;
  /** Explicación escrita para el cliente (p. ej. al cambiar el estado). */
  detail?: string;
  /** Solo despacho: se avisó al cliente por email. */
  emailedClient?: boolean;
};

export type TimelineItem = TimelineNote | TimelineEvent;

type EventWithActor = ActivityEvent & { actor: { name: string } | null };

/** Eventos que el cliente puede ver en el portal (lista blanca). */
const CLIENT_VISIBLE = new Set([
  "CASE_CREATED",
  "STATUS_CHANGED",
  "ASSIGNED",
  "DOC_UPLOADED",
  // El número de proceso es público en el SATJE y le sirve al cliente para seguir su caso
  "PROCESS_LINKED",
  // Solicitud desde el portal y decisión del despacho (el motivo va dirigido al cliente)
  "CASE_REQUESTED",
  "CASE_ACCEPTED",
  "CASE_POSTPONED",
  "CASE_REJECTED",
  // Avance del expediente: tareas completadas y citas
  "TASK_COMPLETED",
  "APPOINTMENT_CREATED",
  "APPOINTMENT_CONFIRMED",
  "APPOINTMENT_CANCELLED",
  "APPOINTMENT_COMPLETED",
  // Movimiento del proceso: solo los que el abogado explicó (y solo su explicación, en meta.message)
  "MOVEMENT_ADDED",
]);

/**
 * Las citas se registran como actividad de la firma (sin caseId) y llevan el caso en meta.caseId:
 * no llegan por la relación case.activityEvents y hay que buscarlas aparte (ver appointmentEventsWhere).
 */
export const APPOINTMENT_EVENT_TYPES = [
  "APPOINTMENT_CREATED",
  "APPOINTMENT_CONFIRMED",
  "APPOINTMENT_CANCELLED",
  "APPOINTMENT_COMPLETED",
];

/** Filtro Prisma de los eventos de citas de un caso que no tienen caseId propio (sin duplicar los que sí). */
export function appointmentEventsWhere(tenantId: string, caseId: string): Prisma.ActivityEventWhereInput {
  return {
    tenantId,
    caseId: null,
    type: { in: APPOINTMENT_EVENT_TYPES },
    meta: { path: ["caseId"], equals: caseId },
  };
}

function meta(e: ActivityEvent) {
  return (e.meta ?? {}) as Prisma.JsonObject;
}

function statusLabel(s: unknown) {
  return CASE_STATUS_LABELS[s as CaseStatus] ?? String(s);
}

function describe(e: ActivityEvent) {
  const m = meta(e);
  if (e.type === "STATUS_CHANGED" && m.from && m.to) {
    return `Estado: ${statusLabel(m.from)} → ${statusLabel(m.to)}`;
  }
  if (e.type === "DOC_UPLOADED" && m.sharedWithClient) {
    return `${e.summary} (compartido con cliente)`;
  }
  return e.summary;
}

/**
 * Convierte eventos de auditoría en items de timeline, filtrando por audiencia.
 * NOTE_ADDED y MESSAGE_SENT se omiten: las notas se muestran completas y los
 * mensajes ya tienen su propio panel.
 */
export function toTimelineEvents(
  events: EventWithActor[],
  audience: "staff" | "client",
): TimelineEvent[] {
  // Movimientos anulados (registrados por error): el cliente deja de verlos
  const voided = new Set(
    events.filter((e) => e.type === "MOVEMENT_VOIDED").map((e) => meta(e).movementId as string),
  );
  return events
    .filter((e) => e.type !== "NOTE_ADDED" && e.type !== "MESSAGE_SENT")
    .filter((e) => {
      if (audience === "staff") return true;
      if (!CLIENT_VISIBLE.has(e.type)) return false;
      if (e.type === "MOVEMENT_ADDED" && voided.has(meta(e).movementId as string)) return false;
      // Documentos y movimientos: solo los que el despacho compartió con el cliente
      if (e.type === "DOC_UPLOADED" || e.type === "MOVEMENT_ADDED") return meta(e).sharedWithClient === true;
      return true;
    })
    .map((e) => {
      const m = meta(e);
      return {
        kind: "event" as const,
        id: e.id,
        createdAt: e.createdAt.toISOString(),
        actor: e.actor?.name ?? null,
        type: e.type,
        summary: describe(e),
        ...(typeof m.message === "string" && m.message ? { detail: m.message } : {}),
        ...(audience === "staff" && m.emailedClient === true ? { emailedClient: true } : {}),
      };
    });
}

/** Notas visibles de las que se avisó al cliente por email (según su evento NOTE_ADDED). */
export function emailedNoteIds(events: ActivityEvent[]): Set<string> {
  const ids = new Set<string>();
  for (const e of events) {
    const m = meta(e);
    if (e.type === "NOTE_ADDED" && m.emailedClient === true && typeof m.noteId === "string") ids.add(m.noteId);
  }
  return ids;
}

export function toTimelineNotes(
  notes: { id: string; createdAt: Date; body: string; isInternal: boolean; authorId?: string; author: { name: string } }[],
  /** Solo para el despacho: el cliente no necesita saber por qué canal se le avisó. */
  emailed?: Set<string>,
): TimelineNote[] {
  return notes.map((n) => ({
    kind: "note",
    id: n.id,
    createdAt: n.createdAt.toISOString(),
    author: n.author.name,
    // El cliente no necesita el id interno del autor
    ...(emailed && n.authorId ? { authorId: n.authorId } : {}),
    body: n.body,
    isInternal: n.isInternal,
    ...(emailed?.has(n.id) ? { emailedClient: true } : {}),
  }));
}
