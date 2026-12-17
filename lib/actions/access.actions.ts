"use server";

import { backendFetch } from "@/lib/backend-fetch";
import { headers, cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { verifyAdminAccess, accessOf } from "@/lib/session";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "https://kairos-backend-351319738025.asia-south1.run.app";

export interface TeamCatalog {
  roles: Array<{ code: string; description: string; permissions: string[] | "ALL" }>;
  permissions: Array<{ code: string; description: string; group: string; sensitive: boolean }>;
}
export interface TeamMember {
  memberId: string;
  status: "ACTIVE" | "INVITED" | "SUSPENDED";
  roleCode: string;
  extraPermissions: string[];
  createdAt: string;
  user: { id: string; name: string; email: string; image: string | null };
}
export interface AuditLine {
  id: string;
  actorUserId: string;
  action: string;
  targetType: string;
  targetId: string;
  before: unknown;
  after: unknown;
  createdAt: string;
}
type Result<T> = { success: boolean; data?: T; error?: string };

async function adminHeaders(): Promise<Record<string, string>> {
  const incomingCookie = (await headers()).get("cookie") || "";
  const cookieStore = await cookies();
  const token = cookieStore.get("better-auth.session_token")?.value || cookieStore.get("__Secure-better-auth.session_token")?.value;
  const admin = await verifyAdminAccess().catch(() => null);
  const out: Record<string, string> = { "Content-Type": "application/json" };
  if (incomingCookie) out["cookie"] = incomingCookie;
  if (token) {
    out["authorization"] = `Bearer ${token}`;
    if (!incomingCookie.includes("better-auth.session_token")) {
      out["cookie"] = incomingCookie ? `${incomingCookie}; better-auth.session_token=${token}; __Secure-better-auth.session_token=${token}` : `better-auth.session_token=${token}; __Secure-better-auth.session_token=${token}`;
    }
  }
  if (admin?.account?.id) out["x-business-account-id"] = admin.account.id;
  return out;
}

async function call<T>(path: string, init: RequestInit | undefined, fail: string): Promise<Result<T>> {
  try {
    const res = await backendFetch(`${BACKEND_URL}/api/v1/admin${path}`, { cache: "no-store", ...init, headers: await adminHeaders() });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { success: false, error: json?.message || fail };
    return { success: true, data: json?.data as T };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : fail };
  }
}

/** The signed-in admin's role and permissions, for hiding what they cannot use. */
export async function getMyAccessAction(): Promise<{ role: string | null; permissions: string[] }> {
  return accessOf(await verifyAdminAccess().catch(() => null));
}

export async function getTeamCatalogAction() {
  return call<TeamCatalog>("/team/catalog", undefined, "Failed to load roles and permissions");
}
export async function getTeamMembersAction() {
  return call<{ items: TeamMember[] }>("/team/members?limit=100", undefined, "Failed to load the team");
}
export async function updateTeamMemberAction(memberId: string, patch: { roleCode?: string; extraPermissions?: string[]; status?: "ACTIVE" | "SUSPENDED" }) {
  const res = await call<TeamMember>(`/team/members/${encodeURIComponent(memberId)}`, { method: "PATCH", body: JSON.stringify(patch) }, "Failed to save the change");
  if (res.success) revalidatePath("/dashboard/team");
  return res;
}
export async function getAuditLogAction(p: { targetType?: string; targetId?: string; action?: string; page?: number } = {}) {
  const q = new URLSearchParams({ limit: "50", ...(p.page ? { page: String(p.page) } : {}), ...(p.targetType ? { targetType: p.targetType } : {}), ...(p.targetId ? { targetId: p.targetId } : {}), ...(p.action ? { action: p.action } : {}) });
  return call<{ items: AuditLine[]; pagination: { total: number } }>(`/team/audit?${q}`, undefined, "Failed to load the access log");
}
