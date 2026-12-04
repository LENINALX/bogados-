"use client";

import { KeyboardEvent, PointerEvent, ReactNode, useEffect, useRef, useState } from "react";
import { ArrowRight, BellRing, CalendarCheck2, LayoutGrid } from "lucide-react";
import { ClientPhone, ClientView, FirmView, Ruling, TermCalendar } from "./scenes";

const SLIDE_MS = 6500;

const SLIDES: { id: string; label: string; icon: typeof LayoutGrid; scene: ReactNode }[] = [
  { id: "panel", label: "Tu panel", icon: LayoutGrid, scene: <AppFrame title="Panel de la firma"><FirmView /></AppFrame> },
  {
    id: "terminos",
    label: "Términos",
    icon: CalendarCheck2,
    // Del texto de la providencia al plazo calculado, en una sola escena
    scene: (
      <div className="flex w-full max-w-5xl items-center justify-center gap-6 lg:gap-10">
        <div className="hidden w-full max-w-sm md:block">
          <Ruling />
        </div>
        <ArrowRight className="scene-chip hidden h-6 w-6 shrink-0 text-accent-light md:block" aria-hidden />
        <div className="w-full max-w-sm">
          <TermCalendar />
        </div>
      </div>
    ),
  },
  {
    id: "cliente",
    label: "Tu cliente",
    icon: BellRing,
    scene: (
      <div className="flex w-full max-w-4xl items-center justify-center gap-8">
        <div className="hidden min-w-0 flex-1 lg:block">
          <AppFrame title="Portal del cliente">
            <ClientView />
          </AppFrame>
        </div>
        <div className="shrink-0">
          <ClientPhone />
        </div>
      </div>
    ),
  },
];

/**
 * Demostración en carrusel: avanza sola (barra de progreso en cada pestaña), se pausa al pasar
 * el cursor, al enfocarla o fuera de la pantalla, y se desliza con el dedo. Con movimiento
 * reducido no avanza sola: se cambia con las pestañas. Todo el movimiento es transform/opacity.
 */
export function ShowcaseCarousel() {
  const [active, setActive] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [visible, setVisible] = useState(true);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const drag = useRef<{ x: number; y: number } | null>(null);

  const go = (i: number) => setActive((i + SLIDES.length) % SLIDES.length);

  useEffect(() => {
    const node = root.current;
    if (!node) return;
    const observer = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  function onKey(e: KeyboardEvent, i: number) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const next = (i + (e.key === "ArrowRight" ? 1 : -1) + SLIDES.length) % SLIDES.length;
    go(next);
    tabs.current[next]?.focus();
  }

  function onPointerDown(e: PointerEvent) {
    if (e.pointerType === "mouse") return;
    drag.current = { x: e.clientX, y: e.clientY };
  }
  function onPointerUp(e: PointerEvent) {
    const start = drag.current;
    drag.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    // Solo un gesto claramente horizontal cambia de escena (el vertical es scroll)
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - start.y) * 1.5) go(active + (dx < 0 ? 1 : -1));
  }

  const paused = hovered || !visible;

  return (
    <div
      ref={root}
      className="carousel"
      data-paused={paused}
      style={{ "--slide-ms": `${SLIDE_MS}ms` } as React.CSSProperties}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setHovered(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) setHovered(false);
      }}
    >
      {/* Escenario con borde de luz que gira */}
      <div className="beam showcase-tilt rounded-[28px] p-px shadow-[0_50px_100px_-40px_rgb(36_34_31/0.55)] xl:rounded-r-none">
        <div
          className="relative grid h-[440px] touch-pan-y overflow-hidden rounded-[27px] bg-[#24221f] sm:h-[480px] lg:h-[520px] xl:rounded-r-none"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
        >
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_85%_0%,rgba(205,183,150,0.14),transparent_70%),radial-gradient(60%_60%_at_0%_100%,rgba(255,255,255,0.05),transparent_70%)]" />
          {SLIDES.map((s, i) => {
            const pos = i === active ? "active" : (i - active + SLIDES.length) % SLIDES.length === 1 ? "next" : "prev";
            return (
              <div
                key={s.id}
                role="tabpanel"
                id={`slide-${s.id}`}
                aria-labelledby={`slide-tab-${s.id}`}
                aria-hidden={i !== active}
                inert={i !== active}
                data-pos={pos}
                className="carousel-slide relative flex items-center justify-center p-5 sm:p-10 [grid-area:1/1]"
              >
                {s.scene}
              </div>
            );
          })}
        </div>
      </div>

      {/* Pestañas con progreso */}
      <div role="tablist" aria-label="Escenas de la demostración" className="mx-auto mt-6 grid max-w-xl grid-cols-3 gap-3 sm:gap-4">
        {SLIDES.map((s, i) => (
          <button
            key={s.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`slide-tab-${s.id}`}
            aria-selected={i === active}
            aria-controls={`slide-${s.id}`}
            tabIndex={i === active ? 0 : -1}
            onClick={() => go(i)}
            onKeyDown={(e) => onKey(e, i)}
            data-active={i === active}
            className="carousel-tab group"
          >
            <span className="block h-[3px] overflow-hidden rounded-full bg-slate-200">
              <span
                className="carousel-progress block h-full rounded-full bg-accent"
                onAnimationEnd={() => go(i + 1)}
              />
            </span>
            <span className="mt-3 flex items-center justify-center gap-2 text-[13px] font-semibold text-slate-500 transition-colors group-hover:text-slate-800 group-data-[active=true]:text-slate-900">
              <s.icon className="hidden h-4 w-4 sm:block" aria-hidden />
              {s.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function AppFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="w-full max-w-4xl overflow-hidden rounded-[18px] border border-white/10 bg-surface shadow-[0_30px_60px_-30px_rgb(0_0_0/0.7)]">
      <div className="flex items-center gap-1.5 border-b border-slate-100 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
        <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
        <span className="h-2.5 w-2.5 rounded-full bg-slate-200" />
        <span className="ml-3 text-xs font-medium text-slate-400">{title}</span>
      </div>
      {children}
    </div>
  );
}
