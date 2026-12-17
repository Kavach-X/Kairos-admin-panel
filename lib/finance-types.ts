/** Shapes returned by /admin/finance on the backend. Amounts are in paise. */

export interface CompanyProfile {
  legalName: string;
  gstin: string | null;
  stateCode: string;
  stateName: string | null;
  addressLine: string | null;
  city: string | null;
  pincode: string | null;
}

export interface FinanceConfig {
  internalAccountId: string;
  referralValidityMonths: number;
  holdDays: number;
  invoiceSacCode: string | null;
  invoiceNumberPrefix: string | null;
  invoicingStartsAt: string | null;
  company: CompanyProfile | null;
  manualInvoice: ManualInvoiceSettings;
  /** What is still missing before our own tax invoices can be written. */
  missing: string[];
  invoicingReady: boolean;
  /** Payout and TDS settings. Empty until the CA decides them. */
  payout: PayoutSettings;
  payoutMissing: string[];
  payoutReady: boolean;
}

export interface PayoutSettings {
  payoutMinimumPaise: number | null;
  tdsSection: string | null;
  tdsRateBps: number | null;
  tdsNoPanRateBps: number | null;
  tdsAnnualThresholdPaise: number | null;
  commissionGstRatePercent: number | null;
  commissionSacCode: string | null;
}

export interface FinanceOverview {
  invoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
  commission: { accruedPaise: number; onHoldPaise: number; payablePaise: number };
  vendorsWithRunningDeal: number;
}

export interface TermsVersionRow {
  version: string;
  publishedAt: string;
  createdByUserId: string;
  _count: { acceptances: number };
}
export interface TermsList {
  current: string | null;
  versions: TermsVersionRow[];
  /** How many vendor accounts exist, to show "accepted by N of M". */
  vendorsTotal: number;
}

export interface TermsVersionDetail {
  version: string;
  isCurrent: boolean;
  publishedAt: string;
  bodyMarkdown: string;
  acceptedBy: Array<{ vendorAccountId: string; vendorName: string; acceptedAt: string }>;
  notAcceptedBy: Array<{ vendorAccountId: string; vendorName: string }>;
}

export type CommissionType = "LIFETIME" | "FIRST_N_MONTHS";
export type BonusType = "FLAT" | "PERCENT";
export type ApplyFrom = "NOW" | "NEXT_MONTH";

export interface DealView {
  id: string;
  status: "RUNNING" | "WAITING" | "ENDED";
  commissionType: CommissionType;
  rateBps: number;
  commissionMonths: number | null;
  bonus: { type: BonusType; value: number | null } | null;
  startsAt: string;
  endsAt: string | null;
  endedAt: string | null;
  termsVersion: string;
  createdAt: string;
  /** The deal in plain words, written by the backend. */
  summary: string;
}

export interface SaleChangeView {
  id: string;
  action: "STOP" | "FOLLOW_DEAL";
  status: "WAITING" | "IN_FORCE" | "CANCELLED";
  effectiveFrom: string;
  appliesTo: string;
  followsDeal: string | null;
  createdAt: string;
  cancelledAt: string | null;
}

export interface DealOverview {
  running: DealView | null;
  waiting: DealView | null;
  history: DealView[];
  saleChanges: SaleChangeView[];
}

export interface DealInput {
  commissionType: CommissionType;
  rateBps: number;
  commissionMonths?: number;
  bonus?: { type: BonusType; value: number };
  windowMonths?: number | null;
  applyFrom: ApplyFrom;
  existingSales: "NONE" | "FOLLOW_NEW_DEAL" | "STOP";
}

export interface VendorFinanceSummary {
  earnings: {
    totalEarnedPaise: number;
    onHoldPaise: number;
    payablePaise: number;
    commissionPaise: number;
    bonusPaise: number;
    nextReleaseAt: string | null;
    /** In a payout statement that is not paid yet. */
    inPayoutPaise?: number;
    /** Was in a paid withdrawal (before tax). */
    paidPaise?: number;
  };
  referrals: { pending: number; successful: number; expired: number; total: number };
  sales: { total: number };
  deal: { running: DealView | null; waiting: DealView | null };
  /** The vendor's money screen (pending, awaiting settlement, withdrawable, paid out). */
  balance?: VendorBalance;
  /** Last 6 months of commission and bonus, by the month of the payment (month is "2026-12"). */
  monthly: Array<{ month: string; commissionPaise: number; bonusPaise: number }>;
}

export type ReferralStatus = "PENDING" | "SUCCESSFUL" | "EXPIRED";
export interface ReferralRow {
  id: string;
  customerName: string;
  status: ReferralStatus;
  referredAt: string;
  expiresAt: string;
  successfulAt: string | null;
}
export interface SaleRow {
  id: string;
  customerName: string;
  planName: string;
  cameras: number;
  subscriptionStatus: string;
  soldAt: string;
  commissionType: CommissionType;
  rateBps: number;
  commissionMonths: number | null;
  paymentsCommissioned: number;
  earnedPaise: number;
}
export interface EntryRow {
  id: string;
  kind: "COMMISSION" | "BONUS";
  amountPaise: number;
  basePaise: number;
  rateBps: number | null;
  state: "HOLD" | "PAYABLE" | "IN_PAYOUT" | "PAID";
  statementNumber?: string | null;
  payableAfter: string;
  invoiceNumber: string;
  customerName: string;
  createdAt: string;
}

export interface InvoiceRow {
  id: string;
  invoiceNumber: string;
  customerName: string;
  issuedAt: string;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  gstType: "CGST_SGST" | "IGST";
}
export interface BackfillResult {
  dryRun: boolean;
  customers: number;
  alreadyConverted: number;
  pending: number;
  created: number;
  sample: Array<{ customerName: string; status: string; referredAt: string }>;
}

export interface Paged<T> {
  items: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number; hasNext: boolean; hasPrev: boolean };
}

/** One-time sales (hardware, services, pre-bookings), kept beside the subscription invoices. Deposits are money held, not sales. */
export interface ManualTotals {
  count: number;
  taxablePaise: number;
  gstPaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
  unpaidCount: number;
  unpaidPaise: number;
  deposits: { heldPaise: number; heldCount: number; unpaidPaise: number };
}

export interface FinanceDashboard {
  generatedAt: string;
  readiness: { invoicingReady: boolean; missing: string[] };
  totals: {
    invoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
    commission: { accruedPaise: number; commissionPaise: number; bonusPaise: number; onHoldPaise: number; payablePaise: number };
    vendorsWithRunningDeal: number;
    vendorsTotal: number;
    manualInvoices: ManualTotals;
  };
  thisMonth: { month: string; invoicedPaise: number; gstPaise: number; count: number; previousInvoicedPaise: number; previousCount: number; manualInvoicedPaise: number; manualCount: number };
  months: Array<{
    month: string;
    invoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
    manualInvoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
    commission: { commissionPaise: number; bonusPaise: number };
  }>;
  gstSplit: { cgstPaise: number; sgstPaise: number; igstPaise: number };
  referralFunnel: { pending: number; successful: number; expired: number; total: number };
  topVendors: Array<{ vendorAccountId: string; name: string; earnedPaise: number; onHoldPaise: number; payablePaise: number; sales: number }>;
  attention: { needsAttention: number; unfinished: number };
  recentInvoices: Array<{ id: string; invoiceNumber: string; customerName: string; issuedAt: string; totalPaise: number }>;
}

export interface VendorFinanceRow {
  vendorAccountId: string;
  companyName: string;
  vendorCode: string | null;
  verificationStatus: "PENDING" | "VERIFIED" | "REJECTED";
  accountStatus: string;
  eligible: boolean;
  deal: {
    status: "RUNNING" | "WAITING" | "ENDED" | "NONE";
    rateBps: number | null;
    commissionType: CommissionType | null;
    commissionMonths: number | null;
    bonus: { type: BonusType; value: number | null } | null;
    startsAt: string | null;
    endsAt: string | null;
  };
  /** Has this vendor accepted the CURRENT commission terms? A deal can only be approved after that. */
  terms: { currentVersion: string | null; accepted: boolean; acceptedAt: string | null };
  earnings: { totalEarnedPaise: number; onHoldPaise: number; payablePaise: number };
  referrals: { pending: number; successful: number; expired: number };
  sales: number;
}

// ─── Payouts: monthly settlement, then withdrawal ────────────

/** A settlement statement: the tax workings for one month. */
export type PayoutStatus = "SETTLED" | "PAID" | "CANCELLED";
export type PaymentMode = "IMPS" | "NEFT" | "RTGS" | "UPI" | "CHEQUE" | "OTHER";
export type WithdrawalStatus = "REQUESTED" | "APPROVED" | "PAID" | "FAILED" | "REJECTED" | "CANCELLED";
export type TdsBasis = "STANDARD" | "BELOW_THRESHOLD" | "LOWER_CERTIFICATE" | "NO_PAN";
export type AccountVerification = "PENDING_VERIFICATION" | "VERIFIED" | "FAILED";

export interface PayoutAccountRow {
  id: string;
  holderName: string;
  bankName: string | null;
  ifsc: string;
  accountLast4: string;
  verificationStatus: AccountVerification;
  verifiedName: string | null;
  verifiedAt: string | null;
  /** The name the vendor typed matches the name the bank returned. Null until checked. */
  nameMatches: boolean | null;
  active: boolean;
  createdAt: string;
  disabledAt: string | null;
}

export interface PayoutStatementRow {
  id: string;
  statementNumber: string;
  vendorAccountId: string;
  vendorName: string;
  periodEnd: string;
  status: PayoutStatus;
  entryCount: number;
  /** Commission and bonus, all-in: for a GST-registered vendor the GST is inside it. */
  grossPaise: number;
  /** The amount without GST. TDS and its yearly limit are on this. */
  taxablePaise: number;
  /** The GST inside the gross (0 if the vendor is not GST-registered). */
  gstPaise: number;
  tdsPaise: number;
  /** gross - TDS: what becomes withdrawable. */
  netPaise: number;
  vendorPan: string;
  vendorGstin: string | null;
  commissionGstRatePercent: number | null;
  tdsSection: string | null;
  tdsRateBps: number;
  tdsBasis: TdsBasis;
  /** The commission tax invoice we generated for a GST-registered vendor, in the vendor's own series. Null for an unregistered vendor. */
  invoiceNumber: string | null;
  invoiceDate: string | null;
  /** The vendor's bill to us: a GST tax invoice for a vendor with a GSTIN, a commission bill for one without. */
  documentType: "TAX_INVOICE" | "COMMISSION_BILL";
  withdrawalId: string | null;
  withdrawalNumber: string | null;
  withdrawalStatus: WithdrawalStatus | null;
  createdAt: string;
  cancelledAt: string | null;
}

export interface PayoutStatementDetail extends PayoutStatementRow {
  entries: Array<{ id: string; kind: "COMMISSION" | "BONUS"; amountPaise: number; invoiceNumber: string; customerName: string; createdAt: string }>;
}

export interface WithdrawalRow {
  id: string;
  withdrawalNumber: string;
  vendorAccountId: string;
  vendorName: string;
  status: WithdrawalStatus;
  netPaise: number;
  statementCount: number;
  payoutAccount: PayoutAccountRow | null;
  requestedAt: string;
  approvedAt: string | null;
  paidAt: string | null;
  paymentReference: string | null;
  /** How it was paid from the bank. Set together with the reference. */
  paymentMode: PaymentMode | null;
  closedAt: string | null;
  closeReason: string | null;
}

export interface WithdrawalDetail extends WithdrawalRow {
  statements: Array<{
    id: string;
    statementNumber: string;
    periodEnd: string;
    grossPaise: number;
    taxablePaise: number;
    gstPaise: number;
    tdsPaise: number;
    netPaise: number;
    invoiceNumber: string | null;
  }>;
}

/** What a settlement would be (a dry run). Nothing is saved. */
export interface PayoutPreview {
  periodEnd: string;
  entryCount: number;
  grossPaise: number;
  taxablePaise: number;
  gstPaise: number;
  tdsPaise: number;
  netPaise: number;
  tdsSection: string;
  tdsRateBps: number;
  tdsBasis: TdsBasis;
  tdsBasePaise: number;
  vendorPan: string;
  vendorGstin: string | null;
}

/** The vendor's money, left to right: pending, awaiting settlement, withdrawable, paid out. */
export interface VendorBalance {
  pendingPaise: number;
  pendingNextReleaseAt: string | null;
  awaitingSettlementPaise: number;
  awaitingSettlementEstimatedNetPaise: number | null;
  nextSettlementAt: string;
  withdrawablePaise: number;
  beingPaidPaise: number;
  paidOutPaise: number;
  minimumWithdrawalPaise: number | null;
  openWithdrawal: { id: string; withdrawalNumber: string; status: WithdrawalStatus; netPaise: number } | null;
  bankAccount: AccountVerification | "NONE";
  canWithdraw: boolean;
  blockedBy: string | null;
}

export interface SettlementRun {
  ran: boolean;
  dryRun: boolean;
  periodEnd: string;
  reason?: string;
  missing?: string[];
  settled: Array<{ vendorAccountId: string; statementNumber?: string; grossPaise: number; tdsPaise: number; netPaise: number }>;
  skipped: Array<{ vendorAccountId: string; errorCode: string; message: string }>;
  errors: Array<{ vendorAccountId: string; message: string }>;
}

export interface VendorTaxInfo {
  vendorAccountId: string;
  pan: string;
  gstin: string | null;
  certificate: { number: string | null; rateBps: number; from: string | null; to: string | null } | null;
  /** PAN and GSTIN cannot be changed once a statement exists. */
  taxIdentityLocked: boolean;
}

export interface BankTransferDetails {
  withdrawalNumber: string;
  amountPaise: number;
  holderName: string;
  bankName: string | null;
  ifsc: string;
  accountNumber: string;
  verifiedName: string | null;
}

// ─── Manual invoices (a device sold once, a deposit, a service) ───

export interface ManualInvoiceSettings {
  backdateDays: number;
  gstRates: number[];
  defaultGstRate: number;
  defaultHsn: string | null;
  dueDays: number | null;
  pricesIncludeGst: boolean;
  paymentNote: string | null;
}

export type ManualInvoiceType = "HARDWARE_SALE" | "SECURITY_DEPOSIT" | "SERVICE" | "OTHER";
export type ManualInvoiceStatus = "DRAFT" | "ISSUED" | "PAID" | "CANCELLED";
export type ManualPaymentMode = "CASH" | "BANK_TRANSFER" | "UPI" | "CHEQUE" | "OTHER";

export interface InvoiceParty {
  accountId: string;
  name: string;
  accountType: "CUSTOMER" | "VENDOR";
  code: string | null;
  gstin: string | null;
  stateCode: string | null;
  needsPlaceOfSupply: boolean;
}

export interface ManualInvoiceRow {
  id: string;
  invoiceNumber: string | null;
  status: ManualInvoiceStatus;
  type: ManualInvoiceType;
  purpose: string;
  typeLabel: string | null;
  /** accountId and accountType are null for someone with no account yet */
  buyer: { accountId: string | null; name: string; accountType: "CUSTOMER" | "VENDOR" | null };
  issueDate: string | null;
  dueDate: string | null;
  paidAt: string | null;
  taxablePaise: number;
  taxPaise: number;
  totalPaise: number;
  createdAt: string;
}

export interface ManualLineInput {
  description: string;
  hsnSacCode?: string | null;
  quantity: number;
  unit: string;
  unitPricePaise: number;
  gstRatePercent?: number;
  deviceSerial?: string | null;
}

export interface WalkInBuyer {
  name: string;
  phone?: string | null;
  email?: string | null;
  gstin?: string | null;
  stateCode?: string | null;
  addressLine?: string | null;
  city?: string | null;
  pincode?: string | null;
}

export interface ManualInvoiceInput {
  /** Send buyerAccountId (a customer or vendor) or buyer (no account yet), not both */
  buyerAccountId?: string;
  buyer?: WalkInBuyer;
  type: ManualInvoiceType;
  typeLabel?: string | null;
  purpose: string;
  notes?: string | null;
  pricesIncludeGst?: boolean;
  placeOfSupplyStateCode?: string | null;
  dueDate?: string | null;
  lines: ManualLineInput[];
  issueNow: boolean;
  issueDate?: string;
  payment?: { paymentMode: ManualPaymentMode; paymentReference?: string | null; paidAt?: string };
  idempotencyKey?: string;
}

/** An existing invoice, as the "Copy to new invoice" button needs it to pre-fill the form. */
export interface ManualInvoiceCopy {
  id: string;
  type: ManualInvoiceType;
  typeLabel: string;
  purpose: string;
  notes: string | null;
  pricesIncludeGst: boolean;
  buyer: { accountId: string | null; accountType: "CUSTOMER" | "VENDOR" | null; legalName: string; phone?: string | null; email?: string | null; gstin: string | null; stateCode: string | null; addressLine: string | null; city: string | null; pincode: string | null };
  items: Array<{ description: string; sacCode: string | null; quantity: number; unitPricePaise: number; gstRatePercent: number; deviceSerial: string | null }>;
}

/** The part of the invoice document the screens need (the full document is printed by the backend). */
export interface ManualInvoiceDoc {
  id: string;
  status: ManualInvoiceStatus;
  number: string | null;
  totalPaise: number;
}

export type TransactionKind = "SUBSCRIPTION_INVOICE" | "MANUAL_INVOICE" | "COMMISSION_STATEMENT";
export interface TransactionRow {
  id: string;
  kind: TransactionKind;
  date: string;
  number: string | null;
  title: string;
  description: string;
  direction: "CHARGE" | "PAYOUT";
  amountPaise: number;
  netPaise: number | null;
  status: string;
  statusLabel: string;
  manualType: ManualInvoiceType | null;
  documentPath: string;
}
export interface AccountTransactions extends Paged<TransactionRow> {
  account: { id: string; name: string; accountType: "CUSTOMER" | "VENDOR" };
  summary: { outstandingPaise: number; outstandingCount: number };
}
