"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, Check, Copy, RefreshCw } from "@/components/icons";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import {
  cancelSubscriptionAction,
  changeSubscriptionCamerasAction,
  getSubscriptionAction,
  syncSubscriptionAction,
  undoSubscriptionCameraChangeAction,
} from "@/lib/actions/billing.actions";
import type { BillingPlan, CameraChangeResult, SubscriptionDetail } from "@/lib/types";
import { EVENT_LABEL, STATUS_BADGE, formatDate, formatDateTime, formatRupees } from "./billing-format";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-border/30 py-1.5 text-xs last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right text-foreground">{children}</span>
    </div>
  );
}

export function SubscriptionDetailDialog({
  subscriptionId,
  onOpenChange,
  onChanged,
  plans,
}: {
  subscriptionId: string | null;
  onOpenChange: (open: boolean) => void;
  onChanged: () => void;
  /** When given, the dialog says whether the plan has a newer price than this subscription's. */
  plans?: BillingPlan[];
}) {
  return (
    <Dialog open={subscriptionId !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        {subscriptionId && <Detail key={subscriptionId} id={subscriptionId} onChanged={onChanged} plans={plans} />}
      </DialogContent>
    </Dialog>
  );
}

function Detail({ id, onChanged, plans }: { id: string; onChanged: () => void; plans?: BillingPlan[] }) {
  const [sub, setSub] = React.useState<SubscriptionDetail | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [cameras, setCameras] = React.useState("");
  const [change, setChange] = React.useState<CameraChangeResult | null>(null);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [reason, setReason] = React.useState("");
  const [copied, setCopied] = React.useState(false);

  const [reloads, setReloads] = React.useState(0);

  React.useEffect(() => {
    let alive = true;
    getSubscriptionAction(id).then((res) => {
      if (!alive) return;
      if (res.success && res.data) {
        const loaded = res.data;
        setSub(loaded);
        setCameras((c) => c || String(loaded.cameraCount));
        setError(null);
      } else {
        setError(res.error || "Could not load the subscription");
      }
    });
    return () => {
      alive = false;
    };
  }, [id, reloads]);

  async function run<T>(fn: () => Promise<{ success: boolean; error?: string; data?: T }>, ok: (data: T) => void) {
    setBusy(true);
    const res = await fn();
    setBusy(false);
    if (!res.success) {
      toast.error(res.error || "Something went wrong");
      return;
    }
    ok(res.data as T);
    setReloads((n) => n + 1);
    onChanged();
  }

  if (error) {
    return (
      <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
        <AlertCircle className="h-4 w-4" />
        {error}
      </div>
    );
  }
  if (!sub) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Subscription</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-2 py-6 text-xs text-muted-foreground">
          <RefreshCw className="h-3.5 w-3.5 animate-spin" /> Loading...
        </div>
      </>
    );
  }

  const badge = STATUS_BADGE[sub.status];
  const subtotal = sub.cameraCount * sub.planPrice.pricePerCameraPaise;
  const monthly = sub.cameraCount * sub.planPrice.grossPricePerCameraPaise;
  const gstTotal = monthly - subtotal;
  const planNow = plans?.find((p) => p.id === sub.planPrice.plan.id)?.currentPrice ?? null;
  const newerPrice = sub.status !== "CANCELLED" && planNow && planNow.id !== sub.planPriceId ? planNow : null;
  const isReplacement = sub.replacesSubscriptionId !== null && sub.status === "PENDING";
  const canChange = sub.status === "ACTIVE" && !sub.cancelAtCycleEnd;
  const newCount = Number(cameras);
  const canCancel = sub.status !== "CANCELLED";

  async function copy(link: string) {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <>
      <DialogHeader>
        <div className="flex items-center gap-2">
          <DialogTitle className="font-mono text-base">{sub.deviceId}</DialogTitle>
          <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
            {badge.label}
          </Badge>
          {isReplacement && (
            <Badge variant="info" className="px-1.5 py-0 text-[11px]">
              Camera change waiting
            </Badge>
          )}
        </div>
        <DialogDescription>
          <Link href={`/dashboard/customers/${sub.businessAccountId}`} className="hover:underline">
            {sub.businessAccount.name}
          </Link>{" "}
          · {sub.planPrice.plan.name}
        </DialogDescription>
      </DialogHeader>

      <div className="flex flex-col gap-4">
        <div className="rounded-lg border border-border/60 px-3">
          <Row label="Cameras paid for">{sub.cameraCount}</Row>
          <Row label="Price per camera (base)">
            {formatRupees(sub.planPrice.pricePerCameraPaise)}
            {newerPrice && (
              <span className="mt-0.5 block text-[12px] text-muted-foreground">
                Older price. The plan now costs {formatRupees(newerPrice.pricePerCameraPaise)} per camera for new subscriptions. This one keeps its own.
              </span>
            )}
          </Row>
          <Row label="Subtotal">{formatRupees(subtotal)}</Row>
          <Row label={sub.planPrice.gstRatePercent > 0 ? `GST ${sub.planPrice.gstRatePercent}%` : "GST"}>
            {sub.planPrice.gstRatePercent > 0 ? formatRupees(gstTotal) : "none (price created before GST was added)"}
          </Row>
          <Row label="Monthly bill (charged)">
            <span className="font-semibold">{formatRupees(monthly)}</span>
          </Row>
          <Row label="Billed to">
            {sub.billingSnapshot ? (
              <span>
                {sub.billingSnapshot.legalName}, {sub.billingSnapshot.stateName ?? sub.billingSnapshot.stateCode}{" "}
                <Badge variant={sub.billingSnapshot.customerType === "B2B" ? "info" : "secondary"} className="ml-1 px-1.5 py-0 text-[11px]">
                  {sub.billingSnapshot.customerType}
                </Badge>
                {sub.billingSnapshot.gstin && <span className="ml-1 font-mono text-[12px] text-muted-foreground">{sub.billingSnapshot.gstin}</span>}
              </span>
            ) : (
              <span className="text-muted-foreground">not recorded (created before billing details)</span>
            )}
          </Row>
          <Row label={sub.status === "CANCELLED" ? "Service until" : "Renews on"}>{formatDate(sub.currentPeriodEnd)}</Row>
          {isReplacement && <Row label="Starts on">{formatDate(sub.startAt)}</Row>}
          <Row label="Started">{formatDate(sub.startedAt)}</Row>
          {sub.cancelAtCycleEnd && sub.status !== "CANCELLED" && <Row label="Ends">At the end of this billing cycle</Row>}
          {sub.scheduledChange && (
            <Row label="Camera change from next cycle">
              {sub.scheduledChange.quantity ?? "?"} cameras on {formatDate(sub.scheduledChange.at)}
            </Row>
          )}
          <Row label="Razorpay">
            <span className="font-mono text-[12px]">{sub.razorpaySubscriptionId ?? "—"}</span>
          </Row>
        </div>

        {sub.status === "GRACE" && (
          <p className="rounded-md border border-amber-500/25 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
            The last payment failed. Razorpay retries for about 3 days. Service continues meanwhile. After that the subscription is suspended.
          </p>
        )}
        {sub.status === "SUSPENDED" && (
          <p className="rounded-md border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
            Payment failed and Razorpay stopped retrying. The customer must pay to restart.
          </p>
        )}

        {canChange && (
          <div className="flex flex-col gap-2 rounded-lg border border-border/60 p-3">
            <div className="text-xs font-medium">Change cameras paid for (from the next cycle)</div>
            <div className="flex items-center gap-2">
              <Input type="number" min={1} value={cameras} onChange={(e) => setCameras(e.target.value)} className="h-8 w-24 text-xs" />
              <Button
                size="sm"
                className="h-8 text-xs font-normal"
                disabled={busy || !Number.isInteger(newCount) || newCount < 1 || newCount === sub.cameraCount}
                onClick={() =>
                  run(
                    () => changeSubscriptionCamerasAction(sub.id, newCount),
                    (data) => {
                      setChange(data);
                      toast.success(data.mode === "EDIT" ? "Change scheduled for the next cycle" : "Waiting for the customer to approve the new payment");
                    }
                  )
                }
              >
                Change
              </Button>
              {(sub.scheduledChange || isReplacement) && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 text-xs font-normal"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => undoSubscriptionCameraChangeAction(sub.id),
                      () => {
                        setChange(null);
                        toast.success("Change withdrawn");
                      }
                    )
                  }
                >
                  Undo scheduled change
                </Button>
              )}
            </div>
            <p className="text-[12px] text-muted-foreground">
              Card: Razorpay changes it at the next cycle. UPI or e-mandate: the customer approves a new payment first, and the old subscription ends only after that.
            </p>
            {change && (
              <div className="flex flex-col gap-2 rounded-md bg-muted/40 p-2.5 text-xs">
                <span>
                  {change.from} → {change.to} cameras, from {formatDate(change.effectiveAt)} ({change.mode === "EDIT" ? "card, automatic" : "customer must approve"}).
                </span>
                {change.message && <span className="text-muted-foreground">{change.message}</span>}
                {change.paymentLink && (
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate">{change.paymentLink}</code>
                    <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs font-normal" onClick={() => copy(change.paymentLink!)}>
                      {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copied ? "Copied" : "Copy link"}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {sub.razorpaySubscriptionId && (
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-xs font-normal"
              disabled={busy}
              onClick={() =>
                run(
                  () => syncSubscriptionAction(sub.id),
                  () => toast.success("Synced with Razorpay")
                )
              }
            >
              <RefreshCw className={`h-3.5 w-3.5 ${busy ? "animate-spin" : ""}`} />
              Sync with Razorpay
            </Button>
          )}
          {canCancel && (
            <Button size="sm" variant="outline" className="h-8 text-xs font-normal text-destructive hover:text-destructive" disabled={busy} onClick={() => setCancelOpen(true)}>
              Cancel subscription
            </Button>
          )}
        </div>

        <div>
          <div className="mb-1.5 text-xs font-medium">History</div>
          <div className="overflow-hidden rounded-lg border border-border/60">
            {sub.events.length === 0 ? (
              <div className="p-3 text-xs text-muted-foreground">No history yet.</div>
            ) : (
              <ul className="divide-y divide-border/40">
                {sub.events.map((ev) => (
                  <li key={ev.id} className="flex items-baseline justify-between gap-3 px-3 py-2 text-xs">
                    <div>
                      <span className="font-medium">{EVENT_LABEL[ev.type] ?? ev.type}</span>
                      {ev.fromStatus && ev.toStatus && (
                        <span className="text-muted-foreground">
                          {" "}
                          · {STATUS_BADGE[ev.fromStatus].label} → {STATUS_BADGE[ev.toStatus].label}
                        </span>
                      )}
                      {ev.reason && <span className="text-muted-foreground"> · {ev.reason}</span>}
                    </div>
                    <span className="shrink-0 text-[12px] text-muted-foreground">{formatDateTime(ev.createdAt)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        title="Cancel this subscription?"
        variant="destructive"
        confirmText="Cancel subscription"
        cancelText="Keep it"
        loading={busy}
        description={
          <div className="flex flex-col gap-2">
            <p>
              {sub.status === "ACTIVE" || sub.status === "GRACE"
                ? `It ends at the end of the billing cycle (${formatDate(sub.currentPeriodEnd)}). The customer keeps service until then.`
                : "It is cancelled now."}
            </p>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" className="text-xs" />
          </div>
        }
        onConfirm={async () => {
          if (reason.trim().length < 3) {
            toast.error("Write a short reason");
            return;
          }
          await run(
            () => cancelSubscriptionAction(sub.id, reason.trim()),
            (data) => {
              toast.success(data.mode === "CYCLE_END" ? "Will end at the end of the billing cycle" : "Cancelled");
              setCancelOpen(false);
              setReason("");
            }
          );
        }}
      />
    </>
  );
}
