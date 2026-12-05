"use server";

import { backendFetch } from "@/lib/backend-fetch";
import { headers, cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { verifyAdminAccess } from "@/lib/session";
import type {
  DeviceCustomerView,
  BillingDetails,
  GstState,
  BillingFeature,
  BillingPlan,
  CameraChangeResult,
  CreateSubscriptionResult,
  SubscriptionDetail,
  SubscriptionRow,
  SubscriptionStatus,
} from "@/lib/types";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "https://kairos-backend-351319738025.asia-south1.run.app";

const BILLING = `${BACKEND_URL}/api/v1/admin/billing`;

async function getAdminHeaders(): Promise<Record<string, string>> {
  const headersList = await headers();
  const incomingCookie = headersList.get("cookie") || "";
  const cookieStore = await cookies();
  const token = cookieStore.get("better-auth.session_token")?.value;
  const adminContext = await verifyAdminAccess();

  const reqHeaders: Record<string, string> = { "Content-Type": "application/json" };
  if (incomingCookie) reqHeaders["cookie"] = incomingCookie;
  if (token) {
    reqHeaders["authorization"] = `Bearer ${token}`;
    if (!incomingCookie.includes("better-auth.session_token")) {
      reqHeaders["cookie"] = incomingCookie
        ? `${incomingCookie}; better-auth.session_token=${token}`
        : `better-auth.session_token=${token}`;
    }
  }
  if (adminContext?.account?.id) reqHeaders["x-business-account-id"] = adminContext.account.id;
  return reqHeaders;
}

export type BillingResult<T> = {
  success: boolean;
  data?: T;
  error?: string;
  /** Backend error code, e.g. SUBSCRIPTION_EXISTS. */
  errorCode?: string;
  warnings?: Array<string | { code: string; message: string }>;
  pagination?: { page: number; limit: number; total: number; totalPages: number };
};

/** One place for every billing call: auth headers, JSON, and the { success, data, error, errorCode } shape. */
async function billingCall<T>(url: string, init: RequestInit | undefined, failMessage: string): Promise<BillingResult<T>> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(url, { cache: "no-store", ...init, headers: reqHeaders });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, error: json?.message || failMessage, errorCode: json?.errorCode };
    }
    return { success: true, data: json?.data as T, warnings: json?.warnings, pagination: json?.pagination };
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : failMessage };
  }
}

const post = (body?: unknown): RequestInit => ({ method: "POST", body: JSON.stringify(body ?? {}) });

// ─── Features ────────────────────────────────────────────────

export async function getBillingFeaturesAction() {
  return billingCall<BillingFeature[]>(`${BILLING}/features`, undefined, "Failed to load features");
}

export async function createBillingFeatureAction(data: { code: string; name: string; description?: string }) {
  const res = await billingCall<BillingFeature>(`${BILLING}/features`, post(data), "Failed to create feature");
  if (res.success) revalidatePath("/dashboard/plans");
  return res;
}

// ─── Plans and prices ────────────────────────────────────────

export async function getBillingPlansAction() {
  return billingCall<BillingPlan[]>(`${BILLING}/plans`, undefined, "Failed to load plans");
}

export async function createBillingPlanAction(data: {
  name: string;
  description?: string;
  note?: string;
  featureCodes: string[];
  deviceModelCodes: string[];
}) {
  const res = await billingCall<BillingPlan>(`${BILLING}/plans`, post(data), "Failed to create plan");
  if (res.success) revalidatePath("/dashboard/plans");
  return res;
}

export async function updateBillingPlanAction(
  planId: string,
  data: {
    name?: string;
    description?: string | null;
    note?: string | null;
    isActive?: boolean;
    featureCodes?: string[];
    deviceModelCodes?: string[];
  }
) {
  const res = await billingCall<BillingPlan>(
    `${BILLING}/plans/${encodeURIComponent(planId)}`,
    { method: "PATCH", body: JSON.stringify(data) },
    "Failed to update plan"
  );
  if (res.success) revalidatePath("/dashboard/plans");
  return res;
}

export async function createPlanPriceAction(planId: string, pricePerCameraPaise: number, gstRatePercent?: number) {
  const res = await billingCall<{ id: string; pricePerCameraPaise: number; grossPricePerCameraPaise: number }>(
    `${BILLING}/plans/${encodeURIComponent(planId)}/prices`,
    post({ pricePerCameraPaise, ...(gstRatePercent !== undefined ? { gstRatePercent } : {}) }),
    "Failed to create price"
  );
  if (res.success) revalidatePath("/dashboard/plans");
  return res;
}

// ─── Subscriptions ───────────────────────────────────────────

export async function getSubscriptionsAction(params?: {
  page?: number;
  limit?: number;
  status?: SubscriptionStatus;
  businessAccountId?: string;
  deviceId?: string;
}) {
  const q = new URLSearchParams();
  if (params?.page) q.set("page", String(params.page));
  q.set("limit", String(params?.limit ?? 100));
  if (params?.status) q.set("status", params.status);
  if (params?.businessAccountId) q.set("businessAccountId", params.businessAccountId);
  if (params?.deviceId) q.set("deviceId", params.deviceId);
  return billingCall<SubscriptionRow[]>(`${BILLING}/subscriptions?${q.toString()}`, undefined, "Failed to load subscriptions");
}

export async function getSubscriptionAction(id: string) {
  return billingCall<SubscriptionDetail>(`${BILLING}/subscriptions/${encodeURIComponent(id)}`, undefined, "Failed to load subscription");
}

/** The live (or latest) subscription of one device, or null when it has none. */
export async function getDeviceSubscriptionAction(deviceId: string) {
  return billingCall<SubscriptionRow | null>(
    `${BILLING}/devices/${encodeURIComponent(deviceId)}/subscription`,
    undefined,
    "Failed to load the device subscription"
  );
}

export async function createSubscriptionAction(data: { deviceId: string; planId: string; cameraCount: number }) {
  const res = await billingCall<CreateSubscriptionResult>(`${BILLING}/subscriptions`, post(data), "Failed to create subscription");
  if (res.success) {
    revalidatePath("/dashboard/subscriptions");
    revalidatePath("/dashboard/devices");
  }
  return res;
}

export async function changeSubscriptionCamerasAction(id: string, cameraCount: number) {
  const res = await billingCall<CameraChangeResult>(
    `${BILLING}/subscriptions/${encodeURIComponent(id)}/cameras`,
    post({ cameraCount }),
    "Failed to change the camera count"
  );
  if (res.success) revalidatePath("/dashboard/subscriptions");
  return res;
}

export async function undoSubscriptionCameraChangeAction(id: string) {
  const res = await billingCall<{ success: boolean; mode: "EDIT" | "REPLACE" }>(
    `${BILLING}/subscriptions/${encodeURIComponent(id)}/cameras`,
    { method: "DELETE" },
    "Failed to undo the change"
  );
  if (res.success) revalidatePath("/dashboard/subscriptions");
  return res;
}

export async function cancelSubscriptionAction(id: string, reason: string) {
  const res = await billingCall<{ mode: "NOW" | "CYCLE_END"; status: SubscriptionStatus; serviceUntil?: string | null }>(
    `${BILLING}/subscriptions/${encodeURIComponent(id)}/cancel`,
    post({ reason }),
    "Failed to cancel the subscription"
  );
  if (res.success) revalidatePath("/dashboard/subscriptions");
  return res;
}

export async function syncSubscriptionAction(id: string) {
  const res = await billingCall<SubscriptionRow>(
    `${BILLING}/subscriptions/${encodeURIComponent(id)}/sync`,
    post(),
    "Failed to sync with Razorpay"
  );
  if (res.success) revalidatePath("/dashboard/subscriptions");
  return res;
}

// ─── Billing details (name, state, GSTIN) ────────────────────

export async function getGstStatesAction() {
  return billingCall<GstState[]>(`${BACKEND_URL}/api/v1/meta/gst-states`, undefined, "Failed to load the state list");
}

export async function getAccountBillingDetailsAction(accountId: string) {
  return billingCall<BillingDetails | null>(`${BILLING}/accounts/${encodeURIComponent(accountId)}/billing-details`, undefined, "Failed to load billing details");
}

export async function saveAccountBillingDetailsAction(
  accountId: string,
  data: { legalName: string; stateCode: string; gstin?: string | null; addressLine?: string | null; city?: string | null; pincode?: string | null }
) {
  return billingCall<BillingDetails>(
    `${BILLING}/accounts/${encodeURIComponent(accountId)}/billing-details`,
    { method: "PUT", body: JSON.stringify(data) },
    "Failed to save billing details"
  );
}

/** What the customer app shows for this device (tab, button, badge). null when it has no customer. */
export async function getDeviceCustomerViewAction(deviceId: string) {
  return billingCall<DeviceCustomerView | null>(
    `${BILLING}/devices/${encodeURIComponent(deviceId)}/customer-view`,
    undefined,
    "Failed to load what the customer sees"
  );
}
