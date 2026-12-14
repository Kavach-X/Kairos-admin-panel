"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CalendarCheck, ChevronRight, FileText, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { runSettlementAction } from "@/lib/actions/finance.actions";
import type { PayoutStatementRow, PayoutStatus, SettlementRun } from "@/lib/finance-types";
import { CommissionDocumentDialog } from "./commission-document-dialog";
import { PAYOUT_STATUS, formatDate, formatRupees } from "./finance-ui";

type Tab = "ALL" | PayoutStatus;

/**
 * Settlements: once a month each vendor's released commission is settled. GST and TDS are worked out, the net amount becomes
 * withdrawable, and we raise a commission document for the vendor (a GST tax invoice, or a plain statement if not GST-registered).
 * One row here is one settlement, so this is also the list of every commission invoice.
 */
export function SettlementsClient({ statements, loadFailed }: { statements: PayoutStatementRow[]; loadFailed: boolean }) {
  const [tab, setTab] = React.useState<Tab>("ALL");
  const [search, setSearch] = React.useState("");
  const [doc, setDoc] = React.useState<PayoutStatementRow | null>(null);
  const term = search.trim().toLowerCase();

  const count = (s: Tab) => (s === "ALL" ? statements.length : statements.filter((x) => x.status === s).length);
  const rows = statements.filter((x) => (tab === "ALL" || x.status === tab) && (!term || x.vendorName.toLowerCase().includes(term) || x.statementNumber.toLowerCase().includes(term) || (x.invoiceNumber ?? "").toLowerCase().includes(term)));
  const live = rows.filter((x) => x.status !== "CANCELLED");
  const sum = (pick: (s: PayoutStatementRow) => number) => live.reduce((a, s) => a + pick(s), 0);

  const allLive = statements.filter((x) => x.status !== "CANCELLED");
  const withdrawable = statements.filter((x) => x.status === "SETTLED" && !x.withdrawalId).reduce((a, x) => a + x.netPaise, 0);
  const tdsDeducted = allLive.reduce((a, x) => a + x.tdsPaise, 0);
  const gstInside = allLive.reduce((a, x) => a + x.gstPaise, 0);
  const taxInvoices = allLive.filter((x) => x.documentType === "TAX_INVOICE").length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Settlements and commission invoices"
        subtitle="On the 1st of each month every vendor's released commission is settled: GST and TDS are worked out and the net amount becomes withdrawable. Each settlement has a commission document for the vendor."
        actions={
          <>
            <SearchBox value={search} onChange={setSearch} placeholder="Search vendor, settlement or invoice..." className="w-64" />
            <SettleButton />
          </>
        }
      />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">Could not load everything. Try again.</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Withdrawable by vendors" value={formatRupees(withdrawable)} info="Settled, after GST and TDS, and not yet asked for. This is what vendors can ask to take out now." />
        <StatTile label="TDS deducted" value={formatRupees(tdsDeducted)} info="Tax deducted in all settlements. It still has to be deposited with the government; ask your CA when." />
        <StatTile label="GST inside commission" value={formatRupees(gstInside)} info="The GST part of the all-in commission paid to GST-registered vendors." />
        <StatTile label="Commission invoices" value={String(taxInvoices)} note={`${allLive.length - taxInvoices} plain statement${allLive.length - taxInvoices === 1 ? "" : "s"}`} info="A GST-registered vendor gets a tax invoice in their own number series. Others get a commission statement, which is not a tax invoice." />
      </div>

      <StatusTabs<Tab>
        label="Settlement status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: count("ALL") },
          { value: "SETTLED", label: "Settled, not paid out", count: count("SETTLED") },
          { value: "PAID", label: "Paid out", count: count("PAID") },
          { value: "CANCELLED", label: "Cancelled", count: count("CANCELLED") },
        ]}
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Settlement</th>
                <th className={TH}>Vendor</th>
                <th className={`${TH} text-right`}>Earned (all-in)</th>
                <th className={`${TH} text-right`}>GST inside</th>
                <th className={`${TH} text-right`}>TDS</th>
                <th className={`${TH} text-right`}>Net</th>
                <th className={TH}>Commission invoice</th>
                <th className={TH}>Status</th>
                <th className={TH} aria-label="Open" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {rows.length === 0 ? (
                <EmptyTableRow colSpan={9} icon={CalendarCheck} title={term || tab !== "ALL" ? "No matching settlements" : "No settlements yet"} hint={term || tab !== "ALL" ? "Try another filter." : "The first settlement is made on the 1st of the month for everything released before it. You can also run it now."} />
              ) : (
                rows.map((x) => {
                  const badge = PAYOUT_STATUS[x.status];
                  const cancelled = x.status === "CANCELLED";
                  return (
                    <tr key={x.id} className={`group hover:bg-muted/30 ${cancelled ? "text-muted-foreground" : ""}`}>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/finance/payouts/${x.id}`} className="font-mono font-medium text-foreground group-hover:underline">
                          {x.statementNumber}
                        </Link>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Up to {formatDate(x.periodEnd)} · {x.entryCount} entr{x.entryCount === 1 ? "y" : "ies"}
                        </p>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">
                        <Link href={`/dashboard/finance/vendors/${x.vendorAccountId}`} className="hover:underline">
                          {x.vendorName}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(x.grossPaise)}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.gstPaise ? formatRupees(x.gstPaise) : "-"}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.tdsPaise ? `- ${formatRupees(x.tdsPaise)}` : "-"}</td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(x.netPaise)}</td>
                      <td className="px-4 py-3">
                        {cancelled ? (
                          "-"
                        ) : (
                          <Button type="button" variant="ghost" size="xs" onClick={() => setDoc(x)} className="h-7 gap-1.5 px-1.5 font-normal">
                            <FileText className="size-3.5" />
                            <span className="font-mono">{x.invoiceNumber ?? "Statement"}</span>
                            <span className="text-[10px] text-muted-foreground">{x.documentType === "TAX_INVOICE" ? "Tax invoice" : "Not a tax invoice"}</span>
                          </Button>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
                          {badge.label}
                        </Badge>
                        {x.withdrawalNumber && x.status === "SETTLED" && <p className="mt-0.5 text-[11px] text-muted-foreground">In {x.withdrawalNumber}</p>}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link href={`/dashboard/finance/payouts/${x.id}`} aria-label={`Open ${x.statementNumber}`} className="text-muted-foreground group-hover:text-foreground">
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
                  <td className="px-4 py-2.5 text-muted-foreground" colSpan={2}>
                    Total of the {live.length} shown (cancelled left out)
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.grossPaise))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.gstPaise))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.tdsPaise))}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{formatRupees(sum((s) => s.netPaise))}</td>
                  <td colSpan={3} />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {doc && <CommissionDocumentDialog statementId={doc.id} number={doc.invoiceNumber ?? doc.statementNumber} isInvoice={doc.documentType === "TAX_INVOICE"} onClose={() => setDoc(null)} />}
    </div>
  );
}

/** Run the monthly settlement now: first look at what it would do, then confirm. */
function SettleButton() {
  const [busy, setBusy] = React.useState(false);
  const [plan, setPlan] = React.useState<SettlementRun | null>(null);

  const look = async () => {
    setBusy(true);
    const res = await runSettlementAction(true);
    setBusy(false);
    if (!res.success || !res.data) return void toast.error(res.error || "Could not check the settlement");
    if (!res.data.ran) return void toast.error(`Cannot run: ${res.data.reason === "PAYOUT_SETTINGS_MISSING" ? `payout settings are missing (${(res.data.missing ?? []).join(", ")})` : res.data.reason}`);
    if (res.data.settled.length === 0) return void toast.message("Nothing to settle: everything released is already in a statement.");
    setPlan(res.data);
  };
  const run = async () => {
    setBusy(true);
    const res = await runSettlementAction(false);
    setBusy(false);
    setPlan(null);
    if (res.success && res.data) toast.success(`Settled ${res.data.settled.length} vendor${res.data.settled.length === 1 ? "" : "s"}`);
    else toast.error(res.error || "Could not settle");
  };
  const gross = plan?.settled.reduce((a, x) => a + x.grossPaise, 0) ?? 0;
  const tds = plan?.settled.reduce((a, x) => a + x.tdsPaise, 0) ?? 0;

  return (
    <>
      <Button size="sm" variant="outline" onClick={look} disabled={busy} className="h-8 gap-1.5 text-xs font-normal">
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarCheck className="size-3.5" />}
        Run monthly settlement now
      </Button>
      <ConfirmModal
        open={!!plan}
        onOpenChange={(o) => !o && setPlan(null)}
        title="Run the monthly settlement?"
        description={
          plan ? (
            <span>
              This settles everything released up to {formatDate(plan.periodEnd)} for {plan.settled.length} vendor{plan.settled.length === 1 ? "" : "s"}: {formatRupees(gross)} of commission and bonus, with {formatRupees(tds)} TDS deducted. The net amounts become withdrawable, and a tax invoice is prepared for each GST-registered vendor. It runs by itself on the 1st, so only do this if you need it early.
              {plan.skipped.length > 0 && ` ${plan.skipped.length} vendor${plan.skipped.length === 1 ? " is" : "s are"} skipped (not active and verified).`}
            </span>
          ) : (
            ""
          )
        }
        confirmText="Settle"
        loading={busy}
        onConfirm={run}
      />
    </>
  );
}
