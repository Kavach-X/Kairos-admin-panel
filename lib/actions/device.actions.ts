"use server";

import { backendFetch } from "@/lib/backend-fetch";
import { cache } from "react";
import { headers, cookies } from "next/headers";
import { revalidatePath, updateTag } from "next/cache";
import { verifyAdminAccess } from "@/lib/session";
import type {
  Device,
  DeviceModel,
  DeviceListResult,
  FactoryRegisterPayload,
  DeviceRegisterToken,
  DeviceTelemetryHistory,
  DeviceLiveResult,
  DeviceLiveHistory,
  TelemetryRange,
  DeviceTunnelInfo,
  CloudflareFixMode,
  CloudflareFixResult,
  RemoteAccessInfo,
  RemoteAccessMode,
} from "@/lib/types";

const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "https://kairos-backend-351319738025.asia-south1.run.app";

async function getAdminHeaders(): Promise<Record<string, string>> {
  const headersList = await headers();
  const incomingCookie = headersList.get("cookie") || "";
  const cookieStore = await cookies();
  const token = cookieStore.get("better-auth.session_token")?.value;
  const adminContext = await verifyAdminAccess();

  const reqHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };

  if (incomingCookie) {
    reqHeaders["cookie"] = incomingCookie;
  }
  if (token) {
    reqHeaders["authorization"] = `Bearer ${token}`;
    if (!incomingCookie.includes("better-auth.session_token")) {
      reqHeaders["cookie"] = incomingCookie
        ? `${incomingCookie}; better-auth.session_token=${token}`
        : `better-auth.session_token=${token}`;
    }
  }

  if (adminContext?.account?.id) {
    reqHeaders["x-business-account-id"] = adminContext.account.id;
  }

  return reqHeaders;
}

// ─── 1. Device Hardware Models Catalog ──────────────────────────────

export async function getDeviceModelsAction(
  isActiveOnly = false
): Promise<{ success: boolean; data?: DeviceModel[]; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const query = isActiveOnly ? "?is_active=true" : "";
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/models${query}`, {
      headers: reqHeaders,
      cache: "no-store",
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch device models" };
    }
    return { success: true, data: json.data as DeviceModel[] };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching models" };
  }
}

export async function createDeviceModelAction(data: {
  code: string;
  name: string;
  description?: string;
  specs?: Record<string, any>;
  metadata?: Record<string, any>;
  is_active?: boolean;
}): Promise<{ success: boolean; data?: DeviceModel; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/models`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to create device model" };
    }

    revalidatePath("/dashboard/devices/models");
    updateTag("device-models");
    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data as DeviceModel };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error creating model" };
  }
}

export async function updateDeviceModelAction(
  code: string,
  data: {
    name?: string;
    description?: string;
    specs?: Record<string, any>;
    metadata?: Record<string, any>;
    is_active?: boolean;
  }
): Promise<{ success: boolean; data?: DeviceModel; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/models/${encodeURIComponent(code)}`, {
      method: "PATCH",
      headers: reqHeaders,
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to update device model" };
    }

    revalidatePath("/dashboard/devices/models");
    updateTag("device-models");
    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data as DeviceModel };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error updating model" };
  }
}

// ─── 2. Devices Fleet & Inventory ───────────────────────────────────

export const getDevicesAction = cache(async function getDevicesAction(params?: {
  page?: number;
  limit?: number;
  inventory_status?: string;
  operational_status?: string;
  online?: boolean;
  claimed?: boolean;
  modelCode?: string;
  search?: string;
}): Promise<{ success: boolean; data?: DeviceListResult; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const searchParams = new URLSearchParams();

    if (params?.page) searchParams.set("page", String(params.page));
    if (params?.limit) searchParams.set("limit", String(params.limit));
    if (params?.inventory_status && params.inventory_status !== "ALL") {
      searchParams.set("inventory_status", params.inventory_status);
    }
    if (params?.operational_status) {
      searchParams.set("operational_status", params.operational_status);
    }
    if (typeof params?.online === "boolean") {
      searchParams.set("online", String(params.online));
    }
    if (typeof params?.claimed === "boolean") {
      searchParams.set("claimed", String(params.claimed));
    }
    if (params?.modelCode) searchParams.set("modelCode", params.modelCode);
    if (params?.search) searchParams.set("search", params.search);

    const queryStr = searchParams.toString();
    const url = `${BACKEND_URL}/api/v1/devices${queryStr ? `?${queryStr}` : ""}`;

    const res = await backendFetch(url, {
      headers: reqHeaders,
      cache: "no-store",
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch devices" };
    }

    const rawItems = Array.isArray(json.data) ? json.data : (json.data?.items || []);
    const pagination = json.data?.pagination || json.pagination || {
      page: params?.page || 1,
      limit: params?.limit || rawItems.length,
      total: rawItems.length,
      total_pages: 1,
      has_next: false,
      has_prev: false,
    };
    return { success: true, data: { items: rawItems, pagination } };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching devices" };
  }
});

export async function getDeviceByIdAction(
  deviceId: string
): Promise<{ success: boolean; data?: Device; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}`, {
      headers: reqHeaders,
      cache: "no-store",
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch device details" };
    }

    return { success: true, data: json.data as Device };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching device" };
  }
}

export async function getDeviceTelemetryHistoryAction(
  deviceId: string,
  range: TelemetryRange = "24h"
): Promise<{ success: boolean; data?: DeviceTelemetryHistory; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/metrics?range=${range}`,
      { headers: reqHeaders, cache: "no-store" }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch telemetry history" };
    }
    return { success: true, data: json.data as DeviceTelemetryHistory };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching telemetry history" };
  }
}

export async function getDeviceLiveHistoryAction(
  deviceId: string,
  limit = 10
): Promise<{ success: boolean; data?: DeviceLiveHistory; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/live-history?limit=${limit}`,
      { headers: reqHeaders, cache: "no-store" }
    );

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch recent live checks" };
    }
    return { success: true, data: json.data as DeviceLiveHistory };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching recent live checks" };
  }
}

// The backend waits up to ~8.3s for the device to answer, so allow a bit more.
const LIVE_CHECK_REQUEST_TIMEOUT_MS = 12_000;

export async function getDeviceLiveVitalsAction(
  deviceId: string
): Promise<{ success: boolean; data?: DeviceLiveResult; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/live`,
      {
        headers: reqHeaders,
        cache: "no-store",
        signal: AbortSignal.timeout(LIVE_CHECK_REQUEST_TIMEOUT_MS),
      }
    );

    const json = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 429) {
        return {
          success: false,
          error: "Too many live checks (limit is 10 per minute). Wait a moment and try again.",
        };
      }
      if (res.status === 502) {
        return {
          success: false,
          error: "Could not send the health check to the device (publish to AWS IoT failed). Try again shortly.",
        };
      }
      return { success: false, error: json?.message || "Failed to fetch live vitals" };
    }
    return { success: true, data: json.data as DeviceLiveResult };
  } catch (err: any) {
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return {
        success: false,
        error: `Live check timed out after ${LIVE_CHECK_REQUEST_TIMEOUT_MS / 1000} seconds.`,
      };
    }
    return { success: false, error: err?.message || "Network error fetching live vitals" };
  }
}

// ─── 3. Factory Registration ────────────────────────────────────────

export async function factoryRegisterDeviceAction(
  payload: FactoryRegisterPayload
): Promise<{ success: boolean; data?: Device; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/factory-register`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(payload),
    });

    const json = await res.json();
    if (!res.ok) {
      return {
        success: false,
        error: json?.message || "Failed to factory-register device",
      };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data as Device };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error registering device" };
  }
}

// ─── 3b. Device Self-Registration Tokens (factory-floor, no admin credential) ──

export async function generateDeviceRegisterTokenAction(
  deviceModel: string
): Promise<{ success: boolean; data?: DeviceRegisterToken; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/device-register-tokens`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify({ device_model: deviceModel }),
    });

    const json = await res.json();
    if (!res.ok) {
      return {
        success: false,
        error: json?.message || "Failed to generate registration token",
      };
    }

    return { success: true, data: json.data as DeviceRegisterToken };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error generating token" };
  }
}

// ─── 4. Stock Warehouse Operations & Logistics ──────────────────────

export async function dispatchToVendorAction(data: {
  vendorAccountId: string;
  deviceIds: string[];
  tracking_number?: string;
  transfer_reason?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/dispatch-to-vendor`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to dispatch to vendor" };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error dispatching stock" };
  }
}

export async function getVendorInventoryAction(
  vendorAccountId?: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const query = vendorAccountId ? `?vendorAccountId=${encodeURIComponent(vendorAccountId)}` : "";
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/vendor-inventory${query}`, {
      headers: reqHeaders,
      cache: "no-store",
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch vendor stock" };
    }

    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching vendor stock" };
  }
}

export async function shipToCustomerAction(data: {
  device_id: string;
  customerBusinessAccountId: string;
  courier_name?: string;
  tracking_number?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/admin/ship-to-customer`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to ship to customer" };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error shipping device" };
  }
}

export async function assignToCustomerAction(data: {
  device_id: string;
  customerBusinessAccountId: string;
  installation_address?: string;
  installation_notes?: string;
}): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/assign-to-customer`, {
      method: "POST",
      headers: reqHeaders,
      body: JSON.stringify(data),
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to assign to customer" };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error assigning device" };
  }
}

export async function unassignDeviceAction(
  deviceId: string,
  data?: { targetStatus?: string; notes?: string; confirmCancelSubscription?: boolean }
): Promise<{ success: boolean; data?: any; error?: string; errorCode?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/unassign`,
      {
        method: "POST",
        headers: reqHeaders,
        body: JSON.stringify(data || {}),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to unassign device", errorCode: json?.errorCode };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error unassigning device" };
  }
}

export async function decommissionDeviceAction(
  deviceId: string,
  reason?: string,
  confirmCancelSubscription = false
): Promise<{ success: boolean; data?: any; error?: string; errorCode?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/decommission`,
      {
        method: "POST",
        headers: reqHeaders,
        body: JSON.stringify({ reason, confirmCancelSubscription }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to decommission device", errorCode: json?.errorCode };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error decommissioning device" };
  }
}

export async function moveToMaintenanceAction(
  deviceId: string,
  reason?: string
): Promise<{ success: boolean; data?: any; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/maintenance`,
      {
        method: "POST",
        headers: reqHeaders,
        body: JSON.stringify({ reason }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to move device to maintenance" };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error moving device to maintenance" };
  }
}

export async function returnToStockAction(
  deviceId: string,
  notes?: string,
  confirmCancelSubscription = false
): Promise<{ success: boolean; data?: any; error?: string; errorCode?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/return-to-stock`,
      {
        method: "POST",
        headers: reqHeaders,
        body: JSON.stringify({ notes, confirmCancelSubscription }),
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to return device to stock", errorCode: json?.errorCode };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error returning device to stock" };
  }
}

export async function deleteDeviceAction(
  deviceId: string
): Promise<{ success: boolean; message?: string; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}`,
      {
        method: "DELETE",
        headers: reqHeaders,
      }
    );

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to delete device" };
    }

    revalidatePath("/dashboard/devices");
    return { success: true, message: json?.message || "Device deleted" };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error deleting device" };
  }
}

// ─── 5. Vendors & Customers Helpers (for selection popups) ──────────

export async function getVendorsListAction(
  search?: string
): Promise<{
  success: boolean;
  data?: Array<{ id: string; name: string; vendorCode?: string; status: string }>;
  error?: string;
}> {
  try {
    const reqHeaders = await getAdminHeaders();
    // The API defaults to 20 per page; selection popups need every vendor (500 is its max).
    const params = new URLSearchParams({ limit: "500" });
    if (search && search.trim()) params.set("search", search.trim());
    const res = await backendFetch(`${BACKEND_URL}/api/v1/admin/vendors?${params}`, {
      headers: reqHeaders,
      cache: "no-store",
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to fetch vendors" };
    }

    const rawList = Array.isArray(json.data) ? json.data : (json.data?.items || []);
    const vendors = rawList
      .filter((v: any) => v.verificationStatus === "VERIFIED")
      .map((v: any) => ({
        id: v.businessAccountId || v.id,
        name: v.companyName || v.businessAccount?.name || "Vendor",
        vendorCode: v.vendorCode,
        status: v.verificationStatus || "ACTIVE",
      }));

    return { success: true, data: vendors };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error fetching vendors" };
  }
}

// ─── 6. Remote SSH Tunnel (Cloudflare) ──────────────────────────────

// Creating a tunnel makes several sequential Cloudflare calls (~5-10s); the backend gives up after 60s.
const TUNNEL_WRITE_TIMEOUT_MS = 70_000;
const TUNNEL_READ_TIMEOUT_MS = 15_000;

export async function getDeviceTunnelAction(
  deviceId: string
): Promise<{ success: boolean; data?: DeviceTunnelInfo; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/tunnel`,
      { headers: reqHeaders, cache: "no-store", signal: AbortSignal.timeout(TUNNEL_READ_TIMEOUT_MS) }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to load tunnel status" };
    }
    return { success: true, data: json.data as DeviceTunnelInfo };
  } catch (error) {
    const err = error as { name?: string; message?: string };
    return { success: false, error: err?.message || "Network error loading tunnel status" };
  }
}

/** Creates the tunnel, or repairs a failed/partial one (idempotent on the backend). */
export async function createDeviceTunnelAction(
  deviceId: string
): Promise<{ success: boolean; data?: DeviceTunnelInfo; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/tunnel`,
      { method: "POST", headers: reqHeaders, signal: AbortSignal.timeout(TUNNEL_WRITE_TIMEOUT_MS) }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 503) {
        return { success: false, error: "Tunnels are not enabled on the backend (check the CF_* settings)." };
      }
      return { success: false, error: json?.message || "Failed to create tunnel" };
    }
    return { success: true, data: json.data as DeviceTunnelInfo };
  } catch (error) {
    const err = error as { name?: string; message?: string };
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return { success: false, error: "Tunnel creation is taking too long. Check the status in a moment." };
    }
    return { success: false, error: err?.message || "Network error creating tunnel" };
  }
}

export async function deleteDeviceTunnelAction(
  deviceId: string
): Promise<{ success: boolean; data?: DeviceTunnelInfo; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/tunnel`,
      { method: "DELETE", headers: reqHeaders, signal: AbortSignal.timeout(TUNNEL_WRITE_TIMEOUT_MS) }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to remove tunnel" };
    }
    return { success: true, data: json.data as DeviceTunnelInfo };
  } catch (error) {
    const err = error as { name?: string; message?: string };
    return { success: false, error: err?.message || "Network error removing tunnel" };
  }
}

// The backend waits up to 60s (restart) / 100s (reinstall) for the device's ack, so allow a bit more.
const CLOUDFLARE_FIX_TIMEOUT_MS: Record<CloudflareFixMode, number> = { restart: 70_000, reinstall: 110_000 };

/** Restart or force-reinstall cloudflared on the device. Resolves once the device acks (or the backend gives up). */
export async function fixDeviceCloudflareAction(
  deviceId: string,
  mode: CloudflareFixMode
): Promise<{ success: boolean; data?: CloudflareFixResult; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/cloudflare-fix`,
      {
        method: "POST",
        headers: { ...reqHeaders, "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
        cache: "no-store",
        signal: AbortSignal.timeout(CLOUDFLARE_FIX_TIMEOUT_MS[mode]),
      }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 409) return { success: false, error: "A tunnel fix is already running on this device." };
      if (res.status === 429) return { success: false, error: "Too many tunnel fix requests. Wait a moment and try again." };
      if (res.status === 502) return { success: false, error: "Could not send the command to the device (publish to AWS IoT failed). Try again." };
      return { success: false, error: json?.message || "Failed to run the tunnel fix" };
    }
    return { success: true, data: json.data as CloudflareFixResult };
  } catch (error) {
    const err = error as { name?: string; message?: string };
    if (err?.name === "TimeoutError" || err?.name === "AbortError") {
      return { success: false, error: "No answer in time. The fix may still be running on the device; check the status in a moment." };
    }
    return { success: false, error: err?.message || "Network error running the tunnel fix" };
  }
}

// ─── Remote SSH access (on-demand window) ───────────────────────────
// The shared secret is added here, on the server, and never reaches the browser.

async function remoteAccessHeaders(): Promise<Record<string, string>> {
  const reqHeaders = await getAdminHeaders();
  const secret = process.env.ADMIN_PANEL_SECRET || "";
  if (secret) reqHeaders["x-admin-panel-secret"] = secret;
  return reqHeaders;
}

export async function requestRemoteAccessAction(
  deviceId: string,
  body: { mode: "open"; ttl: number; public_key: string } | { mode: Exclude<RemoteAccessMode, "open"> }
): Promise<{ success: boolean; data?: { request_id: string; status: "pending" }; error?: string }> {
  try {
    if (!process.env.ADMIN_PANEL_SECRET) {
      return { success: false, error: "ADMIN_PANEL_SECRET is not set on the admin panel server." };
    }
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/remote-access`, {
      method: "POST",
      headers: await remoteAccessHeaders(),
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      if (res.status === 403) return { success: false, error: "You are not allowed to open SSH access (super admin only)." };
      if (res.status === 429) return { success: false, error: json?.message || "Too many SSH open requests. Try again in a few minutes." };
      return { success: false, error: json?.message || "Could not send the SSH request" };
    }
    return { success: true, data: json.data };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Network error sending the SSH request" };
  }
}

export async function getRemoteAccessAction(
  deviceId: string
): Promise<{ success: boolean; data?: RemoteAccessInfo; error?: string }> {
  try {
    if (!process.env.ADMIN_PANEL_SECRET) {
      return { success: false, error: "ADMIN_PANEL_SECRET is not set on the admin panel server." };
    }
    const res = await backendFetch(`${BACKEND_URL}/api/v1/devices/${encodeURIComponent(deviceId)}/remote-access`, {
      headers: await remoteAccessHeaders(),
      cache: "no-store",
    });
    const json = await res.json().catch(() => null);
    if (!res.ok) return { success: false, error: json?.message || "Could not load SSH status" };
    return { success: true, data: json.data as RemoteAccessInfo };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : "Network error loading SSH status" };
  }
}

/** Switch the service bypass of a device: the box keeps its cameras and uploads without a subscription. Billing is not touched. */
export async function setServiceBypassAction(
  deviceId: string,
  enabled: boolean
): Promise<{ success: boolean; data?: { serviceBypass: boolean; sync?: string }; error?: string }> {
  try {
    const reqHeaders = await getAdminHeaders();
    const res = await backendFetch(
      `${BACKEND_URL}/api/v1/devices/admin/${encodeURIComponent(deviceId)}/service-bypass`,
      { method: "PATCH", headers: reqHeaders, body: JSON.stringify({ enabled }) }
    );
    const json = await res.json().catch(() => null);
    if (!res.ok) {
      return { success: false, error: json?.message || "Failed to change the service bypass" };
    }
    revalidatePath(`/dashboard/devices/${encodeURIComponent(deviceId)}`);
    return { success: true, data: json.data };
  } catch (err: any) {
    return { success: false, error: err?.message || "Network error changing the service bypass" };
  }
}
