import Link from "next/link";
import { oneOf, pageParam, textParam } from "@/lib/search-params";
import { ExportButtons } from "@/components/ExportButtons";
import { Prisma, Role } from "@prisma/client";
import { ROLE_LABELS, USER_ROLES } from "@bogados/shared";
import { requireRole } from "@/lib/session";
import { prisma } from "@/lib/prisma";
import { staffLinks } from "@/lib/nav";
import { StaffLayout } from "@/components/StaffLayout";
import { InviteUserForm, UserRowControls } from "@/components/UserAdmin";
import { EmptyState, NoResults } from "@/components/ui";
import { Users } from "lucide-react";

export default async function UsersAdminPage({
  searchParams: searchParamsPromise,
}: {
  searchParams: Promise<{ role?: string | string[]; q?: string | string[]; estado?: string | string[] }>;
}) {
  const searchParams = await searchParamsPromise;
  const session = await requireRole("ADMIN");
  const { tenantId, id: userId } = session.user;

  const role = oneOf(searchParams.role, USER_ROLES) as Role | undefined;
  const q = textParam(searchParams.q);
  const estadoParam = oneOf(searchParams.estado, ["activos", "inactivos"] as const);
  const estado = estadoParam === "inactivos" ? false : estadoParam === "activos" ? true : undefined;

  const where: Prisma.UserWhereInput = { tenantId };
  if (role) where.role = role;
  if (estado !== undefined) where.active = estado;
  if (q) {
    where.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
    ];
  }

  const [tenant, users, counts] = await Promise.all([
    prisma.tenant.findUnique({ where: { id: tenantId }, select: { timezone: true } }),
    prisma.user.findMany({
      where,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        active: true,
        createdAt: true,
        _count: { select: { casesAsLawyer: true, casesAsClient: true } },
      },
      orderBy: [{ active: "desc" }, { name: "asc" }],
    }),
    prisma.user.groupBy({ by: ["role"], where: { tenantId }, _count: true }),
  ]);

  const countFor = (r: Role) => counts.find((c) => c.role === r)?._count ?? 0;
  const href = (params: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { role, q, estado: estadoParam, ...params };
    for (const [k, v] of Object.entries(merged)) if (v) sp.set(k, v);
    const s = sp.toString();
    return `/admin/usuarios${s ? `?${s}` : ""}`;
  };

  return (
    <StaffLayout user={session.user} links={staffLinks("ADMIN")}>
      <main className="page">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="page-title">Usuarios de la firma</h1>
            <p className="text-sm text-slate-500">
              {USER_ROLES.map((r) => `${countFor(r)} ${ROLE_LABELS[r].toLowerCase()}${countFor(r) === 1 ? "" : "s"}`).join(" · ")}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {countFor("CLIENTE") > 0 && <ExportButtons resource="clients" label={q ? "Exportar los clientes de la búsqueda" : "Exportar clientes"} filters={{ q }} />}
            <InviteUserForm />
          </div>
        </div>

        <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar usuarios">
          <Link
            href={href({ role: undefined })}
            aria-current={!role ? "true" : undefined}
            className={`rounded-full border px-3 py-1 text-xs font-medium ${!role ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-surface text-slate-700"}`}
          >
            Todos
          </Link>
          {USER_ROLES.map((r) => (
            <Link
              key={r}
              href={href({ role: r })}
              aria-current={role === r ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${role === r ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-surface text-slate-700 hover:border-brand-500"}`}
            >
              {ROLE_LABELS[r]} ({countFor(r)})
            </Link>
          ))}
          <span aria-hidden className="mx-1 h-4 w-px bg-slate-200" />
          {[
            ["activos", "Activos"],
            ["inactivos", "Inactivos"],
          ].map(([v, label]) => (
            <Link
              key={v}
              href={href({ estado: estadoParam === v ? undefined : v })}
              aria-current={estadoParam === v ? "true" : undefined}
              className={`rounded-full border px-3 py-1 text-xs font-medium ${estadoParam === v ? "border-brand-600 bg-brand-600 text-white" : "border-slate-200 bg-surface text-slate-700 hover:border-brand-500"}`}
            >
              {label}
            </Link>
          ))}
          <form className="ml-auto" role="search">
            {role && <input type="hidden" name="role" value={role} />}
            {estadoParam && <input type="hidden" name="estado" value={estadoParam} />}
            <label htmlFor="users-q" className="sr-only">
              Buscar usuarios por nombre o email
            </label>
            <input
              id="users-q"
              type="search"
              name="q"
              defaultValue={q}
              maxLength={200}
              placeholder="Buscar nombre o email…"
              className="w-64 max-w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </form>
        </div>

        <div className="overflow-x-auto card">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th scope="col" className="px-4 py-3">Usuario</th>
                <th scope="col" className="px-4 py-3">Rol</th>
                <th scope="col" className="px-4 py-3">Casos</th>
                <th scope="col" className="px-4 py-3">Estado</th>
                <th scope="col" className="px-4 py-3">Alta</th>
                <th scope="col" className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {users.length === 0 && (
                <tr>
                  <td colSpan={6}>
                    {q || role || estadoParam ? (
                      <NoResults query={q} hint="Prueba con otro nombre o email, o quita los filtros." action={{ href: "/admin/usuarios", label: "Ver todos los usuarios" }} />
                    ) : (
                      <EmptyState icon={Users} title="Aún no hay usuarios" hint="Invita a tu equipo y a tus clientes con el botón «Invitar usuario»." />
                    )}
                  </td>
                </tr>
              )}
              {users.map((u) => (
                <tr key={u.id} className={`border-b last:border-0 ${u.active ? "" : "bg-slate-50 text-slate-500"}`}>
                  <td className="px-4 py-3">
                    <div className={`font-medium ${u.active ? "text-slate-800" : ""}`}>
                      {u.name}
                      {u.id === userId && <span className="ml-2 text-xs font-normal text-slate-500">(tú)</span>}
                    </div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3">{ROLE_LABELS[u.role]}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {u.role === "CLIENTE" ? u._count.casesAsClient : u._count.casesAsLawyer}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                        u.active ? "bg-emerald-100 text-emerald-800" : "bg-slate-200 text-slate-600"
                      }`}
                    >
                      {u.active ? "Activo" : "Inactivo"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{u.createdAt.toLocaleDateString("es-EC", { timeZone: tenant?.timezone ?? "America/Guayaquil" })}</td>
                  <td className="px-4 py-3">
                    <UserRowControls userId={u.id} role={u.role} active={u.active} isSelf={u.id === userId} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </StaffLayout>
  );
}
