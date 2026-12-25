"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Layers, Pencil, Plus, Tag, TriangleAlert } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/list-page";
import { SURFACE } from "@/components/dashboard/detail-header";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import { CardShell } from "@/components/dashboard/analytics/viz";
import { getBillingFeaturesAction, getBillingPlansAction } from "@/lib/actions/billing.actions";
import type { BillingFeature, BillingPlan, DeviceModel, SubscriptionRow } from "@/lib/types";
import { subscriptionStats } from "./billing-stats";
import { formatRupees } from "./billing-format";
import { FeatureModal, PlanModal, PriceModal } from "./plan-modals";

export function PlansPageClient({
  initialPlans,
  initialFeatures,
  models,
  subscriptions,
}: {
  initialPlans: BillingPlan[];
  initialFeatures: BillingFeature[];
  models: DeviceModel[];
  subscriptions: SubscriptionRow[];
}) {
  const [plans, setPlans] = React.useState(initialPlans);
  const [features, setFeatures] = React.useState(initialFeatures);
  const [planModal, setPlanModal] = React.useState<{ open: boolean; plan: BillingPlan | null }>({ open: false, plan: null });
  const [priceFor, setPriceFor] = React.useState<BillingPlan | null>(null);
  const [featureOpen, setFeatureOpen] = React.useState(false);

  const refresh = React.useCallback(async () => {
    const [p, f] = await Promise.all([getBillingPlansAction(), getBillingFeaturesAction()]);
    if (p.success && p.data) setPlans(p.data);
    if (f.success && f.data) setFeatures(f.data);
  }, []);

  const stats = React.useMemo(() => subscriptionStats(subscriptions), [subscriptions]);
  // Which price each plan's live subscriptions are on. A new price only applies to new subscriptions, so older ones stay on theirs.
  const pricesInUse = React.useMemo(() => {
    const byPlan = new Map<string, Map<string, { price: SubscriptionRow["planPrice"]; subscriptions: number; cameras: number }>>();
    for (const r of subscriptions) {
      if (r.status === "CANCELLED") continue;
      const prices = byPlan.get(r.planPrice.plan.id) ?? new Map();
      const v = prices.get(r.planPriceId) ?? { price: r.planPrice, subscriptions: 0, cameras: 0 };
      v.subscriptions++;
      v.cameras += r.cameraCount;
      prices.set(r.planPriceId, v);
      byPlan.set(r.planPrice.plan.id, prices);
    }
    return byPlan;
  }, [subscriptions]);
  const noPrice = plans.filter((p) => p.isActive && !p.currentPrice);
  const offered = plans.filter((p) => p.isActive).length;
  const live = plans.reduce((a, p) => a + p.liveSubscriptions, 0);

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Plans & pricing"
        count={plans.length}
        subtitle="What customers can buy, priced per camera per month. GST is added on top."
        actions={
          <Button size="sm" onClick={() => setPlanModal({ open: true, plan: null })} className="h-8 gap-1.5 text-xs font-normal">
            <Plus className="h-3.5 w-3.5" />
            Add plan
          </Button>
        }
      />

      {noPrice.length > 0 && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600" />
          <div>
            <p className="font-medium text-foreground">
              {noPrice.length === 1 ? `"${noPrice[0].name}" has` : `${noPrice.length} offered plans have`} no price yet
            </p>
            <p className="text-muted-foreground">Customers cannot subscribe to a plan until it has a price. Use &ldquo;Set price&rdquo; on the plan.</p>
          </div>
        </div>
      )}

      <StatGroup>
        <StatTile label="Plans offered" value={String(offered)} note={`${plans.length} in total`} />
        <StatTile label="Live subscriptions" value={String(live)} info="Subscriptions that are active or in the payment-retry period, across all plans." />
        <StatTile label="Monthly revenue" value={formatRupees(stats.mrrPaise)} note="before GST" info="What active subscriptions bring in each month, before GST." />
        <StatTile label="Cameras paid for" value={String(stats.activeCameras)} />
      </StatGroup>

      {plans.length === 0 ? (
        <div className={`${SURFACE} flex flex-col items-center gap-2 px-4 py-14 text-center`}>
          <Layers className="size-8 stroke-1 text-muted-foreground/50" />
          <p className="text-sm font-medium text-foreground">No plans yet</p>
          <p className="text-xs text-muted-foreground">Add a plan, then give it a price.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const s = stats.byPlan.find((x) => x.planId === plan.id);
            const versions = [...(pricesInUse.get(plan.id)?.entries() ?? [])].map(([id, v]) => ({ id, ...v }));
            const older = versions.filter((v) => v.id !== plan.currentPrice?.id);
            const olderCount = older.reduce((a, v) => a + v.subscriptions, 0);
            return (
              <section key={plan.id} className={`${SURFACE} flex flex-col overflow-hidden`}>
                {/* Name and status */}
                <div className="flex items-start justify-between gap-3 px-5 pt-5">
                  <div className="min-w-0">
                    <h2 className="truncate text-[15px] font-semibold text-foreground">{plan.name}</h2>
                    {plan.description && <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{plan.description}</p>}
                  </div>
                  <Badge variant={plan.isActive ? "success" : "secondary"} className="shrink-0">
                    {plan.isActive ? "Offered" : "Not offered"}
                  </Badge>
                </div>

                {/* The price, the thing people look for first */}
                <div className="px-5 pt-4">
                  {plan.currentPrice ? (
                    <>
                      <p className="flex items-baseline gap-1.5">
                        <span className="text-3xl font-semibold tabular-nums tracking-tight text-foreground">{formatRupees(plan.currentPrice.pricePerCameraPaise)}</span>
                        <span className="text-xs text-muted-foreground">/ camera / month</span>
                      </p>
                      <p className="mt-1 text-[12px] text-muted-foreground">
                        {plan.currentPrice.gstRatePercent > 0 ? `+ ${plan.currentPrice.gstRatePercent}% GST · customer pays ${formatRupees(plan.currentPrice.grossPricePerCameraPaise)}` : "No GST on this price (an old price: set a new one)"}
                      </p>
                    </>
                  ) : (
                    <div className="rounded-lg bg-amber-500/10 px-3 py-2.5">
                      <p className="text-xs font-medium text-amber-800 dark:text-amber-400">No price yet</p>
                      <p className="text-[12px] text-muted-foreground">Customers cannot subscribe until you set one.</p>
                    </div>
                  )}
                </div>

                {/* How it is doing */}
                <dl className="mx-5 mt-4 grid grid-cols-3 divide-x divide-border rounded-lg border border-border">
                  {[
                    ["Live", String(plan.liveSubscriptions)],
                    ["Cameras", String(s?.cameras ?? 0)],
                    ["Per month", formatRupees(s?.mrrPaise ?? 0)],
                  ].map(([k, v]) => (
                    <div key={k} className="px-3 py-2">
                      <dt className="text-[11px] text-muted-foreground">{k}</dt>
                      <dd className="text-sm font-semibold tabular-nums text-foreground">{v}</dd>
                    </div>
                  ))}
                </dl>

                {/* What it includes */}
                <div className="space-y-3 px-5 py-4 text-xs">
                  <div>
                    <p className="mb-1.5 text-[12px] font-medium text-muted-foreground">Detects</p>
                    <div className="flex flex-wrap gap-1">
                      {plan.features.length === 0 ? (
                        <span className="text-muted-foreground/70">No features set</span>
                      ) : (
                        plan.features.map((f) => (
                          <Badge key={f.id} variant="secondary">
                            {f.name}
                          </Badge>
                        ))
                      )}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-[12px] font-medium text-muted-foreground">Works on</p>
                    <p className="text-foreground">{plan.deviceModels.map((m) => m.name).join(", ") || <span className="text-muted-foreground/70">No device models set</span>}</p>
                  </div>
                  {older.length > 0 && (
                    <div className="rounded-lg bg-muted/60 px-3 py-2.5 text-[12px]">
                      <p className="font-medium text-foreground">
                        {olderCount} subscription{olderCount === 1 ? " is" : "s are"} on an older price
                      </p>
                      <ul className="mt-1 space-y-0.5 text-muted-foreground">
                        {older.map((v) => (
                          <li key={v.id} className="flex justify-between gap-2">
                            <span>
                              {formatRupees(v.price.pricePerCameraPaise)} / camera{v.price.gstRatePercent > 0 ? ` + ${v.price.gstRatePercent}% GST` : ", no GST"}
                            </span>
                            <span className="shrink-0 tabular-nums">
                              {v.subscriptions} · {v.cameras} cam
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="mt-auto flex items-center justify-between gap-2 border-t border-border bg-muted/20 px-4 py-2.5">
                  <Link href={`/dashboard/subscriptions?q=${encodeURIComponent(plan.name)}`} className="inline-flex items-center gap-1 text-[12px] font-medium text-muted-foreground hover:text-foreground">
                    Subscriptions
                    <ArrowRight className="size-3.5" />
                  </Link>
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="ghost" onClick={() => setPlanModal({ open: true, plan })}>
                      <Pencil className="size-4" />
                      Edit
                    </Button>
                    <Button size="sm" variant={plan.currentPrice ? "outline" : "default"} onClick={() => setPriceFor(plan)}>
                      <Tag className="size-4" />
                      {plan.currentPrice ? "New price" : "Set price"}
                    </Button>
                  </div>
                </div>
              </section>
            );
          })}
        </div>
      )}

      <CardShell
        title="Features"
        subtitle="What a plan can include. Stored for now, not checked on upload yet."
        action={
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-normal" onClick={() => setFeatureOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add feature
          </Button>
        }
      >
        <div className="flex flex-wrap gap-2">
          {features.length === 0 ? (
            <span className="text-xs text-muted-foreground">No features yet.</span>
          ) : (
            features.map((f) => {
              const used = plans.filter((p) => p.features.some((x) => x.id === f.id)).length;
              return (
                <Badge key={f.id} variant="outline" className="gap-1.5 px-2 py-0.5 text-xs" title={f.description ?? undefined}>
                  {f.name}
                  <span className="font-mono text-[11px] text-muted-foreground">{f.code}</span>
                  <span className="text-[11px] text-muted-foreground">· {used} plan{used === 1 ? "" : "s"}</span>
                </Badge>
              );
            })
          )}
        </div>
      </CardShell>

      <PlanModal open={planModal.open} onOpenChange={(open) => setPlanModal((s) => ({ ...s, open }))} plan={planModal.plan} features={features} models={models} onSuccess={refresh} />
      <PriceModal open={priceFor !== null} onOpenChange={(open) => !open && setPriceFor(null)} plan={priceFor} onSuccess={refresh} />
      <FeatureModal open={featureOpen} onOpenChange={setFeatureOpen} onSuccess={refresh} />
    </div>
  );
}
