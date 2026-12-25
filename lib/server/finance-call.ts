import "server-only";
import { headers, cookies } from "next/headers";
import { backendFetch } from "@/lib/backend-fetch";
import { verifyAdminAccess } from "@/lib/session";

const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "https://kairos-backend-351319738025.asia-south1.run.app";
export const FINANCE_URL = `${BACKEND_URL}/api/v1/admin/finance`;

/** Same sign-in headers the billing actions send: the admin's session and the company (INTERNAL) account. */
async function adminHeaders(): Promise<Record<string, string>> {
  const incomingCookie = (await headers()).get("cookie") || "";
  const token = (await cookies()).get("better-auth.session_token")?.value;
  const admin = await verifyAdminAccess();
  const out: Record<string, string> = { "Content-Type": "application/json" };
  if (incomingCookie) out["cookie"] = incomingCookie;
  if (token) {
    out["authorization"] = `Bearer ${token}`;
    if (!incomingCookie.includes("better-auth.session_token")) {
      out["cookie"] = incomingCookie ? `${incomingCookie}; better-auth.session_token=${token}` : `better-auth.session_token=${token}`;
    }
  }
  if (admin?.account?.id) out["x-business-account-id"] = admin.account.id;
  return out;
}

export type FinanceResult<T> = {
  success: boolean;
  data?: T;
  error?: string;
  /** Backend error code, e.g. CONFIRMATION_REQUIRED. */
  errorCode?: string;
  /** Extra detail from the backend. For CONFIRMATION_REQUIRED it holds { summary: string[], effectiveFrom }. */
  details?: { summary?: string[]; effectiveFrom?: string; [key: string]: unknown };
};

/** One place for every finance call: auth headers, JSON, and the { success, data, error, errorCode, details } shape. */
export async function financeCall<T>(path: string, init: RequestInit | undefined, failMessage: string): Promise<FinanceResult<T>> {
  try {
    const res = await backendFetch(`${FINANCE_URL}${path}`, { cache: "no-store", ...init, headers: await adminHeaders() });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { success: false, error: json?.message || failMessage, errorCode: json?.errorCode, details: json?.details };
    return { success: true, data: json?.data as T };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : failMessage };
  }
}

/** For the printable invoice page (the backend answers HTML, not JSON). */
export async function financeHtml(path: string, failMessage: string): Promise<FinanceResult<string>> {
  try {
    const res = await backendFetch(`${FINANCE_URL}${path}`, { cache: "no-store", headers: await adminHeaders() });
    if (!res.ok) {
      const json = await res.json().catch(() => null);
      return { success: false, error: json?.message || failMessage, errorCode: json?.errorCode };
    }
    return { success: true, data: await res.text() };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : failMessage };
  }
}
