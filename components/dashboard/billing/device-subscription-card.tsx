"use client";

import * as React from "react";
import { CreditCard, Plus } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getBillingPlansAction, getDeviceCustomerViewAction, getDeviceSubscriptionAction } from "@/lib/actions/billing.actions";
import type { BillingPlan, DeviceCustomerView, SubscriptionRow } from "@/lib/types";
import { STATUS_BADGE, formatDate, formatRupees } from "./billing-format";
import { CreateSubscriptionModal, type SubscriptionDevice } from "./create-subscription-modal";
import { SubscriptionDetailDialog } from "./subscription-detail-dialog";

/** Subscription summary on the device page, with a button to create one when the device has none. */
export function DeviceSubscriptionCard({ device, canSubscribe }: { device: SubscriptionDevice; canSubscribe: boolean }) {
  const [sub, setSub] = React.useState<SubscriptionRow | null | undefined>(undefined);
  const [plans, setPlans] = React.useState<BillingPlan[]>([]);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [detailOpen, setDetailOpen] = React.useState(false);

  const [reloads, setReloads] = React.useState(0);
  const load = React.useCallback(() => setReloads((n) => n + 1), []);

  const [view, setView] = React.useState<DeviceCustomerView | null>(null);

  React.useEffect(() => {
    let alive = true;
    getDeviceSubscriptionAction(device.deviceId).then((res) => {
      if (alive) setSub(res.success ? (res.data ?? null) : null);
    });
    getDeviceCustomerViewAction(device.deviceId).then((res) => {
      if (alive) setView(res.success ? (res.data ?? null) : null);
    });
    return () => {
      alive = false;
    };
  }, [device.deviceId, reloads]);

  // "What the customer sees": same rule the app uses (tab, main button, badge)
  const TAB_LABEL: Record<DeviceCustomerView["tab"], string> = { ACTIVE: "Active", INACTIVE: "Inactive", CLAIM: "Claim" };
  const customerLine = view && (
    <p className="mt-2 border-t border-border/40 pt-2 text-[12px] text-muted-foreground">
      Customer app: <span className="font-medium text-foreground">{TAB_LABEL[view.tab]}</span> tab
      {view.primaryAction && <> · button &quot;{view.primaryAction.label}&quot;</>}
      {view.badge && <> · badge &quot;{view.badge.label}&quot;</>}
      {view.activated === false && view.canActivate === false && <> · activation waits for an active subscription</>}
    </p>
  );

  async function openCreate() {
    const res = await getBillingPlansAction();
    if (res.success && res.data) setPlans(res.data);
    setCreateOpen(true);
  }

  if (sub === undefined) return <p className="text-xs text-muted-foreground">Loading subscription...</p>;

  if (!sub) {
    return (
      <div>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <CreditCard className="size-3.5" />
            {canSubscribe ? "No subscription. This device gets no cloud upload until it has one." : "Assign this device to a customer before it can have a subscription."}
          </div>
          {canSubscribe && (
            <Button size="sm" className="h-8 gap-1.5 text-xs font-normal" onClick={openCreate}>
              <Plus className="h-3.5 w-3.5" />
              Create subscription
            </Button>
          )}
          <CreateSubscriptionModal open={createOpen} onOpenChange={setCreateOpen} plans={plans} preset={device} onSuccess={load} />
        </div>
        {customerLine}
      </div>
    );
  }

  const badge = STATUS_BADGE[sub.status];
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-foreground">{sub.planPrice.plan.name}</span>
            <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
              {badge.label}
            </Badge>
          </div>
          <span className="text-muted-foreground">
            {sub.cameraCount} cameras · {formatRupees(sub.cameraCount * sub.planPrice.grossPricePerCameraPaise)} a month (with GST) ·{" "}
            {sub.status === "CANCELLED" ? "service until" : "renews"} {formatDate(sub.currentPeriodEnd)}
          </span>
        </div>
        <Button size="sm" variant="outline" className="h-8 text-xs font-normal" onClick={() => setDetailOpen(true)}>
          Manage
        </Button>
        <SubscriptionDetailDialog subscriptionId={detailOpen ? sub.id : null} onOpenChange={setDetailOpen} onChanged={load} />
      </div>
      {customerLine}
    </div>
  );
}
