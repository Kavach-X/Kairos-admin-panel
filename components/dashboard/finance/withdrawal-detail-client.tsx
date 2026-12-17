"use client";

import * as React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowLeft, Banknote, CheckCircle2, Copy, Landmark, Loader2, ShieldAlert } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { SURFACE, TH, THEAD } from "@/components/dashboard/detail-header";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import {
  approveWithdrawalAction,
  getBankDetailsAction,
  markWithdrawalFailedAction,
  markWithdrawalPaidAction,
  rejectWithdrawalAction,
} from "@/lib/actions/finance.actions";
import type { BankTransferDetails, PaymentMode, WithdrawalDetail } from "@/lib/finance-types";
import { ErrorBox, Field, SELECT_CLASS, SectionCard, WITHDRAWAL_STATUS, formatDate, formatDateTime, formatRupees } from "./finance-ui";
import { useMyAccess } from "@/components/dashboard/access-context";

const ERROR_HINT: Record<string, string> = {
  PAYOUT_ACCOUNT_REQUIRED: " Open the vendor's page and check the bank account under Bank and tax.",
  TERMS_NOT_ACCEPTED: " The vendor must accept the current commission terms first.",
  VENDOR_NOT_ELIGIBLE: " The vendor must be active and verified.",
};

const MODE_LABEL: Record<PaymentMode, string> = { IMPS: "IMPS", NEFT: "NEFT", RTGS: "RTGS", UPI: "UPI", CHEQUE: "Cheque", OTHER: "Other" };

/** One withdrawal: what the vendor asked for, the steps to pay it, and the settlement statements it covers. */
export function WithdrawalDetailClient({ initial }: { initial: WithdrawalDetail }) {
  const [w, setW] = React.useState(initial);
  const me = useMyAccess();
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [rejectOpen, setRejectOpen] = React.useState(false);
  const [paidOpen, setPaidOpen] = React.useState(false);
  const [failedOpen, setFailedOpen] = React.useState(false);
  const [bank, setBank] = React.useState<BankTransferDetails | null>(null);
  const badge = WITHDRAWAL_STATUS[w.status];
  const gross = w.statements.reduce((a, x) => a + x.grossPaise, 0);
  const gst = w.statements.reduce((a, x) => a + x.gstPaise, 0);
  const tds = w.statements.reduce((a, x) => a + x.tdsPaise, 0);

  const run = async (key: string, fn: () => Promise<{ success: boolean; data?: WithdrawalDetail; error?: string; errorCode?: string }>, done: string) => {
    setBusy(key);
    setError(null);
    const res = await fn();
    setBusy(null);
    if (res.success && res.data) {
      setW(res.data);
      toast.success(done);
      return true;
    }
    const message = (res.error || "That did not work") + (res.errorCode ? (ERROR_HINT[res.errorCode] ?? "") : "");
    setError(message);
    toast.error(message);
    return false;
  };

  const openBank = async () => {
    setBusy("bank");
    const res = await getBankDetailsAction(w.id);
    setBusy(null);
    if (res.success && res.data) setBank(res.data);
    else toast.error(res.error || "Could not load the bank details");
  };

  return (
    <div className="flex flex-col gap-4">
      <Link href="/dashboard/finance/payouts" className="inline-flex w-fit items-center gap-1 text-xs text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-3.5" />
        All vendor payments
      </Link>

      <div className="flex flex-col gap-3 rounded-lg border border-border/80 bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-mono text-lg font-semibold tracking-tight text-foreground">{w.withdrawalNumber}</h1>
            <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
              {badge.label}
            </Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            <Link href={`/dashboard/vendors/${w.vendorAccountId}?tab=money`} className="font-medium text-foreground hover:underline">
              {w.vendorName}
            </Link>{" "}
            asked on {formatDate(w.requestedAt)} to withdraw {formatRupees(w.netPaise)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {w.status === "REQUESTED" && me.can("WITHDRAWAL_APPROVE") && (
            <Button size="sm" onClick={() => setApproveOpen(true)} disabled={!!busy} className="h-8 gap-1.5 text-xs font-normal">
              <CheckCircle2 className="size-3.5" />
              Approve
            </Button>
          )}
          {w.status === "APPROVED" && (
            <>
              {me.can("BANK_DETAILS_VIEW") && (
                <Button size="sm" variant="outline" onClick={openBank} disabled={!!busy} className="h-8 gap-1.5 text-xs font-normal">
                  {busy === "bank" ? <Loader2 className="size-3.5 animate-spin" /> : <Landmark className="size-3.5" />}
                  Show bank details
                </Button>
              )}
              {me.can("WITHDRAWAL_PAY") && (
                <>
                  <Button size="sm" onClick={() => setPaidOpen(true)} disabled={!!busy} className="h-8 gap-1.5 text-xs font-normal">
                    <Banknote className="size-3.5" />
                    Mark as paid
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setFailedOpen(true)} disabled={!!busy} className="h-8 text-xs font-normal">
                    Bank rejected it
                  </Button>
                </>
              )}
            </>
          )}
          {(w.status === "REQUESTED" || w.status === "APPROVED") && me.can("WITHDRAWAL_APPROVE") && (
            <Button size="sm" variant="ghost" onClick={() => setRejectOpen(true)} disabled={!!busy} className="h-8 text-xs font-normal text-muted-foreground">
              Reject
            </Button>
          )}
        </div>
      </div>
      <ErrorBox message={error} />

      {w.status === "APPROVED" && (
        <div className="rounded-lg border border-sky-500/30 bg-sky-500/10 p-3 text-xs text-foreground">
          <span className="font-medium">Next:</span> pay {formatRupees(w.netPaise)} to the vendor from your bank, then choose <span className="font-medium">Mark as paid</span> and enter the bank reference (UTR).
        </div>
      )}
      {(w.status === "FAILED" || w.status === "REJECTED") && w.closeReason && (
        <div className="rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">
          <span className="font-medium">{w.status === "FAILED" ? "The bank rejected this payment:" : "Rejected:"}</span> {w.closeReason}. The money is withdrawable again.
        </div>
      )}

      <StatGroup>
        <StatTile label="Commission and bonus" value={formatRupees(gross)} note="All-in, before TDS" info="The agreed commission and bonus. For a GST-registered vendor their GST is inside this amount." />
        <StatTile label="Of which GST" value={gst ? formatRupees(gst) : "-"} note={gst ? "Inside the amount" : "Made before the GST split"} />
        <StatTile label="TDS deducted" value={tds ? `-${formatRupees(tds)}` : "-"} note="Already deducted at settlement" />
        <StatTile label="To pay" value={formatRupees(w.netPaise)} note="Commission - TDS" />
      </StatGroup>

      <div className="grid gap-4 lg:grid-cols-2">
        <SectionCard title="Where it is paid" subtitle="The account the vendor chose. It is checked again when you approve.">
          {w.payoutAccount ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
              <dt className="text-muted-foreground">Account holder</dt>
              <dd className="text-foreground">{w.payoutAccount.holderName}</dd>
              <dt className="text-muted-foreground">Bank</dt>
              <dd className="text-foreground">
                {w.payoutAccount.bankName ?? "-"} · <span className="font-mono">{w.payoutAccount.ifsc}</span>
              </dd>
              <dt className="text-muted-foreground">Account</dt>
              <dd className="font-mono text-foreground">•••• {w.payoutAccount.accountLast4}</dd>
              <dt className="text-muted-foreground">Checked name</dt>
              <dd className="text-foreground">
                {w.payoutAccount.verifiedName ?? "-"}
                {w.payoutAccount.nameMatches === false && (
                  <Badge variant="warning" className="ml-2 px-1.5 py-0 text-[11px]">
                    Differs from the holder name
                  </Badge>
                )}
              </dd>
            </dl>
          ) : (
            <p className="text-xs text-muted-foreground">The vendor has no bank account that you have checked and that can be used.</p>
          )}
        </SectionCard>

        <SectionCard title="Timeline">
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-xs">
            <dt className="text-muted-foreground">Asked</dt>
            <dd className="text-foreground">{formatDateTime(w.requestedAt)}</dd>
            {w.approvedAt && (
              <>
                <dt className="text-muted-foreground">Approved</dt>
                <dd className="text-foreground">{formatDateTime(w.approvedAt)}</dd>
              </>
            )}
            {w.paidAt && (
              <>
                <dt className="text-muted-foreground">Paid</dt>
                <dd className="text-foreground">
                  {formatDateTime(w.paidAt)}
                  {w.paymentMode ? ` · ${MODE_LABEL[w.paymentMode]}` : ""} · bank reference <span className="font-mono">{w.paymentReference}</span>
                </dd>
              </>
            )}
            {w.closedAt && (
              <>
                <dt className="text-muted-foreground">{w.status === "CANCELLED" ? "Taken back" : w.status === "FAILED" ? "Failed" : "Rejected"}</dt>
                <dd className="text-foreground">{formatDateTime(w.closedAt)}</dd>
              </>
            )}
          </dl>
        </SectionCard>
      </div>

      <div className={`${SURFACE} overflow-hidden`}>
        <div className="border-b border-border/40 px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">Settlement statements paid by this withdrawal</h2>
          <p className="text-xs text-muted-foreground">Each month&apos;s tax workings. Open one to see its entries and the document the vendor downloads.</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className={THEAD}>
              <tr>
                <th className={TH}>Statement</th>
                <th className={`${TH} text-right`}>Commission</th>
                <th className={`${TH} text-right`}>GST</th>
                <th className={`${TH} text-right`}>TDS</th>
                <th className={`${TH} text-right`}>Net</th>
                <th className={TH}>Document</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/40">
              {w.statements.map((x) => (
                <tr key={x.id}>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/finance/payouts/${x.id}`} className="font-mono font-medium text-foreground hover:underline">
                      {x.statementNumber}
                    </Link>
                    <p className="mt-0.5 text-[12px] text-muted-foreground">Up to {formatDate(x.periodEnd)}</p>
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">{formatRupees(x.grossPaise)}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.gstPaise ? `+${formatRupees(x.gstPaise)}` : "-"}</td>
                  <td className="px-4 py-3 text-right tabular-nums text-muted-foreground">{x.tdsPaise ? `-${formatRupees(x.tdsPaise)}` : "-"}</td>
                  <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">{formatRupees(x.netPaise)}</td>
                  <td className="px-4 py-3">
                    <Link href={`/dashboard/finance/payouts/${x.id}`} className="font-mono text-foreground hover:underline">
                      {x.invoiceNumber ?? "Commission bill"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmModal
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Approve this withdrawal?"
        description={`This approves paying ${formatRupees(w.netPaise)} to ${w.vendorName} and fixes the bank account it goes to. You still pay it yourself from the bank afterwards.`}
        confirmText="Approve"
        loading={busy === "approve"}
        onConfirm={async () => {
          await run("approve", () => approveWithdrawalAction(w.id), "Approved");
          setApproveOpen(false);
        }}
      />
      <RejectDialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        busy={busy === "reject"}
        onSubmit={async (reason) => {
          if (await run("reject", () => rejectWithdrawalAction(w.id, reason), "Withdrawal rejected")) setRejectOpen(false);
        }}
      />
      <PaidDialog
        open={paidOpen}
        onOpenChange={setPaidOpen}
        amount={w.netPaise}
        busy={busy === "paid"}
        onSubmit={async (reference, mode, paidAt) => {
          if (await run("paid", () => markWithdrawalPaidAction(w.id, { paymentReference: reference, paymentMode: mode, ...(paidAt ? { paidAt } : {}) }), "Marked as paid")) setPaidOpen(false);
        }}
      />
      <FailedDialog
        open={failedOpen}
        onOpenChange={setFailedOpen}
        busy={busy === "failed"}
        onSubmit={async (reason) => {
          if (await run("failed", () => markWithdrawalFailedAction(w.id, reason), "Recorded as rejected by the bank")) setFailedOpen(false);
        }}
      />
      <BankDialog details={bank} onClose={() => setBank(null)} />
    </div>
  );
}

function RejectDialog({ open, onOpenChange, busy, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; busy: boolean; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reject this withdrawal</DialogTitle>
          <DialogDescription>Write the reason; the vendor sees it. The money goes back to their withdrawable balance and they can ask again.</DialogDescription>
        </DialogHeader>
        <Field label="Reason">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} className="text-xs" maxLength={300} placeholder="e.g. Please send your invoice first" />
        </Field>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={busy} className="h-8 text-xs font-normal">
            Back
          </Button>
          <Button size="sm" variant="destructive" disabled={busy || reason.trim().length < 3} onClick={() => onSubmit(reason.trim())} className="h-8 gap-1.5 text-xs font-normal">
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Reject
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PaidDialog({ open, onOpenChange, amount, busy, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; amount: number; busy: boolean; onSubmit: (reference: string, mode: PaymentMode, paidAt?: string) => void }) {
  const [reference, setReference] = React.useState("");
  const [mode, setMode] = React.useState<PaymentMode | "">("");
  const [day, setDay] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record the payment</DialogTitle>
          <DialogDescription>Enter how you paid {formatRupees(amount)} and the bank reference (UTR) of the transfer. The reference cannot be used on another withdrawal, and a paid withdrawal cannot be changed.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="How you paid">
            <select value={mode} onChange={(e) => setMode(e.target.value as PaymentMode)} className={SELECT_CLASS}>
              <option value="">Choose a mode</option>
              {(Object.keys(MODE_LABEL) as PaymentMode[]).map((m) => (
                <option key={m} value={m}>
                  {MODE_LABEL[m]}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Bank reference (UTR) or cheque number">
            <Input value={reference} onChange={(e) => setReference(e.target.value.trim())} className="font-mono text-xs" maxLength={40} placeholder="e.g. HDFCR52026121200123" />
          </Field>
          <Field label="Date paid" hint="Leave empty for now.">
            <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} className="text-xs" max={new Date().toISOString().slice(0, 10)} />
          </Field>
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={busy} className="h-8 text-xs font-normal">
            Back
          </Button>
          <Button size="sm" disabled={busy || reference.length < 6 || !mode} onClick={() => mode && onSubmit(reference, mode, day ? new Date(`${day}T12:00:00+05:30`).toISOString() : undefined)} className="h-8 gap-1.5 text-xs font-normal">
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Mark as paid
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function FailedDialog({ open, onOpenChange, busy, onSubmit }: { open: boolean; onOpenChange: (o: boolean) => void; busy: boolean; onSubmit: (reason: string) => void }) {
  const [reason, setReason] = React.useState("");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>The bank rejected the payment</DialogTitle>
          <DialogDescription>Write what the bank said. The statement stays open: fix the vendor&apos;s bank account, then approve it again.</DialogDescription>
        </DialogHeader>
        <Field label="What the bank said">
          <Input value={reason} onChange={(e) => setReason(e.target.value)} className="text-xs" maxLength={300} placeholder="e.g. Account closed" />
        </Field>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)} disabled={busy} className="h-8 text-xs font-normal">
            Back
          </Button>
          <Button size="sm" disabled={busy || reason.trim().length < 3} onClick={() => onSubmit(reason.trim())} className="h-8 gap-1.5 text-xs font-normal">
            {busy && <Loader2 className="size-3.5 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CopyRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-md border border-border/60 px-3 py-2">
      <div className="min-w-0">
        <p className="text-[12px] text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-xs text-foreground">{value}</p>
      </div>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        className="size-7 shrink-0"
        aria-label={`Copy ${label}`}
        onClick={() => {
          void navigator.clipboard.writeText(value);
          toast.success(`${label} copied`);
        }}
      >
        <Copy className="size-3.5" />
      </Button>
    </div>
  );
}

function BankDialog({ details, onClose }: { details: BankTransferDetails | null; onClose: () => void }) {
  return (
    <Dialog open={!!details} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bank details for {details?.withdrawalNumber}</DialogTitle>
          <DialogDescription>Use these to make the transfer. This view is recorded. Do not save or share the account number anywhere else.</DialogDescription>
        </DialogHeader>
        {details && (
          <div className="grid gap-2">
            <p className="flex items-center gap-1.5 rounded-md bg-amber-500/10 px-3 py-2 text-xs text-foreground">
              <ShieldAlert className="size-4 shrink-0 text-amber-600" />
              Pay exactly {formatRupees(details.amountPaise)}.
            </p>
            <CopyRow label="Account holder" value={details.holderName} />
            <CopyRow label="Account number" value={details.accountNumber} />
            <CopyRow label="IFSC" value={details.ifsc} />
            {details.bankName && <CopyRow label="Bank" value={details.bankName} />}
            <CopyRow label="Amount (rupees)" value={(details.amountPaise / 100).toFixed(2)} />
          </div>
        )}
        <DialogFooter>
          <Button size="sm" onClick={onClose} className="h-8 text-xs font-normal">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
