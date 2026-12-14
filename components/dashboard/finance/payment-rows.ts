import type { PayoutStatementRow, WithdrawalRow } from "@/lib/finance-types";

/**
 * What the admin sees as ONE thing: a payment to a vendor. Behind it are two records (the monthly settlement, and the
 * withdrawal the vendor asks for afterwards), so this joins them and gives one plain status.
 */
export type PaymentStage = "WAITING" | "APPROVAL" | "READY" | "PAID" | "BANK_REJECTED" | "CANCELLED";

export const PAYMENT_STAGE = {
  WAITING: { label: "Vendor has not asked yet", variant: "secondary" },
  APPROVAL: { label: "Needs your approval", variant: "warning" },
  READY: { label: "Approved: pay from the bank", variant: "info" },
  PAID: { label: "Paid", variant: "success" },
  BANK_REJECTED: { label: "Bank rejected it", variant: "destructive" },
  CANCELLED: { label: "Cancelled", variant: "secondary" },
} as const;

export interface PaymentRow {
  statement: PayoutStatementRow;
  withdrawal: WithdrawalRow | null;
  stage: PaymentStage;
  /** Where to click to deal with it: the withdrawal when there is one in progress or finished, else the settlement. */
  href: string;
}

export function paymentRows(statements: PayoutStatementRow[], withdrawals: WithdrawalRow[]): PaymentRow[] {
  const byId = new Map(withdrawals.map((w) => [w.id, w]));
  return statements.map((statement) => {
    const withdrawal = statement.withdrawalId ? (byId.get(statement.withdrawalId) ?? null) : null;
    const status = withdrawal?.status ?? statement.withdrawalStatus;
    let stage: PaymentStage = "WAITING";
    if (statement.status === "CANCELLED") stage = "CANCELLED";
    else if (status === "REQUESTED") stage = "APPROVAL";
    else if (status === "APPROVED") stage = "READY";
    else if (status === "PAID" || statement.status === "PAID") stage = "PAID";
    else if (status === "FAILED") stage = "BANK_REJECTED";
    const href = statement.withdrawalId && stage !== "CANCELLED" ? `/dashboard/finance/payouts/withdrawals/${statement.withdrawalId}` : `/dashboard/finance/payouts/${statement.id}`;
    return { statement, withdrawal, stage, href };
  });
}

export const needsAction = (r: PaymentRow) => r.stage === "APPROVAL" || r.stage === "READY" || r.stage === "BANK_REJECTED";
