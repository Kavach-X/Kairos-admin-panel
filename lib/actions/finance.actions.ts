"use server";

import { revalidatePath } from "next/cache";
import { financeCall, financeHtml } from "@/lib/server/finance-call";
import type {
  ApplyFrom,
  BackfillResult,
  DealInput,
  DealOverview,
  EntryRow,
  FinanceConfig,
  FinanceDashboard,
  FinanceOverview,
  InvoiceRow,
  Paged,
  ReferralRow,
  ReferralStatus,
  SaleRow,
  TermsList,
  TermsVersionDetail,
  VendorFinanceRow,
  VendorFinanceSummary,
} from "@/lib/finance-types";

/**
 * Finance calls. The backend authorizes every call (SUPER_ADMIN); these actions only forward the admin's session.
 * Every change to a deal or to existing sales is sent twice by the screens: first without `confirm` (the backend answers
 * CONFIRMATION_REQUIRED with a plain summary and saves nothing), then with `confirm: true` after the admin agrees.
 */

const json = (method: string, body?: unknown): RequestInit => ({ method, body: body === undefined ? undefined : JSON.stringify(body) });
const qs = (params: Record<string, string | number | undefined>) => {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== "") q.set(k, String(v));
  const s = q.toString();
  return s ? `?${s}` : "";
};
const vendorPath = (vendorId: string) => `/vendors/${encodeURIComponent(vendorId)}`;

// ─── Company, settings, terms ────────────────────────────────

export async function getFinanceOverviewAction() {
  return financeCall<FinanceOverview>("/overview", undefined, "Failed to load the finance overview");
}
export async function getFinanceDashboardAction() {
  return financeCall<FinanceDashboard>("/dashboard", undefined, "Failed to load the finance dashboard");
}
export async function getFinanceVendorsAction() {
  return financeCall<VendorFinanceRow[]>("/vendors", undefined, "Failed to load the vendors");
}
export async function getFinanceSettingsAction() {
  return financeCall<FinanceConfig>("/settings", undefined, "Failed to load the finance settings");
}
export async function updateFinanceSettingsAction(data: {
  referralValidityMonths?: number;
  holdDays?: number;
  invoiceSacCode?: string;
  invoiceNumberPrefix?: string;
  invoicingStartsAt?: string;
}) {
  const res = await financeCall<FinanceConfig>("/settings", json("PUT", data), "Failed to save the settings");
  if (res.success) revalidatePath("/dashboard/finance", "layout");
  return res;
}
export async function saveCompanyAction(data: { legalName: string; gstin: string; stateCode: string; addressLine: string; city: string; pincode: string }) {
  const res = await financeCall<FinanceConfig>("/company", json("PUT", data), "Failed to save the company details");
  if (res.success) revalidatePath("/dashboard/finance", "layout");
  return res;
}
export async function getTermsAction() {
  return financeCall<TermsList>("/terms", undefined, "Failed to load the commission terms");
}
/** The full text of one version (or "current") and which vendors have and have not accepted it. */
export async function getTermsVersionAction(version: string) {
  return financeCall<TermsVersionDetail>(`/terms/${encodeURIComponent(version)}`, undefined, "Failed to load the terms");
}
export async function publishTermsAction(data: { version: string; bodyMarkdown: string }) {
  return financeCall<{ version: string; publishedAt: string }>("/terms", json("POST", data), "Failed to publish the terms");
}

// ─── Deals, per vendor (vendorId is the vendor's business ACCOUNT id) ─────────

export async function getVendorDealsAction(vendorId: string) {
  return financeCall<DealOverview>(`${vendorPath(vendorId)}/deals`, undefined, "Failed to load the deals");
}
export async function saveDealAction(vendorId: string, input: DealInput, confirm: boolean) {
  const res = await financeCall<unknown>(`${vendorPath(vendorId)}/deals`, json("POST", { ...input, confirm }), "Failed to save the deal");
  if (res.success) revalidatePath(`/dashboard/finance/vendors/${vendorId}`);
  return res;
}
export async function endDealAction(vendorId: string, input: { applyFrom: ApplyFrom; existingSales: "NONE" | "STOP" }, confirm: boolean) {
  const res = await financeCall<unknown>(`${vendorPath(vendorId)}/deals/end`, json("POST", { ...input, confirm }), "Failed to end the deal");
  if (res.success) revalidatePath(`/dashboard/finance/vendors/${vendorId}`);
  return res;
}
export async function cancelWaitingDealAction(vendorId: string) {
  return financeCall<unknown>(`${vendorPath(vendorId)}/deals/waiting`, json("DELETE"), "Failed to cancel the waiting deal");
}
export async function changeExistingSalesAction(vendorId: string, input: { action: "STOP" | "FOLLOW_DEAL"; dealId?: string; applyFrom: ApplyFrom }, confirm: boolean) {
  return financeCall<unknown>(`${vendorPath(vendorId)}/existing-sales`, json("POST", { ...input, confirm }), "Failed to change the existing sales");
}
export async function cancelSaleChangeAction(vendorId: string, changeId: string) {
  return financeCall<unknown>(`${vendorPath(vendorId)}/existing-sales/${encodeURIComponent(changeId)}`, json("DELETE"), "Failed to cancel the change");
}

// ─── A vendor's numbers ──────────────────────────────────────

export async function getVendorFinanceSummaryAction(vendorId: string) {
  return financeCall<VendorFinanceSummary>(`${vendorPath(vendorId)}/summary`, undefined, "Failed to load the vendor's earnings");
}
export async function getVendorReferralsAction(vendorId: string, p: { page?: number; limit?: number; status?: ReferralStatus } = {}) {
  return financeCall<Paged<ReferralRow>>(`${vendorPath(vendorId)}/referrals${qs(p)}`, undefined, "Failed to load referrals");
}
export async function getVendorSalesAction(vendorId: string, p: { page?: number; limit?: number } = {}) {
  return financeCall<Paged<SaleRow>>(`${vendorPath(vendorId)}/sales${qs(p)}`, undefined, "Failed to load sales");
}
export async function getVendorEntriesAction(vendorId: string, p: { page?: number; limit?: number; state?: "HOLD" | "PAYABLE" } = {}) {
  return financeCall<Paged<EntryRow>>(`${vendorPath(vendorId)}/entries${qs(p)}`, undefined, "Failed to load the ledger");
}

// ─── Invoices ────────────────────────────────────────────────

export async function getInvoicesAction(p: { page?: number; limit?: number; customerAccountId?: string; from?: string; to?: string } = {}) {
  return financeCall<Paged<InvoiceRow>>(`/invoices${qs(p)}`, undefined, "Failed to load invoices");
}
/** The printable invoice page (HTML) for the preview dialog. */
export async function getInvoiceHtmlAction(invoiceId: string) {
  return financeHtml(`/invoices/${encodeURIComponent(invoiceId)}?format=html`, "Failed to load the invoice");
}

// ─── Going live and repair ───────────────────────────────────

export async function backfillReferralsAction(input: { dryRun: boolean; vendorAccountId?: string }) {
  return financeCall<BackfillResult>("/referrals/backfill", json("POST", input), "Failed to run the referral back-fill");
}
export async function fillBillingSnapshotAction(subscriptionId: string) {
  return financeCall<{ subscriptionId: string; billedTo: string; stateCode: string; gstin: string | null }>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}/billing-snapshot`,
    json("POST"),
    "Failed to copy the billing details"
  );
}
export async function syncSubscriptionFinanceAction(subscriptionId: string) {
  return financeCall<{ results: Array<{ invoiceNumber: string; invoiceCreated: boolean }>; skippedBeforeStart: number }>(
    `/subscriptions/${encodeURIComponent(subscriptionId)}/sync`,
    json("POST"),
    "Failed to run the finance step for this subscription"
  );
}
export async function runFinanceRetryAction() {
  return financeCall<{ looked: number; finished: number; failed: number }>("/retry", json("POST"), "Failed to run the retry");
}
export async function runFinanceScanAction() {
  return financeCall<{ candidates: number; scanned: number; invoicesCreated: number; failed: number; skipped?: string }>("/scan", json("POST"), "Failed to run the scan");
}
