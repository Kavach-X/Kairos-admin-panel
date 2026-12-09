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
  /** What is still missing before our own tax invoices can be written. */
  missing: string[];
  invoicingReady: boolean;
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
  };
  referrals: { pending: number; successful: number; expired: number; total: number };
  sales: { total: number };
  deal: { running: DealView | null; waiting: DealView | null };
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
  state: "HOLD" | "PAYABLE";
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

export interface FinanceDashboard {
  generatedAt: string;
  readiness: { invoicingReady: boolean; missing: string[] };
  totals: {
    invoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
    commission: { accruedPaise: number; commissionPaise: number; bonusPaise: number; onHoldPaise: number; payablePaise: number };
    vendorsWithRunningDeal: number;
    vendorsTotal: number;
  };
  thisMonth: { month: string; invoicedPaise: number; gstPaise: number; count: number; previousInvoicedPaise: number; previousCount: number };
  months: Array<{
    month: string;
    invoices: { count: number; taxablePaise: number; gstPaise: number; totalPaise: number };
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
