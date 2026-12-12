"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Banknote, CheckCircle2, ChevronRight, Loader2, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { buildPayoutAction, previewPayoutAction, saveVendorTaxAction, verifyPayoutAccountAction } from "@/lib/actions/finance.actions";
import type { PayoutAccountRow, PayoutPreview, PayoutStatementRow, VendorBalance, VendorTaxInfo, WithdrawalRow } from "@/lib/finance-types";
import { BLOCKED_TEXT, ErrorBox, Field, PAYOUT_STATUS, SELECT_CLASS, SectionCard, TDS_BASIS_TEXT, WITHDRAWAL_STATUS, formatDate, formatRupees, inputDate, percentFromBps, startOfIstDay } from "./finance-ui";

export interface VendorPayoutInitial {
  accounts: PayoutAccountRow[] | null;
  tax: VendorTaxInfo | null;
  statements: PayoutStatementRow[] | null;
  balance: VendorBalance | null;
  withdrawals: WithdrawalRow[] | null;
}

const ACCOUNT_BADGE = {
  PENDING_VERIFICATION: { label: "Not checked yet", variant: "warning" },
  VERIFIED: { label: "Checked", variant: "success" },
  FAILED: { label: "Check failed", variant: "destructive" },
} as const;

const PREPARE_HINT: Record<string, string> = {
  NOTHING_TO_SETTLE: "Nothing is waiting to be settled. Commission is settled after its hold period, and only once.",
  VENDOR_NOT_ELIGIBLE: "The vendor must be active and verified before they can be paid.",
};

/** Everything about getting a vendor paid: what is ready, the bank account to check, and the tax settings. */
export function VendorPayoutPanel({ vendorId, initial }: { vendorId: string; initial: VendorPayoutInitial }) {
  const [accounts, setAccounts] = React.useState(initial.accounts ?? []);
  const [tax, setTax] = React.useState(initial.tax);
  const [prepareOpen, setPrepareOpen] = React.useState(false);
  const [verifying, setVerifying] = React.useState<PayoutAccountRow | null>(null);
  const active = accounts.find((a) => a.active) ?? null;
  const statements = initial.statements ?? [];
  const withdrawals = initial.withdrawals ?? [];
  const bal = initial.balance;

  return (
    <SectionCard
      title="Payouts"
      subtitle="Their money moves left to right: pending, awaiting settlement, withdrawable, paid out. Commission is settled with tax on the 1st of each month; the vendor then asks to withdraw and you approve."
      actions={
        <Button size="sm" variant="outline" onClick={() => setPrepareOpen(true)} className="h-8 gap-1.5 text-xs font-normal">
          <Banknote className="size-3.5" />
          Settle now
        </Button>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">Their money</h3>
          {bal ? (
            <dl className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-1.5 rounded-md border border-border/60 p-3 text-xs">
              <dt className="text-muted-foreground">Pending <span className="text-[11px]">(hold)</span></dt>
              <dd className="tabular-nums text-foreground">{formatRupees(bal.pendingPaise)}</dd>
              <dt className="text-muted-foreground">
                Awaiting settlement
                <span className="block text-[11px]">
                  settles {formatDate(bal.nextSettlementAt)}
                  {bal.awaitingSettlementEstimatedNetPaise !== null && bal.awaitingSettlementPaise > 0 ? ` · about ${formatRupees(bal.awaitingSettlementEstimatedNetPaise)} after tax` : ""}
                </span>
              </dt>
              <dd className="tabular-nums text-foreground">{formatRupees(bal.awaitingSettlementPaise)}</dd>
              <dt className="font-medium text-foreground">Withdrawable <span className="text-[11px] font-normal text-muted-foreground">(after tax)</span></dt>
              <dd className="font-semibold tabular-nums text-foreground">{formatRupees(bal.withdrawablePaise)}</dd>
              {bal.beingPaidPaise > 0 && (
                <>
                  <dt className="text-muted-foreground">In a withdrawal</dt>
                  <dd className="tabular-nums text-foreground">{formatRupees(bal.beingPaidPaise)}</dd>
                </>
              )}
              <dt className="text-muted-foreground">Paid out</dt>
              <dd className="tabular-nums text-foreground">{formatRupees(bal.paidOutPaise)}</dd>
            </dl>
          ) : (
            <p className="text-[11px] text-muted-foreground">Could not load their balance.</p>
          )}
          {bal && !bal.canWithdraw && bal.blockedBy && bal.blockedBy !== "NOTHING_WITHDRAWABLE" && <p className="text-[11px] text-muted-foreground">They cannot withdraw yet: {BLOCKED_TEXT[bal.blockedBy] ?? bal.blockedBy}.</p>}
          <div className="pt-1">
            <h3 className="mb-1 text-xs font-semibold text-foreground">Withdrawals</h3>
            {withdrawals.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">None yet.</p>
            ) : (
              <ul className="divide-y divide-border/40 rounded-md border border-border/60">
                {withdrawals.map((x) => (
                  <li key={x.id}>
                    <Link href={`/dashboard/finance/payouts/withdrawals/${x.id}`} className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs hover:bg-muted/40">
                      <span>
                        <span className="block font-mono text-foreground">{x.withdrawalNumber}</span>
                        <span className="text-[11px] text-muted-foreground">{formatRupees(x.netPaise)} · {formatDate(x.requestedAt)}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant={WITHDRAWAL_STATUS[x.status].variant} className="px-1.5 py-0 text-[10px]">
                          {WITHDRAWAL_STATUS[x.status].label}
                        </Badge>
                        <ChevronRight className="size-3.5 text-muted-foreground" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <h3 className="mb-1 mt-3 text-xs font-semibold text-foreground">Monthly settlements</h3>
            {statements.length === 0 ? (
              <p className="text-[11px] text-muted-foreground">None yet.</p>
            ) : (
              <ul className="divide-y divide-border/40 rounded-md border border-border/60">
                {statements.map((x) => (
                  <li key={x.id}>
                    <Link href={`/dashboard/finance/payouts/${x.id}`} className="flex items-center justify-between gap-2 px-2.5 py-2 text-xs hover:bg-muted/40">
                      <span>
                        <span className="block font-mono text-foreground">{x.statementNumber}</span>
                        <span className="text-[11px] text-muted-foreground">{formatRupees(x.netPaise)} net · up to {formatDate(x.periodEnd)}</span>
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Badge variant={PAYOUT_STATUS[x.status].variant} className="px-1.5 py-0 text-[10px]">
                          {PAYOUT_STATUS[x.status].label}
                        </Badge>
                        <ChevronRight className="size-3.5 text-muted-foreground" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-foreground">Bank account</h3>
          {!active ? (
            <p className="rounded-md border border-dashed border-border/60 p-3 text-[11px] text-muted-foreground">The vendor has not added a bank account yet. They add it in the vendor app. You check it here before any withdrawal is approved.</p>
          ) : (
            <div className="space-y-2 rounded-md border border-border/60 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">{active.holderName}</span>
                <Badge variant={ACCOUNT_BADGE[active.verificationStatus].variant} className="px-1.5 py-0 text-[10px]">
                  {ACCOUNT_BADGE[active.verificationStatus].label}
                </Badge>
              </div>
              <p className="text-muted-foreground">
                {active.bankName ?? "Bank"} · <span className="font-mono">{active.ifsc}</span> · <span className="font-mono">•••• {active.accountLast4}</span>
              </p>
              {active.verifiedName && (
                <p className="text-muted-foreground">
                  Bank returned: <span className="text-foreground">{active.verifiedName}</span>
                  {active.nameMatches === false && <span className="ml-1 text-amber-600">(differs from the holder name)</span>}
                </p>
              )}
              <Button size="sm" variant="outline" onClick={() => setVerifying(active)} className="h-7 text-xs font-normal">
                {active.verificationStatus === "VERIFIED" ? "Check again" : "Record the bank check"}
              </Button>
            </div>
          )}
          {accounts.length > 1 && <p className="text-[11px] text-muted-foreground">{accounts.length - 1} earlier account{accounts.length - 1 === 1 ? "" : "s"} no longer in use.</p>}
        </div>

        <TaxBox vendorId={vendorId} tax={tax} onSaved={setTax} />
      </div>

      {prepareOpen && <PrepareDialog vendorId={vendorId} onClose={() => setPrepareOpen(false)} />}
      {verifying && <VerifyDialog key={verifying.id} vendorId={vendorId} account={verifying} onClose={() => setVerifying(null)} onSaved={(a) => setAccounts((cur) => cur.map((x) => (x.id === a.id ? a : x)))} />}
    </SectionCard>
  );
}

// ─── Tax settings ────────────────────────────────────────────

function TaxBox({ vendorId, tax, onSaved }: { vendorId: string; tax: VendorTaxInfo | null; onSaved: (t: VendorTaxInfo) => void }) {
  const cert = tax?.certificate ?? null;
  const [mode, setMode] = React.useState<"VENDOR_UPLOADS" | "SELF_INVOICE">(tax?.commissionInvoiceMode ?? "VENDOR_UPLOADS");
  const [number, setNumber] = React.useState(cert?.number ?? "");
  const [rate, setRate] = React.useState(cert ? String(cert.rateBps / 100) : "");
  const [from, setFrom] = React.useState(inputDate(cert?.from));
  const [to, setTo] = React.useState(inputDate(cert?.to));
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  if (!tax) return <div className="text-[11px] text-muted-foreground">Could not load the tax settings.</div>;

  const save = async (removeCertificate = false) => {
    setBusy(true);
    setError(null);
    const hasCert = !removeCertificate && (number.trim() || rate || from || to);
    if (hasCert && (!number.trim() || rate === "" || !from || !to)) {
      setBusy(false);
      setError("Fill in all four certificate fields, or leave them all empty.");
      return;
    }
    const res = await saveVendorTaxAction(vendorId, {
      commissionInvoiceMode: mode,
      certificate: removeCertificate ? null : hasCert ? { number: number.trim(), rateBps: Math.round(Number(rate) * 100), from: startOfIstDay(from), to: startOfIstDay(to) } : undefined,
    });
    setBusy(false);
    if (res.success && res.data) {
      onSaved(res.data);
      if (removeCertificate) {
        setNumber("");
        setRate("");
        setFrom("");
        setTo("");
      }
      toast.success("Tax settings saved");
    } else setError(res.error || "Could not save");
  };

  return (
    <div className="space-y-2">
      <h3 className="text-xs font-semibold text-foreground">Tax</h3>
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
        <dt className="text-muted-foreground">PAN</dt>
        <dd className="font-mono text-foreground">{tax.pan}</dd>
        <dt className="text-muted-foreground">GSTIN</dt>
        <dd className="font-mono text-foreground">{tax.gstin ?? "Not registered"}</dd>
      </dl>
      {tax.taxIdentityLocked && <p className="text-[11px] text-muted-foreground">PAN and GSTIN are locked because a settlement statement exists.</p>}
      {tax.gstin && (
        <Field label="How the vendor invoices their commission" hint="Only for GST-registered vendors. Recorded for the invoice step; nothing acts on it yet.">
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className={SELECT_CLASS}>
            <option value="VENDOR_UPLOADS">The vendor sends their own invoice</option>
            <option value="SELF_INVOICE">We issue it for them (agree with your CA first)</option>
          </select>
        </Field>
      )}
      <details className="rounded-md border border-border/60 p-2.5 text-xs" open={!!cert}>
        <summary className="cursor-pointer font-medium text-foreground">Lower-deduction certificate{cert ? ` · ${percentFromBps(cert.rateBps)}` : ""}</summary>
        <div className="mt-2 grid gap-2">
          <p className="text-[11px] text-muted-foreground">If the vendor gave you a certificate for a lower TDS rate, enter it. It applies to statements whose date falls inside its dates.</p>
          <Field label="Certificate number">
            <Input value={number} onChange={(e) => setNumber(e.target.value)} className="text-xs" maxLength={60} />
          </Field>
          <Field label="Rate (%)">
            <Input type="number" min={0} max={100} step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className="text-xs" />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Valid from">
              <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="text-xs" />
            </Field>
            <Field label="Valid until">
              <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="text-xs" />
            </Field>
          </div>
          {cert && (
            <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={() => save(true)} className="h-7 w-fit text-xs font-normal text-muted-foreground">
              Remove certificate
            </Button>
          )}
        </div>
      </details>
      <ErrorBox message={error} />
      <Button size="sm" variant="outline" disabled={busy} onClick={() => save()} className="h-7 gap-1.5 text-xs font-normal">
        {busy && <Loader2 className="size-3.5 animate-spin" />}
        Save tax settings
      </Button>
    </div>
  );
}

// ─── Check the bank account ──────────────────────────────────

/** Mounted only while open (and keyed by account), so its fields start fresh every time. */
function VerifyDialog({ vendorId, account, onClose, onSaved }: { vendorId: string; account: PayoutAccountRow; onClose: () => void; onSaved: (a: PayoutAccountRow) => void }) {
  const [name, setName] = React.useState(account.verifiedName ?? "");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const save = async (status: "VERIFIED" | "FAILED") => {
    setBusy(true);
    setError(null);
    const res = await verifyPayoutAccountAction(vendorId, account.id, { status, ...(status === "VERIFIED" ? { verifiedName: name.trim() } : {}) });
    setBusy(false);
    if (res.success && res.data) {
      onSaved(res.data);
      toast.success(status === "VERIFIED" ? "Bank account marked as checked" : "Bank account marked as failed");
      onClose();
    } else setError(res.error || "Could not save");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Record the bank check</DialogTitle>
          <DialogDescription>
            Check the account with the bank (a small test transfer, or the bank&apos;s name check), then enter the name the bank returned. A payout can only be approved to a checked account.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <p className="rounded-md bg-muted/50 p-2.5 text-xs text-foreground">
            {account.holderName} · {account.bankName ?? "Bank"} · <span className="font-mono">{account.ifsc}</span> · <span className="font-mono">•••• {account.accountLast4}</span>
          </p>
          <Field label="Name the bank returned" hint="It should be the same as the holder name above.">
            <Input value={name} onChange={(e) => setName(e.target.value)} className="text-xs" maxLength={120} />
          </Field>
          <ErrorBox message={error} />
        </div>
        <DialogFooter className="gap-2 sm:justify-between">
          <Button variant="outline" size="sm" disabled={busy} onClick={() => save("FAILED")} className="h-8 gap-1.5 text-xs font-normal">
            <XCircle className="size-3.5" />
            The check failed
          </Button>
          <Button size="sm" disabled={busy || name.trim().length < 2} onClick={() => save("VERIFIED")} className="h-8 gap-1.5 text-xs font-normal">
            {busy ? <Loader2 className="size-3.5 animate-spin" /> : <CheckCircle2 className="size-3.5" />}
            Mark as checked
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ─── Prepare a payout ────────────────────────────────────────

/** Mounted only while open, so its fields start fresh every time. */
function PrepareDialog({ vendorId, onClose }: { vendorId: string; onClose: () => void }) {
  const router = useRouter();
  const [day, setDay] = React.useState("");
  const [preview, setPreview] = React.useState<PayoutPreview | null>(null);
  const [error, setError] = React.useState<{ message: string; code?: string } | null>(null);
  const [busy, setBusy] = React.useState<"preview" | "build" | null>(null);

  const periodEnd = () => (day ? new Date(`${day}T23:59:59+05:30`).toISOString() : undefined);

  const work = async () => {
    setBusy("preview");
    setError(null);
    setPreview(null);
    const res = await previewPayoutAction(vendorId, periodEnd());
    setBusy(null);
    if (res.success && res.data) setPreview(res.data);
    else setError({ message: res.error || "Could not work out the payout", code: res.errorCode });
  };

  const create = async () => {
    setBusy("build");
    setError(null);
    const res = await buildPayoutAction(vendorId, preview?.periodEnd);
    setBusy(null);
    if (res.success && res.data) {
      toast.success("Settled. The net amount is now withdrawable.");
      onClose();
      router.push(`/dashboard/finance/payouts/${res.data.id}`);
    } else setError({ message: res.error || "Could not create the statement", code: res.errorCode });
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Settle this vendor now</DialogTitle>
          <DialogDescription>This does early what the monthly settlement does on the 1st: it works out GST and TDS and makes the vendor&apos;s money withdrawable. Look at the numbers first; nothing is saved until you create the statement. Nothing is paid by this.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Field label="Settle everything that was released up to" hint="Leave empty for today.">
            <Input type="date" value={day} onChange={(e) => { setDay(e.target.value); setPreview(null); }} className="text-xs" max={new Date().toISOString().slice(0, 10)} />
          </Field>
          {error && (
            <div role="alert" className="rounded-lg border border-destructive/20 bg-destructive/10 p-2.5 text-xs text-destructive">
              <p>{(error.code && PREPARE_HINT[error.code]) || error.message}</p>
              {error.code === "PAYOUT_SETTINGS_MISSING" && (
                <p className="mt-1">
                  {error.message}.{" "}
                  <Link href="/dashboard/finance/settings" className="underline">
                    Open Finance settings
                  </Link>
                </p>
              )}
            </div>
          )}
          {preview && (
            <div className="rounded-lg border border-border/60 p-3 text-xs">
              <table className="w-full">
                <tbody>
                  <tr>
                    <td className="py-1 text-muted-foreground">Commission and bonus ({preview.entryCount} entr{preview.entryCount === 1 ? "y" : "ies"})</td>
                    <td className="py-1 text-right tabular-nums">{formatRupees(preview.grossPaise)}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-muted-foreground">GST on commission{preview.vendorGstin ? "" : " (not registered)"}</td>
                    <td className="py-1 text-right tabular-nums">{preview.gstPaise ? `+ ${formatRupees(preview.gstPaise)}` : "-"}</td>
                  </tr>
                  <tr>
                    <td className="py-1 text-muted-foreground">
                      TDS{preview.tdsRateBps ? ` ${percentFromBps(preview.tdsRateBps)}` : ""}
                      <span className="block text-[11px]">{TDS_BASIS_TEXT[preview.tdsBasis]}</span>
                    </td>
                    <td className="py-1 text-right tabular-nums">{preview.tdsPaise ? `- ${formatRupees(preview.tdsPaise)}` : "-"}</td>
                  </tr>
                  <tr className="border-t border-border/60">
                    <td className="py-1.5 font-medium text-foreground">Becomes withdrawable</td>
                    <td className="py-1.5 text-right text-sm font-semibold tabular-nums text-foreground">{formatRupees(preview.netPaise)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" size="sm" onClick={onClose} disabled={!!busy} className="h-8 text-xs font-normal">
            Close
          </Button>
          {!preview ? (
            <Button size="sm" onClick={work} disabled={!!busy} className="h-8 gap-1.5 text-xs font-normal">
              {busy === "preview" && <Loader2 className="size-3.5 animate-spin" />}
              Work out the amount
            </Button>
          ) : (
            <Button size="sm" onClick={create} disabled={!!busy} className="h-8 gap-1.5 text-xs font-normal">
              {busy === "build" && <Loader2 className="size-3.5 animate-spin" />}
              Settle now
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
