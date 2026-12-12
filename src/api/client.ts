import Constants from "expo-constants";

const configuredUrl = process.env.EXPO_PUBLIC_API_URL || Constants.expoConfig?.extra?.apiUrl || "http://localhost:3001/api/v1";
export const API_BASE = configuredUrl.replace(/\/$/, "");

export type User = { id: string; email: string; name: string; role: "ADMIN" | "ABOGADO" | "CLIENTE"; tenantId: string; tenant?: { name: string; slug: string } };
export type CaseItem = { id: string; title: string; status: string; description?: string | null; matterType?: string | null; processNumber?: string | null; lawyer?: { name: string } | null; client?: { name: string } | null; updatedAt?: string };
export type Appointment = { id: string; startsAt: string; endsAt: string; status: string; reason?: string | null; lawyer?: { name: string }; client?: { name: string }; case?: { title: string } | null };
export type DashboardStats = { cases: { total: number; byStatus: Record<string, number> }; documents: number; messages: number; tasks: { open: number; overdue: number }; notifications: { unread: number } };

export class ApiError extends Error { constructor(message: string, public status?: number) { super(message); } }

async function request<T>(path: string, token?: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (init.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  let response: Response;
  try { response = await fetch(`${API_BASE}${path}`, { ...init, headers }); }
  catch { throw new ApiError(`No se pudo conectar con ${API_BASE}. Revisa que la API esté encendida y que EXPO_PUBLIC_API_URL use la IP de tu equipo.`); }
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(json.error || `Error de servidor (${response.status})`, response.status);
  return (json.data !== undefined ? json.data : json) as T;
}

export function login(email: string, password: string, tenantSlug: string) {
  return request<{ accessToken: string; user: User }>("/auth/login", undefined, { method: "POST", body: JSON.stringify({ email: email.trim(), password, tenantSlug: tenantSlug.trim() }) });
}
export const getMe = (token: string) => request<User>("/auth/me", token);
export const getStats = (token: string) => request<DashboardStats>("/dashboard/stats", token);
export const getCases = (token: string) => request<{ items: CaseItem[]; meta: { total: number } }>("/cases?page=1&pageSize=50", token);
export const getAppointments = (token: string) => request<Appointment[]>("/appointments?from=" + encodeURIComponent(new Date().toISOString()), token);
export const getPortalCases = (token: string) => request<CaseItem[]>("/portal/cases", token);
export const getCase = (token: string, id: string) => request<CaseItem & { notes?: { id: string; content: string; author?: { name: string } }[] }>(`/cases/${encodeURIComponent(id)}`, token);
export const getPortalCase = (token: string, id: string) => request<CaseItem & { notes?: { id: string; content: string; author?: { name: string } }[] }>(`/portal/cases/${encodeURIComponent(id)}`, token);
