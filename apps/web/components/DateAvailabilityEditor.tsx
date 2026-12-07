"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CalendarOff, CalendarPlus, Clock, Plus, X } from "lucide-react";
import { nestFetch } from "@/lib/nest-api";
import { addDays, dayLabel } from "@/lib/calendar";
import { checkTimeBlocks } from "@/lib/validation";
import { ErrorState, FormMessage, ListSkeleton, Spinner, errorMessage } from "./ui";
import { useToast } from "./Toaster";
import { FieldError, INVALID_INPUT, fieldA11y } from "./form/FieldError";

type DayBlock = { start: string; end: string };
type DateAvailability = { date: string; blocks: DayBlock[] };
type Mode = "special" | "closed";

/** Franjas por fecha que admite la API */
const MAX_DAY_BLOCKS = 10;
/** Hasta dónde se listan las fechas futuras */
const LIST_DAYS = 365;

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Disponibilidad de fechas concretas: un horario especial que sustituye al semanal ese día,
 * o «no atiendo» (vacaciones, diligencias). Lo que se guarda aquí se ve en el calendario.
 */
export function DateAvailabilityEditor({
  lawyerId,
  today,
  onSaved,
  editDate = null,
}: {
  lawyerId: string;
  /** Hoy en la hora de la firma, «AAAA-MM-DD» */
  today: string;
  onSaved?: () => void;
  /** Fecha pulsada en el calendario: abre el formulario en ella. `key` cambia en cada clic */
  editDate?: { day: string; key: number } | null;
}) {
  const [items, setItems] = useState<DateAvailability[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [form, setForm] = useState<{ date: string; mode: Mode; blocks: DayBlock[]; editing: boolean } | null>(null);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const toast = useToast();
  const formRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLParagraphElement>(null);
  const [focusKey, setFocusKey] = useState<number | null>(null);
  const uid = useId();

  useEffect(() => {
    setLoadError(null);
    nestFetch<DateAvailability[]>(`/lawyers/${lawyerId}/availability/dates?from=${today}&to=${addDays(today, LIST_DAYS)}`)
      .then(setItems)
      .catch((err) => setLoadError(errorMessage(err, "No se pudieron cargar las fechas.")));
  }, [lawyerId, today, attempt]);

  function open(date: string, existing?: DateAvailability) {
    setForm({
      date,
      editing: !!existing,
      mode: existing && existing.blocks.length === 0 ? "closed" : "special",
      blocks: existing?.blocks.length ? existing.blocks : [{ start: "09:00", end: "13:00" }],
    });
    setChecked(false);
    setMessage(null);
    setFocusKey(Date.now());
  }

  // Desde el calendario: abrir esa fecha (con lo que tenga guardado)
  useEffect(() => {
    if (!editDate || !items) return;
    open(editDate.day, items.find((i) => i.date === editDate.day));
    // Solo reacciona a un clic nuevo (o a que terminen de cargar las fechas)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editDate?.key, items === null]);

  useEffect(() => {
    if (!form || focusKey === null) return;
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    headingRef.current?.focus({ preventScroll: true });
    setFocusKey(null);
  }, [form, focusKey]);

  const dateError =
    form && (!YMD_RE.test(form.date) ? "Elige la fecha." : form.date < today ? "Elige hoy o una fecha futura." : null);
  const blockErrors = form && form.mode === "special" ? checkTimeBlocks(form.blocks.map((b) => ({ ...b, weekday: 0 }))) : [];
  const ids = { date: `${uid}-date`, block: (i: number) => `${uid}-b${i}` };

  async function save() {
    if (!form || saving) return;
    setChecked(true);
    setMessage(null);
    if (dateError) return document.getElementById(ids.date)?.focus();
    const firstBad = blockErrors.findIndex(Boolean);
    if (firstBad !== -1) return document.getElementById(`${ids.block(firstBad)}-start`)?.focus();
    if (form.mode === "special" && form.blocks.length === 0) {
      setMessage("Añade al menos una franja, o marca que ese día no atiendes.");
      return;
    }
    setSaving(true);
    try {
      const saved = await nestFetch<DateAvailability>(`/lawyers/${lawyerId}/availability/dates/${form.date}`, {
        method: "PUT",
        body: JSON.stringify({ blocks: form.mode === "closed" ? [] : form.blocks }),
      });
      setItems((list) => [...(list ?? []).filter((i) => i.date !== saved.date), saved].sort((a, b) => a.date.localeCompare(b.date)));
      setForm(null);
      toast("success", saved.blocks.length ? "Horario especial guardado" : "Ese día queda sin atención");
      onSaved?.();
    } catch (err) {
      setMessage(errorMessage(err, "No se pudo guardar la fecha."));
    } finally {
      setSaving(false);
    }
  }

  async function remove(date: string) {
    setRemoving(date);
    try {
      await nestFetch(`/lawyers/${lawyerId}/availability/dates/${date}`, { method: "DELETE" });
      setItems((list) => (list ?? []).filter((i) => i.date !== date));
      if (form?.date === date) setForm(null);
      toast("success", "Vuelve a regir tu horario semanal ese día");
      onSaved?.();
    } catch (err) {
      toast("error", errorMessage(err, "No se pudo quitar la fecha."));
    } finally {
      setRemoving(null);
    }
  }

  const updateBlock = (i: number, patch: Partial<DayBlock>) =>
    setForm((f) => f && { ...f, blocks: f.blocks.map((b, j) => (j === i ? { ...b, ...patch } : b)) });

  return (
    <div className="space-y-3">
      <div>
        <h3 className="text-[13px] font-semibold text-slate-900">Fechas concretas</h3>
        <p className="mt-0.5 text-[13px] leading-relaxed text-slate-500">
          Un horario distinto para un día, o un día sin atención. Ese día sustituye a tu horario semanal.
        </p>
      </div>

      {!items ? (
        loadError ? (
          <ErrorState message={loadError} onRetry={() => setAttempt((n) => n + 1)} />
        ) : (
          <ListSkeleton rows={1} label="Cargando tus fechas…" />
        )
      ) : (
        <>
          {items.length > 0 && (
            <ul className="divide-y divide-slate-900/[0.06] rounded-[10px] border border-slate-900/[0.08]">
              {items.map((i) => {
                const closed = i.blocks.length === 0;
                const Icon = closed ? CalendarOff : Clock;
                return (
                  <li key={i.date} className="flex items-start gap-2 px-3 py-2">
                    <Icon className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${closed ? "text-slate-500" : "text-sky-700"}`} aria-hidden />
                    <div className="min-w-0 flex-1 text-[13px]">
                      <div className="font-medium text-slate-900">{dayLabel(i.date)}</div>
                      <div className="tabular-nums text-slate-600">
                        {closed ? "No atiende" : i.blocks.map((b) => `${b.start}–${b.end}`).join(", ")}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => open(i.date, i)}
                      className="btn-ghost btn-sm h-7 px-2"
                      aria-label={`Cambiar ${dayLabel(i.date).toLowerCase()}`}
                    >
                      Cambiar
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(i.date)}
                      disabled={removing !== null}
                      className="btn-ghost btn-sm h-7 w-7 p-0 text-slate-400 hover:text-red-700"
                      aria-label={`Quitar ${dayLabel(i.date).toLowerCase()} (vuelve el horario semanal)`}
                      title="Quitar: vuelve el horario semanal"
                    >
                      {removing === i.date ? <Spinner className="h-3.5 w-3.5" /> : <X className="h-4 w-4" aria-hidden />}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {form ? (
            <div
              ref={formRef}
              role="group"
              aria-labelledby={`${uid}-title`}
              className="scroll-mt-6 space-y-3 rounded-[10px] border border-slate-900/[0.08] bg-slate-900/[0.02] p-3"
            >
              <p id={`${uid}-title`} ref={headingRef} tabIndex={-1} className="text-[13px] font-semibold focus:outline-none">
                {form.editing ? `Cambiar ${dayLabel(form.date).toLowerCase()}` : "Nueva fecha"}
              </p>
              <div>
                <label htmlFor={ids.date} className="label">Fecha</label>
                <input
                  id={ids.date}
                  type="date"
                  min={today}
                  value={form.date}
                  disabled={form.editing}
                  onChange={(e) => setForm((f) => f && { ...f, date: e.target.value })}
                  {...fieldA11y(ids.date, checked ? dateError : null)}
                  className={`input mt-1 ${checked && dateError ? INVALID_INPUT : ""}`}
                />
                <FieldError id={ids.date} error={checked ? dateError : null} />
              </div>

              <fieldset>
                <legend className="sr-only">Ese día</legend>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-slate-700">
                  {(
                    [
                      ["special", "Horario especial"],
                      ["closed", "No atiendo ese día"],
                    ] as const
                  ).map(([mode, label]) => (
                    <label key={mode} className="inline-flex items-center gap-2">
                      <input
                        type="radio"
                        name={`${uid}-mode`}
                        className="h-4 w-4 accent-brand-600"
                        checked={form.mode === mode}
                        onChange={() => setForm((f) => f && { ...f, mode })}
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              {form.mode === "special" && (
                <ul className="space-y-2">
                  {form.blocks.map((b, i) => {
                    const error = checked ? blockErrors[i] : null;
                    return (
                      <li key={i}>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <input
                            id={`${ids.block(i)}-start`}
                            type="time"
                            step={900}
                            aria-label={`Desde (franja ${i + 1})`}
                            value={b.start}
                            onChange={(e) => updateBlock(i, { start: e.target.value })}
                            {...fieldA11y(ids.block(i), error)}
                            className={`input w-[6.5rem] py-1.5 tabular-nums ${error ? INVALID_INPUT : ""}`}
                          />
                          <span className="text-slate-400" aria-hidden>a</span>
                          <input
                            type="time"
                            step={900}
                            aria-label={`Hasta (franja ${i + 1})`}
                            value={b.end}
                            onChange={(e) => updateBlock(i, { end: e.target.value })}
                            {...fieldA11y(ids.block(i), error)}
                            className={`input w-[6.5rem] py-1.5 tabular-nums ${error ? INVALID_INPUT : ""}`}
                          />
                          <button
                            type="button"
                            onClick={() => setForm((f) => f && { ...f, blocks: f.blocks.filter((_, j) => j !== i) })}
                            className="btn-ghost btn-sm h-8 w-8 p-0 text-slate-400 hover:text-red-700"
                            aria-label={`Quitar franja ${i + 1}`}
                          >
                            <X className="h-4 w-4" aria-hidden />
                          </button>
                        </div>
                        <FieldError id={ids.block(i)} error={error} className="mt-1" />
                      </li>
                    );
                  })}
                  <li>
                    <button
                      type="button"
                      disabled={form.blocks.length >= MAX_DAY_BLOCKS}
                      onClick={() => setForm((f) => f && { ...f, blocks: [...f.blocks, { start: "15:00", end: "17:00" }] })}
                      className="btn-ghost btn-sm"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden />
                      Añadir franja
                    </button>
                  </li>
                </ul>
              )}

              {message && <FormMessage type="error">{message}</FormMessage>}

              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={save} disabled={saving} className="btn-primary btn-sm">
                  {saving && <Spinner className="h-3 w-3" />}
                  Guardar fecha
                </button>
                <button type="button" onClick={() => setForm(null)} disabled={saving} className="btn-ghost btn-sm">
                  Cancelar
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => open(today)} className="btn-secondary btn-sm">
              <CalendarPlus className="h-3.5 w-3.5" aria-hidden />
              Añadir fecha
            </button>
          )}
        </>
      )}
    </div>
  );
}
