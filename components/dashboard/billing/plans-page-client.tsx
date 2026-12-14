"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Layers, Pencil, Plus, Tag, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/dashboard/list-page";
import { SURFACE } from "@/components/dashboard/detail-header";
import { StatTile } from "@/components/dashboard/stat-tile";
import { CardShell } from "@/components/dashboard/analytics/viz";
import { getBillingFeaturesAction, getBillingPlansAction } from "@/lib/actions/billing.actions";
import type { BillingFeature, BillingPlan, DeviceModel, SubscriptionRow } from "@/lib/types";
import { BillingNav } from "./billing-nav";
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
      <BillingNav />
      <PageHeader
        title="Plans & prices"
        subtitle="What customers can buy. Prices are per camera per month, GST is added on top. A new price applies to new subscriptions only; the subscriptions already running keep the price they started with."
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

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Plans offered" value={String(offered)} note={`${plans.length} in total`} />
        <StatTile label="Live subscriptions" value={String(live)} info="Subscriptions that are active or in the payment-retry period, across all plans." />
        <StatTile label="Monthly revenue" value={formatRupees(stats.mrrPaise)} note="before GST" info="What active subscriptions bring in each month, before GST." />
        <StatTile label="Cameras paid for" value={String(stats.activeCameras)} />
      </div>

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
              <section key={plan.id} className={`${SURFACE} flex flex-col gap-4 p-4`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="truncate text-sm font-semibold text-foreground">{plan.name}</h2>
                    {plan.description && <p className="mt-0.5 text-xs text-muted-foreground">{plan.description}</p>}
                  </div>
                  <Badge variant={plan.isActive ? "success" : "secondary"} className="shrink-0 px-1.5 py-0 text-[10px]">
                    {plan.isActive ? "Offered" : "Not offered"}
                  </Badge>
                </div>

                <div className="rounded-md border border-border/50 bg-muted/20 p-3">
                  {plan.currentPrice ? (
                    <>
                      <p className="flex items-baseline gap-1">
                        <span className="text-2xl font-semibold tracking-tight text-foreground">{formatRupees(plan.currentPrice.pricePerCameraPaise)}</span>
                        <span className="text-xs text-muted-foreground">per camera, per month</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {plan.currentPrice.gstRatePercent > 0 ? `+ ${plan.currentPrice.gstRatePercent}% GST = ${formatRupees(plan.currentPrice.grossPricePerCameraPaise)} charged` : "no GST (an old price: set a new one)"}
                      </p>
                    </>
                  ) : (
                    <>
                      <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                        No price yet
                      </Badge>
                      <p className="mt-1 text-[11px] text-muted-foreground">Customers cannot subscribe until you set one.</p>
                    </>
                  )}
                </div>

                {older.length > 0 && (
                  <div className="rounded-md border border-border/50 p-2.5 text-[11px]">
                    <p className="mb-1.5 font-medium text-foreground">
                      {olderCount} subscription{olderCount === 1 ? " is" : "s are"} still on an older price
                    </p>
                    <ul className="space-y-1 text-muted-foreground">
                      {older.map((v) => (
                        <li key={v.id} className="flex justify-between gap-2">
                          <span>
                            {formatRupees(v.price.pricePerCameraPaise)} per camera{v.price.gstRatePercent > 0 ? ` + ${v.price.gstRatePercent}% GST` : ", no GST"}
                          </span>
                          <span className="shrink-0 tabular-nums">
                            {v.subscriptions} · {v.cameras} cam
                          </span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1.5 text-muted-foreground/80">They keep their price until they are cancelled and started again.</p>
                  </div>
                )}

                <div className="space-y-2 text-xs">
                  <div>
                    <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Detects</p>
                    <div className="flex flex-wrap gap-1">
                      {plan.features.length === 0 ? <span className="text-muted-foreground/60">No features set</span> : plan.features.map((f) => (
                        <Badge key={f.id} variant="outline" className="px-1.5 py-0 text-[10px]">
                          {f.name}
                        </Badge>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p className="mb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Works on</p>
                    <p className="text-muted-foreground">{plan.deviceModels.map((m) => m.name).join(", ") || "No device models set"}</p>
                  </div>
                </div>

                <div className="grid grid-cols-3 divide-x divide-border/40 rounded-md border border-border/50 text-center">
                  <div className="p-2">
                    <p className="text-sm font-semibold tabular-nums text-foreground">{plan.liveSubscriptions}</p>
                    <p className="text-[10px] text-muted-foreground">live subscriptions</p>
                  </div>
                  <div className="p-2">
                    <p className="text-sm font-semibold tabular-nums text-foreground">{s?.cameras ?? 0}</p>
                    <p className="text-[10px] text-muted-foreground">cameras</p>
                  </div>
                  <div className="p-2">
                    <p className="text-sm font-semibold tabular-nums text-foreground">{formatRupees(s?.mrrPaise ?? 0)}</p>
                    <p className="text-[10px] text-muted-foreground">a month</p>
                  </div>
                </div>

                <div className="mt-auto flex items-center justify-between gap-1.5">
                  <Link href={`/dashboard/subscriptions?q=${encodeURIComponent(plan.name)}`} className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground">
                    See its subscriptions
                    <ArrowRight className="size-3" />
                  </Link>
                  <div className="flex gap-1.5">
                  <Button size="sm" variant={plan.currentPrice ? "outline" : "default"} className="h-7 gap-1 px-2 text-[11px] font-normal" onClick={() => setPriceFor(plan)}>
                    <Tag className="h-3 w-3" />
                    {plan.currentPrice ? "New price" : "Set price"}
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-[11px] font-normal" onClick={() => setPlanModal({ open: true, plan })}>
                    <Pencil className="h-3 w-3" />
                    Edit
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
                  <span className="font-mono text-[10px] text-muted-foreground">{f.code}</span>
                  <span className="text-[10px] text-muted-foreground">· {used} plan{used === 1 ? "" : "s"}</span>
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
