"use client";

import * as React from "react";
import { toast } from "sonner";
import { CalendarCheck, Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ListToolbar, PageHeader, SearchBox, StatusTabs } from "@/components/dashboard/list-page";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import { runSettlementAction } from "@/lib/actions/finance.actions";
import type { PayoutStatementRow, SettlementRun, WithdrawalRow } from "@/lib/finance-types";
import { formatDate, formatRupees } from "./finance-ui";
import { needsAction, paymentRows, type PaymentRow } from "./payment-rows";
import { VendorPaymentsTable } from "./vendor-payments-table";

type Tab = "ALL" | "ACTION" | "WAITING" | "PAID";

/**
 * Vendor payments: everything we pay vendors, in one list. Each month a vendor's released commission is settled into one
 * commission invoice; the vendor then asks to withdraw it; you approve it and pay it from the bank. One row follows one month
 * from invoice to bank, so there is no separate settlements list and withdrawals list to cross-check.
 */
export function VendorPaymentsClient({ statements, withdrawals, loadFailed }: { statements: PayoutStatementRow[]; withdrawals: WithdrawalRow[]; loadFailed: boolean }) {
  const all = React.useMemo(() => paymentRows(statements, withdrawals), [statements, withdrawals]);
  const [tab, setTab] = React.useState<Tab>(all.some(needsAction) ? "ACTION" : "ALL");
  const [search, setSearch] = React.useState("");
  const term = search.trim().toLowerCase();

  const inTab = (r: PaymentRow, t: Tab) => (t === "ALL" ? true : t === "ACTION" ? needsAction(r) : t === "WAITING" ? r.stage === "WAITING" : r.stage === "PAID");
  const rows = all.filter((r) => inTab(r, tab) && (!term || r.statement.vendorName.toLowerCase().includes(term) || r.statement.statementNumber.toLowerCase().includes(term) || (r.statement.invoiceNumber ?? "").toLowerCase().includes(term) || (r.withdrawal?.paymentReference ?? "").toLowerCase().includes(term)));
  const total = (t: Tab) => all.filter((r) => inTab(r, t) && r.stage !== "CANCELLED").reduce((a, r) => a + r.statement.netPaise, 0);
  const count = (t: Tab) => all.filter((r) => inTab(r, t)).length;
  const live = all.filter((r) => r.stage !== "CANCELLED");

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Payments & withdrawals" count={live.length} subtitle="Commission is settled monthly into one invoice per vendor. Approve each withdrawal, pay it, then mark it paid." actions={<SettleButton />} />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">Could not load everything. Try again.</p>}

      <StatGroup>
        <StatTile label="Needs your action" value={String(count("ACTION"))} note={formatRupees(total("ACTION"))} info="Waiting for you to approve it, to pay it from the bank, or to deal with a bank rejection." />
        <StatTile label="Vendor has not asked yet" value={formatRupees(total("WAITING"))} note={`${count("WAITING")} payment${count("WAITING") === 1 ? "" : "s"}`} info="Settled and ready. The vendor can withdraw it from their app whenever they like." />
        <StatTile label="Paid out" value={formatRupees(total("PAID"))} note={`${count("PAID")} payment${count("PAID") === 1 ? "" : "s"}`} info="Paid from the bank and recorded, all time." />
        <StatTile label="TDS deducted" value={formatRupees(live.reduce((a, r) => a + r.statement.tdsPaise, 0))} info="Tax deducted from vendors in all payments. It still has to be deposited with the government; ask your CA when." />
      </StatGroup>

      <VendorPaymentsTable
        rows={rows}
        showVendor
        emptyHint={term || tab !== "ALL" ? "Nothing matches. Try another filter." : undefined}
        toolbar={
          <ListToolbar
            tabs={
              <StatusTabs<Tab>
                label="Payment status"
                active={tab}
                onChange={setTab}
                tabs={[
                  { value: "ALL", label: "All", count: count("ALL") },
                  { value: "ACTION", label: "Needs your action", count: count("ACTION") },
                  { value: "WAITING", label: "Not asked yet", count: count("WAITING") },
                  { value: "PAID", label: "Paid", count: count("PAID") },
                ]}
              />
            }
          >
            <SearchBox value={search} onChange={setSearch} placeholder="Search vendor, invoice or reference" />
          </ListToolbar>
        }
      />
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
        {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CalendarCheck className="size-4" />}
        Run settlement now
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
