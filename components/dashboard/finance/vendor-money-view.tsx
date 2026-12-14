"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyTableRow } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { getPayoutsAction, getVendorBalanceAction, getVendorEntriesAction, getWithdrawalsAction } from "@/lib/actions/finance.actions";
import type { EntryRow, PayoutStatementRow, VendorBalance, WithdrawalRow } from "@/lib/finance-types";
import { SectionCard, formatDate, formatRupees, percentFromBps } from "./finance-ui";
import { VendorMoneyFlow } from "./vendor-money-flow";
import { VendorMoneyTab } from "./vendor-money-tab";

const ENTRY_STATE: Record<EntryRow["state"], string> = {
  HOLD: "On hold",
  PAYABLE: "Released, not settled yet",
  IN_PAYOUT: "Settled",
  PAID: "Paid",
};

/**
 * A vendor's whole money story for the vendor profile: where the money is now, what has been paid, and every commission
 * entry behind it. Loads when the tab opens. Deals, bank account and tax stay on the Finance vendor page.
 */
export function VendorMoneyView({ vendorId }: { vendorId: string }) {
  const [data, setData] = React.useState<{ balance: VendorBalance | null; statements: PayoutStatementRow[]; withdrawals: WithdrawalRow[]; entries: EntryRow[] } | null>(null);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getVendorBalanceAction(vendorId), getPayoutsAction({ vendorId, limit: 100 }), getWithdrawalsAction({ vendorId, limit: 100 }), getVendorEntriesAction(vendorId, { limit: 100 })]).then(([b, s, w, e]) => {
      if (cancelled) return;
      if (!b.success && !s.success) return setFailed(true);
      setData({
        balance: b.success && b.data ? b.data : null,
        statements: s.success && s.data ? s.data.items : [],
        withdrawals: w.success && w.data ? w.data.items : [],
        entries: e.success && e.data ? e.data.items : [],
      });
    });
    return () => {
      cancelled = true;
    };
  }, [vendorId]);

  if (failed) return <p className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">Could not load this vendor&apos;s money. Refresh to try again.</p>;
  if (!data)
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );

  return (
    <div className="flex flex-col gap-4">
      <VendorMoneyFlow balance={data.balance} />
      <VendorMoneyTab statements={data.statements} withdrawals={data.withdrawals} />
      <SectionCard
        title="Commission earned"
        subtitle="Every commission and bonus entry, one per customer payment. This is what the monthly commission invoices add up."
        actions={
          <Link href={`/dashboard/finance/vendors/${vendorId}`} className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
            Deals, bank account and tax
            <ArrowRight className="size-3.5" />
          </Link>
        }
      >
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Date</th>
                  <th className={TH}>Type</th>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Customer invoice</th>
                  <th className={`${TH} text-right`}>Earned</th>
                  <th className={TH}>Where it is</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {data.entries.length === 0 ? (
                  <EmptyTableRow colSpan={6} icon={Loader2} title="Nothing earned yet" hint="Commission appears after a customer this vendor brought in pays for a subscription." />
                ) : (
                  data.entries.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(e.createdAt)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={e.kind === "BONUS" ? "info" : "secondary"} className="px-1.5 py-0 text-[10px]">
                          {e.kind === "BONUS" ? "Bonus" : `Commission ${e.rateBps ? percentFromBps(e.rateBps) : ""}`}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{e.customerName}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{e.invoiceNumber}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(e.amountPaise)}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {e.state === "HOLD" ? `On hold until ${formatDate(e.payableAfter)}` : ENTRY_STATE[e.state]}
                        {e.statementNumber && <span className="block font-mono text-[11px]">{e.statementNumber}</span>}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>
    </div>
  );
}
