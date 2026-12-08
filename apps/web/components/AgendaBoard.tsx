"use client";

import { type ReactNode, useState } from "react";
import { useRouter } from "next/navigation";
import { AppointmentList } from "./AppointmentList";
import { AvailabilityEditor } from "./AvailabilityEditor";
import { BookAppointmentForm } from "./BookAppointmentForm";
import { NewAppointmentForm } from "./NewAppointmentForm";
import { CalendarProvider } from "./calendar/CalendarContext";

type Option = { id: string; name: string };

/** Recargar la lista y señalar la cita recién creada (destello breve en su fila). */
function useListRefresh() {
  const [reloadKey, setReloadKey] = useState(0);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const refresh = (createdId?: string | null) => {
    setHighlightId(createdId ?? null);
    setReloadKey((k) => k + 1);
  };
  return { reloadKey, highlightId, refresh };
}

/** Agenda del despacho: lista (o calendario) + programar cita + disponibilidad propia. */
export function StaffAgenda(props: {
  timeZone: string;
  currentUserId: string;
  lawyers: Option[] | null;
  clients: Option[];
  cases: { id: string; title: string; clientId: string | null }[];
  /** Calendario mensual pintado en el servidor: si llega, sustituye a la lista */
  calendar?: ReactNode;
  /** Hoy en la hora de la firma, «AAAA-MM-DD» */
  today: string;
  /** Días visibles del calendario desde hoy: se muestran sus huecos libres (null = ninguno) */
  calendarRange?: { from: string; to: string } | null;
}) {
  const list = useListRefresh();
  const router = useRouter();
  // Día (y hueco) elegido en el calendario: abre «Programar cita» ahí (key distingue dos clics iguales)
  const [prefill, setPrefill] = useState<{ day: string; key: number; startsAt?: string } | null>(null);
  // Fecha con horario propio pulsada en el calendario: se abre en «Mi disponibilidad»
  const [editDate, setEditDate] = useState<{ day: string; key: number } | null>(null);
  // El calendario viene del servidor: al crear una cita hay que volver a pedirlo
  const refresh = (createdId?: string | null) => {
    list.refresh(createdId);
    if (props.calendar) router.refresh();
  };

  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        {props.calendar ? (
          <CalendarProvider
            timeZone={props.timeZone}
            today={props.today}
            newLabel="Programar cita"
            onNewDay={(day) => setPrefill({ day, key: Date.now() })}
            availability={
              props.calendarRange
                ? { lawyerId: props.currentUserId, ...props.calendarRange, reloadKey: list.reloadKey }
                : undefined
            }
            onPickSlot={(day, startsAt) => setPrefill({ day, startsAt, key: Date.now() })}
            onEditDate={(day) => setEditDate({ day, key: Date.now() })}
          >
            {props.calendar}
          </CalendarProvider>
        ) : (
          <AppointmentList
            mode="staff"
            timeZone={props.timeZone}
            reloadKey={list.reloadKey}
            highlightId={list.highlightId}
          />
        )}
      </div>
      <div className="space-y-6 lg:col-span-2">
        <NewAppointmentForm
          currentUserId={props.currentUserId}
          lawyers={props.lawyers}
          clients={props.clients}
          cases={props.cases}
          timeZone={props.timeZone}
          onCreated={refresh}
          prefill={prefill}
        />
        <AvailabilityEditor
          lawyerId={props.currentUserId}
          today={props.today}
          onSaved={() => refresh()}
          editDate={editDate}
        />
      </div>
    </div>
  );
}

/** Citas del cliente: lista + pedir cita. */
export function ClientAgenda({
  timeZone,
  cases,
}: {
  timeZone: string;
  cases: { id: string; title: string }[];
}) {
  const { reloadKey, highlightId, refresh } = useListRefresh();
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="lg:col-span-3">
        <AppointmentList mode="client" timeZone={timeZone} reloadKey={reloadKey} highlightId={highlightId} />
      </div>
      <div className="lg:col-span-2">
        <BookAppointmentForm cases={cases} timeZone={timeZone} onBooked={(a) => refresh(a?.id)} />
      </div>
    </div>
  );
}
