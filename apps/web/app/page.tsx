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
import { TeamBand } from "@/components/landing/TeamBand";

/** Hechos del producto (no testimonios ni cifras de clientes): cada uno se cumple en la app. */
const PROOF = [
  { value: "0", label: "enlaces públicos a tus documentos" },
  { value: "2", label: "pasos de verificación al entrar" },
  { value: "1", label: "clic cierra todas tus sesiones" },
  { value: "1", label: "espacio aislado por firma" },
];

/** Cómo se empieza: tres pasos reales del alta (registro, invitaciones y portal del cliente). */
const STEPS = [
  { title: "Crea tu despacho", detail: "Con tu correo, sin instalar nada." },
  { title: "Invita a tu equipo", detail: "Cada abogado entra con su propio acceso." },
  { title: "Abre el portal a tus clientes", detail: "Ven cómo va su caso sin tener que llamarte." },
];

export default async function HomePage() {
  const session = await getSession();
  if (session?.user) redirect(session.user.role === "CLIENTE" ? "/portal" : "/dashboard");

  return (
    // Un solo núcleo guía la página: la oferta «Crear mi despacho».
    //  · Claridad y espacio limpio (60 %, pergamino/marfil): portada y funciones, sin ruido alrededor de la oferta.
    //  · Prueba y contraste (30 %, grafito): la demostración, las cifras de seguridad y el pie.
    //  · Acento (10 %, bronce): solo la acción principal y los detalles de los titulares.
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
              <h2 className="headline mt-3 text-balance text-[clamp(1.8rem,3.4vw,2.6rem)]">
                Confidencial <em className="headline-detail text-accent-light">por diseño.</em>
              </h2>
            </Reveal>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[24px] bg-white/10 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {PROOF.map(({ value, label }, i) => (
                <Reveal key={label} delay={i * 60} className="flex flex-col justify-between gap-6 bg-[#24221f] p-5 sm:p-6">
                  <dt className="order-2 text-sm leading-snug text-white/60">{label}</dt>
                  <dd className="order-1 font-display text-[clamp(2.75rem,5vw,3.75rem)] font-bold leading-none [font-feature-settings:'lnum']">{value}</dd>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* El lado humano: el equipo del despacho trabajando un caso (foto) */}
        <TeamBand />

        {/* Claridad: qué incluye la oferta, en fragmentos de la propia interfaz */}
        <section id="funciones" className="scroll-mt-16 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal className="max-w-3xl">
              <p className="text-accent-adaptive text-[12px] font-semibold uppercase tracking-[0.18em]">Funcionalidades</p>
              <h2 className="headline mt-3 text-balance text-[clamp(1.9rem,4.2vw,3.1rem)]">
                Todo tu despacho. <em className="headline-detail text-accent-adaptive">una sola pantalla.</em>
              </h2>
            </Reveal>
            <div className="mt-12">
              <FeatureBento />
            </div>
          </div>
        </section>

        {/*
          Cierre: la misma oferta, con el mismo lenguaje que el resto (tarjeta clara, acento solo en el botón).
          Asimétrico: la oferta a la izquierda y, en el lado opuesto, los tres pasos para empezar.
        */}
        <section id="empezar" className="px-4 pb-16 sm:px-6 sm:pb-24 lg:px-8">
          <Reveal className="mx-auto grid max-w-6xl gap-10 rounded-[28px] border border-slate-200/80 bg-surface p-7 shadow-[0_30px_60px_-40px_rgb(36_34_31/0.35)] sm:p-12 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-6">
              <p className="text-accent-adaptive text-[12px] font-semibold uppercase tracking-[0.18em]">Empieza hoy</p>
              <h2 className="headline mt-3 text-balance text-[clamp(1.9rem,3.6vw,2.75rem)]">
                Tu despacho, <span className="whitespace-nowrap">en orden</span> <em className="headline-detail text-accent-adaptive">desde hoy</em>.
              </h2>
              <div className="mt-8 flex flex-col items-start gap-4">
                <Link href="/registro" className="btn-accent group rounded-full px-7 py-3.5 text-base">
                  Crear mi despacho
                  <ArrowRight className="cta-arrow h-4 w-4" aria-hidden />
                </Link>
                <p className="text-sm text-slate-500">
                  ¿Ya tienes cuenta?{" "}
                  <Link href="/login" className="font-semibold text-slate-800 underline-offset-4 hover:underline">
                    Inicia sesión
                  </Link>
                </p>
              </div>
            </div>
            <ol className="divide-y divide-slate-200/80 border-t border-slate-200/80 lg:col-span-5 lg:col-start-8 lg:border-t-0">
              {STEPS.map(({ title, detail }, i) => (
                <li key={title} className="flex items-baseline gap-5 py-5 first:pt-5 lg:first:pt-0 last:pb-0">
                  <span className="w-6 shrink-0 font-display text-[1.75rem] font-bold leading-none text-accent-adaptive [font-feature-settings:'lnum']">
                    {i + 1}
                  </span>
                  <span>
                    <span className="block text-[15px] font-semibold text-slate-900">{title}</span>
                    <span className="mt-0.5 block text-sm text-slate-500">{detail}</span>
                  </span>
                </li>
              ))}
            </ol>
          </Reveal>
        </section>
      </main>

      <AppFooter />
      <MobileCta />
    </div>
  );
}
