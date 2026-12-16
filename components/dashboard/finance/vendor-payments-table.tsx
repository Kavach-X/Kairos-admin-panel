"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronRight, FileText, Receipt } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { CommissionDocumentDialog } from "./commission-document-dialog";
import { formatDate, formatRupees } from "./finance-ui";
import { PAYMENT_STAGE, type PaymentRow } from "./payment-rows";

/**
 * One row per payment to a vendor. Used on the Finance "Vendor payments" page (all vendors) and on a vendor's own profile.
 * Columns read left to right as the story of one month: which month, what we invoiced, what we owe, where it stands.
 */
/** `toolbar`: tabs and search shown inside the same card, above the table. */
export function VendorPaymentsTable({ rows, showVendor, emptyHint, toolbar }: { rows: PaymentRow[]; showVendor: boolean; emptyHint?: string; toolbar?: React.ReactNode }) {
  const [doc, setDoc] = React.useState<PaymentRow | null>(null);
  const live = rows.filter((r) => r.stage !== "CANCELLED");
  const sum = (pick: (r: PaymentRow) => number) => live.reduce((a, r) => a + pick(r), 0);
  const cols = showVendor ? 8 : 7;

  return (
    <>
      <div className={`${SURFACE} overflow-hidden`}>
        {toolbar}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                {showVendor && <th className={TH}>Vendor</th>}
                <th className={TH}>Month</th>
                <th className={TH}>Commission invoice</th>
                <th className={`${TH} text-right`}>Earned</th>
                <th className={`${TH} text-right`}>Tax taken</th>
                <th className={`${TH} text-right`}>We pay</th>
                <th className={TH}>Where it stands</th>
                <th className={TH} aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={cols} icon={Receipt} title="No payments to vendors yet" hint={emptyHint ?? "On the 1st of each month, commission that has finished its hold is settled and appears here."} />
              ) : (
                rows.map((r) => {
                  const s = r.statement;
                  const badge = PAYMENT_STAGE[r.stage];
                  const cancelled = r.stage === "CANCELLED";
                  const taxTaken = s.tdsPaise;
                  return (
                    <tr key={s.id} className={`group hover:bg-muted/30 ${cancelled ? "text-muted-foreground" : ""}`}>
                      {showVendor && (
                        <td className="px-4 py-3 font-medium text-foreground">
                          <Link href={`/dashboard/vendors/${s.vendorAccountId}`} className="hover:underline">
                            {s.vendorName}
                          </Link>
                        </td>
                      )}
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/finance/payouts/${s.id}`} className="font-medium text-foreground hover:underline">
                          Up to {formatDate(s.periodEnd)}
                        </Link>
                        <p className="mt-0.5 font-mono text-[12px] text-muted-foreground">{s.statementNumber}</p>
                      </td>
                      <td className="px-4 py-3">
                        {cancelled ? (
                          "-"
                        ) : (
                          <Button type="button" variant="ghost" size="xs" onClick={() => setDoc(r)} className="h-7 gap-1.5 px-1.5 font-normal">
                            <FileText className="size-3.5" />
                            <span className="font-mono">{s.invoiceNumber ?? "Statement"}</span>
                            <span className="text-[11px] text-muted-foreground">{s.documentType === "TAX_INVOICE" ? "Tax invoice" : "Not a tax invoice"}</span>
                          </Button>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(s.grossPaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground" title="TDS deducted. GST is inside the earned amount and is not taken off.">
                        {taxTaken ? `- ${formatRupees(taxTaken)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(s.netPaise)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
                          {badge.label}
                        </Badge>
                        {r.stage === "PAID" && r.withdrawal && (
                          <p className="mt-0.5 text-[12px] text-muted-foreground">
                            {formatDate(r.withdrawal.paidAt)}
                            {r.withdrawal.paymentMode ? ` · ${r.withdrawal.paymentMode}` : ""}
                            {r.withdrawal.paymentReference ? ` · ${r.withdrawal.paymentReference}` : ""}
                          </p>
                        )}
                        {r.stage === "WAITING" && <p className="mt-0.5 text-[12px] text-muted-foreground">Withdrawable now</p>}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link href={r.href} aria-label={`Open ${s.statementNumber}`} className="text-muted-foreground group-hover:text-foreground">
                          <ChevronRight className="size-4" />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {live.length > 0 && (
              <tfoot>
                <tr className="border-t border-border/60 bg-muted/30 font-medium">
                  <td className="px-4 py-2.5 text-muted-foreground" colSpan={showVendor ? 3 : 2}>
                    Total of {live.length} (cancelled left out)
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((r) => r.statement.grossPaise))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((r) => r.statement.tdsPaise))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((r) => r.statement.netPaise))}</td>
                  <td colSpan={2} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
      {doc && <CommissionDocumentDialog statementId={doc.statement.id} number={doc.statement.invoiceNumber ?? doc.statement.statementNumber} isInvoice={doc.statement.documentType === "TAX_INVOICE"} onClose={() => setDoc(null)} />}
    </>
  );
}
