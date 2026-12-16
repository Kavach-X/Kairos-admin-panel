"use client";

import * as React from "react";
import { AlertCircle, RefreshCw } from "@/components/icons";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  createBillingFeatureAction,
  createBillingPlanAction,
  createPlanPriceAction,
  updateBillingPlanAction,
} from "@/lib/actions/billing.actions";
import type { BillingFeature, BillingPlan, DeviceModel } from "@/lib/types";
import { describePrice, formatRupees, gstOn } from "./billing-format";

function Field({ label, hint, children }: { label: React.ReactNode; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium text-foreground">{label}</label>
      {children}
      {hint && <p className="text-[12px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

function CheckList({
  items,
  selected,
  onToggle,
  empty,
}: {
  items: Array<{ code: string; label: string }>;
  selected: Set<string>;
  onToggle: (code: string) => void;
  empty: string;
}) {
  if (items.length === 0) return <p className="text-xs text-muted-foreground">{empty}</p>;
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((it) => {
        const on = selected.has(it.code);
        return (
          <label
            key={it.code}
            className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
              on ? "border-primary/50 bg-primary/10 text-foreground" : "border-border/60 text-muted-foreground hover:bg-muted/40"
            }`}
          >
            <input type="checkbox" checked={on} onChange={() => onToggle(it.code)} className="size-3.5 accent-current" />
            {it.label}
          </label>
        );
      })}
    </div>
  );
}

const toggle = (set: Set<string>, code: string) => {
  const next = new Set(set);
  if (next.has(code)) next.delete(code);
  else next.add(code);
  return next;
};

// ─── Add / edit plan ─────────────────────────────────────────

export function PlanModal({
  open,
  onOpenChange,
  plan,
  features,
  models,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: BillingPlan | null;
  features: BillingFeature[];
  models: DeviceModel[];
  onSuccess: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {open && <PlanForm plan={plan} features={features} models={models} onOpenChange={onOpenChange} onSuccess={onSuccess} />}
      </DialogContent>
    </Dialog>
  );
}

function PlanForm({
  plan,
  features,
  models,
  onOpenChange,
  onSuccess,
}: {
  plan: BillingPlan | null;
  features: BillingFeature[];
  models: DeviceModel[];
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}) {
  const editing = plan !== null;
  const [name, setName] = React.useState(plan?.name ?? "");
  const [description, setDescription] = React.useState(plan?.description ?? "");
  const [note, setNote] = React.useState(plan?.note ?? "");
  const [isActive, setIsActive] = React.useState(plan?.isActive ?? true);
  const [featureCodes, setFeatureCodes] = React.useState(() => new Set(plan?.features.map((f) => f.code) ?? []));
  const [modelCodes, setModelCodes] = React.useState(() => new Set(plan?.deviceModels.map((m) => m.code) ?? []));
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2) return setError("Give the plan a name");
    if (modelCodes.size === 0) return setError("Pick at least one device model this plan supports");
    setLoading(true);
    setError(null);

    const res = editing
      ? await updateBillingPlanAction(plan.id, {
          name: name.trim(),
          description: description.trim() || null,
          note: note.trim() || null,
          isActive,
          featureCodes: [...featureCodes],
          deviceModelCodes: [...modelCodes],
        })
      : await createBillingPlanAction({
          name: name.trim(),
          description: description.trim() || undefined,
          note: note.trim() || undefined,
          featureCodes: [...featureCodes],
          deviceModelCodes: [...modelCodes],
        });

    setLoading(false);
    if (!res.success) return setError(res.error || "Could not save the plan");
    for (const w of res.warnings ?? []) toast.warning(typeof w === "string" ? w : w.message);
    toast.success(editing ? "Plan updated" : "Plan created. Add a price to start selling it.");
    onSuccess();
    onOpenChange(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{editing ? `Edit ${plan.name}` : "Add plan"}</DialogTitle>
        <DialogDescription>
          A plan is a package: the features it includes and the device models it supports. The price is added separately.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-3.5 py-1">
        <ErrorBox message={error} />
        <Field label={<>Plan name <span className="text-destructive">*</span></>}>
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Standard" className="text-xs" required />
        </Field>
        <Field label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" className="text-xs" />
        </Field>
        <Field label="Features included" hint="Stored for now. They are not checked on upload yet.">
          <CheckList
            items={features.map((f) => ({ code: f.code, label: f.name }))}
            selected={featureCodes}
            onToggle={(c) => setFeatureCodes((s) => toggle(s, c))}
            empty="No features yet. Add one from the Features card first."
          />
        </Field>
        <Field label={<>Supported device models <span className="text-destructive">*</span></>} hint="A customer can only buy this plan for these models.">
          <CheckList
            items={models.map((m) => ({ code: m.code, label: m.name }))}
            selected={modelCodes}
            onToggle={(c) => setModelCodes((s) => toggle(s, c))}
            empty="No device models found."
          />
        </Field>
        <Field label="Internal note">
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Only admins see this" className="text-xs" />
        </Field>
        {editing && (
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} className="size-3.5" />
            Offered to new customers
            <span className="text-muted-foreground">(turning this off never stops existing subscriptions)</span>
          </label>
        )}
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading} className="gap-2">
            {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {loading ? "Saving..." : editing ? "Save changes" : "Add plan"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

// ─── New price ───────────────────────────────────────────────

export function PriceModal({
  open,
  onOpenChange,
  plan,
  onSuccess,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: BillingPlan | null;
  onSuccess: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        {open && plan && <PriceForm plan={plan} onOpenChange={onOpenChange} onSuccess={onSuccess} />}
      </DialogContent>
    </Dialog>
  );
}

const GST_RATES = [18, 12, 5, 28, 0];

function PriceForm({ plan, onOpenChange, onSuccess }: { plan: BillingPlan; onOpenChange: (open: boolean) => void; onSuccess: () => void }) {
  const [rupees, setRupees] = React.useState("");
  const [rate, setRate] = React.useState(18);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const base = Math.round(Number(rupees) * 100);
  const valid = Number.isFinite(base) && base >= 100;
  const gst = valid ? gstOn(base, rate) : 0;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return setError("Enter a price of at least ₹1 per camera per month");
    setLoading(true);
    setError(null);
    const res = await createPlanPriceAction(plan.id, base, rate);
    setLoading(false);
    if (!res.success) return setError(res.error || "Could not create the price");
    toast.success(`New price ${formatRupees(base)} + ${rate}% GST is live for new subscriptions`);
    onSuccess();
    onOpenChange(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>New price for {plan.name}</DialogTitle>
        <DialogDescription>
          {plan.currentPrice ? `Current price: ${describePrice(plan.currentPrice)} per camera per month. ` : ""}
          Customers who already subscribed keep their old price. Only new subscriptions use the new one.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-3.5 py-1">
        <ErrorBox message={error} />
        <div className="grid grid-cols-[1fr_8rem] gap-3">
          <Field label="Base price per camera per month (₹, without GST)" hint="This is the price shown to customers everywhere.">
            <Input
              type="number"
              min={1}
              step="0.01"
              value={rupees}
              onChange={(e) => setRupees(e.target.value)}
              placeholder="e.g. 1000"
              className="text-xs"
              autoFocus
              required
            />
          </Field>
          <Field label="GST on top">
            <select
              value={rate}
              onChange={(e) => setRate(Number(e.target.value))}
              className="h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
            >
              {GST_RATES.map((r) => (
                <option key={r} value={r}>
                  {r}%
                </option>
              ))}
            </select>
          </Field>
        </div>
        {valid && (
          <div className="rounded-md border border-border/60 bg-muted/30 px-3 py-2 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Base price</span>
              <span>{formatRupees(base)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">GST {rate}%</span>
              <span>{formatRupees(gst)}</span>
            </div>
            <div className="mt-1 flex justify-between border-t border-border/50 pt-1 font-semibold">
              <span>Razorpay charges per camera</span>
              <span>{formatRupees(base + gst)}</span>
            </div>
          </div>
        )}
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !valid} className="gap-2">
            {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {loading ? "Creating..." : "Create price"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}

// ─── Add feature ─────────────────────────────────────────────

export function FeatureModal({ open, onOpenChange, onSuccess }: { open: boolean; onOpenChange: (open: boolean) => void; onSuccess: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">{open && <FeatureForm onOpenChange={onOpenChange} onSuccess={onSuccess} />}</DialogContent>
    </Dialog>
  );
}

function FeatureForm({ onOpenChange, onSuccess }: { onOpenChange: (open: boolean) => void; onSuccess: () => void }) {
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await createBillingFeatureAction({ code: code.trim().toUpperCase(), name: name.trim(), description: description.trim() || undefined });
    setLoading(false);
    if (!res.success) return setError(res.error || "Could not add the feature");
    toast.success("Feature added");
    onSuccess();
    onOpenChange(false);
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Add feature</DialogTitle>
        <DialogDescription>Something a plan can include, such as fire or smoke detection.</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="flex flex-col gap-3.5 py-1">
        <ErrorBox message={error} />
        <div className="grid grid-cols-2 gap-3">
          <Field label="Code" hint="Capital letters, numbers and _ . Never changes.">
            <Input value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. FIRE" className="font-mono text-xs" required />
          </Field>
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Fire detection" className="text-xs" required />
          </Field>
        </div>
        <Field label="Description">
          <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Optional" className="text-xs" />
        </Field>
        <DialogFooter className="mt-1">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading} className="gap-2">
            {loading && <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
            {loading ? "Adding..." : "Add feature"}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
