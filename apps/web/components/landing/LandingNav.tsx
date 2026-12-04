"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandMark } from "@/components/shell/BrandMark";
import { useDismiss } from "@/lib/use-dismiss";

const SECTIONS = [
  { id: "demo", label: "Producto" },
  { id: "seguridad", label: "Seguridad" },
  { id: "funciones", label: "Funcionalidades" },
];

/**
 * Barra fija sobre la página oscura: transparente arriba y, al bajar, cristal oscuro
 * translúcido con borde (el contenido pasa por debajo). Siempre con texto claro.
 * Marca la sección visible para orientarse.
 */
export function LandingNav() {
  const [overHero, setOverHero] = useState(true);
  const [active, setActive] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, panel, close, trigger);

  useEffect(() => {
    const onScroll = () => {
      // Transparente solo arriba del todo: en cuanto hay contenido debajo, la barra se vuelve sólida.
      // scrollY no fuerza un cálculo de layout (getBoundingClientRect en cada scroll sí)
      const y = window.scrollY;
      setOverHero(y < 24);
      if (y < 200) setActive(null);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const targets = SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      // Cuenta como activa la sección que cruza la franja central de la ventana
      { rootMargin: "-45% 0px -50% 0px" },
    );
    targets.forEach((t) => observer.observe(t));
    return () => observer.disconnect();
  }, []);

  // Portada clara: texto oscuro siempre; al bajar, la barra toma fondo de pergamino translúcido
  const light = false;
  const solid = !overHero || open;

  return (
    <header
      data-over-hero={!solid}
      className={`landing-nav fixed inset-x-0 top-0 z-40 border-b ${
        solid ? "border-slate-200/80 bg-canvas/85 backdrop-blur-xl" : "border-transparent"
      }`}
    >
      <div ref={panel} className="relative mx-auto flex h-16 max-w-6xl items-center gap-6 px-4 sm:px-6 lg:px-8">
        <BrandMark light={light} />
        <nav aria-label="Secciones" className="hidden items-center gap-1 text-sm md:flex">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              className={`rounded-full px-3 py-1.5 transition-colors duration-200 ${
                light
                  ? "text-white/75 hover:text-white aria-[current]:bg-white/10 aria-[current]:text-white"
                  : "text-slate-600 hover:text-slate-900 aria-[current]:bg-slate-100 aria-[current]:font-medium aria-[current]:text-slate-900"
              }`}
            >
              {s.label}
            </a>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/login"
            className={`hidden rounded-full px-3 py-1.5 text-sm font-medium transition-colors duration-200 sm:block ${
              light ? "text-white/80 hover:text-white" : "text-slate-700 hover:text-slate-900"
            }`}
          >
            Iniciar sesión
          </Link>
          <Link href="/registro" className="btn-accent btn-sm group rounded-full px-4">
            Crear mi despacho
            <ArrowRight className="cta-arrow hidden h-3.5 w-3.5 sm:block" aria-hidden />
          </Link>
          <button
            ref={trigger}
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-controls="landing-menu"
            aria-label={open ? "Cerrar menú" : "Abrir menú"}
            className={`btn h-9 w-9 rounded-full p-0 md:hidden ${
              light ? "text-white hover:bg-white/10" : "text-slate-700 hover:bg-slate-100"
            }`}
          >
            {open ? <X className="h-[18px] w-[18px]" aria-hidden /> : <Menu className="h-[18px] w-[18px]" aria-hidden />}
          </button>
        </div>

        {open && (
          // Nace desde el botón que lo abre (origen arriba a la derecha)
          <nav
            id="landing-menu"
            aria-label="Secciones"
            className="animate-pop absolute right-4 top-full mt-2 w-56 origin-top-right rounded-2xl border border-white/10 bg-[#24221f] p-1.5 shadow-xl shadow-black/40 md:hidden"
          >
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                onClick={close}
                className="block rounded-xl px-3 py-2.5 text-sm font-medium text-white/85 transition-colors active:bg-white/10"
              >
                {s.label}
              </a>
            ))}
            <div className="mx-1.5 my-1 h-px bg-white/10" />
            <Link
              href="/login"
              onClick={close}
              className="block rounded-xl px-3 py-2.5 text-sm font-semibold text-accent-light transition-colors active:bg-white/10"
            >
              Iniciar sesión
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
