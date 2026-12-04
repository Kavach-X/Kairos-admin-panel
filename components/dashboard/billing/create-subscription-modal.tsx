"use client";

import * as React from "react";
import { AlertCircle, Check, Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect, type SearchableOption } from "@/components/ui/searchable-select";
import { createSubscriptionAction } from "@/lib/actions/billing.actions";
import { getDevicesAction } from "@/lib/actions/device.actions";
import { readModelSpecs } from "@/components/dashboard/devices/model-specs";
import type { BillingPlan, Device } from "@/lib/types";
import { formatRupees } from "./billing-format";

/** The device a subscription is being created for. */
export interface SubscriptionDevice {
  deviceId: string;
  modelCode: string;
  customerName: string | null;
  maxCameras: number | null;
}

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

export function CreateSubscriptionModal({
  open,
  onOpenChange,
  plans,
  preset,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plans: BillingPlan[];
  /** Fixed device (from the device page). Without it the admin searches for one. */
  preset?: SubscriptionDevice | null;
  onSuccess?: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {open && <Form plans={plans} preset={preset ?? null} onOpenChange={onOpenChange} onSuccess={onSuccess} />}
      </DialogContent>
    </Dialog>
  );
}

function toSubscriptionDevice(d: Device): SubscriptionDevice {
  return {
    deviceId: d.device_id,
    modelCode: d.modelCode,
    customerName: d.ownerBusinessAccount?.name ?? null,
    maxCameras: readModelSpecs(d.model?.specs).maxCameras,
  };
}

function Form({
  plans,
  preset,
  onOpenChange,
  onSuccess,
}: {
  plans: BillingPlan[];
  preset: SubscriptionDevice | null;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}) {
  const [device, setDevice] = React.useState<SubscriptionDevice | null>(preset);
  const [deviceOption, setDeviceOption] = React.useState<SearchableOption | null>(null);
  const known = React.useRef(new Map<string, SubscriptionDevice>());
  const [planId, setPlanId] = React.useState("");
  const [cameras, setCameras] = React.useState("1");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [created, setCreated] = React.useState<{ link: string | null; monthly: number; warnings: string[] } | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Only plans that are offered, have a price, and support this device's model
  const eligible = React.useMemo(
    () => plans.filter((p) => p.isActive && p.currentPrice && device && p.deviceModels.some((m) => m.code === device.modelCode)),
    [plans, device]
  );
  // The chosen plan, or the first eligible one until the admin picks another
  const plan = eligible.find((p) => p.id === planId) ?? eligible[0] ?? null;
  const count = Number(cameras);
  const max = device?.maxCameras ?? null;
  const countOk = Number.isInteger(count) && count >= 1 && (max === null || count <= max);
  const monthly = plan?.currentPrice && countOk ? plan.currentPrice.pricePerCameraPaise * count : null;

  async function searchDevices(query: string): Promise<SearchableOption[]> {
    const res = await getDevicesAction({ search: query, limit: 20 });
    const items = res.success && res.data ? res.data.items : [];
    return items
      .filter((d) => d.businessAccountId && (d.inventory_status === "ASSIGNED" || d.inventory_status === "INSTALLED"))
      .map((d) => {
        known.current.set(d.device_id, toSubscriptionDevice(d));
        return { value: d.device_id, label: d.device_id, subLabel: `${d.ownerBusinessAccount?.name ?? "Customer"} · ${d.modelCode}` };
      });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!device || !plan || !countOk) return;
    setLoading(true);
    setError(null);
    const res = await createSubscriptionAction({ deviceId: device.deviceId, planId: plan.id, cameraCount: count });
    setLoading(false);
    if (!res.success || !res.data) return setError(res.error || "Could not create the subscription");
    toast.success("Subscription created. Send the payment link to the customer.");
    setCreated({
      link: res.data.paymentLink,
      monthly: res.data.monthlyAmountPaise,
      warnings: (res.warnings ?? []).map((w) => (typeof w === "string" ? w : w.message)),
    });
    onSuccess?.();
  }

  async function copy(link: string) {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  if (created) {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Subscription created</DialogTitle>
          <DialogDescription>
            The customer pays {formatRupees(created.monthly)} a month (without GST). The subscription starts when they approve the first payment.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 py-1">
          {created.warnings.map((w) => (
            <div key={w} className="flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 p-2.5 text-xs text-amber-700 dark:text-amber-400">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{w}</span>
            </div>
          ))}
          {created.link ? (
            <div className="flex items-center gap-2 rounded-md border border-border/60 bg-muted/30 p-2">
              <code className="min-w-0 flex-1 truncate text-xs">{created.link}</code>
              <Button size="sm" variant="outline" className="h-7 gap-1.5 text-xs font-normal" onClick={() => copy(created.link!)}>
                {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy link"}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No payment link was returned. Open the subscription and press Sync.</p>
          )}
          <p className="text-[11px] text-muted-foreground">The customer also sees this link in their app while the payment is pending. It stops working after 7 days.</p>
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>Done</Button>
        </DialogFooter>
      </>
    );
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>New subscription</DialogTitle>
        <DialogDescription>One subscription per device. The customer pays for the full camera count every month.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-3.5 py-1">
        {error && (
          <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium">Device</label>
          {preset ? (
            <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs">
              <span className="font-mono">{preset.deviceId}</span>
              {preset.customerName && <span className="text-muted-foreground"> · {preset.customerName}</span>}
            </div>
          ) : (
            <SearchableSelect
              value={device?.deviceId ?? ""}
              selectedOption={deviceOption}
              onValueChange={(val, opt) => {
                setDevice(known.current.get(val) ?? null);
                setDeviceOption(opt ?? null);
              }}
              onSearch={searchDevices}
              placeholder="Search an assigned device..."
              searchPlaceholder="Device id or customer name"
              searchPromptText="Type a device id or customer name..."
              noResultsText="No assigned device found"
            />
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium">Plan</label>
          <select value={plan?.id ?? ""} onChange={(e) => setPlanId(e.target.value)} disabled={!device || eligible.length === 0} className={SELECT_CLASS}>
            {eligible.length === 0 && <option value="">{device ? "No priced plan supports this model" : "Pick a device first"}</option>}
            {eligible.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} · {formatRupees(p.currentPrice!.pricePerCameraPaise)} per camera
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium">Cameras to pay for</label>
          <Input type="number" min={1} max={max ?? undefined} value={cameras} onChange={(e) => setCameras(e.target.value)} className="text-xs" required />
          <p className="text-[11px] text-muted-foreground">
            The customer can use up to this many cameras{max !== null ? `. This device model supports at most ${max}` : ""}. They are billed for the full number every month.
          </p>
        </div>

        {monthly !== null && (
          <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs">
            Monthly bill: <span className="font-semibold">{formatRupees(monthly)}</span> <span className="text-muted-foreground">(without GST)</span>
          </div>
        )}

        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !device || !plan || !countOk} className="gap-2">
            {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {loading ? "Creating..." : "Create subscription"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
