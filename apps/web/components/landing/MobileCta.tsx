"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight } from "lucide-react";

/**
 * Móvil: barra fija con la acción principal en cuanto la portada sale de la pantalla
 * (los botones de la portada ya no se ven). Se oculta de nuevo al llegar a la llamada final.
 */
export function MobileCta() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("inicio");
    const end = document.getElementById("empezar");
    if (!hero) return;
    let heroVisible = true;
    let endVisible = false;
    const update = () => setShow(!heroVisible && !endVisible);
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.target === hero) heroVisible = e.isIntersecting;
        if (e.target === end) endVisible = e.isIntersecting;
      }
      update();
    });
    observer.observe(hero);
    if (end) observer.observe(end);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      data-show={show}
      aria-hidden={!show}
      inert={!show}
      className="mobile-cta pb-safe fixed inset-x-0 bottom-0 z-40 px-3 pb-3 md:hidden"
    >
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#24221f]/92 p-2 pl-4 shadow-[0_12px_40px_-12px_rgb(15_14_12/0.5)] backdrop-blur-xl">
        <Link href="/login" className="text-sm font-medium text-white/85">
          Iniciar sesión
        </Link>
        <Link href="/registro" className="btn-accent group rounded-xl px-4 py-2.5 text-sm">
          Crear mi despacho
          <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
