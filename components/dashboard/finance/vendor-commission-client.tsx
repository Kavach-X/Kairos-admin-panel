"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Ban, CalendarClock, FileText, HandCoins, Plus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { EmptyTableRow, StatusTabs } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { CardShell, Legend } from "@/components/dashboard/analytics/viz";
import {
  cancelSaleChangeAction,
  cancelWaitingDealAction,
  getPayoutsAction,
  getVendorBalanceAction,
  getVendorDealsAction,
  getVendorEntriesAction,
  getVendorFinanceSummaryAction,
  getVendorReferralsAction,
  getVendorSalesAction,
  getWithdrawalsAction,
} from "@/lib/actions/finance.actions";
import type { DealOverview, DealView, EntryRow, Paged, PayoutStatementRow, ReferralRow, SaleChangeView, SaleRow, VendorBalance, VendorFinanceSummary, WithdrawalRow } from "@/lib/finance-types";
import { DealModal, EndDealModal, ExistingSalesModal } from "./deal-modals";
import { PrepareDialog, VendorPayoutPanel, type VendorPayoutInitial } from "./vendor-payout-panel";
import { VendorMoneyFlow } from "./vendor-money-flow";
import { VendorMoneyTab } from "./vendor-money-tab";
import { SectionCard, describeBonus, formatDate, formatDateTime, formatRupees, monthLabel, percentFromBps } from "./finance-ui";

const MonthlyBars = dynamic(() => import("./finance-charts").then((m) => m.MonthlyBars), { ssr: false, loading: () => <Skeleton className="h-48 w-full" /> });

export interface VendorCommissionInitial {
  vendorId: string;
  vendorName: string;
  summary: VendorFinanceSummary | null;
  deals: DealOverview | null;
  referrals: Paged<ReferralRow> | null;
  sales: Paged<SaleRow> | null;
  entries: Paged<EntryRow> | null;
  terms: { currentVersion: string | null; accepted: boolean; acceptedAt: string | null } | null;
  payout: VendorPayoutInitial;
}

type Tab = "REFERRALS" | "SALES" | "LEDGER";
type View = "MONEY" | "COMMISSION" | "DEAL" | "BANK";

const REFERRAL_BADGE = { PENDING: "warning", SUCCESSFUL: "success", EXPIRED: "secondary" } as const;

export function VendorCommissionClient({ initial }: { initial: VendorCommissionInitial }) {
  const { vendorId, vendorName } = initial;
  const [summary, setSummary] = React.useState(initial.summary);
  const [deals, setDeals] = React.useState(initial.deals);
  const [referrals, setReferrals] = React.useState(initial.referrals);
  const [sales, setSales] = React.useState(initial.sales);
  const [entries, setEntries] = React.useState(initial.entries);
  const [balance, setBalance] = React.useState<VendorBalance | null>(initial.payout.balance);
  const [statements, setStatements] = React.useState<PayoutStatementRow[]>(initial.payout.statements ?? []);
  const [withdrawals, setWithdrawals] = React.useState<WithdrawalRow[]>(initial.payout.withdrawals ?? []);
  const [view, setView] = React.useState<View>("MONEY");
  const [settleOpen, setSettleOpen] = React.useState(false);
  const [tab, setTab] = React.useState<Tab>("REFERRALS");
  const [dealOpen, setDealOpen] = React.useState(false);
  const [endOpen, setEndOpen] = React.useState(false);
  const [salesOpen, setSalesOpen] = React.useState(false);
  const [cancelWaiting, setCancelWaiting] = React.useState(false);
  const [cancelChange, setCancelChange] = React.useState<SaleChangeView | null>(null);
  const [busy, setBusy] = React.useState(false);

  const refresh = React.useCallback(async () => {
    const [s, d, r, sa, e, bal, st, wd] = await Promise.all([
      getVendorFinanceSummaryAction(vendorId),
      getVendorDealsAction(vendorId),
      getVendorReferralsAction(vendorId, { limit: 50 }),
      getVendorSalesAction(vendorId, { limit: 50 }),
      getVendorEntriesAction(vendorId, { limit: 50 }),
      getVendorBalanceAction(vendorId),
      getPayoutsAction({ vendorId, limit: 50 }),
      getWithdrawalsAction({ vendorId, limit: 50 }),
    ]);
    if (s.success && s.data) setSummary(s.data);
    if (d.success && d.data) setDeals(d.data);
    if (r.success && r.data) setReferrals(r.data);
    if (sa.success && sa.data) setSales(sa.data);
    if (e.success && e.data) setEntries(e.data);
    if (bal.success && bal.data) setBalance(bal.data);
    if (st.success && st.data) setStatements(st.data.items);
    if (wd.success && wd.data) setWithdrawals(wd.data.items);
  }, [vendorId]);

  const running = deals?.running ?? null;
  const waiting = deals?.waiting ?? null;
  const allDeals: DealView[] = [...(running ? [running] : []), ...(waiting ? [waiting] : []), ...(deals?.history ?? [])];
  const earn = summary?.earnings;

  const doCancelWaiting = async () => {
    setBusy(true);
    const res = await cancelWaitingDealAction(vendorId);
    setBusy(false);
    setCancelWaiting(false);
    if (res.success) {
      toast.success("The waiting deal was cancelled");
      refresh();
    } else toast.error(res.error || "Could not cancel");
  };
  const doCancelChange = async () => {
    if (!cancelChange) return;
    setBusy(true);
    const res = await cancelSaleChangeAction(vendorId, cancelChange.id);
    setBusy(false);
    setCancelChange(null);
    if (res.success) {
      toast.success("The change was cancelled");
      refresh();
    } else toast.error(res.error || "Could not cancel");
  };

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/finance/vendors" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        All vendors
      </Link>
      <div className="flex flex-col gap-3 rounded-lg border border-border/60 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">{vendorName}</h1>
            <Badge variant={running ? "success" : waiting ? "info" : "secondary"} className="px-1.5 py-0 text-[10px]">
              {running ? "Deal running" : waiting ? "Deal waiting to start" : "No deal"}
            </Badge>
            {initial.terms?.currentVersion && (
              <Badge variant={initial.terms.accepted ? "success" : "warning"} className="px-1.5 py-0 text-[10px]" title={initial.terms.accepted ? `Accepted on ${formatDate(initial.terms.acceptedAt)}` : "Not accepted yet"}>
                {initial.terms.accepted ? `Terms v${initial.terms.currentVersion} accepted` : `Terms v${initial.terms.currentVersion} not accepted`}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {running ? `${percentFromBps(running.rateBps)} ${running.commissionType === "LIFETIME" ? "lifetime" : `for the first ${running.commissionMonths} months`} · ${describeBonus(running.bonus)}` : "Nothing new is earned until a deal is given. Sales already made keep earning under their own terms."}
          </p>
          <p className="text-[11px] text-muted-foreground/80">Amounts are before tax until they are settled. GST and TDS are worked out in the monthly settlement.</p>
        </div>
        <Button size="sm" onClick={() => setDealOpen(true)} className="h-8 shrink-0 gap-1.5 text-xs font-normal">
          <Plus className="size-3.5" />
          {running ? "Change the deal" : "Give a deal"}
        </Button>
      </div>

      <VendorMoneyFlow balance={balance} />

      <StatusTabs<View>
        label="Vendor finance sections"
        active={view}
        onChange={setView}
        tabs={[
          { value: "MONEY", label: "Money", count: statements.length + withdrawals.length },
          { value: "COMMISSION", label: "Commission", count: entries?.pagination.total },
          { value: "DEAL", label: "Deal and terms" },
          { value: "BANK", label: "Bank and tax" },
        ]}
      />

      {view === "MONEY" && <VendorMoneyTab statements={statements} withdrawals={withdrawals} onSettle={() => setSettleOpen(true)} />}

      {view === "COMMISSION" && (
        <div className="flex flex-col gap-4">
      {earn && summary && (
        <>
          <div className="grid gap-4 lg:grid-cols-3">
            <CardShell className="lg:col-span-2" title="Earnings by month" subtitle="By the month of the customer payment behind them" action={<Legend items={[{ label: "Commission", color: "var(--viz-dismissed)" }, { label: "Bonus", color: "var(--viz-false-alarm)" }]} />}>
              <MonthlyBars
                heightClass="h-48"
                data={summary.monthly.map((m) => ({ label: monthLabel(m.month), commission: m.commissionPaise, bonus: m.bonusPaise }))}
                series={[
                  { key: "commission", label: "Commission", color: "var(--viz-dismissed)" },
                  { key: "bonus", label: "Bonus", color: "var(--viz-false-alarm)" },
                ]}
              />
            </CardShell>
            <CardShell title="Referrals" subtitle={`${summary.referrals.total} in total`} info="Successful: the customer paid for a subscription in time. Pending: signed up, not bought yet. Expired: the validity ran out first.">
              {summary.referrals.total === 0 ? (
                <p className="text-xs text-muted-foreground">No referrals yet. A customer who signs up with this vendor&apos;s code appears here.</p>
              ) : (
                <div className="space-y-3">
                  <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                    <span style={{ width: `${(summary.referrals.successful / summary.referrals.total) * 100}%`, background: "var(--viz-dismissed)" }} />
                    <span style={{ width: `${(summary.referrals.pending / summary.referrals.total) * 100}%`, background: "var(--viz-pending)" }} />
                    <span style={{ width: `${(summary.referrals.expired / summary.referrals.total) * 100}%`, background: "var(--viz-false-alarm)" }} />
                  </div>
                  {[
                    ["Successful", summary.referrals.successful, "var(--viz-dismissed)"],
                    ["Pending", summary.referrals.pending, "var(--viz-pending)"],
                    ["Expired", summary.referrals.expired, "var(--viz-false-alarm)"],
                  ].map(([label, count, color]) => (
                    <div key={label as string} className="flex items-center justify-between text-xs">
                      <span className="flex items-center gap-2 text-muted-foreground">
                        <span className="inline-block size-2.5 rounded-[3px]" style={{ background: color as string }} />
                        {label as string}
                      </span>
                      <span className="tabular-nums text-foreground">{count as number}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardShell>
          </div>
        </>
      )}


      <StatusTabs<Tab>
        label="Vendor commission data"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "REFERRALS", label: "Referrals", count: referrals?.pagination.total },
          { value: "SALES", label: "Sales", count: sales?.pagination.total },
          { value: "LEDGER", label: "Ledger", count: entries?.pagination.total },
        ]}
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          {tab === "REFERRALS" && (
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Status</th>
                  <th className={TH}>Referred</th>
                  <th className={TH}>Valid until</th>
                  <th className={TH}>Converted</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {!referrals || referrals.items.length === 0 ? (
                  <EmptyTableRow colSpan={5} icon={Users} title="No referrals yet" hint="A customer who signs up with this vendor's code, or is created by the vendor, appears here." />
                ) : (
                  referrals.items.map((r) => (
                    <tr key={r.id}>
                      <td className="px-4 py-3 font-medium text-foreground">{r.customerName}</td>
                      <td className="px-4 py-3">
                        <Badge variant={REFERRAL_BADGE[r.status]} className="px-1.5 py-0 text-[10px]">
                          {r.status === "SUCCESSFUL" ? "Successful" : r.status === "PENDING" ? "Pending" : "Expired"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.referredAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.expiresAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(r.successfulAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
          {tab === "SALES" && (
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Plan</th>
                  <th className={`${TH} text-right`}>Cameras</th>
                  <th className={TH}>Sold</th>
                  <th className={TH}>Terms</th>
                  <th className={`${TH} text-right`}>Payments</th>
                  <th className={`${TH} text-right`}>Earned (net)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {!sales || sales.items.length === 0 ? (
                  <EmptyTableRow colSpan={7} icon={HandCoins} title="No sales yet" hint="A sale is recorded at the first payment of a referred customer's subscription, while a deal is running." />
                ) : (
                  sales.items.map((s) => (
                    <tr key={s.id}>
                      <td className="px-4 py-3 font-medium text-foreground">{s.customerName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{s.planName}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{s.cameras}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(s.soldAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {percentFromBps(s.rateBps)} {s.commissionType === "LIFETIME" ? "lifetime" : `first ${s.commissionMonths} months`}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">{s.paymentsCommissioned}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(s.earnedPaise)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
          {tab === "LEDGER" && (
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Type</th>
                  <th className={TH}>Customer</th>
                  <th className={TH}>Invoice</th>
                  <th className={`${TH} text-right`}>Amount</th>
                  <th className={TH}>State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {!entries || entries.items.length === 0 ? (
                  <EmptyTableRow colSpan={5} icon={FileText} title="No ledger entries yet" hint="Commission and bonus rows appear after a referred customer's payment." />
                ) : (
                  entries.items.map((e) => (
                    <tr key={e.id}>
                      <td className="px-4 py-3">
                        <Badge variant={e.kind === "BONUS" ? "info" : "secondary"} className="px-1.5 py-0 text-[10px]">
                          {e.kind === "BONUS" ? "Bonus" : `Commission ${e.rateBps ? percentFromBps(e.rateBps) : ""}`}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{e.customerName}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{e.invoiceNumber}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatRupees(e.amountPaise)}</td>
                      <td className="px-4 py-3">
                        {e.state === "HOLD" ? (
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <CalendarClock className="size-3" />
                            On hold until {formatDate(e.payableAfter)}
                          </span>
                        ) : e.state === "PAID" ? (
                          <Badge variant="success" className="px-1.5 py-0 text-[10px]" title={e.statementNumber ?? undefined}>
                            Paid
                          </Badge>
                        ) : e.state === "IN_PAYOUT" ? (
                          <Badge variant="info" className="px-1.5 py-0 text-[10px]" title={e.statementNumber ?? undefined}>
                            Settled {e.statementNumber ?? ""}
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            Awaiting settlement
                          </Badge>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

        </div>
      )}

      {view === "DEAL" && (
        <div className="flex flex-col gap-4">
      <SectionCard
        title="Deal"
        subtitle="The terms new sales are made under. A sale keeps the terms of the deal it was made under."
        actions={
          <>
            {running && (
              <Button size="xs" variant="outline" onClick={() => setEndOpen(true)} className="gap-1.5 font-normal">
                <Ban />
                End the deal
              </Button>
            )}
            <Button size="xs" variant="outline" onClick={() => setSalesOpen(true)} className="gap-1.5 font-normal">
              <Users />
              Change existing sales
            </Button>
          </>
        }
      >
        {!running && !waiting ? (
          <p className="text-xs text-muted-foreground">No deal is running. Nothing new is earned by this vendor until you give a deal.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {running && <DealBlock deal={running} label="Running now" />}
            {waiting && (
              <DealBlock
                deal={waiting}
                label="Waiting to start"
                action={
                  <Button size="xs" variant="outline" onClick={() => setCancelWaiting(true)} className="font-normal">
                    Cancel this deal
                  </Button>
                }
              />
            )}
          </div>
        )}
        {deals && deals.saleChanges.some((c) => c.status !== "CANCELLED") && (
          <div className="mt-4 space-y-2">
            <p className="text-xs font-medium text-foreground">Changes to existing sales</p>
            {deals.saleChanges
              .filter((c) => c.status !== "CANCELLED")
              .map((c) => (
                <div key={c.id} className="flex flex-col gap-2 rounded-md border border-border/50 p-2.5 text-xs sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <Badge variant={c.status === "WAITING" ? "warning" : "info"} className="px-1.5 py-0 text-[10px]">
                        {c.status === "WAITING" ? "Waiting" : "In force"}
                      </Badge>
                      <span className="font-medium text-foreground">{c.action === "STOP" ? "Commission stopped" : "Follows another deal"}</span>
                      <span className="text-muted-foreground">from {formatDateTime(c.effectiveFrom)}</span>
                    </div>
                    {c.followsDeal && <p className="mt-0.5 text-muted-foreground">{c.followsDeal}</p>}
                  </div>
                  {c.status === "WAITING" && (
                    <Button size="xs" variant="outline" onClick={() => setCancelChange(c)} className="font-normal">
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
          </div>
        )}
      </SectionCard>


      <SectionCard title="Earlier deals" subtitle="Deals that have ended or been replaced.">
        <div className={`${SURFACE} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className={THEAD}>
                <tr>
                  <th className={TH}>Deal</th>
                  <th className={TH}>From</th>
                  <th className={TH}>Until</th>
                  <th className={TH}>Terms version</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {!deals || deals.history.length === 0 ? (
                  <EmptyTableRow colSpan={4} icon={FileText} title="No earlier deals" hint="Deals that have ended or been replaced are listed here." />
                ) : (
                  deals.history.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-3 text-foreground">
                        {percentFromBps(d.rateBps)} {d.commissionType === "LIFETIME" ? "lifetime" : `for the first ${d.commissionMonths} months`}
                        <span className="text-muted-foreground"> · {describeBonus(d.bonus)}</span>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(d.startsAt)}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(d.endsAt)}</td>
                      <td className="px-4 py-3 font-mono text-muted-foreground">{d.termsVersion}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </SectionCard>
        </div>
      )}

      {view === "BANK" && <VendorPayoutPanel vendorId={vendorId} initial={initial.payout} />}

      {settleOpen && <PrepareDialog vendorId={vendorId} onClose={() => setSettleOpen(false)} />}
      <DealModal open={dealOpen} onOpenChange={setDealOpen} vendorId={vendorId} vendorName={vendorName} hasRunning={!!running} termsNotAccepted={!!initial.terms?.currentVersion && !initial.terms.accepted} termsVersion={initial.terms?.currentVersion ?? null} onDone={refresh} />
      <EndDealModal open={endOpen} onOpenChange={setEndOpen} vendorId={vendorId} onDone={refresh} />
      <ExistingSalesModal open={salesOpen} onOpenChange={setSalesOpen} vendorId={vendorId} deals={allDeals} onDone={refresh} />
      <ConfirmModal open={cancelWaiting} onOpenChange={setCancelWaiting} title="Cancel the waiting deal?" description="It has not started yet. The deal running now carries on." confirmText="Cancel the waiting deal" variant="warning" loading={busy} onConfirm={doCancelWaiting} />
      <ConfirmModal open={cancelChange !== null} onOpenChange={(o) => !o && setCancelChange(null)} title="Cancel this change?" description="It has not taken effect yet. Existing sales keep earning as they do now." confirmText="Cancel the change" variant="warning" loading={busy} onConfirm={doCancelChange} />
    </div>
  );
}

function DealBlock({ deal, label, action }: { deal: DealView; label: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-border/50 p-3 text-xs sm:flex-row sm:items-start sm:justify-between">
      <div className="space-y-1">
        <Badge variant={deal.status === "RUNNING" ? "success" : "info"} className="px-1.5 py-0 text-[10px]">
          {label}
        </Badge>
        <p className="text-sm font-medium text-foreground">
          {percentFromBps(deal.rateBps)} {deal.commissionType === "LIFETIME" ? "lifetime" : `for the first ${deal.commissionMonths} months`}
        </p>
        <p className="text-muted-foreground">{describeBonus(deal.bonus)}</p>
        <p className="text-muted-foreground">
          From {formatDateTime(deal.startsAt)} {deal.endsAt ? `until ${formatDateTime(deal.endsAt)}` : "with no end date"} · terms version {deal.termsVersion}
        </p>
      </div>
      {action}
    </div>
  );
}
