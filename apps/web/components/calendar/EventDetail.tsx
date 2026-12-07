"use client";

import Link from "next/link";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { APPOINTMENT_STATUS_LABELS } from "@bogados/shared";
import { ArrowRight, CalendarPlus, CircleCheck, RotateCcw, Scale, UserRound } from "lucide-react";
import type { CalendarEvent, CitaData, PlazoData } from "@/lib/calendar-types";
import { nestDownloadFile, nestFetch } from "@/lib/nest-api";
import { formatDay, formatTime } from "@/lib/appointments";
import { dueState } from "@/lib/tasks";
import { dayLabel } from "@/lib/calendar";
import { LIMITS, clean } from "@/lib/validation";
import { APPOINTMENT_TONE, Badge } from "@/components/staff/primitives";
import { DueBadge } from "@/components/DueBadge";
import { FormMessage, Spinner, errorMessage } from "@/components/ui";
import { useToast } from "@/components/Toaster";
import { CharCount, countId } from "@/components/form/FieldError";
import { ACTION_LABEL, type Action, CONFIRM_LABEL, DONE_MESSAGE, actionsFor } from "@/components/AppointmentList";

/** Contenido del panel de una cita o un plazo, con sus acciones. */
export function EventDetail({
  event,
  timeZone,
  onDone,
}: {
  event: CalendarEvent;
  timeZone: string;
  /** Tras una acción correcta: cierra el panel */
  onDone: () => void;
}) {
  return event.data.kind === "cita" ? (
    <CitaDetail cita={event.data} timeZone={timeZone} onDone={onDone} />
  ) : (
    <PlazoDetail plazo={event.data} timeZone={timeZone} onDone={onDone} />
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_minmax(0,1fr)] gap-3 py-2 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="min-w-0 text-slate-900">{children}</dd>
    </div>
  );
}

function CaseLink({ c }: { c: { id: string; title: string } }) {
  return (
    <Link href={`/casos/${c.id}`} className="text-brand-700 underline-offset-2 hover:underline">
      {c.title}
    </Link>
  );
}

// ─── Cita ────────────────────────────────────────────────────────────────────

function CitaDetail({ cita: a, timeZone, onDone }: { cita: CitaData; timeZone: string; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState<Action | null>(null);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const confirmRef = useRef<HTMLParagraphElement>(null);

  const actions = actionsFor(a, "staff", Date.now());
  const when = `${formatDay(a.startsAt, timeZone)}, de ${formatTime(a.startsAt, timeZone)} a ${formatTime(a.endsAt, timeZone)}`;
  const noteId = `cal-appt-note-${a.id}`;
  const cancelling = pending === "cancelada";

  // Al pedir confirmación, el foco va a la pregunta: el lector de pantalla la lee con sus consecuencias
  useEffect(() => {
    if (pending) confirmRef.current?.focus();
  }, [pending]);

  async function apply() {
    if (!pending || saving) return;
    setSaving(true);
    setError(null);
    try {
      await nestFetch(`/appointments/${a.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: pending, note: clean(note) || undefined }),
      });
      toast("success", DONE_MESSAGE[pending]);
      router.refresh();
      onDone();
    } catch (err) {
      setError(errorMessage(err, "No se pudo actualizar la cita. Inténtalo de nuevo."));
    } finally {
      setSaving(false);
    }
  }

  async function addToCalendar() {
    setDownloading(true);
    try {
      await nestDownloadFile(`/appointments/${a.id}/calendar`, `cita-${a.id}.ics`);
    } catch (err) {
      toast("error", errorMessage(err, "No se pudo generar el archivo de calendario."));
    } finally {
      setDownloading(false);
    }
  }

  const consequence =
    pending === "cancelada"
      ? `${a.clientName} recibirá un email avisando de la cancelación. El horario quedará libre.`
      : pending === "confirmada"
        ? `${a.clientName} recibirá un email de confirmación.`
        : "Quedará en el historial como atendida.";

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <UserRound className="h-4 w-4 text-slate-500" aria-hidden />
          <p className="text-base font-semibold text-slate-900">{a.clientName}</p>
          <Badge tone={APPOINTMENT_TONE[a.status]} className={a.status === "cancelada" ? "line-through" : ""}>
            {APPOINTMENT_STATUS_LABELS[a.status]}
          </Badge>
        </div>
        <p className="mt-1 text-[13px] tabular-nums text-slate-600">{when}</p>
      </div>

      <dl className="divide-y divide-slate-900/[0.06] border-y border-slate-900/[0.06]">
        <Row label="Abogado">{a.lawyerName}</Row>
        <Row label="Caso">{a.case ? <CaseLink c={a.case} /> : <span className="text-slate-500">Sin caso asociado</span>}</Row>
        {a.reason && <Row label="Motivo">{a.reason}</Row>}
        {a.note && <Row label="Comentario">{a.note}</Row>}
      </dl>

      {pending ? (
        <div
          role="group"
          aria-labelledby={`${noteId}-q`}
          className={`rounded-[10px] border p-3.5 ${cancelling ? "border-red-200 bg-red-50/60" : "border-slate-900/[0.08] bg-slate-900/[0.02]"}`}
        >
          <p id={`${noteId}-q`} ref={confirmRef} tabIndex={-1} className="text-sm font-semibold focus:outline-none">
            {cancelling ? "¿Cancelar esta cita?" : pending === "confirmada" ? "¿Confirmar esta cita?" : "¿Marcar la cita como completada?"}
          </p>
          <p className="mt-0.5 text-[13px] leading-relaxed text-slate-600">{consequence}</p>
          {pending !== "completada" && (
            <div className="mt-3">
              <label htmlFor={noteId} className="sr-only">
                {cancelling ? "Motivo de la cancelación (opcional)" : "Comentario para el cliente (opcional)"}
              </label>
              <textarea
                id={noteId}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={saving}
                maxLength={LIMITS.appointmentNote}
                aria-describedby={countId(noteId, note.length, LIMITS.appointmentNote)}
                rows={2}
                className="input"
                placeholder={
                  cancelling ? "Motivo de la cancelación (opcional, se enviará por email)" : "Comentario para el cliente (opcional)"
                }
              />
              <CharCount id={noteId} length={note.length} max={LIMITS.appointmentNote} className="mt-1 text-right" />
            </div>
          )}
          {error && (
            <div className="mt-3">
              <FormMessage type="error">{error}</FormMessage>
            </div>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={apply}
              className={
                cancelling
                  ? "btn btn-sm bg-red-600 text-white shadow-[0_1px_2px_rgb(23_21_17/0.2)] hover:bg-red-700"
                  : "btn-primary btn-sm"
              }
            >
              {saving && <Spinner className="h-3 w-3" />}
              {saving ? CONFIRM_LABEL[pending].busy : CONFIRM_LABEL[pending].idle}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setPending(null);
                setError(null);
              }}
              className="btn-ghost btn-sm"
            >
              {cancelling ? "No, mantenerla" : "Volver"}
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action}
              type="button"
              onClick={() => {
                setPending(action);
                setNote("");
                setError(null);
              }}
              className={action === "confirmada" ? "btn-primary btn-sm" : "btn-secondary btn-sm"}
            >
              {ACTION_LABEL[action]}
            </button>
          ))}
          {a.status !== "cancelada" && (
            <button type="button" onClick={addToCalendar} disabled={downloading} className="btn-secondary btn-sm">
              {downloading ? <Spinner className="h-3.5 w-3.5" /> : <CalendarPlus className="h-3.5 w-3.5" aria-hidden />}
              Añadir a mi calendario
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Plazo ───────────────────────────────────────────────────────────────────

function PlazoDetail({ plazo: t, timeZone, onDone }: { plazo: PlazoData; timeZone: string; onDone: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const state = dueState(t.dueAt, t.done);

  async function toggle() {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await nestFetch(`/tasks/${t.id}`, { method: "PATCH", body: JSON.stringify({ done: !t.done }) });
      toast("success", t.done ? "Plazo marcado como pendiente" : "Plazo marcado como hecho");
      router.refresh();
      onDone();
    } catch (err) {
      setError(errorMessage(err, "No se pudo actualizar el plazo."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Scale className="h-4 w-4 text-slate-500" aria-hidden />
          <p className={`text-base font-semibold ${t.done ? "text-slate-500 line-through" : "text-slate-900"}`}>{t.title}</p>
          <DueBadge state={state} />
        </div>
        <p className="mt-1 text-[13px] tabular-nums text-slate-600">
          Vence el {formatDay(t.dueAt, timeZone).toLowerCase()} a las {formatTime(t.dueAt, timeZone)}
        </p>
      </div>

      <dl className="divide-y divide-slate-900/[0.06] border-y border-slate-900/[0.06]">
        <Row label="Caso">
          <CaseLink c={t.case} />
        </Row>
        <Row label="Asignado a">{t.assigneeName ?? <span className="text-slate-500">Sin asignar</span>}</Row>
        {t.termDays && t.notifiedOn && (
          <Row label="Término">
            {t.termDays} {t.termDays === 1 ? "día hábil" : "días hábiles"} desde la notificación del{" "}
            {dayLabel(t.notifiedOn).toLowerCase()}
          </Row>
        )}
      </dl>

      {error && <FormMessage type="error">{error}</FormMessage>}

      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={toggle} disabled={saving} className={t.done ? "btn-secondary btn-sm" : "btn-primary btn-sm"}>
          {saving ? (
            <Spinner className="h-3.5 w-3.5" />
          ) : t.done ? (
            <RotateCcw className="h-3.5 w-3.5" aria-hidden />
          ) : (
            <CircleCheck className="h-3.5 w-3.5" aria-hidden />
          )}
          {saving ? "Guardando…" : t.done ? "Marcar como pendiente" : "Marcar como hecho"}
        </button>
        <Link href={`/casos/${t.case.id}`} className="btn-secondary btn-sm">
          Abrir el caso
          <ArrowRight className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
