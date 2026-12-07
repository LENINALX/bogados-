import Link from "next/link";
import { CalendarDays, List } from "lucide-react";
import { chipClass, chipRail } from "@/components/staff/primitives";

export type CalendarView = "lista" | "calendario";

export function parseView(param: string | undefined): CalendarView {
  return param === "calendario" ? "calendario" : "lista";
}

/** Cambia entre la lista y el calendario mensual sin perder el resto de filtros de la URL. */
export function ViewToggle({ view, listHref, calendarHref }: { view: CalendarView; listHref: string; calendarHref: string }) {
  return (
    <nav aria-label="Vista" className={chipRail}>
      <Link href={listHref} className={chipClass(view === "lista")} aria-current={view === "lista" ? "page" : undefined}>
        <List className="h-3.5 w-3.5" aria-hidden />
        Lista
      </Link>
      <Link
        href={calendarHref}
        className={chipClass(view === "calendario")}
        aria-current={view === "calendario" ? "page" : undefined}
      >
        <CalendarDays className="h-3.5 w-3.5" aria-hidden />
        Calendario
      </Link>
    </nav>
  );
}
