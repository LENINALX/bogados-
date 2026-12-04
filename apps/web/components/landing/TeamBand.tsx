import Image from "next/image";
import { CalendarClock, UserRound } from "lucide-react";
import { Reveal } from "./Reveal";
import equipo from "@/public/landing/equipo.jpg";

/**
 * Franja con foto: el equipo del despacho trabajando un caso (abogados, no clientes).
 * Composición (skill composicion-visual): las personas miran a la izquierda, así que el texto va
 * a la izquierda (1/3, en la dirección de su mirada) y la foto ocupa los 2/3 restantes. Una tarjeta
 * real de la app flota sobre la foto, del lado del texto, y une la escena humana con el producto.
 * Foto: Vitaly Gariev en Unsplash (licencia Unsplash: uso comercial gratuito, sin atribución obligatoria).
 */
export function TeamBand() {
  return (
    <section aria-labelledby="equipo-title" className="py-16 sm:py-24">
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
        <Reveal className="lg:col-span-4">
          <p className="text-accent-adaptive text-[12px] font-semibold uppercase tracking-[0.18em]">Tu equipo</p>
          <h2 id="equipo-title" className="headline mt-3 text-balance text-[clamp(1.9rem,3.4vw,2.6rem)]">
            Todo tu equipo, <em className="headline-detail whitespace-nowrap text-accent-adaptive">en el mismo caso.</em>
          </h2>
          <p className="mt-5 max-w-sm text-pretty text-base text-slate-600">
            Cada abogado ve sus casos, tareas y plazos. Nadie pierde el hilo.
          </p>
        </Reveal>

        <Reveal delay={80} className="relative lg:col-span-8">
          <div className="relative overflow-hidden rounded-[28px] shadow-[0_40px_80px_-40px_rgb(36_34_31/0.5)]">
            <Image
              src={equipo}
              alt="Dos abogados revisan juntos un documento en el escritorio de su despacho"
              placeholder="blur"
              sizes="(min-width: 1024px) 760px, 100vw"
              className="aspect-[16/10] w-full object-cover object-[70%_center] [filter:sepia(0.12)_saturate(0.92)]"
            />
            {/* Velo cálido para que la foto entre en la paleta (pergamino y bronce) */}
            <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(36_34_31/0.28),transparent_45%)]" />
            <a
              href="https://unsplash.com/photos/two-colleagues-discussing-documents-at-an-office-desk-XjJmfN7QJj4"
              target="_blank"
              rel="noopener noreferrer"
              className="absolute right-4 top-3 text-[10.5px] sm:bottom-3 sm:top-auto text-white/70 transition-colors hover:text-white"
            >
              Foto: Vitaly Gariev · Unsplash
            </a>
          </div>

          {/* Tarjeta de la app sobre la foto, del lado del texto */}
          <div
            aria-hidden
            className="relative z-10 -mt-10 ml-4 w-[min(19rem,85%)] rounded-2xl border sm:absolute sm:-bottom-6 sm:left-6 sm:mt-0 sm:ml-0 lg:-left-12 border-slate-200/80 bg-surface p-4 shadow-[0_24px_48px_-20px_rgb(36_34_31/0.45)]"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Tarea asignada</p>
            <p className="mt-1.5 text-[15px] font-semibold text-slate-900">Preparar escrito de réplica</p>
            <p className="text-xs text-slate-500">Demanda laboral — despido</p>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs">
              <span className="flex items-center gap-1.5 text-slate-700">
                <UserRound className="h-3.5 w-3.5 text-accent-adaptive" />
                Luis Abogado
              </span>
              <span className="flex items-center gap-1.5 font-medium text-brand-700">
                <CalendarClock className="h-3.5 w-3.5" />
                Vence el miércoles
              </span>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
