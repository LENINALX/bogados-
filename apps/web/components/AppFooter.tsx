import Link from "next/link";
import { CalendarCheck2, Lock, ShieldCheck } from "lucide-react";
import { BrandMark } from "./shell/BrandMark";

/**
 * Pie institucional de la web pública (grafito, el 30 % de la paleta).
 *  · Marca con su promesa y tres garantías reales del producto (llenan la columna con contenido, no con aire).
 *  · Columnas de enlaces equilibradas: Producto, Acceso y Equipo (solo nombres; el correo va en el enlace).
 *  · La marca en grande, en trazo y recortada abajo, cierra la página con el mismo estilo de los titulares.
 *  · Barra legal: copyright, privacidad y origen.
 */
const columns = [
  {
    title: "Producto",
    links: [
      { label: "Demostración", href: "/#demo" },
      { label: "Seguridad", href: "/#seguridad" },
      { label: "Funcionalidades", href: "/#funciones" },
    ],
  },
  {
    title: "Acceso",
    links: [
      { label: "Iniciar sesión", href: "/login" },
      { label: "Registrar mi despacho", href: "/registro" },
      { label: "Recuperar contraseña", href: "/recuperar" },
    ],
  },
];

const guarantees = [
  { icon: Lock, label: "Conexión cifrada" },
  { icon: ShieldCheck, label: "Datos aislados por firma" },
  { icon: CalendarCheck2, label: "Días hábiles según el COGEP" },
];

const collaborators = [
  { name: "Guzmán Chávez Gabriela Patricia", email: "gpgch1993@gmail.com" },
  { name: "Mejía Chamorro Marcelo Israel", email: "fired1297@gmail.com" },
  { name: "Plua Acosta Abigail Guadalupe", email: "AbigailPlua08@gmail.com" },
  { name: "Suarez Carrera Lenin Alexander", email: "Leninalexander2002@gmail.com" },
  { name: "Vélez Briones Jipson Jordan", email: "jipsonbriones2010@gmail.com" },
];

const linkClass = "text-sm text-white/55 transition-colors hover:text-accent-light";
const headingClass = "text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40";

export function AppFooter() {
  return (
    <footer className="relative overflow-hidden bg-[#171511] text-white">
      <div className="mx-auto grid max-w-6xl gap-12 px-4 pb-10 pt-16 sm:px-6 sm:pt-20 lg:grid-cols-12 lg:gap-8 lg:px-8">
        <div className="lg:col-span-4">
          <BrandMark light />
          <p className="headline mt-6 text-[1.6rem] text-[#f4efe4]">
            Gestión legal <em className="headline-detail whitespace-nowrap text-accent-light">para tu firma.</em>
          </p>
          <ul className="mt-6 space-y-2.5">
            {guarantees.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 text-sm text-white/55">
                <Icon className="h-4 w-4 shrink-0 text-accent-light" aria-hidden />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <nav aria-label="Pie de página" className="grid grid-cols-2 gap-10 sm:grid-cols-3 lg:col-span-8 lg:grid-cols-[1fr_1fr_1.5fr] lg:pl-12">
          {columns.map((column) => (
            <div key={column.title}>
              <h2 className={headingClass}>{column.title}</h2>
              <ul className="mt-4 space-y-3">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <div className="col-span-2 sm:col-span-1">
            <h2 className={headingClass}>Equipo</h2>
            <ul className="mt-4 space-y-3">
              {collaborators.map(({ name, email }) => (
                <li key={name}>
                  <a href={`mailto:${email}`} title={email} className={linkClass}>
                    {name}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      </div>

      {/* La marca en grande, en trazo y recortada por abajo: cierre editorial con el estilo de los titulares */}
      <div aria-hidden className="pointer-events-none mx-auto max-w-6xl select-none overflow-hidden px-4 sm:px-6 lg:px-8">
        <p className="headline translate-y-[22%] whitespace-nowrap text-[clamp(4.5rem,16.5vw,13.5rem)] leading-[0.85] text-transparent [-webkit-text-stroke:1px_rgb(244_239_228/0.14)]">
          Bogados
        </p>
      </div>

      <div className="relative border-t border-white/[0.07] bg-[#171511]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-5 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <span>© {new Date().getFullYear()} Bogados · Todos los derechos reservados</span>
          <span className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacidad" className="transition-colors hover:text-accent-light">
              Política de privacidad
            </Link>
            <span>Hecho en Ecuador</span>
            <span>Ing. Carlos Eduardo Anchundia Betancourt Mg. Sc.</span>
          </span>
        </div>
      </div>
    </footer>
  );
}
