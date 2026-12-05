"use client";

import * as React from "react";
import { Layers, Pencil, Plus, Tag } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyTableRow, PageHeader } from "@/components/dashboard/list-page";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { getBillingFeaturesAction, getBillingPlansAction } from "@/lib/actions/billing.actions";
import type { BillingFeature, BillingPlan, DeviceModel } from "@/lib/types";
import { describePrice, formatRupees } from "./billing-format";
import { FeatureModal, PlanModal, PriceModal } from "./plan-modals";

export function PlansPageClient({
  initialPlans,
  initialFeatures,
  models,
}: {
  initialPlans: BillingPlan[];
  initialFeatures: BillingFeature[];
  models: DeviceModel[];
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

  const noPrice = plans.filter((p) => p.isActive && !p.currentPrice).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader
        title="Plans"
        subtitle={`${plans.length} ${plans.length === 1 ? "plan" : "plans"}${noPrice ? ` · ${noPrice} without a price` : ""} · base price per camera per month, GST is added on top`}
        actions={
          <Button size="sm" onClick={() => setPlanModal({ open: true, plan: null })} className="h-8 gap-1.5 text-xs font-normal">
            <Plus className="h-3.5 w-3.5" />
            Add plan
          </Button>
        }
      />

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Plan</th>
                <th className={TH}>Features</th>
                <th className={TH}>Device models</th>
                <th className={`${TH} text-right`}>Price per camera (base)</th>
                <th className={`${TH} text-right`}>Live subscriptions</th>
                <th className={TH}>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {plans.length === 0 ? (
                <EmptyTableRow colSpan={6} icon={Layers} title="No plans yet" hint="Add a plan, then give it a price." />
              ) : (
                plans.map((plan) => (
                  <tr key={plan.id} className="align-top hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        {plan.name}
                        {!plan.isActive && (
                          <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">
                            Not offered
                          </Badge>
                        )}
                      </div>
                      {plan.description && <div className="mt-0.5 text-muted-foreground">{plan.description}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {plan.features.length === 0 ? (
                          <span className="text-muted-foreground/60">—</span>
                        ) : (
                          plan.features.map((f) => (
                            <Badge key={f.id} variant="outline" className="px-1.5 py-0 text-[10px]">
                              {f.name}
                            </Badge>
                          ))
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{plan.deviceModels.map((m) => m.name).join(", ") || "—"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {plan.currentPrice ? (
                        <div className="flex flex-col items-end">
                          <span>{formatRupees(plan.currentPrice.pricePerCameraPaise)}</span>
                          <span className="text-[10px] text-muted-foreground" title={describePrice(plan.currentPrice)}>
                            {plan.currentPrice.gstRatePercent > 0 ? `+ ${plan.currentPrice.gstRatePercent}% GST = ${formatRupees(plan.currentPrice.grossPricePerCameraPaise)}` : "no GST (old price)"}
                          </span>
                        </div>
                      ) : (
                        <Badge variant="warning" className="px-1.5 py-0 text-[10px]">
                          No price yet
                        </Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{plan.liveSubscriptions}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button size="sm" variant="outline" className="h-7 gap-1 px-2 text-[11px] font-normal" onClick={() => setPriceFor(plan)}>
                          <Tag className="h-3 w-3" />
                          {plan.currentPrice ? "New price" : "Set price"}
                        </Button>
                        <Button size="sm" variant="ghost" className="h-7 gap-1 px-2 text-[11px] font-normal" onClick={() => setPlanModal({ open: true, plan })}>
                          <Pencil className="h-3 w-3" />
                          Edit
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className={`${SURFACE} flex flex-col gap-3 p-4`}>
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Features</h2>
            <p className="text-xs text-muted-foreground">What a plan can include. Stored for now, not checked on upload yet.</p>
          </div>
          <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-normal" onClick={() => setFeatureOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Add feature
          </Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {features.length === 0 ? (
            <span className="text-xs text-muted-foreground">No features yet.</span>
          ) : (
            features.map((f) => (
              <Badge key={f.id} variant="outline" className="gap-1.5 px-2 py-0.5 text-xs" title={f.description ?? undefined}>
                {f.name}
                <span className="font-mono text-[10px] text-muted-foreground">{f.code}</span>
              </Badge>
            ))
          )}
        </div>
      </div>

      <PlanModal
        open={planModal.open}
        onOpenChange={(open) => setPlanModal((s) => ({ ...s, open }))}
        plan={planModal.plan}
        features={features}
        models={models}
        onSuccess={refresh}
      />
      <PriceModal open={priceFor !== null} onOpenChange={(open) => !open && setPriceFor(null)} plan={priceFor} onSuccess={refresh} />
      <FeatureModal open={featureOpen} onOpenChange={setFeatureOpen} onSuccess={refresh} />
    </div>
  );
}
