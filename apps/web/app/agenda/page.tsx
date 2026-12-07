import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { staffLinks } from "@/lib/nav";
import { StaffLayout } from "@/components/StaffLayout";
import { StaffAgenda } from "@/components/AgendaBoard";
import { MonthCalendar } from "@/components/calendar/MonthCalendar";
import { ViewToggle, parseView } from "@/components/calendar/ViewToggle";
import { dayKey } from "@/lib/appointments";
import { formatMonthParam, monthWeeks, parseMonth, shiftMonth, visibleRange, type YearMonth } from "@/lib/calendar";
import { appointmentEvents, holidayMap, taskEvents } from "@/lib/calendar-events";

export default async function AgendaPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ vista?: string; mes?: string }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireRole("ADMIN", "ABOGADO");
  const { tenantId, role, id: userId } = session.user;
  const isAdmin = role === "ADMIN";
  const view = parseView(searchParams.vista);

  const [tenant, clients, cases, lawyers] = await Promise.all([
    prisma.tenant.findUniqueOrThrow({ where: { id: tenantId }, select: { timezone: true } }),
    prisma.user.findMany({
      where: {
        tenantId,
        role: "CLIENTE",
        active: true,
        ...(isAdmin ? {} : { casesAsClient: { some: { tenantId, lawyerId: userId } } }),
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.case.findMany({
      where: { tenantId, status: { not: "cerrado" }, ...(isAdmin ? {} : { lawyerId: userId }) },
      select: { id: true, title: true, clientId: true },
      orderBy: { updatedAt: "desc" },
    }),
    isAdmin
      ? prisma.user.findMany({
          where: { tenantId, active: true, role: { in: ["ADMIN", "ABOGADO"] } },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve(null),
  ]);

  const calendar = view === "calendario" ? await agendaCalendar() : undefined;

  // Días visibles del calendario desde hoy: en ellos se muestran los huecos libres
  const todayYmd = dayKey(new Date().toISOString(), tenant.timezone);
  const weeks = monthWeeks(parseMonth(searchParams.mes, tenant.timezone));
  const gridFrom = weeks[0][0];
  const gridTo = weeks[weeks.length - 1][6];
  const calendarRange =
    view === "calendario" && gridTo >= todayYmd ? { from: gridFrom > todayYmd ? gridFrom : todayYmd, to: gridTo } : null;

  /** Citas y plazos del mes, con las mismas reglas de visibilidad que la API. */
  async function agendaCalendar() {
    const now = new Date();
    const timeZone = tenant.timezone;
    const month = parseMonth(searchParams.mes, timeZone, now);
    const range = visibleRange(month, timeZone);

    const appointmentWhere: Prisma.AppointmentWhereInput = {
      tenantId,
      startsAt: { gte: range.from, lt: range.to },
      ...(isAdmin ? {} : { lawyerId: userId }),
    };
    const taskWhere: Prisma.CaseTaskWhereInput = {
      tenantId,
      dueAt: { gte: range.from, lt: range.to },
      ...(isAdmin ? {} : { OR: [{ assigneeId: userId }, { case: { lawyerId: userId } }] }),
    };

    const [appointments, tasks, holidays] = await Promise.all([
      prisma.appointment.findMany({
        where: appointmentWhere,
        select: {
          id: true,
          startsAt: true,
          endsAt: true,
          reason: true,
          note: true,
          status: true,
          client: { select: { name: true } },
          lawyer: { select: { name: true } },
          case: { select: { id: true, title: true } },
        },
        orderBy: { startsAt: "asc" },
        take: 500,
      }),
      prisma.caseTask.findMany({
        where: taskWhere,
        select: {
          id: true,
          title: true,
          dueAt: true,
          done: true,
          termDays: true,
          notifiedOn: true,
          case: { select: { id: true, title: true } },
          assignee: { select: { name: true } },
        },
        orderBy: { dueAt: "asc" },
        take: 500,
      }),
      prisma.holiday.findMany({
        where: { tenantId, date: { gte: range.dateFrom, lt: range.dateTo } },
        select: { date: true, name: true },
      }),
    ]);

    const href = (m: YearMonth) => `/agenda?vista=calendario&mes=${formatMonthParam(m)}`;
    const pending = appointments.filter((a) => a.status === "pendiente" && a.startsAt > now).length;

    return (
      <div className="space-y-3">
        {pending > 0 && (
          <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-900 ring-1 ring-amber-200/70">
            {pending === 1 ? "Hay 1 cita pendiente" : `Hay ${pending} citas pendientes`} de confirmar este mes.{" "}
            <Link href="/agenda" className="font-medium underline underline-offset-2">
              Confírmalas en la lista
            </Link>
          </p>
        )}
        <MonthCalendar
          month={month}
          today={dayKey(now.toISOString(), timeZone)}
          events={[
            ...appointmentEvents(appointments, timeZone, { showLawyer: isAdmin }),
            ...taskEvents(tasks, timeZone, now.getTime(), { showAssignee: isAdmin }),
          ]}
          holidays={holidayMap(holidays)}
          prevHref={href(shiftMonth(month, -1))}
          nextHref={href(shiftMonth(month, 1))}
          todayHref="/agenda?vista=calendario"
          legend={[
            { tone: "emerald", label: "Cita confirmada" },
            { tone: "amber", label: "Cita pendiente / plazo en 3 días" },
            { tone: "brand", label: "Plazo en curso" },
            { tone: "red", label: "Plazo vencido" },
            { tone: "sky", label: "Cita completada" },
            { tone: "slate", label: "Cancelada o hecho" },
          ]}
          emptyHint="No hay citas ni plazos este mes."
          showUpcomingDays
        />
      </div>
    );
  }

  return (
    <StaffLayout user={session.user} links={staffLinks(role)}>
      <main className="page">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="page-title">Agenda</h1>
            <p className="page-subtitle">
              {isAdmin ? "Citas de toda la firma" : "Tus citas con clientes"} · confirma las solicitudes y define tu
              disponibilidad
            </p>
          </div>
          <ViewToggle view={view} listHref="/agenda" calendarHref="/agenda?vista=calendario" />
        </div>
        <StaffAgenda
          timeZone={tenant.timezone}
          currentUserId={userId}
          lawyers={lawyers}
          clients={clients}
          cases={cases}
          calendar={calendar}
          today={todayYmd}
          calendarRange={calendarRange}
        />
      </main>
    </StaffLayout>
  );
}
