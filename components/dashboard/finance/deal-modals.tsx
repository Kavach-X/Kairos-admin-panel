"use client";

import * as React from "react";
import { toast } from "sonner";
import { AlertTriangle, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { changeExistingSalesAction, endDealAction, saveDealAction } from "@/lib/actions/finance.actions";
import type { FinanceResult } from "@/lib/server/finance-call";
import type { ApplyFrom, BonusType, CommissionType, DealInput, DealView } from "@/lib/finance-types";
import { ErrorBox, Field, SELECT_CLASS } from "./finance-ui";

/**
 * Every change to a deal asks twice. The first call has no `confirm`: the backend saves nothing and answers
 * CONFIRMATION_REQUIRED with a plain summary of what would happen. The admin reads it and confirms; only then is it saved.
 */
function useConfirmFlow(run: (confirm: boolean) => Promise<FinanceResult<unknown>>, onDone: () => void, doneMessage: string) {
  const [summary, setSummary] = React.useState<string[] | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const call = async (confirm: boolean) => {
    setBusy(true);
    setError(null);
    const res = await run(confirm);
    setBusy(false);
    if (res.errorCode === "CONFIRMATION_REQUIRED") {
      setSummary(res.details?.summary ?? ["Please confirm this change."]);
    } else if (res.success) {
      toast.success(doneMessage);
      onDone();
    } else {
      const hint = res.errorCode === "TERMS_NOT_ACCEPTED" || res.errorCode === "TERMS_NOT_PUBLISHED" ? " Vendors accept the terms when they apply, and again in the vendor app whenever you publish a new version." : "";
      setError((res.error || "Could not save") + hint);
      setSummary(null);
    }
  };
  return { summary, back: () => setSummary(null), error, busy, submit: () => call(false), confirm: () => call(true) };
}

function ConfirmStep({ summary, busy, error, onBack, onConfirm }: { summary: string[]; busy: boolean; error: string | null; onBack: () => void; onConfirm: () => void }) {
  return (
    <>
      <div className="space-y-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
        <p className="flex items-center gap-1.5 font-medium text-foreground">
          <AlertTriangle className="size-4 text-amber-600" />
          Nothing is saved yet. Please read and confirm:
        </p>
        <ul className="list-disc space-y-1 pl-4 text-foreground">
          {summary.map((line, i) => (
            <li key={i} className={line.startsWith("WARNING") ? "font-medium text-destructive" : ""}>
              {line}
            </li>
          ))}
        </ul>
      </div>
      <ErrorBox message={error} />
      <DialogFooter>
        <Button variant="outline" size="sm" onClick={onBack} disabled={busy} className="h-8 text-xs font-normal">
          Back
        </Button>
        <Button size="sm" onClick={onConfirm} disabled={busy} className="h-8 gap-1.5 text-xs font-normal">
          {busy && <Loader2 className="size-3.5 animate-spin" />}
          Confirm and save
        </Button>
      </DialogFooter>
    </>
  );
}

function ApplyFromField({ value, onChange, label = "When should it start?" }: { value: ApplyFrom; onChange: (v: ApplyFrom) => void; label?: string }) {
  return (
    <Field label={label}>
      <div className="grid gap-2 sm:grid-cols-2">
        {(
          [
            ["NEXT_MONTH", "From the 1st of next month", "The current month is counted as it is. The usual choice."],
            ["NOW", "Right now", "Affects every payment from this moment."],
          ] as const
        ).map(([v, title, text]) => (
          <label key={v} className={`flex cursor-pointer gap-2 rounded-md border p-2.5 text-xs ${value === v ? "border-primary/50 bg-primary/10" : "border-border/60 hover:bg-muted/40"}`}>
            <input type="radio" checked={value === v} onChange={() => onChange(v)} className="mt-0.5 accent-current" />
            <span>
              <span className="block font-medium text-foreground">{title}</span>
              <span className="text-muted-foreground">{text}</span>
            </span>
          </label>
        ))}
      </div>
    </Field>
  );
}

// ─── New or changed deal ─────────────────────────────────────

export function DealModal({ open, onOpenChange, vendorId, vendorName, hasRunning, termsNotAccepted, termsVersion, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; vendorId: string; vendorName: string; hasRunning: boolean; termsNotAccepted: boolean; termsVersion: string | null; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">{open && <DealForm vendorId={vendorId} vendorName={vendorName} hasRunning={hasRunning} termsNotAccepted={termsNotAccepted} termsVersion={termsVersion} onClose={() => onOpenChange(false)} onDone={onDone} />}</DialogContent>
    </Dialog>
  );
}

function DealForm({ vendorId, vendorName, hasRunning, termsNotAccepted, termsVersion, onClose, onDone }: { vendorId: string; vendorName: string; hasRunning: boolean; termsNotAccepted: boolean; termsVersion: string | null; onClose: () => void; onDone: () => void }) {
  const [type, setType] = React.useState<CommissionType>("LIFETIME");
  const [rate, setRate] = React.useState("");
  const [months, setMonths] = React.useState("12");
  const [windowMonths, setWindowMonths] = React.useState("");
  const [bonusOn, setBonusOn] = React.useState(false);
  const [bonusType, setBonusType] = React.useState<BonusType>("FLAT");
  const [bonusValue, setBonusValue] = React.useState("");
  const [applyFrom, setApplyFrom] = React.useState<ApplyFrom>("NEXT_MONTH");
  const [existing, setExisting] = React.useState<DealInput["existingSales"]>("NONE");
  const [localError, setLocalError] = React.useState<string | null>(null);

  const build = (): DealInput | null => {
    const pct = Number(rate);
    if (!rate || !Number.isFinite(pct) || pct <= 0) {
      setLocalError("Enter the commission rate as a percentage, for example 10");
      return null;
    }
    const input: DealInput = { commissionType: type, rateBps: Math.round(pct * 100), applyFrom, existingSales: existing };
    if (type === "FIRST_N_MONTHS") {
      if (!Number(months) || Number(months) < 1) {
        setLocalError("Enter how many months the commission is paid for");
        return null;
      }
      input.commissionMonths = Number(months);
    }
    if (windowMonths.trim()) input.windowMonths = Number(windowMonths);
    if (bonusOn) {
      const v = Number(bonusValue);
      if (!bonusValue || !Number.isFinite(v) || v <= 0) {
        setLocalError("Enter the bonus amount");
        return null;
      }
      input.bonus = { type: bonusType, value: Math.round(v * 100) }; // rupees to paise, or percent to basis points
    }
    setLocalError(null);
    return input;
  };

  const flow = useConfirmFlow(
    async (confirm) => {
      const input = build();
      if (!input) return { success: false, error: "Please fix the form" };
      return saveDealAction(vendorId, input, confirm);
    },
    () => {
      onDone();
      onClose();
    },
    "Deal saved"
  );

  return (
    <>
      <DialogHeader>
        <DialogTitle>{hasRunning ? "Change the deal" : "Give a deal"} to {vendorName}</DialogTitle>
        <DialogDescription>
          {hasRunning ? "The deal running now stops being used for new sales when this one starts. Sales already made keep the terms they were sold under." : "No deal is running, so this one starts now."}
        </DialogDescription>
      </DialogHeader>
      {flow.summary ? (
        <ConfirmStep summary={flow.summary} busy={flow.busy} error={flow.error} onBack={flow.back} onConfirm={flow.confirm} />
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (build()) flow.submit();
          }}
          className="flex flex-col gap-4"
        >
          {termsNotAccepted && (
            <div className="flex items-start gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-2.5 text-xs">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
              <span className="text-foreground">
                This vendor has not accepted the commission terms (version {termsVersion}) yet, so the deal cannot be approved. They accept it in the vendor app (they are asked again whenever a new version is published); you can fill this in meanwhile.
              </span>
            </div>
          )}
          <Field label="Commission type">
            <div className="grid gap-2 sm:grid-cols-2">
              {(
                [
                  ["LIFETIME", "Lifetime", "On every payment of each subscription sold, for as long as the commission stays in force."],
                  ["FIRST_N_MONTHS", "First N months", "On the first N payments of each subscription sold."],
                ] as const
              ).map(([v, title, text]) => (
                <label key={v} className={`flex cursor-pointer gap-2 rounded-md border p-2.5 text-xs ${type === v ? "border-primary/50 bg-primary/10" : "border-border/60 hover:bg-muted/40"}`}>
                  <input type="radio" checked={type === v} onChange={() => setType(v)} className="mt-0.5 accent-current" />
                  <span>
                    <span className="block font-medium text-foreground">{title}</span>
                    <span className="text-muted-foreground">{text}</span>
                  </span>
                </label>
              ))}
            </div>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Commission rate (%)" hint="Of the price without GST. Up to 50%.">
              <Input type="number" step="0.01" min="0.01" max="50" value={rate} onChange={(e) => setRate(e.target.value)} placeholder="10" className="text-xs" />
            </Field>
            {type === "FIRST_N_MONTHS" && (
              <Field label="Paid for how many months">
                <Input type="number" min="1" max="120" value={months} onChange={(e) => setMonths(e.target.value)} className="text-xs" />
              </Field>
            )}
            <Field label="Deal runs for (months)" hint="Counting this month as month 1. Leave empty for no end date. Only sales made while the deal runs earn commission.">
              <Input type="number" min="1" max="60" value={windowMonths} onChange={(e) => setWindowMonths(e.target.value)} placeholder="No end date" className="text-xs" />
            </Field>
          </div>
          <Field label="Bonus">
            <label className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={bonusOn} onChange={(e) => setBonusOn(e.target.checked)} className="size-3.5 accent-current" />
              Pay a bonus for each successful referral (one per customer, not per subscription)
            </label>
          </Field>
          {bonusOn && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Bonus type">
                <select value={bonusType} onChange={(e) => setBonusType(e.target.value as BonusType)} className={SELECT_CLASS}>
                  <option value="FLAT">Flat amount (₹)</option>
                  <option value="PERCENT">Percentage of the first payment</option>
                </select>
              </Field>
              <Field label={bonusType === "FLAT" ? "Amount (₹)" : "Percentage (%)"}>
                <Input type="number" step="0.01" min="0.01" value={bonusValue} onChange={(e) => setBonusValue(e.target.value)} placeholder={bonusType === "FLAT" ? "51" : "50"} className="text-xs" />
              </Field>
            </div>
          )}
          {hasRunning && <ApplyFromField value={applyFrom} onChange={setApplyFrom} />}
          {hasRunning && (
            <Field label="This vendor's existing sales">
              <select value={existing} onChange={(e) => setExisting(e.target.value as DealInput["existingSales"])} className={SELECT_CLASS}>
                <option value="NONE">Keep earning under their own terms (default)</option>
                <option value="FOLLOW_NEW_DEAL">Follow this deal&apos;s rate and months from then on</option>
                <option value="STOP">Stop commission on them from then on</option>
              </select>
            </Field>
          )}
          <ErrorBox message={localError || flow.error} />
          <DialogFooter>
            <Button type="button" variant="outline" size="sm" onClick={onClose} className="h-8 text-xs font-normal">
              Cancel
            </Button>
            <Button type="submit" size="sm" disabled={flow.busy} className="h-8 gap-1.5 text-xs font-normal">
              {flow.busy && <Loader2 className="size-3.5 animate-spin" />}
              Review
            </Button>
          </DialogFooter>
        </form>
      )}
    </>
  );
}

// ─── End the running deal ────────────────────────────────────

export function EndDealModal({ open, onOpenChange, vendorId, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; vendorId: string; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">{open && <EndDealForm vendorId={vendorId} onClose={() => onOpenChange(false)} onDone={onDone} />}</DialogContent>
    </Dialog>
  );
}

function EndDealForm({ vendorId, onClose, onDone }: { vendorId: string; onClose: () => void; onDone: () => void }) {
  const [applyFrom, setApplyFrom] = React.useState<ApplyFrom>("NEXT_MONTH");
  const [stopExisting, setStopExisting] = React.useState(false);
  const flow = useConfirmFlow(
    (confirm) => endDealAction(vendorId, { applyFrom, existingSales: stopExisting ? "STOP" : "NONE" }, confirm),
    () => {
      onDone();
      onClose();
    },
    "Deal ended"
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>End the running deal</DialogTitle>
        <DialogDescription>No new sales are recorded for this vendor after it ends. Sales already made keep earning unless you also stop them.</DialogDescription>
      </DialogHeader>
      {flow.summary ? (
        <ConfirmStep summary={flow.summary} busy={flow.busy} error={flow.error} onBack={flow.back} onConfirm={flow.confirm} />
      ) : (
        <div className="flex flex-col gap-4">
          <ApplyFromField value={applyFrom} onChange={setApplyFrom} label="When should it end?" />
          <label className="flex items-start gap-2 text-xs">
            <input type="checkbox" checked={stopExisting} onChange={(e) => setStopExisting(e.target.checked)} className="mt-0.5 size-3.5 accent-current" />
            <span>
              <span className="block font-medium text-foreground">Also stop commission on this vendor&apos;s existing sales</span>
              <span className="text-muted-foreground">Use this to close a lifetime deal. Entries already earned are never taken back.</span>
            </span>
          </label>
          <ErrorBox message={flow.error} />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs font-normal">
              Cancel
            </Button>
            <Button size="sm" onClick={flow.submit} disabled={flow.busy} className="h-8 gap-1.5 text-xs font-normal">
              {flow.busy && <Loader2 className="size-3.5 animate-spin" />}
              Review
            </Button>
          </DialogFooter>
        </div>
      )}
    </>
  );
}

// ─── Change or stop existing sales ───────────────────────────

export function ExistingSalesModal({ open, onOpenChange, vendorId, deals, onDone }: { open: boolean; onOpenChange: (o: boolean) => void; vendorId: string; deals: DealView[]; onDone: () => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">{open && <ExistingSalesForm vendorId={vendorId} deals={deals} onClose={() => onOpenChange(false)} onDone={onDone} />}</DialogContent>
    </Dialog>
  );
}

function ExistingSalesForm({ vendorId, deals, onClose, onDone }: { vendorId: string; deals: DealView[]; onClose: () => void; onDone: () => void }) {
  const [action, setAction] = React.useState<"STOP" | "FOLLOW_DEAL">("STOP");
  const [dealId, setDealId] = React.useState(deals[0]?.id ?? "");
  const [applyFrom, setApplyFrom] = React.useState<ApplyFrom>("NEXT_MONTH");
  const flow = useConfirmFlow(
    (confirm) => changeExistingSalesAction(vendorId, { action, dealId: action === "FOLLOW_DEAL" ? dealId : undefined, applyFrom }, confirm),
    () => {
      onDone();
      onClose();
    },
    "Change saved"
  );
  return (
    <>
      <DialogHeader>
        <DialogTitle>Change commission on existing sales</DialogTitle>
        <DialogDescription>Covers only the sales that exist right now. Sales made later follow whichever deal is running then. Entries already earned are never changed.</DialogDescription>
      </DialogHeader>
      {flow.summary ? (
        <ConfirmStep summary={flow.summary} busy={flow.busy} error={flow.error} onBack={flow.back} onConfirm={flow.confirm} />
      ) : (
        <div className="flex flex-col gap-4">
          <Field label="What should happen?">
            <select value={action} onChange={(e) => setAction(e.target.value as "STOP" | "FOLLOW_DEAL")} className={SELECT_CLASS}>
              <option value="STOP">Stop commission on them</option>
              <option value="FOLLOW_DEAL" disabled={deals.length === 0}>
                Make them follow another deal&apos;s rate and months
              </option>
            </select>
          </Field>
          {action === "FOLLOW_DEAL" && (
            <Field label="Which deal">
              <select value={dealId} onChange={(e) => setDealId(e.target.value)} className={SELECT_CLASS}>
                {deals.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.summary}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <ApplyFromField value={applyFrom} onChange={setApplyFrom} label="From when?" />
          <ErrorBox message={flow.error} />
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={onClose} className="h-8 text-xs font-normal">
              Cancel
            </Button>
            <Button size="sm" onClick={flow.submit} disabled={flow.busy || (action === "FOLLOW_DEAL" && !dealId)} className="h-8 gap-1.5 text-xs font-normal">
              {flow.busy && <Loader2 className="size-3.5 animate-spin" />}
              Review
            </Button>
          </DialogFooter>
        </div>
      )}
    </>
  );
}
