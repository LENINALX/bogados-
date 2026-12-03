"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut, MonitorSmartphone } from "lucide-react";
import { nestFetch } from "@/lib/nest-api";
import { FormMessage, Spinner, errorMessage } from "@/components/ui";

/**
 * «Cerrar sesión en todos los dispositivos»: para un móvil perdido o un ordenador compartido,
 * sin tener que cambiar la contraseña. Pide confirmación porque también cierra esta sesión.
 */
export function SessionsCard() {
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function closeAll() {
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      await nestFetch("/auth/logout-all", { method: "POST" });
      await signOut({ callbackUrl: "/login?ok=sessions-closed" });
    } catch (err) {
      setError(errorMessage(err, "No se pudieron cerrar las sesiones. Inténtalo de nuevo."));
      setLoading(false);
    }
  }

  return (
    <section className="card" aria-labelledby="sessions-title">
      <div className="card-header">
        <h2 id="sessions-title" className="card-title flex items-center gap-2">
          <MonitorSmartphone className="h-4 w-4 text-slate-500" aria-hidden />
          Sesiones abiertas
        </h2>
      </div>
      <div className="card-body space-y-4">
        <p className="text-sm leading-relaxed text-slate-600">
          Si perdiste un móvil o entraste desde un ordenador que no es tuyo, cierra la sesión en todos los dispositivos.
          Tu contraseña no cambia; tendrás que volver a entrar también aquí.
        </p>
        {error && <FormMessage type="error">{error}</FormMessage>}
        {confirming ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Confirmar cierre de todas las sesiones">
            <button type="button" onClick={closeAll} disabled={loading} className="btn btn-sm bg-red-600 text-white shadow-[0_1px_2px_rgb(23_21_17/0.2)] hover:bg-red-700">
              {loading ? <Spinner className="h-3.5 w-3.5" /> : <LogOut className="h-3.5 w-3.5" aria-hidden />}
              {loading ? "Cerrando…" : "Sí, cerrar todas"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} disabled={loading} className="btn-secondary btn-sm">
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="btn-secondary btn-sm">
            <LogOut className="h-3.5 w-3.5" aria-hidden />
            Cerrar sesión en todos los dispositivos
          </button>
        )}
      </div>
    </section>
  );
}
