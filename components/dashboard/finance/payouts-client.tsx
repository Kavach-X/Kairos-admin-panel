"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Banknote, CalendarCheck, ChevronRight, Loader2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { runSettlementAction } from "@/lib/actions/finance.actions";
import type { PayoutStatementRow, SettlementRun, WithdrawalRow, WithdrawalStatus } from "@/lib/finance-types";
import { PAYOUT_STATUS, WITHDRAWAL_STATUS, formatDate, formatRupees } from "./finance-ui";

type View = "WITHDRAWALS" | "SETTLEMENTS";
type Tab = "ALL" | WithdrawalStatus;

/**
 * Money going out. Two lists: WITHDRAWALS are what vendors have asked for (approve, pay, record the bank reference), and
 * SETTLEMENTS are the monthly tax workings that make the vendor's money withdrawable.
 */
export function PayoutsClient({ withdrawals, statements, loadFailed }: { withdrawals: WithdrawalRow[]; statements: PayoutStatementRow[]; loadFailed: boolean }) {
  const [view, setView] = React.useState<View>(withdrawals.length === 0 && statements.length > 0 ? "SETTLEMENTS" : "WITHDRAWALS");
  const [tab, setTab] = React.useState<Tab>("ALL");
  const [search, setSearch] = React.useState("");
  const term = search.trim().toLowerCase();

  const count = (s: Tab) => (s === "ALL" ? withdrawals.length : withdrawals.filter((x) => x.status === s).length);
  const sum = (s: WithdrawalStatus) => withdrawals.filter((x) => x.status === s).reduce((a, x) => a + x.netPaise, 0);
  const wRows = withdrawals.filter((x) => (tab === "ALL" || x.status === tab) && (!term || x.vendorName.toLowerCase().includes(term) || x.withdrawalNumber.toLowerCase().includes(term)));
  const sRows = statements.filter((x) => !term || x.vendorName.toLowerCase().includes(term) || x.statementNumber.toLowerCase().includes(term));
  const withdrawable = statements.filter((x) => x.status === "SETTLED" && !x.withdrawalId).reduce((a, x) => a + x.netPaise, 0);
  const tdsDeducted = statements.filter((x) => x.status !== "CANCELLED").reduce((a, x) => a + x.tdsPaise, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Payouts"
        subtitle="Commission is settled once a month, with GST and TDS worked out. Vendors then ask to withdraw; you approve, pay from the bank, and record the bank reference."
        actions={<SearchBox value={search} onChange={setSearch} placeholder="Search vendor or number..." className="w-64" />}
      />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">Could not load everything. Try again.</p>}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Needs approval" value={String(count("REQUESTED"))} note={formatRupees(sum("REQUESTED"))} info="Withdrawals vendors have asked for. Nothing is paid until you approve and pay them." />
        <StatTile label="Ready to pay" value={formatRupees(sum("APPROVED"))} note={`${count("APPROVED")} withdrawal${count("APPROVED") === 1 ? "" : "s"}`} info="Approved. Pay each one from the bank, then record the bank reference." />
        <StatTile label="Withdrawable by vendors" value={formatRupees(withdrawable)} info="Settled, after GST and TDS, and not yet asked for. This is what vendors can ask to take out now." />
        <StatTile label="TDS deducted" value={formatRupees(tdsDeducted)} info="Tax deducted in all settlement statements. It still has to be deposited with the government; ask your CA when." />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <StatusTabs<View>
          label="What to show"
          active={view}
          onChange={setView}
          tabs={[
            { value: "WITHDRAWALS", label: "Withdrawals", count: withdrawals.length },
            { value: "SETTLEMENTS", label: "Monthly settlements", count: statements.length },
          ]}
        />
        {view === "SETTLEMENTS" && <SettleButton />}
      </div>

      {view === "WITHDRAWALS" && (
        <>
          <StatusTabs<Tab>
            label="Withdrawal status"
            active={tab}
            onChange={setTab}
            tabs={[
              { value: "ALL", label: "All", count: count("ALL") },
              { value: "REQUESTED", label: "Needs approval", count: count("REQUESTED") },
              { value: "APPROVED", label: "Ready to pay", count: count("APPROVED") },
              { value: "PAID", label: "Paid", count: count("PAID") },
              { value: "FAILED", label: "Bank rejected", count: count("FAILED") },
              { value: "REJECTED", label: "Rejected", count: count("REJECTED") },
              { value: "CANCELLED", label: "Taken back", count: count("CANCELLED") },
            ]}
          />
          <div className={`${SURFACE} overflow-hidden`}>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className={THEAD}>
                  <tr>
                    <th className={TH}>Withdrawal</th>
                    <th className={TH}>Vendor</th>
                    <th className={`${TH} text-right`}>Amount</th>
                    <th className={TH}>Asked on</th>
                    <th className={TH}>Status</th>
                    <th className={TH} aria-label="Open" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {wRows.length === 0 ? (
                    <EmptyTableRow
                      colSpan={6}
                      icon={Banknote}
                      title={term || tab !== "ALL" ? "No matching withdrawals" : "No withdrawals yet"}
                      hint={term || tab !== "ALL" ? "Try another filter." : "They appear here when a vendor asks to take their money out."}
                    />
                  ) : (
                    wRows.map((x) => {
                      const badge = WITHDRAWAL_STATUS[x.status];
                      return (
                        <tr key={x.id} className="group hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <Link href={`/dashboard/finance/payouts/withdrawals/${x.id}`} className="font-mono font-medium text-foreground group-hover:underline">
                              {x.withdrawalNumber}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">{x.statementCount} settlement statement{x.statementCount === 1 ? "" : "s"}</p>
                          </td>
                          <td className="px-4 py-3 font-medium text-foreground">{x.vendorName}</td>
                          <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(x.netPaise)}</td>
                          <td className="px-4 py-3 text-muted-foreground">{formatDate(x.requestedAt)}</td>
                          <td className="px-4 py-3">
                            <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
                              {badge.label}
                            </Badge>
                            {x.status === "PAID" && <p className="mt-0.5 text-[11px] text-muted-foreground">{formatDate(x.paidAt)}</p>}
                          </td>
                          <td className="px-3 py-3 text-right">
                            <Link href={`/dashboard/finance/payouts/withdrawals/${x.id}`} aria-label={`Open ${x.withdrawalNumber}`} className="text-muted-foreground group-hover:text-foreground">
                              <ChevronRight className="size-4" />
                            </Link>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {view === "SETTLEMENTS" && (
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Statement</th>
                  <th className={TH}>Vendor</th>
                  <th className={`${TH} text-right`}>Commission</th>
                  <th className={`${TH} text-right`}>GST</th>
                  <th className={`${TH} text-right`}>TDS</th>
                  <th className={`${TH} text-right`}>Net</th>
                  <th className={TH}>Status</th>
                  <th className={TH} aria-label="Open" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {sRows.length === 0 ? (
                  <EmptyTableRow colSpan={8} icon={CalendarCheck} title={term ? "No matching statements" : "No settlements yet"} hint={term ? "Try another search." : "The first settlement is made on the 1st of the month for everything released before it. You can also run it now."} />
                ) : (
                  sRows.map((x) => {
                    const badge = PAYOUT_STATUS[x.status];
                    return (
                      <tr key={x.id} className="group hover:bg-muted/30">
                        <td className="px-4 py-3">
                          <Link href={`/dashboard/finance/payouts/${x.id}`} className="font-mono font-medium text-foreground group-hover:underline">
                            {x.statementNumber}
                          </Link>
                          <p className="mt-0.5 text-[11px] text-muted-foreground">
                            Up to {formatDate(x.periodEnd)} · {x.entryCount} entr{x.entryCount === 1 ? "y" : "ies"}
                          </p>
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">{x.vendorName}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatRupees(x.grossPaise)}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.gstPaise ? `+${formatRupees(x.gstPaise)}` : "-"}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.tdsPaise ? `-${formatRupees(x.tdsPaise)}` : "-"}</td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(x.netPaise)}</td>
                        <td className="px-4 py-3">
                          <Badge variant={badge.variant} className="px-1.5 py-0 text-[10px]">
                            {badge.label}
                          </Badge>
                          {x.vendorInvoiceNeeded && <p className="mt-0.5 text-[11px] text-amber-600">Vendor invoice needed</p>}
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
            </table>
          </div>
        </div>
      )}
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
              This settles everything released up to {formatDate(plan.periodEnd)} for {plan.settled.length} vendor{plan.settled.length === 1 ? "" : "s"}: {formatRupees(gross)} of commission and bonus, with {formatRupees(tds)} TDS deducted. The net amounts (plus GST for GST-registered vendors) become withdrawable. It runs by itself on the 1st, so only do this if you need it early.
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
