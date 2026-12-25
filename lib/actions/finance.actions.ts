"use server";

import { revalidatePath } from "next/cache";
import { financeCall, financeHtml } from "@/lib/server/finance-call";
import type {
  ApplyFrom,
  BackfillResult,
  BankTransferDetails,
  DealInput,
  DealOverview,
  EntryRow,
  FinanceConfig,
  FinanceDashboard,
  FinanceOverview,
  AccountTransactions,
  InvoiceParty,
  InvoiceRow,
  ManualInvoiceCopy,
  ManualInvoiceDoc,
  ManualInvoiceInput,
  ManualInvoiceRow,
  ManualInvoiceStatus,
  ManualInvoiceType,
  ManualPaymentMode,
  Paged,
  PaymentMode,
  PayoutAccountRow,
  PayoutPreview,
  PayoutStatementDetail,
  PayoutStatementRow,
  PayoutStatus,
  ReferralRow,
  SettlementRun,
  VendorBalance,
  WithdrawalDetail,
  WithdrawalRow,
  WithdrawalStatus,
  ReferralStatus,
  SaleRow,
  TermsList,
  TermsVersionDetail,
  VendorFinanceRow,
  VendorFinanceSummary,
  VendorTaxInfo,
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
  payoutMinimumPaise?: number;
  tdsSection?: string;
  tdsRateBps?: number;
  tdsNoPanRateBps?: number;
  tdsAnnualThresholdPaise?: number;
  commissionGstRatePercent?: number;
  commissionSacCode?: string;
  manualInvoiceBackdateDays?: number;
  manualInvoiceGstRates?: number[];
  manualInvoiceDefaultGstRate?: number;
  manualInvoiceDefaultHsn?: string | null;
  manualInvoiceDueDays?: number | null;
  manualInvoicePricesIncludeGst?: boolean;
  manualInvoicePaymentNote?: string | null;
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
  if (res.success) revalidatePath(`/dashboard/vendors/${vendorId}`);
  return res;
}
export async function endDealAction(vendorId: string, input: { applyFrom: ApplyFrom; existingSales: "NONE" | "STOP" }, confirm: boolean) {
  const res = await financeCall<unknown>(`${vendorPath(vendorId)}/deals/end`, json("POST", { ...input, confirm }), "Failed to end the deal");
  if (res.success) revalidatePath(`/dashboard/vendors/${vendorId}`);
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

// ─── Manual invoices ─────────────────────────────────────────

const refreshInvoices = () => {
  revalidatePath("/dashboard/finance", "layout");
  revalidatePath("/dashboard/customers", "layout");
  revalidatePath("/dashboard/vendors", "layout");
};
export async function getInvoicePartiesAction(p: { type?: "CUSTOMER" | "VENDOR"; search?: string; limit?: number } = {}) {
  return financeCall<Paged<InvoiceParty>>(`/invoice-parties${qs(p)}`, undefined, "Failed to load the list of people");
}
export async function getAccountTransactionsAction(accountId: string, p: { page?: number; limit?: number; kind?: string } = {}) {
  return financeCall<AccountTransactions>(`/accounts/${encodeURIComponent(accountId)}/transactions${qs(p)}`, undefined, "Failed to load the payments and invoices");
}
export async function getManualInvoicesAction(p: { page?: number; limit?: number; status?: ManualInvoiceStatus; type?: ManualInvoiceType; buyerAccountId?: string } = {}) {
  return financeCall<Paged<ManualInvoiceRow>>(`/manual-invoices${qs(p)}`, undefined, "Failed to load the manual invoices");
}
export async function createManualInvoiceAction(input: ManualInvoiceInput) {
  const res = await financeCall<ManualInvoiceDoc>("/manual-invoices", json("POST", input), "Failed to create the invoice");
  if (res.success) refreshInvoices();
  return res;
}
export async function issueManualInvoiceAction(id: string) {
  const res = await financeCall<ManualInvoiceDoc>(`/manual-invoices/${encodeURIComponent(id)}/issue`, json("POST", {}), "Failed to issue the invoice");
  if (res.success) refreshInvoices();
  return res;
}
export async function markManualInvoicePaidAction(id: string, p: { paymentMode: ManualPaymentMode; paymentReference?: string | null; paidAt?: string }) {
  const res = await financeCall<ManualInvoiceDoc>(`/manual-invoices/${encodeURIComponent(id)}/mark-paid`, json("POST", p), "Failed to mark the invoice paid");
  if (res.success) refreshInvoices();
  return res;
}
export async function cancelManualInvoiceAction(id: string, reason: string) {
  const res = await financeCall<ManualInvoiceDoc>(`/manual-invoices/${encodeURIComponent(id)}/cancel`, json("POST", { reason }), "Failed to cancel the invoice");
  if (res.success) refreshInvoices();
  return res;
}
export async function deleteManualInvoiceAction(id: string) {
  const res = await financeCall<{ deleted: boolean }>(`/manual-invoices/${encodeURIComponent(id)}`, json("DELETE"), "Failed to delete the draft");
  if (res.success) refreshInvoices();
  return res;
}
/** Every outward invoice (subscription and manual) as a spreadsheet for the accountant. */
export async function getSalesRegisterCsvAction(p: { from?: string; to?: string } = {}) {
  return financeHtml(`/sales-register${qs({ ...p, format: "csv" })}`, "Failed to build the sales register");
}
export async function getManualInvoiceAction(id: string) {
  return financeCall<ManualInvoiceCopy>(`/manual-invoices/${encodeURIComponent(id)}`, undefined, "Failed to load the invoice");
}
export async function getManualInvoiceHtmlAction(id: string) {
  return financeHtml(`/manual-invoices/${encodeURIComponent(id)}?format=html`, "Failed to load the invoice");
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

// ─── Payouts: monthly settlement, then withdrawal ────────────

const refresh = () => revalidatePath("/dashboard/finance", "layout");

/** Settlement statements (the tax workings), newest first. */
export async function getPayoutsAction(q: { status?: PayoutStatus; vendorId?: string; page?: number; limit?: number } = {}) {
  return financeCall<Paged<PayoutStatementRow>>(`/payouts${qs(q)}`, undefined, "Failed to load the settlement statements");
}
export async function getPayoutAction(id: string) {
  return financeCall<PayoutStatementDetail>(`/payouts/${encodeURIComponent(id)}`, undefined, "Failed to load the settlement statement");
}
/** What settling this vendor now would give. Nothing is saved. */
export async function previewPayoutAction(vendorId: string, periodEnd?: string) {
  return financeCall<PayoutPreview>(`${vendorPath(vendorId)}/payouts`, json("POST", { dryRun: true, ...(periodEnd ? { periodEnd } : {}) }), "Failed to work out the settlement");
}
/** "Settle now" for one vendor, before the monthly run. */
export async function buildPayoutAction(vendorId: string, periodEnd?: string) {
  const res = await financeCall<PayoutStatementDetail>(`${vendorPath(vendorId)}/payouts`, json("POST", periodEnd ? { periodEnd } : {}), "Failed to settle");
  if (res.success) refresh();
  return res;
}
export async function cancelPayoutAction(id: string) {
  const res = await financeCall<PayoutStatementDetail>(`/payouts/${encodeURIComponent(id)}/cancel`, json("POST"), "Failed to cancel the statement");
  if (res.success) refresh();
  return res;
}
/** The vendor's commission tax invoice (or commission statement) as a printable page. */
export async function getPayoutDocumentHtmlAction(statementId: string) {
  return financeHtml(`/payouts/${encodeURIComponent(statementId)}/document?format=html`, "Failed to load the document");
}
/** The monthly settlement by hand. A dry run (the default) only shows what it would do. */
export async function runSettlementAction(dryRun: boolean) {
  const res = await financeCall<SettlementRun>("/settlement/run", json("POST", { dryRun }), "Failed to run the settlement");
  if (res.success && !dryRun) refresh();
  return res;
}
export async function getVendorBalanceAction(vendorId: string) {
  return financeCall<VendorBalance>(`${vendorPath(vendorId)}/balance`, undefined, "Failed to load the vendor's balance");
}

export async function getWithdrawalsAction(q: { status?: WithdrawalStatus; vendorId?: string; page?: number; limit?: number } = {}) {
  return financeCall<Paged<WithdrawalRow>>(`/withdrawals${qs(q)}`, undefined, "Failed to load the withdrawals");
}
export async function getWithdrawalAction(id: string) {
  return financeCall<WithdrawalDetail>(`/withdrawals/${encodeURIComponent(id)}`, undefined, "Failed to load the withdrawal");
}
async function withdrawalStep(id: string, step: "approve" | "reject" | "paid" | "failed", body: unknown, failMessage: string) {
  const res = await financeCall<WithdrawalDetail>(`/withdrawals/${encodeURIComponent(id)}/${step}`, json("POST", body), failMessage);
  if (res.success) refresh();
  return res;
}
export async function approveWithdrawalAction(id: string) {
  return withdrawalStep(id, "approve", undefined, "Failed to approve the withdrawal");
}
export async function rejectWithdrawalAction(id: string, reason: string) {
  return withdrawalStep(id, "reject", { reason }, "Failed to reject the withdrawal");
}
export async function markWithdrawalPaidAction(id: string, data: { paymentReference: string; paymentMode: PaymentMode; paidAt?: string }) {
  return withdrawalStep(id, "paid", data, "Failed to record the payment");
}
export async function markWithdrawalFailedAction(id: string, reason: string) {
  return withdrawalStep(id, "failed", { reason }, "Failed to record the failure");
}
/** The full bank details for making the transfer. The backend logs every call. */
export async function getBankDetailsAction(withdrawalId: string) {
  return financeCall<BankTransferDetails>(`/withdrawals/${encodeURIComponent(withdrawalId)}/bank-details`, undefined, "Failed to load the bank details");
}
export async function getVendorTaxAction(vendorId: string) {
  return financeCall<VendorTaxInfo>(`${vendorPath(vendorId)}/tax`, undefined, "Failed to load the vendor's tax settings");
}
export async function saveVendorTaxAction(
  vendorId: string,
  data: { certificate?: { number: string; rateBps: number; from: string; to: string } | null },
) {
  return financeCall<VendorTaxInfo>(`${vendorPath(vendorId)}/tax`, json("PUT", data), "Failed to save the tax settings");
}
export async function getVendorPayoutAccountsAction(vendorId: string) {
  return financeCall<PayoutAccountRow[]>(`${vendorPath(vendorId)}/payout-accounts`, undefined, "Failed to load the bank accounts");
}
export async function verifyPayoutAccountAction(vendorId: string, accountId: string, data: { status: "VERIFIED" | "FAILED"; verifiedName?: string }) {
  return financeCall<PayoutAccountRow>(`${vendorPath(vendorId)}/payout-accounts/${encodeURIComponent(accountId)}/verify`, json("PATCH", data), "Failed to save the bank account check");
}
