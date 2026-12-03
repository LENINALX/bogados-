import Link from "next/link";
import { ArrowRight, Play } from "lucide-react";

/**
 * Portada a pantalla completa (oscura en ambos temas).
 *
 * Coreografía de entrada (personalidad «premium»: sin rebote, curva de salida suave):
 *   0 ms     ambiente: el fondo se asienta (escala 1.06 → 1) y la luz cálida aparece
 *   100 ms   antetítulo: las líneas doradas se dibujan desde el centro
 *   180 ms   titular, línea 1: sube desde detrás de una máscara
 *   300 ms   titular, línea 2
 *   760 ms   secundario: subrayado dorado bajo «informados»
 *   420 ms   entradilla y botones (suben y se enfocan)
 *   1100 ms  indicador de scroll
 * Con el scroll, el fondo se mueve más despacio que el texto (parallax) y el texto se desvanece.
 * Con movimiento reducido solo quedan fundidos.
 */
const PROOF = [
  "Términos en días hábiles con los feriados de Ecuador",
  "Consulta del SATJE en un clic",
  "Datos aislados por firma",
];

export function Hero() {
  return (
    <section
      id="inicio"
      className="hero relative isolate flex min-h-[100svh] flex-col overflow-hidden bg-[#0b1311] text-white"
    >
      <HeroBackdrop />

      <div className="hero-content relative mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center px-4 pb-36 pt-28 text-center sm:px-6 sm:pb-48 lg:px-8">
        <p className="hero-eyebrow flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.22em] text-white/75 sm:text-xs">
          <span aria-hidden className="hero-rule hero-rule-left hidden h-px w-12 bg-accent-light/80 sm:block" />
          Gestión legal para firmas de abogados
          <span aria-hidden className="hero-rule hero-rule-right hidden h-px w-12 bg-accent-light/80 sm:block" />
        </p>

        <h1 className="mt-7 font-display text-[clamp(2.6rem,6.4vw,5.75rem)] font-medium leading-[1.02] tracking-[-0.03em]">
          <span className="hero-line">
            <span className="hero-line-inner" style={{ animationDelay: "180ms" }}>
              Tu despacho, en orden.
            </span>
          </span>
          <span className="hero-line">
            <span className="hero-line-inner" style={{ animationDelay: "300ms" }}>
              Tus clientes, <em className="hero-accent font-normal italic text-accent-light">informados</em>.
            </span>
          </span>
        </h1>

        <p className="hero-rise mt-8 max-w-2xl text-pretty text-base leading-relaxed text-white/70 sm:text-lg" style={{ animationDelay: "420ms" }}>
          Expedientes, términos, documentos, citas y mensajes en un solo lugar, con un portal donde cada cliente sigue su
          caso sin tener que llamarte.
        </p>

        <div className="hero-rise mt-10 flex flex-wrap items-center justify-center gap-3" style={{ animationDelay: "500ms" }}>
          <Link href="/login" className="btn-accent group rounded-full px-7 py-3.5 text-[0.9375rem] uppercase tracking-[0.06em]">
            Acceder a mi firma
            <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
          </Link>
          <a
            href="#demo"
            className="btn group rounded-full border border-white/20 bg-white/10 px-6 py-3.5 text-[0.9375rem] uppercase tracking-[0.06em] text-white backdrop-blur-md hover:border-white/35 hover:bg-white/15"
          >
            <span className="play-dot flex h-6 w-6 items-center justify-center rounded-full bg-white text-[#0b1311]">
              <Play className="h-3 w-3 translate-x-[1px] fill-current" aria-hidden />
            </span>
            Ver demostración
          </a>
        </div>

        {/* Hechos del producto (no cifras inventadas): lo que distingue a Bogados en Ecuador */}
        <ul
          className="hero-rise mt-12 flex flex-col items-center gap-x-6 gap-y-2 text-[13px] text-white/60 sm:flex-row sm:flex-wrap sm:justify-center"
          style={{ animationDelay: "640ms" }}
        >
          {PROOF.map((item) => (
            <li key={item} className="flex items-center gap-2">
              <span aria-hidden className="h-1 w-1 rounded-full bg-accent-light" />
              {item}
            </li>
          ))}
        </ul>
      </div>

      <a href="#demo" aria-label="Bajar a la demostración" className="hero-cue absolute bottom-44 left-1/2 hidden -translate-x-1/2 [@media(min-height:940px)]:sm:block">
        <span className="flex h-9 w-6 justify-center rounded-full border-2 border-white/35 pt-1.5">
          <span className="hero-cue-dot h-1.5 w-1 rounded-full bg-white/80" />
        </span>
      </a>
    </section>
  );
}

/**
 * Capas decorativas. El contenedor exterior hace parallax con el scroll; el interior se asienta al cargar.
 * También lo usa el panel de marca del login (`fade={false}`: allí no se funde con la página).
 */
export function HeroBackdrop({ fade = true }: { fade?: boolean }) {
  return (
    <div aria-hidden className="hero-parallax pointer-events-none absolute inset-0 -z-10">
      <div className="hero-settle absolute inset-0">
        {/* Base: pino casi negro con una zona más clara arriba */}
        <div className="absolute inset-0 bg-[radial-gradient(120%_85%_at_50%_0%,#24453f_0%,#132723_42%,#0b1311_100%)]" />
        {/* Luz de arcilla, como la de una lámpara de despacho: deriva muy despacio */}
        <div className="hero-glow absolute -left-[10%] -top-[20%] h-[80%] w-[70%] rounded-full bg-[radial-gradient(closest-side,rgba(196,110,86,0.26),transparent)] blur-2xl" />
        <div className="absolute -right-[15%] top-[10%] h-[70%] w-[60%] rounded-full bg-[radial-gradient(closest-side,rgba(98,150,124,0.24),transparent)] blur-2xl" />

        {/* Signo de párrafo («§»), la marca de los códigos: grande, en trazo y apenas visible */}
        <span className="absolute -right-[6rem] top-1/2 -translate-y-1/2 select-none font-display text-[44rem] font-light leading-none text-transparent opacity-[0.07] [-webkit-text-stroke:1.5px_white] sm:-right-[2rem]">
          §
        </span>

        {/* Pliego: líneas finas como las de un papel de escritos, que se desvanecen hacia arriba */}
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[length:100%_44px] [mask-image:linear-gradient(to_top,black,transparent_75%)]" />
        <div className="absolute inset-y-0 left-[12%] w-px bg-accent-light/15 [mask-image:linear-gradient(to_top,black,transparent_80%)]" />

        {/* Grano de película y viñeta */}
        <div className="hero-grain absolute inset-0 opacity-[0.09] mix-blend-overlay" />
        <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_50%_45%,transparent_40%,rgba(0,0,0,0.55)_100%)]" />
      </div>
      {/* Funde la portada con el fondo de la página, donde se apoya la demostración */}
      {fade && <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-b from-transparent to-canvas" />}
    </div>
  );
}
