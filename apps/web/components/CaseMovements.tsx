"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Ban, Eye, Gavel, Mail, Plus, Scale, Sparkles, X } from "lucide-react";
import { nestFetch } from "@/lib/nest-api";
import { MAX_TERM_DAYS, formatYmdLong, formatYmdShort, todayYmd } from "@/lib/terms";
import { MOVEMENT_KINDS, MOVEMENT_LIMITS, MovementKind, suggestKind, suggestTermDays } from "@/lib/movements";
import { formatDue } from "@/lib/tasks";
import { LIMITS, Schema, clean, rules } from "@/lib/validation";
import { applyFilter, filters } from "@/lib/input-filters";
import { EmptyState, FormMessage, Spinner, errorMessage } from "./ui";
import { FieldError, INVALID_INPUT, fieldA11y } from "./form/FieldError";
import { useFieldErrors } from "./form/useFieldErrors";
import { Badge } from "./staff/primitives";
import { TermPreview, useTermPreview } from "./CaseTasks";

export type MovementItem = {
  id: string;
  kind: string;
  label: string;
  /** AAAA-MM-DD */
  notifiedOn: string;
  text: string;
  clientSummary: string | null;
  createdAt: string;
  author: { id: string; name: string };
  task: { id: string; title: string; dueAt: string; done: boolean; termDays: number | null } | null;
  /** Anulado por error de registro: el cliente ya no lo ve */
  voidedAt?: string | null;
  voidReason?: string | null;
  voidedBy?: { id: string; name: string } | null;
};

type Field = "notifiedOn" | "text" | "termDays" | "taskTitle" | "summary";
const ORDER: readonly Field[] = ["notifiedOn", "text", "termDays", "taskTitle", "summary"];
const IDS: Record<Field, string> = {
  notifiedOn: "mv-notified",
  text: "mv-text",
  termDays: "mv-days",
  taskTitle: "mv-task",
  summary: "mv-summary",
};

/**
 * Movimientos del proceso judicial. El abogado pega la providencia que vio en el SATJE o le llegó
 * al casillero: Bogados propone el término que encuentra en el texto, calcula el vencimiento en
 * días hábiles (el abogado lo confirma) y, si él quiere, se lo explica al cliente en su portal.
 */
export function CaseMovements({
  caseId,
  initial,
  staff,
  defaultAssigneeId,
  clientName,
  timeZone,
  canManageHolidays,
  currentUserId,
  isAdmin,
}: {
  caseId: string;
  /** Quien registró un movimiento o un admin puede anularlo */
  currentUserId: string;
  isAdmin: boolean;
  initial: MovementItem[];
  staff: { id: string; name: string }[];
  /** El abogado del caso (o quien registra, si no hay) */
  defaultAssigneeId: string;
  /** Sin cliente no hay a quién explicarle el movimiento */
  clientName: string | null;
  timeZone: string;
  canManageHolidays: boolean;
}) {
  const [items, setItems] = useState(initial);
  useEffect(() => setItems(initial), [initial]);
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<MovementKind>("providencia");
  const [kindTouched, setKindTouched] = useState(false);
  const [notifiedOn, setNotifiedOn] = useState(() => todayYmd());
  const [text, setText] = useState("");
  const [withTerm, setWithTerm] = useState(false);
  const [termTouched, setTermTouched] = useState(false);
  const [termDays, setTermDays] = useState("");
  const [suggested, setSuggested] = useState<number | null>(null);
  const [taskTitle, setTaskTitle] = useState("");
  const [assigneeId, setAssigneeId] = useState(defaultAssigneeId);
  const [explain, setExplain] = useState(false);
  const [summary, setSummary] = useState("");
  const [notifyClient, setNotifyClient] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const router = useRouter();

  const today = todayYmd();
  const days = Number(termDays);
  const termValid = withTerm && !!notifiedOn && Number.isInteger(days) && days >= 1 && days <= MAX_TERM_DAYS;
  const preview = useTermPreview(termValid ? notifiedOn : null, termValid ? days : null);

  const schema: Schema<Field> = {
    notifiedOn: [
      rules.required("Indica la fecha en que te notificaron."),
      rules.date(),
      rules.dateBetween(null, today, "La fecha de notificación no puede ser futura."),
    ],
    text: [
      rules.required("Pega el texto de la providencia."),
      rules.minLength(MOVEMENT_LIMITS.textMin, `Escribe al menos ${MOVEMENT_LIMITS.textMin} caracteres.`),
      rules.maxLength(MOVEMENT_LIMITS.text),
    ],
    ...(withTerm
      ? {
          termDays: [
            rules.required("Indica los días hábiles del término."),
            rules.integer(
              LIMITS.termDays.min,
              LIMITS.termDays.max,
              `El término debe ser de ${LIMITS.termDays.min} a ${LIMITS.termDays.max} días hábiles (número entero).`,
            ),
          ],
          taskTitle: [
            rules.required("Escribe qué hay que hacer en este término."),
            rules.minLength(LIMITS.taskTitle.min, `Escribe al menos ${LIMITS.taskTitle.min} caracteres.`),
            rules.maxLength(LIMITS.taskTitle.max),
          ],
        }
      : {}),
    ...(explain
      ? {
          summary: [
            rules.required("Escribe la explicación para el cliente o desmarca la opción."),
            rules.maxLength(MOVEMENT_LIMITS.summary),
          ],
        }
      : {}),
  };
  const v = useFieldErrors<Field>(schema, ORDER, (k) => IDS[k]);
  const errors = v.errors;
  const a11y = (k: Field) => ({ id: IDS[k], ...fieldA11y(IDS[k], errors[k]) });
  const invalid = (k: Field) => (errors[k] ? INVALID_INPUT : "");

  /** Al pegar el texto: proponer el tipo y el término que menciona (sin pisar lo que el abogado ya eligió). */
  function onTextChange(value: string) {
    setText(value);
    v.change("text", value);
    if (!kindTouched) setKind(suggestKind(value) ?? "providencia");
    const found = suggestTermDays(value);
    setSuggested(found);
    if (!termTouched) {
      setWithTerm(found !== null);
      setTermDays(found !== null ? String(found) : "");
    }
  }

  function reset() {
    setKind("providencia");
    setKindTouched(false);
    setNotifiedOn(todayYmd());
    setText("");
    setWithTerm(false);
    setTermTouched(false);
    setTermDays("");
    setSuggested(null);
    setTaskTitle("");
    setAssigneeId(defaultAssigneeId);
    setExplain(false);
    setSummary("");
    setNotifyClient(true);
    v.reset();
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setMessage(null);
    const cleanText = clean(text);
    const cleanTitle = clean(taskTitle);
    const cleanSummary = clean(summary);
    if (
      !v.submit({
        notifiedOn,
        text: cleanText,
        termDays: termDays.trim(),
        taskTitle: cleanTitle,
        summary: cleanSummary,
      })
    )
      return;
    if (withTerm && !preview.data) {
      // El vencimiento lo calcula el servidor: sin vista previa no se guarda a ciegas
      if (!preview.loading) setMessage({ type: "error", text: preview.error ?? "No se pudo calcular el vencimiento." });
      return;
    }
    setLoading(true);
    try {
      const created = await nestFetch<MovementItem>(`/cases/${caseId}/movements`, {
        method: "POST",
        body: JSON.stringify({
          kind,
          notifiedOn,
          text: cleanText,
          ...(withTerm ? { termDays: days, taskTitle: cleanTitle, assigneeId: assigneeId || undefined } : {}),
          ...(explain && clientName ? { clientSummary: cleanSummary, notifyClient } : {}),
        }),
      });
      setItems((list) => [created, ...list]);
      const parts = ["Movimiento registrado"];
      if (withTerm && preview.data) parts.push(`término hasta el ${formatYmdLong(preview.data.dueOn)} en Tareas y plazos`);
      if (explain && clientName) parts.push(notifyClient ? `explicado a ${clientName} en su portal y por email` : `explicado a ${clientName} en su portal`);
      setMessage({ type: "success", text: `${parts.join(" · ")}.` });
      reset();
      setOpen(false);
      router.refresh();
    } catch (err) {
      setMessage({ type: "error", text: errorMessage(err, "No se pudo registrar el movimiento.") });
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="card" aria-labelledby="movements-title">
      <div className="card-header">
        <h2 id="movements-title" className="card-title flex min-w-0 items-center gap-2">
          <Gavel className="h-4 w-4 text-slate-500" aria-hidden />
          Movimientos del proceso
        </h2>
        {!open && (
          <button
            type="button"
            onClick={() => { setOpen(true); setMessage(null); }}
            className="btn-secondary btn-sm shrink-0 whitespace-nowrap"
            aria-label="Registrar movimiento"
            title="Registrar una providencia, auto o sentencia"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden />
            Registrar
          </button>
        )}
      </div>

      {message && !open && (
        <div className="px-4 pt-3 sm:px-5">
          <FormMessage type={message.type}>{message.text}</FormMessage>
        </div>
      )}

      {open && (
        <form onSubmit={onSubmit} noValidate aria-busy={loading} className="space-y-3 border-b border-slate-900/[0.06] bg-slate-900/[0.015] px-4 py-4 sm:px-5">
          <div className="flex items-start justify-between gap-3">
            <p className="text-xs leading-relaxed text-slate-600">
              Pega la providencia tal como aparece en el SATJE o en tu casillero electrónico. Bogados propone el
              término que encuentre; tú lo confirmas.
            </p>
            <button
              type="button"
              onClick={() => { setOpen(false); reset(); setMessage(null); }}
              className="btn-ghost btn-sm -mr-1.5 h-7 w-7 shrink-0 p-0 text-slate-500"
              aria-label="Cerrar"
              title="Cerrar"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>

          <div className="grid gap-2 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-600">
              Tipo
              <select
                value={kind}
                onChange={(e) => { setKind(e.target.value as MovementKind); setKindTouched(true); }}
                className="input mt-1"
              >
                {MOVEMENT_KINDS.map(([value, label]) => (
                  <option key={value} value={value}>{label}</option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Notificado el
              <input
                {...a11y("notifiedOn")}
                type="date"
                value={notifiedOn}
                max={today}
                onChange={(e) => { setNotifiedOn(e.target.value); v.change("notifiedOn", e.target.value); }}
                onBlur={(e) => v.blur("notifiedOn", e.target.value)}
                required
                className={`input mt-1 ${invalid("notifiedOn")}`}
              />
            </label>
          </div>
          <FieldError id={IDS.notifiedOn} error={errors.notifiedOn} className="mt-0" />

          <div>
            <label htmlFor={IDS.text} className="block text-xs font-medium text-slate-600">
              Texto de la providencia
            </label>
            <textarea
              {...a11y("text")}
              value={text}
              onChange={(e) => onTextChange(e.target.value)}
              onBlur={(e) => text && v.blur("text", clean(e.target.value))}
              rows={5}
              maxLength={MOVEMENT_LIMITS.text}
              required
              placeholder="Ej.: Agréguese a los autos el escrito presentado… se concede a la parte demandada el término de tres (3) días para que…"
              className={`input mt-1 resize-y leading-relaxed ${invalid("text")}`}
            />
            <FieldError id={IDS.text} error={errors.text} />
          </div>

          {/* Término */}
          <fieldset className="space-y-2 rounded-[10px] border border-slate-900/[0.08] bg-surface px-3 py-3">
            <legend className="sr-only">Término</legend>
            <label className="flex items-center gap-2 text-[13px] text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={withTerm}
                onChange={(e) => { setWithTerm(e.target.checked); setTermTouched(true); if (!e.target.checked) v.reset(); }}
              />
              <Scale className="h-3.5 w-3.5 text-slate-500" aria-hidden />
              Abre un término
              {suggested !== null && !termTouched && (
                <Badge tone="brand" icon={Sparkles}>
                  Encontrado en el texto: {suggested} {suggested === 1 ? "día" : "días"}
                </Badge>
              )}
            </label>
            {withTerm && (
              <>
                <div className="grid grid-cols-[1fr_auto] gap-2">
                  <label className="block text-xs font-medium text-slate-600">
                    Qué hay que hacer
                    <input
                      {...a11y("taskTitle")}
                      value={taskTitle}
                      onChange={(e) => { setTaskTitle(e.target.value); v.change("taskTitle", e.target.value); }}
                      onBlur={(e) => taskTitle && v.blur("taskTitle", clean(e.target.value))}
                      maxLength={LIMITS.taskTitle.max}
                      placeholder="Ej.: Completar la demanda"
                      className={`input mt-1 ${invalid("taskTitle")}`}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Días hábiles
                    <input
                      {...a11y("termDays")}
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={2}
                      value={termDays}
                      onChange={(e) => {
                        const d = applyFilter(e.target, filters.digits);
                        setTermDays(d);
                        setTermTouched(true);
                        v.change("termDays", d);
                      }}
                      onBlur={(e) => v.blur("termDays", e.target.value)}
                      className={`input mt-1 block w-24 ${invalid("termDays")}`}
                    />
                  </label>
                </div>
                <FieldError id={IDS.taskTitle} error={errors.taskTitle} className="mt-0" />
                <FieldError id={IDS.termDays} error={errors.termDays} className="mt-0" />
                <label className="block text-xs font-medium text-slate-600">
                  Responsable
                  <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className="input mt-1">
                    {staff.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </label>
                <TermPreview state={preview} canManageHolidays={canManageHolidays} />
              </>
            )}
          </fieldset>

          {/* Explicación al cliente */}
          <fieldset className="space-y-2 rounded-[10px] border border-slate-900/[0.08] bg-surface px-3 py-3">
            <legend className="sr-only">Explicación para el cliente</legend>
            <label className={`flex items-center gap-2 text-[13px] ${clientName ? "text-slate-700" : "text-slate-400"}`}>
              <input
                type="checkbox"
                className="h-4 w-4 accent-brand-600"
                checked={explain && !!clientName}
                disabled={!clientName}
                onChange={(e) => setExplain(e.target.checked)}
              />
              <Eye className="h-3.5 w-3.5" aria-hidden />
              {clientName ? `Explicárselo a ${clientName}` : "El caso no tiene cliente al que explicárselo"}
            </label>
            {explain && clientName && (
              <>
                <textarea
                  {...a11y("summary")}
                  aria-label="Explicación para el cliente"
                  value={summary}
                  onChange={(e) => { setSummary(e.target.value); v.change("summary", e.target.value); }}
                  rows={3}
                  maxLength={MOVEMENT_LIMITS.summary}
                  placeholder="En palabras sencillas: qué pasó y cuál es el siguiente paso. Ej.: El juez nos pidió completar un documento; lo presentaremos esta semana."
                  className={`input resize-y leading-relaxed ${invalid("summary")}`}
                />
                <FieldError id={IDS.summary} error={errors.summary} />
                <p className="text-[11px] text-slate-500">
                  El cliente ve solo esta explicación, nunca el texto de la providencia.
                </p>
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    className="h-3.5 w-3.5 accent-brand-600"
                    checked={notifyClient}
                    onChange={(e) => setNotifyClient(e.target.checked)}
                  />
                  <Mail className="h-3.5 w-3.5 text-slate-500" aria-hidden />
                  Avisarle también por email
                </label>
              </>
            )}
          </fieldset>

          <button type="submit" disabled={loading || (withTerm && preview.loading)} className="btn-primary w-full">
            {loading && <Spinner />}
            {loading ? "Registrando…" : withTerm ? "Registrar y crear el término" : "Registrar movimiento"}
          </button>
          {message && <FormMessage type={message.type}>{message.text}</FormMessage>}
        </form>
      )}

      {items.length === 0 ? (
        !open && (
          <EmptyState
            icon={Gavel}
            title="Sin movimientos registrados"
            hint="Cuando veas una providencia nueva en el SATJE o en tu casillero, regístrala aquí: Bogados calcula el término y puedes explicársela al cliente."
          />
        )
      ) : (
        <ol className="max-h-[28rem] divide-y divide-slate-900/[0.06] overflow-y-auto">
          {items.map((m) => (
            <MovementRow
              key={m.id}
              m={m}
              caseId={caseId}
              timeZone={timeZone}
              canVoid={!m.voidedAt && (isAdmin || m.author.id === currentUserId)}
              onVoided={(updated) => {
                setItems((list) => list.map((x) => (x.id === updated.id ? updated : x)));
                router.refresh();
              }}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

const VOID_REASON = { min: 5, max: 500 } as const;

/** Un movimiento de la lista, con su anulación (motivo obligatorio) si se registró por error. */
function MovementRow({
  m,
  caseId,
  timeZone,
  canVoid,
  onVoided,
}: {
  m: MovementItem;
  caseId: string;
  timeZone: string;
  canVoid: boolean;
  onVoided: (updated: MovementItem) => void;
}) {
  const [voiding, setVoiding] = useState(false);
  const [reason, setReason] = useState("");
  const [deleteTask, setDeleteTask] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const voided = Boolean(m.voidedAt);
  const reasonId = `mv-void-${m.id}`;

  async function confirmVoid(e: FormEvent) {
    e.preventDefault();
    const text = clean(reason);
    if (text.length < VOID_REASON.min) {
      setError(`Explica en al menos ${VOID_REASON.min} caracteres por qué se anula.`);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const updated = await nestFetch<MovementItem>(`/cases/${caseId}/movements/${m.id}/void`, {
        method: "POST",
        body: JSON.stringify({ reason: text, deleteTask: Boolean(m.task && !m.task.done && deleteTask) }),
      });
      onVoided(updated);
      setVoiding(false);
    } catch (err) {
      setError(errorMessage(err, "No se pudo anular el movimiento."));
    } finally {
      setLoading(false);
    }
  }

  return (
    <li className={`px-4 py-3 text-sm [overflow-wrap:anywhere] sm:px-5 ${voided ? "bg-slate-900/[0.02]" : ""}`}>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={`font-medium ${voided ? "text-slate-500 line-through" : "text-slate-900"}`}>{m.label}</span>
            <span className="text-xs tabular-nums text-slate-500">notificación: {formatYmdShort(m.notifiedOn)}</span>
            <span aria-hidden className="text-slate-300">·</span>
            <span className="text-xs text-slate-500">{m.author.name}</span>
            {voided && (
              <Badge tone="red" icon={Ban}>
                Anulado
              </Badge>
            )}
          </div>
          <details className="group mt-1">
            <summary
              className={`line-clamp-2 cursor-pointer whitespace-pre-wrap text-[13px] leading-relaxed group-open:line-clamp-none ${
                voided ? "text-slate-400" : "text-slate-600"
              }`}
            >
              {m.text}
            </summary>
          </details>
        </div>
        {canVoid && !voiding && (
          <button
            type="button"
            onClick={() => setVoiding(true)}
            className="btn-ghost btn-sm -mr-1.5 h-7 shrink-0 px-2 text-xs text-slate-500 hover:text-red-700"
            aria-label={`Anular ${m.label.toLowerCase()} del ${formatYmdShort(m.notifiedOn)}`}
            title="Anular: registrado por error"
          >
            <Ban className="h-3.5 w-3.5" aria-hidden />
            Anular
          </button>
        )}
      </div>

      {voided ? (
        <p className="mt-1.5 text-xs text-slate-500">
          Anulado{m.voidedBy ? ` por ${m.voidedBy.name}` : ""}: {m.voidReason}
          {m.clientSummary ? " · El cliente ya no lo ve en su portal." : ""}
        </p>
      ) : (
        <>
          {(m.task || m.clientSummary) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {m.task && (
                <Badge tone={m.task.done ? "slate" : "brand"} icon={Scale}>
                  {m.task.done ? "Término cumplido" : `Vence ${formatDue(m.task.dueAt, timeZone)}`}
                </Badge>
              )}
              {m.clientSummary && (
                <Badge tone="sky" icon={Eye}>
                  Explicado al cliente
                </Badge>
              )}
            </div>
          )}
          {m.clientSummary && (
            <p className="mt-1.5 rounded-md bg-sky-50 px-2 py-1.5 text-xs leading-relaxed text-sky-900">{m.clientSummary}</p>
          )}
        </>
      )}

      {voiding && (
        <form onSubmit={confirmVoid} noValidate className="mt-2 space-y-2 rounded-[10px] border border-red-200 bg-red-50/60 p-3">
          <label htmlFor={reasonId} className="block text-xs font-medium text-slate-700">
            ¿Por qué se anula? Queda registrado.
          </label>
          <input
            id={reasonId}
            value={reason}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            maxLength={VOID_REASON.max}
            placeholder="Ej.: Registrado en el caso equivocado"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${reasonId}-err` : undefined}
            className={`input ${error ? INVALID_INPUT : ""}`}
            autoFocus
          />
          {m.task && !m.task.done && (
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                className="h-3.5 w-3.5 accent-brand-600"
                checked={deleteTask}
                onChange={(e) => setDeleteTask(e.target.checked)}
              />
              Borrar también su término pendiente («{m.task.title}»)
            </label>
          )}
          {m.clientSummary && (
            <p className="text-[11px] text-slate-600">El cliente dejará de verlo en su portal.</p>
          )}
          {error && (
            <p id={`${reasonId}-err`} className="text-xs text-red-700">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={loading}
              className="btn btn-sm bg-red-600 text-white shadow-[0_1px_2px_rgb(23_21_17/0.2)] hover:bg-red-700"
            >
              {loading ? <Spinner className="h-3.5 w-3.5" /> : <Ban className="h-3.5 w-3.5" aria-hidden />}
              {loading ? "Anulando…" : "Anular movimiento"}
            </button>
            <button
              type="button"
              onClick={() => {
                setVoiding(false);
                setError(null);
              }}
              disabled={loading}
              className="btn-secondary btn-sm"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}
    </li>
  );
}
