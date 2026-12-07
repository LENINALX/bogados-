"use client";

import { FormEvent, type ReactNode, useState } from "react";
import { useRouter } from "next/navigation";
import { zonedLocalToIso } from "@/lib/appointments";
import { dayLabel } from "@/lib/calendar";
import { LIMITS, type Schema, clean, rules } from "@/lib/validation";
import { FormMessage, Spinner, errorMessage } from "@/components/ui";
import { useToast } from "@/components/Toaster";
import { FieldError, INVALID_INPUT, fieldA11y } from "@/components/form/FieldError";
import { useFieldErrors } from "@/components/form/useFieldErrors";
import { nestFetch } from "@/lib/nest-api";
import { CalendarProvider } from "./CalendarContext";
import { Drawer } from "./Drawer";

type CaseOption = { id: string; title: string };

/** Calendario de plazos interactivo: detalle al pulsar y «+» en cada día para crear un plazo. */
export function TaskCalendarShell({
  timeZone,
  today,
  cases,
  children,
}: {
  timeZone: string;
  today: string;
  /** Casos abiertos en los que el usuario puede crear plazos */
  cases: CaseOption[];
  children: ReactNode;
}) {
  const [newDay, setNewDay] = useState<string | null>(null);

  return (
    <CalendarProvider timeZone={timeZone} today={today} newLabel="Nuevo plazo" onNewDay={setNewDay}>
      {children}
      <Drawer open={newDay !== null} onClose={() => setNewDay(null)} title="Nuevo plazo">
        {newDay && (
          <NewTaskForm key={newDay} day={newDay} timeZone={timeZone} cases={cases} onDone={() => setNewDay(null)} />
        )}
      </Drawer>
    </CalendarProvider>
  );
}

type Field = "caseId" | "title" | "dueAt";
const ORDER: readonly Field[] = ["caseId", "title", "dueAt"];
const IDS: Record<Field, string> = { caseId: "nt-case", title: "nt-title", dueAt: "nt-due" };

/** Hora por defecto del vencimiento al elegir un día: final de la jornada */
const DEFAULT_TIME = "17:00";

function NewTaskForm({
  day,
  timeZone,
  cases,
  onDone,
}: {
  day: string;
  timeZone: string;
  cases: CaseOption[];
  onDone: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [caseId, setCaseId] = useState(cases.length === 1 ? cases[0].id : "");
  const [title, setTitle] = useState("");
  const [dueAt, setDueAt] = useState(`${day}T${DEFAULT_TIME}`);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const schema: Schema<Field> = {
    caseId: [rules.required("Elige el caso del plazo.")],
    title: [
      rules.required("Escribe qué hay que hacer."),
      rules.minLength(LIMITS.taskTitle.min, `El título debe tener al menos ${LIMITS.taskTitle.min} caracteres.`),
      rules.maxLength(LIMITS.taskTitle.max),
    ],
    dueAt: [
      rules.required("Indica la fecha y hora de vencimiento."),
      rules.dateTime(),
      rules.future("El vencimiento ya pasó: elige una fecha y hora futuras."),
    ],
  };
  const v = useFieldErrors<Field>(schema, ORDER, (k) => IDS[k]);
  const { errors } = v;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    const cleanTitle = clean(title);
    setError(null);
    if (!v.submit({ caseId, title: cleanTitle, dueAt })) return;
    // El vencimiento se lee en la hora de la firma, no en la del navegador
    const iso = zonedLocalToIso(dueAt, timeZone);
    if (!iso) return;
    setSaving(true);
    try {
      await nestFetch("/tasks", {
        method: "POST",
        body: JSON.stringify({ caseId, title: cleanTitle, dueAt: iso }),
      });
      toast("success", "Plazo creado");
      router.refresh();
      onDone();
    } catch (err) {
      setError(errorMessage(err, "No se pudo crear el plazo."));
    } finally {
      setSaving(false);
    }
  }

  if (cases.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        No tienes casos abiertos. Los plazos se crean dentro de un caso: abre uno primero.
      </p>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate aria-busy={saving} className="space-y-4">
      <p className="text-[13px] text-slate-600">Vence el {dayLabel(day).toLowerCase()}. Puedes cambiar la fecha y la hora.</p>

      <div>
        <label htmlFor={IDS.caseId} className="label">Caso</label>
        <select
          id={IDS.caseId}
          value={caseId}
          onChange={(e) => {
            setCaseId(e.target.value);
            v.change("caseId", e.target.value);
          }}
          {...fieldA11y(IDS.caseId, errors.caseId)}
          className={`input mt-1 ${errors.caseId ? INVALID_INPUT : ""}`}
        >
          <option value="" disabled>Elige…</option>
          {cases.map((c) => (
            <option key={c.id} value={c.id}>{c.title}</option>
          ))}
        </select>
        <FieldError id={IDS.caseId} error={errors.caseId} />
      </div>

      <div>
        <label htmlFor={IDS.title} className="label">Qué hay que hacer</label>
        <input
          id={IDS.title}
          value={title}
          autoFocus
          onChange={(e) => {
            setTitle(e.target.value);
            v.change("title", e.target.value);
          }}
          onBlur={(e) => v.blur("title", e.target.value)}
          maxLength={LIMITS.taskTitle.max}
          placeholder="p. ej. Presentar alegatos"
          {...fieldA11y(IDS.title, errors.title)}
          className={`input mt-1 ${errors.title ? INVALID_INPUT : ""}`}
        />
        <FieldError id={IDS.title} error={errors.title} />
      </div>

      <div>
        <label htmlFor={IDS.dueAt} className="label">Vence</label>
        <input
          id={IDS.dueAt}
          type="datetime-local"
          value={dueAt}
          onChange={(e) => {
            setDueAt(e.target.value);
            v.change("dueAt", e.target.value);
          }}
          onBlur={(e) => e.target.value && v.blur("dueAt", e.target.value)}
          {...fieldA11y(IDS.dueAt, errors.dueAt)}
          className={`input mt-1 ${errors.dueAt ? INVALID_INPUT : ""}`}
        />
        <FieldError id={IDS.dueAt} error={errors.dueAt} />
        <p className="mt-1 text-xs text-slate-500">
          Hora de la firma. Para un término en días hábiles, créalo desde el caso: Bogados calcula el vencimiento.
        </p>
      </div>

      {error && <FormMessage type="error">{error}</FormMessage>}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving && <Spinner />}
          {saving ? "Creando…" : "Crear plazo"}
        </button>
        <button type="button" disabled={saving} onClick={onDone} className="btn-ghost">
          Cancelar
        </button>
      </div>
    </form>
  );
}
