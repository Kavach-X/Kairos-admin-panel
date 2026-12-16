"use client";

import * as React from "react";
import { ArrowRight, CreditCard, Plus, TriangleAlert } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow, PageHeader, SearchBox, StatusTabs, ListToolbar } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import { CardShell } from "@/components/dashboard/analytics/viz";
import { useNow } from "@/components/dashboard/use-now";
import { getSubscriptionsAction } from "@/lib/actions/billing.actions";
import type { BillingPlan, SubscriptionRow, SubscriptionStatus } from "@/lib/types";
import { relativeDay, subscriptionStats } from "./billing-stats";
import { STATUS_BADGE, formatDate, formatRupees } from "./billing-format";
import { CreateSubscriptionModal } from "./create-subscription-modal";
import { SubscriptionDetailDialog } from "./subscription-detail-dialog";

type Tab = "ALL" | "AT_RISK" | "OLD_PRICE" | SubscriptionStatus;

const STATUS_COLOR: Record<SubscriptionStatus, string> = {
  ACTIVE: "var(--viz-dismissed)",
  PENDING: "var(--viz-confirmed)",
  GRACE: "var(--viz-pending)",
  SUSPENDED: "var(--viz-false-alarm)",
  CANCELLED: "var(--muted-foreground)",
};
const STATUS_ORDER: SubscriptionStatus[] = ["ACTIVE", "PENDING", "GRACE", "SUSPENDED", "CANCELLED"];

const TABS_FROM_URL: Tab[] = ["ALL", "AT_RISK", "OLD_PRICE", "ACTIVE", "PENDING", "GRACE", "SUSPENDED", "CANCELLED"];

export function SubscriptionsPageClient({ initialRows, plans, initialSearch = "", initialTab, initialCreate = false }: { initialRows: SubscriptionRow[]; plans: BillingPlan[]; initialSearch?: string; initialTab?: string; initialCreate?: boolean }) {
  const [rows, setRows] = React.useState(initialRows);
  const [tab, setTab] = React.useState<Tab>(TABS_FROM_URL.includes(initialTab as Tab) ? (initialTab as Tab) : "ALL");
  const [search, setSearch] = React.useState(initialSearch);
  const [createOpen, setCreateOpen] = React.useState(initialCreate);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const now = useNow();

  const refresh = React.useCallback(async () => {
    const res = await getSubscriptionsAction({ limit: 200 });
    if (res.success && res.data) setRows(res.data);
  }, []);

  const st = React.useMemo(() => subscriptionStats(rows), [rows]);
  const term = search.trim().toLowerCase();
  // A subscription keeps the price it started with. It is "on an older price" when its plan has since been given a new one.
  const currentPriceId = React.useMemo(() => new Map(plans.map((p) => [p.id, p.currentPrice?.id ?? null])), [plans]);
  const onOldPrice = React.useCallback(
    (r: SubscriptionRow) => r.status !== "CANCELLED" && currentPriceId.has(r.planPrice.plan.id) && currentPriceId.get(r.planPrice.plan.id) !== null && currentPriceId.get(r.planPrice.plan.id) !== r.planPriceId,
    [currentPriceId]
  );
  const oldPriceCount = rows.filter(onOldPrice).length;
  const visible = rows.filter(
    (r) =>
      (tab === "ALL" || (tab === "AT_RISK" ? r.status === "GRACE" || r.status === "SUSPENDED" : tab === "OLD_PRICE" ? onOldPrice(r) : r.status === tab)) &&
      (!term || r.deviceId.toLowerCase().includes(term) || r.businessAccount.name.toLowerCase().includes(term) || r.planPrice.plan.name.toLowerCase().includes(term))
  );
  const renewingSoon =
    now === null
      ? []
      : rows
          .filter((r) => r.status === "ACTIVE" && r.currentPeriodEnd && new Date(r.currentPeriodEnd).getTime() - now <= 7 * 86_400_000 && new Date(r.currentPeriodEnd).getTime() >= now - 86_400_000)
          .sort((a, b) => new Date(a.currentPeriodEnd as string).getTime() - new Date(b.currentPeriodEnd as string).getTime())
          .slice(0, 5);
  const maxPlan = Math.max(1, ...st.byPlan.map((p) => p.mrrPaise));

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Subscriptions" count={rows.length}
        subtitle="One per device, billed monthly through Razorpay."
        actions={
          <>
            <Button size="sm" onClick={() => setCreateOpen(true)} className="h-8 gap-1.5 text-xs font-normal">
              <Plus className="h-3.5 w-3.5" />
              New subscription
            </Button>
          </>
        }
      />

      {st.atRisk > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div className="flex-1">
            <p className="font-medium text-foreground">
              {st.atRisk} subscription{st.atRisk === 1 ? " has" : "s have"} a payment problem ({formatRupees(st.atRiskGrossPaise)} a month with GST)
            </p>
            <p className="text-muted-foreground">{st.by.GRACE} still being retried by Razorpay, {st.by.SUSPENDED} suspended because the retries ran out.</p>
          </div>
          <Button size="xs" variant="outline" onClick={() => setTab("AT_RISK")} className="shrink-0 gap-1 font-normal">
            Show them
            <ArrowRight />
          </Button>
        </div>
      )}

      <StatGroup>
        <StatTile label="Active subscriptions" value={String(st.by.ACTIVE)} note={`${st.activeCameras} cameras paid for`} info="Subscriptions that are paid and running." />
        <StatTile label="Monthly revenue" value={formatRupees(st.mrrPaise)} note={`${formatRupees(st.mrrGrossPaise)} with GST`} info="What active subscriptions bring in each month, before GST. Subscriptions with a payment problem are not counted." />
        <StatTile label="Payment problems" value={String(st.atRisk)} note={st.atRisk ? `${formatRupees(st.atRiskGrossPaise)} a month at risk` : "all paying"} />
        <StatTile label="Waiting for first payment" value={String(st.by.PENDING)} note={st.ending ? `${st.ending} ending at cycle end` : "none ending"} info="Customers who started a subscription but have not paid yet. Below: active subscriptions that will end when the paid month ends." />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-3">
        <CardShell title="By status" subtitle={`${rows.length} subscriptions`}>
          {rows.length === 0 ? (
            <p className="text-xs text-muted-foreground">No subscriptions yet.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex h-3 overflow-hidden rounded-full bg-muted">
                {STATUS_ORDER.map((s) => (
                  <span key={s} style={{ width: `${(st.by[s] / rows.length) * 100}%`, background: STATUS_COLOR[s] }} />
                ))}
              </div>
              {STATUS_ORDER.map((s) => (
                <button key={s} type="button" onClick={() => setTab(s)} className="flex w-full items-center justify-between rounded px-1 py-0.5 text-xs hover:bg-muted/50">
                  <span className="flex items-center gap-2 text-muted-foreground">
                    <span className="inline-block size-2.5 rounded-[3px]" style={{ background: STATUS_COLOR[s] }} />
                    {STATUS_BADGE[s].label}
                  </span>
                  <span className="tabular-nums text-foreground">{st.by[s]}</span>
                </button>
              ))}
            </div>
          )}
        </CardShell>

        <CardShell title="Revenue by plan" subtitle="Monthly, before GST">
          {st.byPlan.length === 0 ? (
            <p className="text-xs text-muted-foreground">No active subscriptions yet.</p>
          ) : (
            <ul className="space-y-3">
              {st.byPlan.map((p) => (
                <li key={p.planId}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">{p.name}</span>
                    <span className="shrink-0 tabular-nums text-foreground">{formatRupees(p.mrrPaise)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full" style={{ width: `${(p.mrrPaise / maxPlan) * 100}%`, background: "var(--viz-confirmed)" }} />
                  </div>
                  <p className="mt-0.5 text-[12px] text-muted-foreground">
                    {p.subscriptions} subscription{p.subscriptions === 1 ? "" : "s"} · {p.cameras} cameras
                  </p>
                </li>
              ))}
            </ul>
          )}
        </CardShell>

        <CardShell title="Renewing soon" subtitle="Active, in the next 7 days">
          {renewingSoon.length === 0 ? (
            <p className="text-xs text-muted-foreground">{now === null ? "" : "Nothing renews in the next 7 days."}</p>
          ) : (
            <ul className="divide-y divide-border/40 text-xs">
              {renewingSoon.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setOpenId(r.id)} className="flex w-full items-center justify-between gap-2 py-2 text-left hover:text-foreground">
                    <span className="truncate font-medium text-foreground">{r.businessAccount.name}</span>
                    <span className="shrink-0 text-muted-foreground">
                      {formatDate(r.currentPeriodEnd)} · {relativeDay(r.currentPeriodEnd, now)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </CardShell>
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        <ListToolbar tabs={<StatusTabs<Tab>
        label="Subscription status"
        active={tab}
        onChange={setTab}
        tabs={[
          { value: "ALL", label: "All", count: rows.length },
          { value: "ACTIVE", label: "Active", count: st.by.ACTIVE },
          { value: "AT_RISK", label: "Payment problems", count: st.atRisk },
          { value: "PENDING", label: "Waiting for payment", count: st.by.PENDING },
          { value: "OLD_PRICE", label: "On an older price", count: oldPriceCount },
          { value: "CANCELLED", label: "Cancelled", count: st.by.CANCELLED },
        ]}
      />}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search device, customer, plan..." />
        </ListToolbar>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Customer</th>
                <th className={TH}>Device</th>
                <th className={TH}>Plan</th>
                <th className={`${TH} text-right`}>Cameras</th>
                <th className={TH}>Price per camera</th>
                <th className={`${TH} text-right`}>Monthly bill</th>
                <th className={TH}>Status</th>
                <th className={TH}>Renews</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {visible.length === 0 ? (
                <EmptyTableRow
                  colSpan={8}
                  icon={CreditCard}
                  title={search || tab !== "ALL" ? "No matching subscriptions" : "No subscriptions yet"}
                  hint={search || tab !== "ALL" ? "Try another filter." : "Create one for a device that is assigned to a customer."}
                />
              ) : (
                visible.map((r) => {
                  const badge = STATUS_BADGE[r.status];
                  const waiting = r.status === "PENDING" && r.replacesSubscriptionId !== null;
                  return (
                    <tr key={r.id} className="cursor-pointer hover:bg-muted/30" onClick={() => setOpenId(r.id)}>
                      <td className="px-4 py-3 font-medium text-foreground">{r.businessAccount.name}</td>
                      <td className="px-4 py-3 font-mono">{r.deviceId}</td>
                      <td className="px-4 py-3 text-muted-foreground">{r.planPrice.plan.name}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{r.cameraCount}</td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {formatRupees(r.planPrice.pricePerCameraPaise)}
                        {r.planPrice.gstRatePercent > 0 ? ` + ${r.planPrice.gstRatePercent}% GST` : ""}
                        {onOldPrice(r) && (
                          <Badge variant="outline" className="ml-1.5 px-1.5 py-0 text-[11px]" title="The plan has a newer price. This subscription keeps the one it started with.">
                            Older price
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatRupees(r.cameraCount * r.planPrice.grossPricePerCameraPaise)}
                        <span className="block text-[11px] text-muted-foreground">{formatRupees(r.cameraCount * r.planPrice.pricePerCameraPaise)} + GST</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
                            {waiting ? "Camera change waiting" : badge.label}
                          </Badge>
                          {r.cancelAtCycleEnd && r.status !== "CANCELLED" && (
                            <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                              Ending
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {waiting ? `Starts ${formatDate(r.startAt)}` : formatDate(r.currentPeriodEnd)}
                        {!waiting && r.status === "ACTIVE" && relativeDay(r.currentPeriodEnd, now) && <span className="block text-[11px] text-muted-foreground/70">{relativeDay(r.currentPeriodEnd, now)}</span>}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      {rows.length >= 200 && <p className="text-[12px] text-muted-foreground">Showing the latest 200 subscriptions.</p>}

      <CreateSubscriptionModal open={createOpen} onOpenChange={setCreateOpen} plans={plans} onSuccess={refresh} />
      <SubscriptionDetailDialog plans={plans} subscriptionId={openId} onOpenChange={(open) => !open && setOpenId(null)} onChanged={refresh} />
    </div>
  );
}
