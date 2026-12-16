"use client";

import * as React from "react";
import { AlertCircle, Check, Copy, RefreshCw } from "@/components/icons";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SearchableSelect, type SearchableOption } from "@/components/ui/searchable-select";
import {
  createSubscriptionAction,
  getAccountBillingDetailsAction,
  getGstStatesAction,
  saveAccountBillingDetailsAction,
} from "@/lib/actions/billing.actions";
import { getDevicesAction } from "@/lib/actions/device.actions";
import { readModelSpecs } from "@/components/dashboard/devices/model-specs";
import type { BillingDetails, BillingPlan, Device, GstState } from "@/lib/types";
import { formatRupees } from "./billing-format";

/** The device a subscription is being created for. */
export interface SubscriptionDevice {
  deviceId: string;
  /** The customer account that owns the device. Billing details (name, state, GSTIN) belong to it. */
  accountId: string | null;
  modelCode: string;
  customerName: string | null;
  maxCameras: number | null;
}

const SELECT_CLASS =
  "h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

/** UPI AutoPay works only up to this much per charge (total including GST). Above it: card only. */
const UPI_LIMIT_PAISE = 1_500_000;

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
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        {open && <Form plans={plans} preset={preset ?? null} onOpenChange={onOpenChange} onSuccess={onSuccess} />}
      </DialogContent>
    </Dialog>
  );
}

function toSubscriptionDevice(d: Device): SubscriptionDevice {
  return {
    deviceId: d.device_id,
    accountId: d.businessAccountId,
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
  const [created, setCreated] = React.useState<{ link: string | null; total: number; warnings: string[] } | null>(null);
  const [copied, setCopied] = React.useState(false);

  // Billing details of the customer account: who we invoice, and the state (decides CGST+SGST or IGST)
  const [states, setStates] = React.useState<GstState[]>([]);
  const [billing, setBilling] = React.useState<BillingDetails | null | undefined>(undefined); // undefined = loading
  const [editBilling, setEditBilling] = React.useState(false);
  const [legalName, setLegalName] = React.useState<string | null>(null);
  const [stateCode, setStateCode] = React.useState("");
  const [gstin, setGstin] = React.useState("");

  React.useEffect(() => {
    let alive = true;
    getGstStatesAction().then((res) => {
      if (alive && res.success && res.data) setStates(res.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  const accountId = device?.accountId ?? null;
  React.useEffect(() => {
    if (!accountId) return;
    let alive = true;
    getAccountBillingDetailsAction(accountId).then((res) => {
      if (alive) setBilling(res.success ? (res.data ?? null) : null);
    });
    return () => {
      alive = false;
    };
  }, [accountId]);

  const showBillingForm = billing === null || editBilling;
  const nameValue = legalName ?? device?.customerName ?? "";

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

  const price = plan?.currentPrice ?? null;
  const subtotal = price && countOk ? price.pricePerCameraPaise * count : null;
  const total = price && countOk ? price.grossPricePerCameraPaise * count : null;
  const gstAmount = subtotal !== null && total !== null ? total - subtotal : null;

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

  function pickDevice(val: string, opt?: SearchableOption) {
    setDevice(known.current.get(val) ?? null);
    setDeviceOption(opt ?? null);
    setBilling(undefined);
    setEditBilling(false);
    setLegalName(null);
    setStateCode("");
    setGstin("");
  }

  function startEditBilling() {
    if (billing) {
      setLegalName(billing.legalName);
      setStateCode(billing.stateCode);
      setGstin(billing.gstin ?? "");
    }
    setEditBilling(true);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!device || !plan || !countOk || !accountId) return;
    setLoading(true);
    setError(null);

    // 1. billing details first (state is needed for tax)
    if (showBillingForm) {
      if (nameValue.trim().length < 2) {
        setLoading(false);
        return setError("Enter the name to put on invoices");
      }
      if (!stateCode) {
        setLoading(false);
        return setError("Choose the billing state");
      }
      const saved = await saveAccountBillingDetailsAction(accountId, { legalName: nameValue.trim(), stateCode, gstin: gstin.trim() || null });
      if (!saved.success || !saved.data) {
        setLoading(false);
        return setError(saved.error || "Could not save the billing details");
      }
      setBilling(saved.data);
      setEditBilling(false);
    }

    // 2. the subscription
    const res = await createSubscriptionAction({ deviceId: device.deviceId, planId: plan.id, cameraCount: count });
    setLoading(false);
    if (!res.success || !res.data) return setError(res.error || "Could not create the subscription");
    toast.success("Subscription created. Send the payment link to the customer.");
    setCreated({
      link: res.data.paymentLink,
      total: res.data.totalPaise ?? res.data.monthlyAmountPaise,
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
            The customer pays {formatRupees(created.total)} a month, including GST. The subscription starts when they approve the first payment.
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
          <p className="text-[12px] text-muted-foreground">The customer also sees this link in their app while the payment is pending. It stops working after 7 days.</p>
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
        <DialogDescription>One subscription per device. The customer pays for the full camera count every month, with GST added.</DialogDescription>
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
              onValueChange={pickDevice}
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
                {p.currentPrice!.gstRatePercent > 0 ? ` + ${p.currentPrice!.gstRatePercent}% GST` : " (no GST)"}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-medium">Cameras to pay for</label>
          <Input type="number" min={1} max={max ?? undefined} value={cameras} onChange={(e) => setCameras(e.target.value)} className="text-xs" required />
          <p className="text-[12px] text-muted-foreground">
            The customer can use up to this many cameras{max !== null ? `. This device model supports at most ${max}` : ""}. They are billed for the full number every month.
          </p>
        </div>

        {/* Billing details: needed for tax. State is required for every customer, B2C or B2B. */}
        {device && billing !== undefined && (
          <div className="flex flex-col gap-2.5 rounded-lg border border-border/60 p-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium">Billing details</span>
              {billing && !editBilling && (
                <button type="button" onClick={startEditBilling} className="text-[12px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                  Edit
                </button>
              )}
            </div>
            {showBillingForm ? (
              <>
                {billing === null && (
                  <p className="text-[12px] text-muted-foreground">
                    This customer has no billing details yet. The state is needed for GST. Add a GSTIN only if the customer is a registered business (B2B).
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium">Name on invoices</label>
                    <Input value={nameValue} onChange={(e) => setLegalName(e.target.value)} className="text-xs" />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <label className="text-xs font-medium">Billing state</label>
                    <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className={SELECT_CLASS}>
                      <option value="">Choose a state</option>
                      {states.map((s) => (
                        <option key={s.code} value={s.code}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-xs font-medium">GSTIN (optional, makes it a B2B sale)</label>
                  <Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} placeholder="e.g. 27AAPFU0939F1ZV" className="font-mono text-xs" maxLength={15} />
                </div>
              </>
            ) : (
              billing && (
                <div className="text-xs">
                  {billing.legalName}, {billing.stateName ?? billing.stateCode}{" "}
                  <span className="rounded border border-border/60 px-1 py-0 text-[11px] text-muted-foreground">{billing.customerType}</span>
                  {billing.gstin && <span className="ml-1 font-mono text-[12px] text-muted-foreground">{billing.gstin}</span>}
                </div>
              )
            )}
          </div>
        )}

        {subtotal !== null && total !== null && gstAmount !== null && price && (
          <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">{count} × {formatRupees(price.pricePerCameraPaise)}</span>
              <span>{formatRupees(subtotal)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">GST {price.gstRatePercent}%</span>
              <span>{formatRupees(gstAmount)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-border/50 pt-1 font-semibold">
              <span>Charged every month</span>
              <span>{formatRupees(total)}</span>
            </div>
            {total > UPI_LIMIT_PAISE && (
              <p className="mt-1.5 text-[12px] text-amber-700 dark:text-amber-400">
                Above {formatRupees(UPI_LIMIT_PAISE)}: UPI AutoPay is not available, the customer must pay by card (and may need to approve each month).
              </p>
            )}
          </div>
        )}

        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !device || !plan || !countOk || billing === undefined} className="gap-2">
            {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {loading ? "Creating..." : "Create subscription"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
