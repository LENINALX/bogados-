"use client";

import { useEffect, useRef, useState } from "react";
import { BellRing, CalendarCheck2, FileText, Mail, Sparkles } from "lucide-react";

/**
 * «Del juzgado a tu cliente»: el núcleo de Bogados contado con el scroll.
 * En escritorio el texto avanza y la escena de la derecha queda fija y cambia con cada paso;
 * en móvil cada paso lleva su escena debajo. Datos de ejemplo (no de clientes reales).
 */
const STEPS = [
  {
    icon: FileText,
    kicker: "01 · Llega la providencia",
    title: "Pegas el texto del SATJE o del casillero.",
    text: "Bogados reconoce el tipo de movimiento y encuentra el término escrito en la providencia, aunque venga en letras y en número.",
  },
  {
    icon: CalendarCheck2,
    kicker: "02 · Se calcula el término",
    title: "Días hábiles, fines de semana y feriados de tu firma.",
    text: "El vencimiento se cuenta desde el día siguiente a la notificación y se convierte en una tarea con responsable. Tú lo confirmas.",
  },
  {
    icon: BellRing,
    kicker: "03 · Tu cliente lo entiende",
    title: "Una explicación en palabras sencillas, nunca el texto procesal.",
    text: "La ve en su portal y le llega por email. Menos llamadas preguntando cómo va su caso.",
  },
] as const;

export function ProcessStory() {
  const [active, setActive] = useState(0);
  const refs = useRef<(HTMLLIElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) setActive(Number((e.target as HTMLElement).dataset.step));
        }
      },
      // Cuenta como activo el paso que cruza la franja central de la pantalla
      { rootMargin: "-45% 0px -45% 0px" },
    );
    refs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-16">
      <ol className="lg:py-[18vh]">
        {STEPS.map((s, i) => (
          <li
            key={s.kicker}
            ref={(el) => {
              refs.current[i] = el;
            }}
            data-step={i}
            data-active={active === i}
            className="story-step flex flex-col justify-center py-8 lg:min-h-[62vh] lg:py-0"
          >
            <p className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">
              <s.icon className="h-4 w-4" aria-hidden />
              {s.kicker}
            </p>
            <h3 className="mt-4 max-w-md text-balance font-display text-[clamp(1.6rem,2.6vw,2.25rem)] font-medium leading-[1.12] tracking-[-0.02em] text-brand-900">
              {s.title}
            </h3>
            <p className="mt-4 max-w-md text-pretty text-[1.0625rem] leading-relaxed text-slate-500">{s.text}</p>
            {/* Móvil: la escena va con su paso */}
            <div className="mt-8 lg:hidden">
              <Scene step={i} />
            </div>
          </li>
        ))}
      </ol>

      {/* Escritorio: escena fija que cambia con el paso activo */}
      <div className="hidden lg:block">
        <div className="sticky top-[14vh] h-[72vh] min-h-[520px]">
          <div className="story-stage relative h-full overflow-hidden rounded-[28px] border border-slate-900/[0.08] bg-[#0f1a17] shadow-[0_40px_80px_-40px_rgb(15_26_23/0.55)]">
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_80%_0%,rgba(196,110,86,0.22),transparent_70%),radial-gradient(60%_60%_at_0%_100%,rgba(98,150,124,0.22),transparent_70%)]" />
            <div aria-hidden className="hero-grain pointer-events-none absolute inset-0 opacity-[0.08] mix-blend-overlay" />
            {STEPS.map((s, i) => (
              <div key={s.kicker} data-active={active === i} aria-hidden={active !== i} className="story-scene absolute inset-0 flex items-center justify-center p-10">
                <Scene step={i} dark />
              </div>
            ))}
            {/* Progreso */}
            <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 gap-2" aria-hidden>
              {STEPS.map((s, i) => (
                <span key={s.kicker} className={`h-1.5 rounded-full transition-all duration-500 ${active === i ? "w-8 bg-accent-light" : "w-1.5 bg-white/25"}`} />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function Scene({ step, dark = false }: { step: number; dark?: boolean }) {
  const frame = dark ? "" : "rounded-[24px] bg-[#0f1a17] p-6 sm:p-8";
  return <div className={`w-full max-w-md ${frame}`}>{step === 0 ? <Ruling /> : step === 1 ? <TermCalendar /> : <ClientPhone />}</div>;
}

/** Paso 1: la providencia como un pliego, con el término resaltado. */
function Ruling() {
  return (
    <div className="story-float">
      <div className="rounded-[14px] bg-[#fbf8f1] p-6 text-[#2a2620] shadow-[0_30px_60px_-30px_rgb(0_0_0/0.6)]">
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#8a7f6d]">Unidad Judicial Civil · Proceso 09332-2026-00451</p>
        <p className="mt-3 font-display text-[15px] font-semibold">PROVIDENCIA</p>
        <p className="mt-2 font-display text-[14px] leading-[1.75] text-[#3d372e]">
          Agréguese al proceso el escrito presentado. En lo principal, se concede a la parte actora el{" "}
          <mark className="story-mark rounded-[3px] px-0.5 text-[#2a2620]">término de tres (3) días</mark> para que aclare la
          demanda, bajo prevención de archivo. Notifíquese.
        </p>
        <div className="mt-4 border-t border-[#e7e0d2] pt-3 text-[11px] text-[#8a7f6d]">Notificada el jueves 3 de diciembre de 2026</div>
      </div>
      <div className="mt-4 flex justify-end">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-light/15 px-3 py-1.5 text-xs font-medium text-accent-light ring-1 ring-accent-light/30">
          <Sparkles className="h-3.5 w-3.5" aria-hidden />
          Encontrado en el texto: 3 días hábiles
        </span>
      </div>
    </div>
  );
}

/** Paso 2: semana del calendario; el fin de semana no cuenta. */
function TermCalendar() {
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
    <div className="story-float text-white">
      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50">Diciembre 2026</p>
      <div className="mt-4 grid grid-cols-7 gap-1.5">
        {days.map((day) => (
          <div
            key={day.d}
            className={`flex aspect-[3/4] flex-col items-center justify-between rounded-xl py-2 text-center ${
              day.kind === "due"
                ? "bg-accent text-accent-ink shadow-[0_12px_30px_-10px_rgb(196_110_86/0.7)]"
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
function ClientPhone() {
  return (
    <div className="story-float mx-auto w-[260px]">
      <div className="rounded-[38px] border border-white/15 bg-[#151f1c] p-2.5 shadow-[0_40px_80px_-30px_rgb(0_0_0/0.7)]">
        <div className="overflow-hidden rounded-[30px] bg-[#f6f1e7]">
          <div className="flex justify-center pt-2.5">
            <span className="h-1.5 w-16 rounded-full bg-[#2a2620]/15" />
          </div>
          <div className="px-4 pb-5 pt-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#8a7f6d]">Tu caso</p>
            <p className="mt-1 font-display text-[17px] font-semibold leading-tight text-[#1d2a26]">Demanda laboral</p>
            <div className="mt-4 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-black/5">
              <p className="text-[10px] font-semibold uppercase tracking-wide text-[#3f6b56]">Movimiento del proceso</p>
              <p className="mt-1 text-[12px] font-medium text-[#2a2620]">Providencia notificada el 3 de diciembre</p>
              <div className="mt-2.5 rounded-xl bg-[#f3efe6] p-2.5">
                <p className="text-[10px] font-semibold text-[#8a7f6d]">Mensaje de tu abogado</p>
                <p className="mt-0.5 text-[12px] leading-snug text-[#2a2620]">
                  El juez pidió aclarar la demanda. Lo presentamos esta semana; no tienes que hacer nada.
                </p>
              </div>
            </div>
            <div className="story-toast mt-3 flex items-center gap-2.5 rounded-2xl bg-[#1d2a26] p-3 text-white">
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
