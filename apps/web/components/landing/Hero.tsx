import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * Portada oscura (en ambos temas) con la demostración dentro.
 * Entrada: el fondo se asienta, la etiqueta y el titular suben línea a línea, luego la entradilla,
 * los botones y el carrusel. Sin efectos ligados al scroll en la portada: cada uno costaba fotogramas.
 * Sin desenfoques animados: todo es transform/opacity. Con movimiento reducido, solo fundidos.
 */
export function Hero({ children }: { children?: React.ReactNode }) {
  return (
    <section id="inicio" className="hero relative isolate overflow-hidden bg-canvas text-slate-900">
      <HeroBackdrop />

      {/*
       * Composición asimétrica (regla de los tercios): en escritorio ancho, el texto ocupa el tercio
       * izquierdo y la demostración los dos tercios restantes, sangrando hasta el borde derecho: el ojo
       * entra por el titular y recorre la pieza hasta el producto. En pantallas menores se apila,
       * con el texto alineado a la izquierda (no centrado).
       */}
      <div className="hero-content relative mx-auto grid w-full max-w-6xl px-4 pb-16 pt-28 sm:px-6 sm:pb-24 sm:pt-36 lg:px-8 xl:grid-cols-12 xl:items-center xl:gap-x-12 xl:pt-32">
        <div className="flex flex-col items-start xl:col-span-5">
          <a
            href="#demo"
            className="hero-eyebrow group inline-flex items-center gap-2 rounded-full border border-slate-200 bg-surface py-1 pl-1.5 pr-3.5 text-[13px] text-slate-700 shadow-sm transition-colors hover:border-slate-300 hover:text-slate-900"
          >
            <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-accent-ink">Nuevo</span>
            Movimientos del proceso
            <ArrowRight className="cta-arrow h-3.5 w-3.5" aria-hidden />
          </a>

          <h1 className="headline mt-7 max-w-3xl text-balance text-[clamp(2.2rem,5vw,4rem)] xl:text-[3.15rem]">
            <span className="hero-line">
              <span className="hero-line-inner" style={{ animationDelay: "180ms" }}>
                Tu despacho, en orden.
              </span>
            </span>
            <span className="hero-line">
              <span className="hero-line-inner" style={{ animationDelay: "300ms" }}>
                Tus clientes, <em className="hero-accent headline-detail text-accent-adaptive">informados</em>.
              </span>
            </span>
          </h1>

          <p className="hero-rise mt-6 max-w-md text-pretty text-base text-slate-600 sm:text-lg" style={{ animationDelay: "420ms" }}>
            Expedientes, términos y clientes en un solo lugar.
          </p>

          {/* Una sola acción principal; el acceso queda como enlace discreto para no competir con ella */}
          <div className="hero-rise mt-8 flex flex-col items-start gap-4" style={{ animationDelay: "500ms" }}>
            <Link href="/registro" className="btn-accent group rounded-full px-8 py-4 text-base">
              Crear mi despacho
              <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
            </Link>
            <p className="text-sm text-slate-500">
              Sin instalar nada · ¿Ya tienes cuenta?{" "}
              <Link href="/login" className="font-semibold text-slate-800 underline-offset-4 hover:underline">
                Inicia sesión
              </Link>
            </p>
          </div>
        </div>

        {children && (
          // Sangra hasta el borde derecho de la ventana (el margen negativo cubre el hueco del contenedor)
          <div
            id="demo"
            className="hero-rise relative mt-14 scroll-mt-20 xl:col-span-7 xl:mt-0 xl:-mr-[calc((100vw-72rem)/2+2rem)]"
            style={{ animationDelay: "650ms" }}
          >
            {children}
          </div>
        )}
      </div>
    </section>
  );
}

/**
 * Capas decorativas, solo en la parte alta (no detrás de toda la demostración: menos superficie
 * que componer). Se asienta al cargar.
 */
function HeroBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[120svh] min-h-[760px]">
      <div className="hero-settle absolute inset-0">
        {/* Base: marfil arriba que se asienta en pergamino */}
        <div className="absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_0%,rgb(var(--surface))_0%,rgb(var(--canvas))_70%)]" />
        {/* Luz cálida de bronce, como la de una lámpara de despacho */}
        <div className="hero-glow absolute -left-[10%] -top-[20%] h-[80%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(205,183,150,0.28),transparent)]" />
        <div className="absolute -right-[15%] top-[10%] h-[70%] w-[60%] rounded-full bg-[radial-gradient(closest-side,rgba(205,183,150,0.14),transparent)]" />

        {/* Signo de párrafo («§»), la marca de los códigos: grande, en trazo y apenas visible */}
        <span className="absolute -right-[6rem] top-1/2 -translate-y-1/2 select-none font-display text-[44rem] font-light leading-none text-transparent opacity-[0.08] [-webkit-text-stroke:1.5px_rgb(var(--slate-900))] sm:-right-[2rem]">
          §
        </span>

        {/* Pliego: líneas finas como las de un papel de escritos, que se desvanecen hacia arriba */}
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgb(var(--slate-900)/0.05)_1px,transparent_1px)] bg-[length:100%_44px] [mask-image:linear-gradient(to_top,black,transparent_75%)]" />
        <div className="absolute inset-y-0 left-[12%] w-px bg-accent/20 [mask-image:linear-gradient(to_top,black,transparent_80%)]" />

        {/* Grano de papel */}
        <div className="hero-grain absolute inset-0 opacity-[0.04]" />
      </div>
      {/* Se funde con el fondo de la página por debajo */}
      <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-b from-transparent to-canvas" />
    </div>
  );
}
