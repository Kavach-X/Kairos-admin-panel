"use client";

import * as React from "react";
import Link from "next/link";
import { Banknote, FileText, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import type { PayoutStatementRow, WithdrawalRow } from "@/lib/finance-types";
import { CommissionDocumentDialog } from "./commission-document-dialog";
import { PAYOUT_STATUS, SectionCard, WITHDRAWAL_STATUS, formatDate, formatRupees } from "./finance-ui";

/**
 * Money that has been worked out and money that has left, as two plain tables.
 *  - Settlements and invoices: one row per monthly settlement, with the commission invoice (or statement) we raised for it.
 *  - Withdrawals: what the vendor asked for and how it was paid, with the bank reference.
 * Totals sit under each table so the columns can be checked against the money-flow strip above.
 */
export function VendorMoneyTab({ statements, withdrawals, onSettle }: { statements: PayoutStatementRow[]; withdrawals: WithdrawalRow[]; onSettle: () => void }) {
  const [doc, setDoc] = React.useState<PayoutStatementRow | null>(null);
  const live = statements.filter((s) => s.status !== "CANCELLED");
  const sum = (pick: (s: PayoutStatementRow) => number) => live.reduce((a, s) => a + pick(s), 0);
  const paidWithdrawals = withdrawals.filter((w) => w.status === "PAID");

  return (
    <div className="flex flex-col gap-4">
      <SectionCard
        title="Settlements and commission invoices"
        subtitle="Each month's released commission is settled once: GST and TDS are worked out and the net amount becomes withdrawable. A GST-registered vendor gets a tax invoice for it; any other vendor gets a commission statement."
        actions={
          <Button size="sm" variant="outline" onClick={onSettle} className="h-8 gap-1.5 text-xs font-normal">
            <Banknote className="size-3.5" />
            Settle now
          </Button>
        }
      >
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Settlement</th>
                  <th className={TH}>Up to</th>
                  <th className={`${TH} text-right`}>Earned (all-in)</th>
                  <th className={`${TH} text-right`}>GST inside</th>
                  <th className={`${TH} text-right`}>TDS</th>
                  <th className={`${TH} text-right`}>Net</th>
                  <th className={TH}>Invoice</th>
                  <th className={TH}>Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {statements.length === 0 ? (
                  <EmptyTableRow colSpan={8} icon={Receipt} title="Nothing settled yet" hint="The first settlement happens on the 1st of the month after commission is released, or use Settle now." />
                ) : (
                  statements.map((s) => {
                    const cancelled = s.status === "CANCELLED";
                    return (
                      <tr key={s.id} className={cancelled ? "text-muted-foreground line-through decoration-muted-foreground/40" : undefined}>
                        <td className="px-4 py-3">
                          <Link href={`/dashboard/finance/payouts/${s.id}`} className="font-mono text-foreground hover:underline">
                            {s.statementNumber}
                          </Link>
                          <span className="block text-[11px] text-muted-foreground no-underline">{s.entryCount} entr{s.entryCount === 1 ? "y" : "ies"}</span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{formatDate(s.periodEnd)}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatRupees(s.grossPaise)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{s.gstPaise ? formatRupees(s.gstPaise) : "-"}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{s.tdsPaise ? `- ${formatRupees(s.tdsPaise)}` : "-"}</td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(s.netPaise)}</td>
                        <td className="px-4 py-3">
                          {cancelled ? (
                            <span className="text-muted-foreground">-</span>
                          ) : (
                            <Button type="button" variant="ghost" size="xs" onClick={() => setDoc(s)} className="h-7 gap-1.5 px-1.5 font-normal no-underline">
                              <FileText className="size-3.5" />
                              <span className="font-mono">{s.invoiceNumber ?? "Statement"}</span>
                              <span className="text-[10px] text-muted-foreground">{s.documentType === "TAX_INVOICE" ? "Tax invoice" : "Not a tax invoice"}</span>
                            </Button>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={PAYOUT_STATUS[s.status].variant} className="px-1.5 py-0 text-[10px]">
                            {PAYOUT_STATUS[s.status].label}
                          </Badge>
                          {s.withdrawalNumber && !cancelled && (
                            <Link href={`/dashboard/finance/payouts/withdrawals/${s.withdrawalId}`} className="mt-0.5 block font-mono text-[11px] text-muted-foreground no-underline hover:underline">
                              in {s.withdrawalNumber}
                            </Link>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {live.length > 0 && (
                <tfoot>
                  <tr className="border-t border-border/60 bg-muted/30 font-medium">
                    <td className="px-4 py-2.5 text-muted-foreground" colSpan={2}>
                      Total ({live.length} settlement{live.length === 1 ? "" : "s"}, cancelled ones left out)
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.grossPaise))}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.gstPaise))}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.tdsPaise))}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.netPaise))}</td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Withdrawals" subtitle="What the vendor has asked to take out, and how each one was paid. You approve, pay from the bank, then record the reference.">
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Withdrawal</th>
                  <th className={TH}>Asked on</th>
                  <th className={`${TH} text-right`}>Amount</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Paid on</th>
                  <th className={TH}>How</th>
                  <th className={TH}>Bank reference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {withdrawals.length === 0 ? (
                  <EmptyTableRow colSpan={7} icon={Banknote} title="No withdrawals yet" hint="The vendor asks from the app once something is withdrawable and a bank account is checked." />
                ) : (
                  withdrawals.map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/finance/payouts/withdrawals/${w.id}`} className="font-mono text-foreground hover:underline">
                          {w.withdrawalNumber}
                        </Link>
                        <span className="block text-[11px] text-muted-foreground">{w.statementCount} settlement{w.statementCount === 1 ? "" : "s"}</span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(w.requestedAt)}</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(w.netPaise)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={WITHDRAWAL_STATUS[w.status].variant} className="px-1.5 py-0 text-[10px]" title={w.closeReason ?? undefined}>
                          {WITHDRAWAL_STATUS[w.status].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(w.paidAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{w.paymentMode ?? "-"}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{w.paymentReference ?? "-"}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {paidWithdrawals.length > 0 && (
                <tfoot>
                  <tr className="border-t border-border/60 bg-muted/30 font-medium">
                    <td className="px-4 py-2.5 text-muted-foreground" colSpan={2}>
                      Paid so far ({paidWithdrawals.length})
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(paidWithdrawals.reduce((a, w) => a + w.netPaise, 0))}</td>
                    <td colSpan={4} />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </SectionCard>

      {doc && <CommissionDocumentDialog statementId={doc.id} number={doc.invoiceNumber ?? doc.statementNumber} isInvoice={doc.documentType === "TAX_INVOICE"} onClose={() => setDoc(null)} />}
    </div>
  );
}
