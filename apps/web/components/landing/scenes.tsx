import { Briefcase, CalendarDays, Check, FileText, LayoutGrid, ListChecks, Mail, MessageSquare, Paperclip, Sparkles } from "lucide-react";

/**
 * Escenas de la demostración del landing, hechas con la propia interfaz.
 * Datos de ejemplo (no de clientes reales); decorativas.
 */

const CASES = [
  { title: "Demanda laboral — despido", who: "Nombre", badge: "En curso", tone: "bg-slate-100 text-slate-700" },
  { title: "Constitución de compañía", who: "Grupo Andes S.A.", badge: "Nuevo", tone: "bg-amber-100 text-amber-800" },
  { title: "Accidente de tránsito", who: "Nombre", badge: "En revisión", tone: "bg-slate-100 text-slate-600" },
  { title: "Divorcio por mutuo acuerdo", who: "Nombre", badge: "En curso", tone: "bg-slate-100 text-slate-700" },
];

export function FirmView() {
  const nav = [
    { icon: LayoutGrid, label: "Panel", on: true },
    { icon: Briefcase, label: "Casos" },
    { icon: CalendarDays, label: "Agenda" },
    { icon: ListChecks, label: "Plazos" },
  ];
  return (
    <div className="flex text-left">
      <aside className="hidden w-44 shrink-0 border-r border-slate-100 p-3 md:block">
        {nav.map(({ icon: Icon, label, on }) => (
          <div
            key={label}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] ${
              on ? "bg-brand-100/70 font-medium text-brand-700" : "text-slate-500"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </div>
        ))}
      </aside>
      <div className="min-w-0 flex-1 p-4 sm:p-5">
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">Buenos días</p>
        <p className="text-xs text-slate-500">Esto es lo que tiene tu firma hoy</p>
        <div className="mt-4 grid grid-cols-3 gap-2.5">
          {[
            ["Casos activos", "24"],
            ["Citas hoy", "3"],
            ["Plazos vencidos", "1"],
          ].map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-100 p-3">
              <div className="truncate text-[10px] font-medium uppercase tracking-wide text-slate-400">{label}</div>
              <div className="mt-1 text-xl font-semibold tabular-nums tracking-[-0.02em] text-slate-900">{value}</div>
            </div>
          ))}
        </div>
        <ul className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-100">
          {CASES.map((c, i) => (
            <li key={c.title} className={`flex items-center justify-between gap-3 px-3 py-2.5 ${i > 2 ? "hidden sm:flex" : ""}`}>
              <div className="min-w-0">
                <div className="truncate text-[13px] font-medium text-brand-700">{c.title}</div>
                <div className="text-[11px] text-slate-400">{c.who}</div>
              </div>
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ${c.tone}`}>{c.badge}</span>
            </li>
          ))}
        </ul>
      </div>
      <aside className="hidden w-56 shrink-0 border-l border-slate-100 p-4 lg:block">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Hoy</p>
        <div className="mt-3 space-y-2">
          {[
            ["09:00", "Nombre", "Revisión de la demanda"],
            ["11:30", "Grupo Andes S.A.", "Firma de estatutos"],
          ].map(([time, who, what]) => (
            <div key={time} className="rounded-xl bg-brand-50 px-3 py-2.5">
              <div className="text-[11px] font-semibold tabular-nums text-brand-700">{time}</div>
              <div className="text-[12.5px] font-medium text-slate-900">{who}</div>
              <div className="text-[11px] text-slate-500">{what}</div>
            </div>
          ))}
          <div className="rounded-xl border border-accent/25 bg-accent/[0.06] px-3 py-2.5">
            <div className="text-[11px] font-semibold text-accent">Vence hoy</div>
            <div className="text-[12.5px] font-medium text-slate-900">Contestar demanda</div>
            <div className="text-[11px] text-slate-500">Accidente de tránsito</div>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function ClientView() {
  const steps = [
    { label: "Solicitud", done: true },
    { label: "Aceptado", done: true },
    { label: "En curso", current: true },
    { label: "Resuelto" },
  ];
  return (
    <div className="grid gap-4 p-4 text-left sm:p-5 md:grid-cols-[1.4fr_1fr]">
      <div className="min-w-0">
        <p className="text-[15px] font-semibold tracking-[-0.01em] text-slate-900">Hola, Nombre</p>
        <p className="text-xs text-slate-500">Así va tu caso</p>
        <div className="mt-4 rounded-xl border border-slate-100 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="truncate text-[13px] font-medium text-brand-700">Demanda laboral — despido</div>
              <div className="text-[11px] text-slate-400">Abogada: Nombre</div>
            </div>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10.5px] font-semibold text-slate-700">
              En curso
            </span>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1">
            {steps.map((s) => (
              <li key={s.label} className="flex flex-col gap-1.5">
                <span
                  className={`h-1.5 rounded-full ${s.done ? "bg-brand-600" : s.current ? "bg-brand-300" : "bg-slate-100"}`}
                />
                <span className={`flex items-center gap-1 text-[10.5px] ${s.done || s.current ? "text-slate-700" : "text-slate-400"}`}>
                  {s.done && <Check className="h-3 w-3 text-brand-700" />}
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-3 hidden rounded-xl border border-slate-100 md:block">
          <p className="border-b border-slate-100 px-3 py-2 text-[11px] font-medium uppercase tracking-wide text-slate-400">
            Documentos compartidos
          </p>
          {["Demanda presentada.pdf", "Liquidación de haberes.pdf"].map((name) => (
            <div key={name} className="flex items-center gap-2.5 px-3 py-2 text-[12.5px] text-slate-700">
              <FileText className="h-4 w-4 shrink-0 text-slate-400" />
              <span className="truncate">{name}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-3">
        <div className="rounded-xl bg-brand-50 p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-brand-700">
            <CalendarDays className="h-3.5 w-3.5" />
            Próxima cita
          </div>
          <div className="mt-1 text-[13px] font-semibold text-slate-900">Lunes 09:00</div>
          <div className="text-[11px] text-slate-500">Revisión de la demanda · Presencial</div>
        </div>
        <div className="hidden rounded-xl border border-slate-100 p-3.5 md:block">
          <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-500">
            <MessageSquare className="h-3.5 w-3.5" />
            Mensajes
          </div>
          <div className="mt-2.5 max-w-[95%] rounded-2xl rounded-tl-md bg-slate-100 px-3 py-2 text-[12px] leading-snug text-slate-700">
            Ya presentamos la demanda. Te aviso en cuanto haya fecha de audiencia.
          </div>
          <div className="ml-auto mt-2 w-fit max-w-[85%] rounded-2xl rounded-tr-md bg-brand-600 px-3 py-2 text-[12px] leading-snug text-white">
            ¡Gracias! Te adjunto el contrato.
          </div>
          <div className="mt-1.5 flex items-center justify-end gap-1 text-[10.5px] text-slate-400">
            <Paperclip className="h-3 w-3" />
            Contrato de trabajo.pdf
          </div>
        </div>
      </div>
    </div>
  );
}

/** Paso 1: la providencia como un pliego, con el término resaltado. */
export function Ruling() {
  return (
    <div className="scene-in">
      <div className="rounded-[14px] bg-[#fbf8f1] p-6 text-[#2a2620] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8a7f6d]">Unidad Judicial Civil · Proceso 09332-2026-00451</p>
        <p className="mt-3 font-display text-[15px] font-semibold">PROVIDENCIA</p>
        <p className="mt-2 font-display text-[14px] leading-[1.75] text-[#3d372e]">
          Agréguese al proceso el escrito presentado. En lo principal, se concede a la parte actora el{" "}
          <mark className="scene-mark rounded-[3px] px-0.5 text-[#2a2620]">término de tres (3) días</mark> para que aclare la
          demanda, bajo prevención de archivo. Notifíquese.
        </p>
        <div className="mt-4 border-t border-[#e7e0d2] pt-3 text-[11px] text-[#8a7f6d]">Notificada el jueves 3 de diciembre de 2026</div>
      </div>
      <div className="scene-chip mt-4 flex justify-end">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-light/15 px-3 py-1.5 text-xs font-medium text-accent-light ring-1 ring-accent-light/30">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Encontrado en el texto: 3 días hábiles
        </span>
      </div>
    </div>
  );
}

/** Paso 2: semana del calendario; el fin de semana no cuenta. */
export function TermCalendar() {
  const days: { d: number; label: string; kind: "notified" | "count" | "weekend" | "due" | "rest"; n?: number }[] = [
    { d: 3, label: "jue", kind: "notified" },
    { d: 4, label: "vie", kind: "count", n: 1 },
    { d: 5, label: "sáb", kind: "weekend" },
    { d: 6, label: "dom", kind: "weekend" },
    { d: 7, label: "lun", kind: "count", n: 2 },
    { d: 8, label: "mar", kind: "due", n: 3 },
    { d: 9, label: "mié", kind: "rest" },
  ];
  return (
    <div className="scene-in text-white" style={{ animationDelay: "220ms" }}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Diciembre 2026</p>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <div
            key={day.d}
            className={`flex aspect-[3/4] flex-col items-center justify-between rounded-xl py-2 text-center ${
              day.kind === "due"
                ? "bg-accent text-accent-ink shadow-[0_12px_30px_-10px_rgb(140_112_78/0.7)]"
                : day.kind === "weekend"
                  ? "bg-[repeating-linear-gradient(135deg,rgba(255,255,255,0.05)_0_6px,transparent_6px_12px)] text-white/35"
                  : day.kind === "notified"
                    ? "bg-white/10 text-white ring-1 ring-white/25"
                    : day.kind === "count"
                      ? "bg-white/[0.06] text-white"
                      : "text-white/30"
            }`}
          >
            <span className="text-[10px] uppercase tracking-wide opacity-70">{day.label}</span>
            <span className="font-display text-xl tabular-nums">{day.d}</span>
            <span className="h-3 text-[10px] font-semibold tabular-nums">{day.n ? `día ${day.n}` : day.kind === "notified" ? "notif." : ""}</span>
          </div>
        ))}
      </div>
      <div className="mt-6 rounded-2xl bg-white/[0.06] p-4 ring-1 ring-white/10">
        <p className="text-sm">
          Vence el <strong className="font-semibold text-accent-light">martes 8 de diciembre</strong>, al terminar el día.
        </p>
        <p className="mt-1 text-xs text-white/55">3 días hábiles desde el día siguiente a la notificación · se saltaron 2 días de fin de semana</p>
        <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-3 text-xs">
          <span className="text-white/80">Tarea: Aclarar la demanda</span>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-white/70">Luis Abogado</span>
        </div>
      </div>
    </div>
  );
}

/** Paso 3: lo que recibe el cliente en su móvil. */
export function ClientPhone() {
  return (
    <div className="scene-in mx-auto w-[260px]">
      <div className="rounded-[38px] border border-white/15 bg-[#1a1917] p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)]">
        <div className="overflow-hidden rounded-[30px] bg-[#f6f1e7]">
          <div className="flex justify-center pt-2.5">
            <span className="h-1.5 w-16 rounded-full bg-[#2a2620]/15" />
          </div>
          <div className="px-4 pb-5 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a7f6d]">Tu caso</p>
            <p className="mt-1 font-display text-[17px] font-semibold leading-tight text-[#24221f]">Demanda laboral</p>
            <div className="mt-4 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#8c704e]">Movimiento del proceso</p>
              <p className="mt-1 text-[12px] font-medium text-[#2a2620]">Providencia notificada el 3 de diciembre</p>
              <div className="mt-2.5 rounded-xl bg-[#f3efe6] p-2.5">
                <p className="text-[10px] font-semibold text-[#8a7f6d]">Mensaje de tu abogado</p>
                <p className="mt-0.5 text-[12px] leading-snug text-[#2a2620]">
                  El juez pidió aclarar la demanda. Lo presentamos esta semana; no tienes que hacer nada.
                </p>
              </div>
            </div>
            <div className="scene-toast mt-3 flex items-center gap-2.5 rounded-2xl bg-[#24221f] p-3 text-white">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-ink">
                <Mail className="h-3.5 w-3.5" aria-hidden />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-semibold">Movimiento en el proceso de tu caso</span>
                <span className="block truncate text-[10px] text-white/60">También te lo enviamos por email</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
