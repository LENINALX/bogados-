import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { getSession } from "@/lib/session";
import { AppFooter } from "@/components/AppFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { FeatureBento } from "@/components/landing/FeatureBento";
import { Reveal } from "@/components/landing/Reveal";
import { Hero } from "@/components/landing/Hero";
import { ShowcaseCarousel } from "@/components/landing/ShowcaseCarousel";
import { MobileCta } from "@/components/landing/MobileCta";

/** Hechos del producto (no testimonios ni cifras de clientes): cada uno se cumple en la app. */
const PROOF = [
  { value: "0", label: "enlaces públicos a tus documentos" },
  { value: "2", label: "pasos de verificación al entrar" },
  { value: "1", label: "clic cierra todas tus sesiones" },
  { value: "1", label: "espacio aislado por firma" },
];

export default async function HomePage() {
  const session = await getSession();
  if (session?.user) redirect(session.user.role === "CLIENTE" ? "/portal" : "/dashboard");

  return (
    // Un solo núcleo guía la página: la oferta «Crear mi despacho».
    //  · Claridad y espacio limpio (60 %, pergamino/marfil): portada y funciones, sin ruido alrededor de la oferta.
    //  · Prueba y contraste (30 %, grafito): la demostración, las cifras de seguridad y el pie.
    //  · Acento (10 %, bronce): solo la acción y el cierre.
    // `.landing` redefine el acento y la escala de marca (globals.css)
    <div className="landing min-h-dvh overflow-x-clip bg-canvas text-slate-900">
      <LandingNav />

      <main>
        <Hero>
          <ShowcaseCarousel />
        </Hero>

        {/* Prueba y contraste: cifras grandes sobre grafito, justo después de la oferta */}
        <section id="seguridad" className="scroll-mt-16 bg-[#24221f] text-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1fr_1.6fr] lg:items-center lg:px-8">
            <Reveal>
              <p className="text-[12px] font-semibold uppercase tracking-[0.18em] text-accent-light">Seguridad</p>
              <h2 className="mt-3 text-balance font-display text-[clamp(1.9rem,3.6vw,2.75rem)] font-medium leading-[1.08] tracking-[-0.02em]">
                Confidencial <em className="font-normal italic text-accent-light">por diseño.</em>
              </h2>
            </Reveal>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-white/10 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {PROOF.map(({ value, label }, i) => (
                <Reveal key={label} delay={i * 60} className="flex flex-col justify-between gap-6 bg-[#24221f] p-5 sm:p-6">
                  <dt className="order-2 text-sm leading-snug text-white/60">{label}</dt>
                  <dd className="order-1 font-display text-[clamp(2.75rem,5vw,3.75rem)] font-medium leading-none tracking-[-0.03em]">{value}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* Claridad: qué incluye la oferta, en fragmentos de la propia interfaz */}
        <section id="funciones" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal className="mx-auto max-w-3xl text-center">
              <p className="text-accent-adaptive text-[12px] font-semibold uppercase tracking-[0.18em]">Funcionalidades</p>
              <h2 className="mt-3 text-balance font-display text-[clamp(2rem,4.4vw,3.25rem)] font-medium leading-[1.06] tracking-[-0.025em]">
                Todo tu despacho. <em className="text-accent-adaptive font-normal italic">Una sola pantalla.</em>
              </h2>
            </Reveal>
            <div className="mt-12">
              <FeatureBento />
            </div>
          </div>
        </section>

        {/* Cierre: la misma oferta, con el acento y una sola acción */}
        <section id="empezar" className="px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <Reveal className="relative isolate mx-auto max-w-6xl overflow-hidden rounded-[32px] px-6 py-16 text-center text-white sm:px-12 sm:py-20">
            <div aria-hidden className="absolute inset-0 -z-10 bg-[linear-gradient(135deg,#a68660_0%,#8c704e_55%,#6e573b_100%)]" />
            <div aria-hidden className="hero-grain absolute inset-0 -z-10 opacity-[0.12] mix-blend-overlay" />
            <span aria-hidden className="pointer-events-none absolute -bottom-28 -right-4 -z-10 select-none font-display text-[22rem] font-light leading-none text-transparent opacity-[0.14] [-webkit-text-stroke:1.5px_white]">
              §
            </span>
            <h2 className="text-balance font-display text-[clamp(2.1rem,4.6vw,3.5rem)] font-medium leading-[1.06] tracking-[-0.025em]">
              Tu despacho, en orden <em className="font-normal italic">desde hoy</em>.
            </h2>
            <div className="mt-9 flex flex-col items-center gap-4">
              <Link href="/registro" className="btn group rounded-full bg-white px-8 py-4 text-base font-semibold text-[#24221f] hover:bg-white/90">
                Crear mi despacho
                <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
              </Link>
              <p className="text-sm text-white/75">
                Sin instalar nada · ¿Ya tienes cuenta?{" "}
                <Link href="/login" className="font-semibold text-white underline-offset-4 hover:underline">
                  Inicia sesión
                </Link>
              </p>
            </div>
          </Reveal>
        </section>
      </main>

      <AppFooter />
      <MobileCta />
    </div>
  );
}
