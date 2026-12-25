"use client";

import * as React from "react";
import { Loader2, Plus, Receipt } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { getAccountTransactionsAction } from "@/lib/actions/finance.actions";
import type { AccountTransactions, ManualInvoiceStatus, TransactionRow } from "@/lib/finance-types";
import { CommissionDocumentDialog } from "./commission-document-dialog";
import { SectionCard, formatDate, formatRupees } from "./finance-ui";
import { InvoicePreviewDialog, type InvoiceRef } from "./invoice-preview-dialog";
import { ManualInvoiceActions } from "./manual-invoice-actions";
import { ManualInvoiceDialog } from "./manual-invoice-dialog";

const STATUS_VARIANT: Record<string, "success" | "warning" | "info" | "secondary" | "destructive"> = {
  PAID: "success",
  ISSUED: "warning",
  DRAFT: "secondary",
  CANCELLED: "destructive",
  SETTLED: "info",
};

/**
 * The ONE list for a customer or a vendor: everything between us and them, newest first, whatever it is
 * (subscription payments, one-time invoices, commission, deposits). Opens any row as the printable document.
 */
export function AccountTransactionsList({ accountId, accountName, accountType }: { accountId: string; accountName: string; accountType: "CUSTOMER" | "VENDOR" }) {
  const [data, setData] = React.useState<AccountTransactions | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [version, setVersion] = React.useState(0);
  const [creating, setCreating] = React.useState(false);
  const [doc, setDoc] = React.useState<InvoiceRef | null>(null);
  const [statement, setStatement] = React.useState<TransactionRow | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getAccountTransactionsAction(accountId, { limit: 100 }).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setData(res.data);
      else setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [accountId, version]);
  const reload = () => setVersion((v) => v + 1);

  const open = (t: TransactionRow) => {
    if (t.kind === "COMMISSION_STATEMENT") return setStatement(t);
    setDoc({ id: t.id, number: t.number ?? t.title, manual: t.kind === "MANUAL_INVOICE" });
  };

  return (
    <SectionCard
      title="All payments and invoices"
      subtitle={accountType === "CUSTOMER" ? "Subscription payments and one-time invoices (a device sold once, a service), newest first. Click a row to see it and print it." : "Commission paid to the vendor and one-time invoices (a security deposit), newest first. Click a row to see it and print it."}
      actions={
        <Button size="sm" onClick={() => setCreating(true)} className="h-8 gap-1.5 text-xs font-normal">
          <Plus className="size-3.5" />
          Add invoice
        </Button>
      }
    >
      {failed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">Could not load the list. Refresh to try again.</p>}
      {!failed && !data && (
        <div className="flex h-32 items-center justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      )}
      {data && (
        <div className="flex flex-col gap-3">
          {data.summary.outstandingCount > 0 && (
            <p className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-foreground">
              {accountName} still owes <strong>{formatRupees(data.summary.outstandingPaise)}</strong> on {data.summary.outstandingCount} unpaid invoice{data.summary.outstandingCount === 1 ? "" : "s"}.
            </p>
          )}
          <div className={`${SURFACE} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Date</th>
                    <th className={TH}>What</th>
                    <th className={TH}>Number</th>
                    <th className={`${TH} text-right`}>Amount</th>
                    <th className={TH}>Status</th>
                    <th className={TH} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {data.items.length === 0 ? (
                    <EmptyTableRow colSpan={6} icon={Receipt} title="Nothing yet" hint="Payments and invoices will appear here. Use Add invoice for a one-time sale or a deposit." />
                  ) : (
                    data.items.map((t) => (
                      <tr key={`${t.kind}-${t.id}`} className="cursor-pointer hover:bg-muted/30" onClick={() => open(t)}>
                        <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDate(t.date)}</td>
                        <td className="px-4 py-3">
                          <span className="font-medium text-foreground">{t.title}</span>
                          <span className="block max-w-xs truncate text-[12px] text-muted-foreground">{t.description}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-muted-foreground">{t.number ?? "Draft"}</td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {t.direction === "PAYOUT" ? <span className="text-emerald-700 dark:text-emerald-400">+ {formatRupees(t.amountPaise)}</span> : formatRupees(t.amountPaise)}
                          {t.netPaise !== null && <span className="block text-[12px] text-muted-foreground">{formatRupees(t.netPaise)} after TDS</span>}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={STATUS_VARIANT[t.status] ?? "secondary"} className="px-1.5 py-0 text-[11px]">
                            {t.statusLabel}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {t.kind === "MANUAL_INVOICE" && <ManualInvoiceActions id={t.id} number={t.number} status={t.status as ManualInvoiceStatus} onChanged={reload} />}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          {data.pagination.total > data.items.length && <p className="text-[12px] text-muted-foreground">Showing the latest {data.items.length} of {data.pagination.total}.</p>}
        </div>
      )}
      {creating && <ManualInvoiceDialog party={{ accountId, name: accountName, accountType }} onClose={() => setCreating(false)} onCreated={reload} />}
      <InvoicePreviewDialog open={doc} onClose={() => setDoc(null)} />
      {statement && <CommissionDocumentDialog statementId={statement.id} number={statement.number ?? ""} isInvoice={statement.title === "Commission invoice"} onClose={() => setStatement(null)} />}
    </SectionCard>
  );
}
