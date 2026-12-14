"use client";

import * as React from "react";
import { Loader2, Receipt } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { EmptyTableRow } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { getSubscriptionsAction } from "@/lib/actions/billing.actions";
import { getInvoicesAction } from "@/lib/actions/finance.actions";
import type { InvoiceRow } from "@/lib/finance-types";
import type { SubscriptionRow } from "@/lib/types";
import { STATUS_BADGE } from "@/components/dashboard/billing/billing-format";
import { SectionCard, formatDate, formatRupees } from "./finance-ui";
import { InvoicePreviewDialog, type InvoiceRef } from "./invoice-preview-dialog";

/** A customer's payment history for their profile: what they subscribe to, and every tax invoice we issued them. Loads when the tab opens. */
export function CustomerPaymentsView({ customerId }: { customerId: string }) {
  const [invoices, setInvoices] = React.useState<InvoiceRow[] | null>(null);
  const [subs, setSubs] = React.useState<SubscriptionRow[]>([]);
  const [failed, setFailed] = React.useState(false);
  const [open, setOpen] = React.useState<InvoiceRef | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getInvoicesAction({ customerAccountId: customerId, limit: 100 }), getSubscriptionsAction({ businessAccountId: customerId, limit: 100 })]).then(([i, s]) => {
      if (cancelled) return;
      if (!i.success) return setFailed(true);
      setInvoices(i.data?.items ?? []);
      setSubs(s.success && s.data ? s.data : []);
    });
    return () => {
      cancelled = true;
    };
  }, [customerId]);

  if (failed) return <p className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">Could not load this customer&apos;s payments. Refresh to try again.</p>;
  if (!invoices)
    return (
      <div className="flex h-40 items-center justify-center text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );

  const live = subs.filter((s) => s.status === "ACTIVE" || s.status === "GRACE");
  const monthly = live.reduce((a, s) => a + s.cameraCount * s.planPrice.grossPricePerCameraPaise, 0);
  const paid = invoices.reduce((a, i) => a + i.totalPaise, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Paid so far" value={formatRupees(paid)} note={`${invoices.length} invoice${invoices.length === 1 ? "" : "s"}, with GST`} />
        <StatTile label="Monthly bill now" value={formatRupees(monthly)} note="with GST" info="What the live subscriptions below charge each month." />
        <StatTile label="Live subscriptions" value={String(live.length)} note={`${subs.length} in total`} />
        <StatTile label="GST paid" value={formatRupees(invoices.reduce((a, i) => a + i.taxPaise, 0))} />
      </div>

      <SectionCard title="Subscriptions" subtitle="One per device. Each keeps the price it started with.">
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Device</th>
                  <th className={TH}>Plan</th>
                  <th className={`${TH} text-right`}>Cameras</th>
                  <th className={`${TH} text-right`}>Monthly bill</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Renews</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {subs.length === 0 ? (
                  <EmptyTableRow colSpan={6} icon={Receipt} title="No subscriptions" hint="Create one from Subscriptions for a device assigned to this customer." />
                ) : (
                  subs.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-mono">{r.deviceId}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.planPrice.plan.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.cameraCount}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.cameraCount * r.planPrice.grossPricePerCameraPaise)}</td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_BADGE[r.status].variant} className="px-1.5 py-0 text-[10px]">
                          {STATUS_BADGE[r.status].label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.currentPeriodEnd)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Invoices" subtitle="The GST tax invoices we issued, one per payment. Click one to preview and print it.">
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Invoice</th>
                  <th className={TH}>Date</th>
                  <th className={TH}>Tax</th>
                  <th className={`${TH} text-right`}>Price</th>
                  <th className={`${TH} text-right`}>GST</th>
                  <th className={`${TH} text-right`}>Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {invoices.length === 0 ? (
                  <EmptyTableRow colSpan={6} icon={Receipt} title="No invoices yet" hint="An invoice is written after each captured payment, once invoicing is set up." />
                ) : (
                  invoices.map((r) => (
                    <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setOpen({ id: r.id, number: r.invoiceNumber })}>
                      <td className="px-4 py-3 font-mono">{r.invoiceNumber}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.issuedAt)}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px] font-normal">
                          {r.gstType === "IGST" ? "IGST" : "CGST + SGST"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.taxablePaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.taxPaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(r.totalPaise)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>
      <InvoicePreviewDialog open={open} onClose={() => setOpen(null)} />
    </div>
  );
}
