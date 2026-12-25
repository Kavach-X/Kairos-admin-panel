"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cancelManualInvoiceAction, deleteManualInvoiceAction, issueManualInvoiceAction, markManualInvoicePaidAction } from "@/lib/actions/finance.actions";
import type { ManualInvoiceStatus, ManualPaymentMode } from "@/lib/finance-types";
import { ErrorBox, Field, SELECT_CLASS } from "./finance-ui";
import { useMyAccess } from "@/components/dashboard/access-context";

const MODES: Array<{ value: ManualPaymentMode; label: string }> = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "UPI", label: "UPI" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "OTHER", label: "Other" },
];

type Open = "paid" | "cancel" | "delete" | null;

/**
 * What can be done to a manual invoice, by where it is: a draft is issued or deleted, an issued (unpaid) one is marked paid or cancelled.
 * A paid one has no actions (it needs a credit note, which is not built yet). The backend decides; these buttons only follow its rules.
 */
export function ManualInvoiceActions({ id, number, status, onChanged }: { id: string; number: string | null; status: ManualInvoiceStatus; onChanged: () => void }) {
  const me = useMyAccess();
  const [open, setOpen] = React.useState<Open>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [mode, setMode] = React.useState<ManualPaymentMode>("BANK_TRANSFER");
  const [reference, setReference] = React.useState("");
  const [reason, setReason] = React.useState("");

  if (status === "PAID" || status === "CANCELLED") return null;

  const close = () => {
    setOpen(null);
    setError(null);
  };
  const run = async (fn: () => Promise<{ success: boolean; error?: string }>, done: string) => {
    setBusy(true);
    setError(null);
    const res = await fn();
    setBusy(false);
    if (res.success) {
      toast.success(done);
      close();
      onChanged();
    } else setError(res.error || "Something went wrong");
  };
  const stop = (e: React.MouseEvent) => e.stopPropagation(); // the row opens the document when clicked

  return (
    <span className="inline-flex gap-1" onClick={stop}>
      {status === "DRAFT" ? (
        me.can("MANUAL_INVOICE_CREATE") && (
        <>
          <Button size="sm" variant="outline" className="h-7 px-2 text-[12px] font-normal" onClick={() => run(() => issueManualInvoiceAction(id), "Invoice issued")} disabled={busy}>
            Issue
          </Button>
          <Button size="sm" variant="ghost" className="h-7 px-2 text-[12px] font-normal text-destructive" onClick={() => setOpen("delete")}>
            Delete
          </Button>
        </>
        )
      ) : (
        <>
          {me.can("MANUAL_INVOICE_MARK_PAID", "MANUAL_INVOICE_MARK_PAID_OWN") && (
            <Button size="sm" variant="outline" className="h-7 px-2 text-[12px] font-normal" onClick={() => setOpen("paid")}>
              Mark paid
            </Button>
          )}
          {me.can("MANUAL_INVOICE_CANCEL") && (
            <Button size="sm" variant="ghost" className="h-7 px-2 text-[12px] font-normal text-destructive" onClick={() => setOpen("cancel")}>
              Cancel
            </Button>
          )}
        </>
      )}

      <Dialog open={open !== null} onOpenChange={(o) => !o && close()}>
        <DialogContent className="max-w-md" onClick={stop}>
          {open === "paid" && (
            <>
              <DialogHeader>
                <DialogTitle>Mark {number} as paid</DialogTitle>
                <DialogDescription>Record how the money came in. The invoice then shows as paid.</DialogDescription>
              </DialogHeader>
              <Field label="How was it paid?">
                <select className={SELECT_CLASS} value={mode} onChange={(e) => setMode(e.target.value as ManualPaymentMode)}>
                  {MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Reference (optional)" hint="Bank or UPI reference, cheque number.">
                <input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} className={SELECT_CLASS} />
              </Field>
              <ErrorBox message={error} />
              <Footer busy={busy} onClose={close} label="Mark paid" onSubmit={() => run(() => markManualInvoicePaidAction(id, { paymentMode: mode, paymentReference: reference.trim() || null }), "Marked paid")} />
            </>
          )}
          {open === "cancel" && (
            <>
              <DialogHeader>
                <DialogTitle>Cancel {number}?</DialogTitle>
                <DialogDescription>The invoice keeps its number and shows as cancelled. This cannot be undone. Make a new invoice if you need one.</DialogDescription>
              </DialogHeader>
              <Field label="Reason">
                <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={SELECT_CLASS} />
              </Field>
              <ErrorBox message={error} />
              <Footer busy={busy} onClose={close} label="Cancel invoice" destructive disabled={reason.trim().length < 3} onSubmit={() => run(() => cancelManualInvoiceAction(id, reason.trim()), "Invoice cancelled")} />
            </>
          )}
          {open === "delete" && (
            <>
              <DialogHeader>
                <DialogTitle>Delete this draft?</DialogTitle>
                <DialogDescription>A draft has no number yet, so nothing is lost from your records.</DialogDescription>
              </DialogHeader>
              <ErrorBox message={error} />
              <Footer busy={busy} onClose={close} label="Delete draft" destructive onSubmit={() => run(() => deleteManualInvoiceAction(id), "Draft deleted")} />
            </>
          )}
        </DialogContent>
      </Dialog>
    </span>
  );
}

function Footer({ busy, onClose, label, onSubmit, destructive, disabled }: { busy: boolean; onClose: () => void; label: string; onSubmit: () => void; destructive?: boolean; disabled?: boolean }) {
  return (
    <div className="flex justify-end gap-2">
      <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy} className="h-8 text-xs font-normal">
        Back
      </Button>
      <Button type="button" size="sm" variant={destructive ? "destructive" : "default"} onClick={onSubmit} disabled={busy || disabled} className="h-8 gap-1.5 text-xs font-normal">
        {busy && <Loader2 className="size-3.5 animate-spin" />}
        {label}
      </Button>
    </div>
  );
}
