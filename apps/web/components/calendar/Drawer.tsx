"use client";

import { type ReactNode, useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/**
 * Panel lateral (abajo en móvil) sobre un `<dialog>` modal nativo: el navegador atrapa el foco,
 * cierra con Esc, deja inerte el resto de la página y devuelve el foco a quien lo abrió.
 */
export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      // Pulsar fuera del panel (en el fondo) lo cierra
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="drawer fixed m-0 max-h-none max-w-none bg-transparent p-0 text-slate-900 backdrop:bg-slate-900/30 max-md:inset-x-0 max-md:bottom-0 max-md:top-auto max-md:w-full md:inset-y-0 md:left-auto md:right-0 md:h-dvh md:w-[26rem]"
    >
      {open && (
        <div className="flex max-h-[88dvh] flex-col overflow-hidden border-slate-900/[0.08] bg-surface shadow-[0_24px_60px_-20px_rgb(23_21_17/0.35)] max-md:rounded-t-2xl max-md:border-t md:h-full md:max-h-none md:border-l">
          <header className="flex items-center justify-between gap-3 border-b border-slate-900/[0.08] px-5 py-3.5">
            <h2 id={titleId} className="font-display text-[1.2rem] font-medium tracking-[-0.015em]">
              {title}
            </h2>
            <button type="button" onClick={onClose} className="btn-ghost h-8 w-8 p-0" aria-label="Cerrar">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}
