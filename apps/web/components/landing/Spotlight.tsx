"use client";

import { PointerEvent, ReactNode } from "react";

/**
 * Luz que sigue al cursor sobre las tarjetas `.spot` (un solo manejador para todas).
 * Solo actualiza dos variables CSS: el resplandor lo pinta `.spot::before` (globals.css).
 */
export function Spotlight({ children, className = "" }: { children: ReactNode; className?: string }) {
  function onMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse") return;
    const card = (e.target as HTMLElement).closest<HTMLElement>(".spot");
    if (!card) return;
    const r = card.getBoundingClientRect();
    card.style.setProperty("--x", `${e.clientX - r.left}px`);
    card.style.setProperty("--y", `${e.clientY - r.top}px`);
  }
  return (
    <div className={className} onPointerMove={onMove}>
      {children}
    </div>
  );
}
