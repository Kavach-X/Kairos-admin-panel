"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2, Plus, X } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { SearchableSelect, type SearchableOption } from "@/components/ui/searchable-select";
import { createManualInvoiceAction, getFinanceSettingsAction, getInvoicePartiesAction, getManualInvoiceAction } from "@/lib/actions/finance.actions";
import { getGstStatesAction } from "@/lib/actions/billing.actions";
import type { InvoiceParty, ManualInvoiceCopy, ManualInvoiceDoc, ManualInvoiceInput, ManualInvoiceSettings, ManualInvoiceType, ManualPaymentMode } from "@/lib/finance-types";
import type { GstState } from "@/lib/types";
import { ErrorBox, formatRupees, inputDate, startOfIstDay } from "./finance-ui";
import { SEGMENT_TRACK, segmentItem } from "@/components/dashboard/list-page";
import { useMyAccess } from "@/components/dashboard/access-context";

/**
 * Create a manual invoice: a device sold once, a vendor's security deposit, a service.
 * Left: who, what, the items. Right: dates, payment, the total and the buttons, always in view.
 * The backend enforces every rule (back-dating limit, allowed GST rates, state for GST); this form only makes them easy to follow.
 */

type PartyPreset = Pick<InvoiceParty, "accountId" | "name" | "accountType">;
interface Line {
  key: number;
  description: string;
  hsn: string;
  quantity: string;
  price: string; // rupees
  rate: string;
  serial: string | null; // null = not shown
}

const TYPES: Array<{ value: ManualInvoiceType; label: string; hint: string }> = [
  { value: "HARDWARE_SALE", label: "Hardware sale", hint: "A device sold once, outside the subscription. Carries GST." },
  { value: "SECURITY_DEPOSIT", label: "Security deposit", hint: "Money held against devices in a vendor's custody. No GST: prints as a deposit receipt." },
  { value: "SERVICE", label: "Service", hint: "Installation, a site visit or any other service. Carries GST." },
  { value: "OTHER", label: "Other", hint: "Anything else, like a pre-booking. Say what it is below." },
];
/** Pre-booking is not a type of its own: it is saved as OTHER with the name "Pre-booking", so reports group it under Other. */
const PRE_BOOKING = "PRE_BOOKING";
const TYPE_OPTIONS: Array<{ value: string; label: string }> = TYPES.flatMap((t) => (t.value === "HARDWARE_SALE" ? [t, { value: PRE_BOOKING, label: "Pre-booking" }] : [t]));
const PRE_BOOKING_HINT = "An advance for a device that will be delivered later. Saved under Other, named Pre-booking.";
const MODES: Array<{ value: ManualPaymentMode; label: string }> = [
  { value: "CASH", label: "Cash" },
  { value: "BANK_TRANSFER", label: "Bank transfer" },
  { value: "UPI", label: "UPI" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "OTHER", label: "Other" },
];

/** One field look for the whole form (the shared Input is an underlined style, which does not line up with selects). */
const FIELD =
  "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";
const NUM = `${FIELD} text-right tabular-nums`;
const LABEL = "mb-1 block text-[12px] font-medium text-muted-foreground";

let lineCounter = 0;
const newKey = () => ++lineCounter; // only called from initial state and click handlers
const rupeesToPaise = (v: string) => Math.round(Number(v) * 100);
const emptyLine = (m: ManualInvoiceSettings, type: ManualInvoiceType): Line => ({
  key: newKey(), description: "", hsn: type === "HARDWARE_SALE" ? (m.defaultHsn ?? "") : "", quantity: "1", price: "", rate: type === "SECURITY_DEPOSIT" ? "0" : String(m.defaultGstRate), serial: null,
});

/** The same rules as the backend (per line, then summed), only to show amounts while typing. The backend works out the real figures. */
function lineAmounts(l: Line, includeGst: boolean) {
  const qty = Number(l.quantity);
  const price = rupeesToPaise(l.price);
  if (!Number.isInteger(qty) || qty < 1 || !Number.isFinite(price) || price < 0 || l.price === "") return { taxable: 0, gst: 0 };
  const rate = Number(l.rate) || 0;
  const amount = qty * price;
  if (includeGst) {
    const taxable = Math.round((amount * 100) / (100 + rate));
    return { taxable, gst: amount - taxable };
  }
  return { taxable: amount, gst: Math.round((amount * rate) / 100) };
}

export function ManualInvoiceDialog({ party: preset, copyFromId, onClose, onCreated }: { party?: PartyPreset; copyFromId?: string; onClose: () => void; onCreated?: (doc: ManualInvoiceDoc) => void }) {
  const [settings, setSettings] = React.useState<ManualInvoiceSettings | null>(null);
  const [copy, setCopy] = React.useState<ManualInvoiceCopy | null>(null);
  const [states, setStates] = React.useState<GstState[]>([]);
  const [loadError, setLoadError] = React.useState<string | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    Promise.all([getFinanceSettingsAction(), getGstStatesAction(), copyFromId ? getManualInvoiceAction(copyFromId) : Promise.resolve(null)])
      .then(([c, s, src]) => {
        if (cancelled) return;
        if (src && !src.success) return setLoadError(src.error || "Could not load the invoice to copy");
        if (src?.data) setCopy(src.data);
        // An older backend answers without `manualInvoice`; without this check the spinner would never stop
        if (c.success && c.data?.manualInvoice) setSettings(c.data.manualInvoice);
        else if (c.success) setLoadError("The server does not have manual invoices yet. Restart or redeploy the backend.");
        else setLoadError(c.error || "Could not load the invoice settings");
        if (s.success && s.data) setStates(s.data);
      })
      .catch(() => {
        if (!cancelled) setLoadError("Could not reach the server. Check that the backend is running.");
      });
    return () => {
      cancelled = true;
    };
  }, [copyFromId]);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[min(1120px,96vw)] max-w-6xl gap-0 p-0" showCloseButton={false}>
        <div className="flex items-start justify-between border-b border-border/60 px-6 py-4">
          <div>
            <DialogTitle className="text-base font-semibold">{copyFromId ? "New invoice from a copy" : "Create invoice"}</DialogTitle>
            <DialogDescription className="text-xs">For a one-time sale, a deposit or a service. Subscriptions are billed automatically and separately.</DialogDescription>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-md p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        {loadError && (
          <div className="p-6">
            <ErrorBox message={loadError} />
          </div>
        )}
        {!settings && !loadError && (
          <div className="flex h-64 items-center justify-center text-muted-foreground">
            <Loader2 className="size-5 animate-spin" />
          </div>
        )}
        {settings && <ManualInvoiceForm settings={settings} states={states} preset={preset} copy={copy} onClose={onClose} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}

export function ManualInvoiceForm({ settings, states, preset, copy, onClose, onCreated }: { settings: ManualInvoiceSettings; states: GstState[]; preset?: PartyPreset; copy?: ManualInvoiceCopy | null; onClose: () => void; onCreated?: (doc: ManualInvoiceDoc) => void }) {
  // Copying an invoice starts the form from it: same buyer and items, today's date, nothing paid
  const cb = copy?.buyer;
  const [kind, setKind] = React.useState<"CUSTOMER" | "VENDOR" | "NEW">(preset?.accountType ?? (cb ? (cb.accountId ? (cb.accountType ?? "CUSTOMER") : "NEW") : "CUSTOMER"));
  // Someone with no account yet (a pre-booking, a one-off sale): billed by the details typed in
  const [walkIn, setWalkIn] = React.useState({
    name: cb && !cb.accountId ? cb.legalName : "", phone: cb?.phone ?? "", email: cb?.email ?? "", gstin: cb && !cb.accountId ? (cb.gstin ?? "") : "",
    stateCode: cb && !cb.accountId && !cb.gstin ? (cb.stateCode ?? "") : "", addressLine: cb?.addressLine ?? "", city: cb?.city ?? "", pincode: cb?.pincode ?? "",
  });
  const setWalk = (patch: Partial<typeof walkIn>) => setWalkIn((w) => ({ ...w, ...patch }));
  const [typeLabel, setTypeLabel] = React.useState(copy?.type === "OTHER" && copy.typeLabel !== "Pre-booking" && copy.typeLabel !== "Other" ? copy.typeLabel : "");
  const [preBooking, setPreBooking] = React.useState(copy?.type === "OTHER" && copy.typeLabel === "Pre-booking");
  const [party, setParty] = React.useState<InvoiceParty | PartyPreset | null>(preset ?? (cb?.accountId ? ({ accountId: cb.accountId, name: cb.legalName, accountType: cb.accountType ?? "CUSTOMER", needsPlaceOfSupply: !cb.stateCode } as PartyPreset) : null));
  const [type, setType] = React.useState<ManualInvoiceType>(copy?.type ?? "HARDWARE_SALE");
  const [purpose, setPurpose] = React.useState(copy?.purpose ?? "");
  const [notes, setNotes] = React.useState(copy?.notes ?? "");
  const [lines, setLines] = React.useState<Line[]>(() =>
    copy
      ? copy.items.map((i) => ({ key: newKey(), description: i.description, hsn: i.sacCode ?? "", quantity: String(i.quantity), price: String(i.unitPricePaise / 100), rate: String(i.gstRatePercent), serial: i.deviceSerial }))
      : [emptyLine(settings, "HARDWARE_SALE")]
  );
  const [includeGst, setIncludeGst] = React.useState(copy ? copy.pricesIncludeGst : settings.pricesIncludeGst);
  // Fixed when the form opens (a lazy initial value, so nothing impure runs while rendering)
  const [{ today, earliest, idempotencyKey }] = React.useState(() => ({
    today: inputDate(new Date().toISOString()),
    earliest: inputDate(new Date(Date.now() - settings.backdateDays * 86_400_000).toISOString()),
    idempotencyKey: crypto.randomUUID(), // a double click sends the same key, so only one invoice is made
  }));
  const [date, setDate] = React.useState(today);
  const [dueDate, setDueDate] = React.useState("");
  const [placeState, setPlaceState] = React.useState("");
  const [paid, setPaid] = React.useState(false);
  const [mode, setMode] = React.useState<ManualPaymentMode>("BANK_TRANSFER");
  const [reference, setReference] = React.useState("");
  const me = useMyAccess();
  const canPay = me.can("MANUAL_INVOICE_MARK_PAID", "MANUAL_INVOICE_MARK_PAID_OWN");
  const [busy, setBusy] = React.useState<"draft" | "issue" | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  const deposit = type === "SECURITY_DEPOSIT";
  const hasGst = !deposit && lines.some((l) => Number(l.rate) > 0);
  const walkInGstin = walkIn.gstin.trim().toUpperCase();
  const needsState =
    hasGst && (kind === "NEW" ? walkInGstin.length < 15 && !walkIn.stateCode : party !== null && "needsPlaceOfSupply" in party && party.needsPlaceOfSupply);
  const amounts = lines.map((l) => lineAmounts(l, deposit ? false : includeGst));
  const taxable = amounts.reduce((a, x) => a + x.taxable, 0);
  const gst = amounts.reduce((a, x) => a + x.gst, 0);
  const total = taxable + gst;

  const found = React.useRef(new Map<string, InvoiceParty>());
  const search = React.useCallback(
    async (q: string): Promise<SearchableOption[]> => {
      if (kind === "NEW") return [];
      const res = await getInvoicePartiesAction({ type: kind, search: q, limit: 20 });
      if (!res.success || !res.data) return [];
      for (const p of res.data.items) found.current.set(p.accountId, p);
      return res.data.items.map((p) => ({ value: p.accountId, label: p.name, subLabel: [p.code, p.gstin ? `GSTIN ${p.gstin}` : "No GSTIN"].filter(Boolean).join(" · ") }));
    },
    [kind]
  );
  const pick = (value: string, opt?: SearchableOption) => {
    if (!opt) return;
    setParty(found.current.get(value) ?? { accountId: value, name: opt.label, accountType: kind === "VENDOR" ? "VENDOR" : "CUSTOMER" });
  };

  const changeType = (t: ManualInvoiceType) => {
    const wasDeposit = deposit;
    setType(t);
    setLines((ls) =>
      ls.map((l) => {
        if (t === "SECURITY_DEPOSIT") return { ...l, rate: "0", hsn: "", description: l.description || "Security deposit for devices in custody" };
        if (wasDeposit) return { ...l, rate: String(settings.defaultGstRate), hsn: t === "HARDWARE_SALE" ? (settings.defaultHsn ?? "") : l.hsn };
        return l;
      })
    );
    if (t === "SECURITY_DEPOSIT") setIncludeGst(false);
  };
  const setLine = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const problem = (): string | null => {
    if (kind === "NEW") {
      if (walkIn.name.trim().length < 2) return "Enter the name of the person or company.";
      if (walkInGstin && !/^[0-9]{2}[A-Z0-9]{13}$/.test(walkInGstin)) return "The GSTIN must be 15 characters.";
      if (walkIn.pincode && !/^\d{6}$/.test(walkIn.pincode)) return "The pincode must be 6 digits.";
      if (deposit) return "A security deposit needs a vendor or customer account.";
    } else if (!party) return "Choose who this invoice is for.";
    if (type === "OTHER" && typeLabel.trim().length > 0 && typeLabel.trim().length < 2) return "Say what the invoice is for in a few more letters, or leave it empty.";
    if (purpose.trim().length < 3) return "Say what this invoice is for.";
    for (const [i, l] of lines.entries()) {
      if (l.description.trim().length < 2) return `Item ${i + 1}: add a description.`;
      if (!Number.isInteger(Number(l.quantity)) || Number(l.quantity) < 1) return `Item ${i + 1}: quantity must be a whole number, 1 or more.`;
      if (l.price === "" || !(Number(l.price) >= 0)) return `Item ${i + 1}: enter the price.`;
      if (l.hsn && !/^\d{4,8}$/.test(l.hsn)) return `Item ${i + 1}: HSN/SAC must be 4 to 8 digits.`;
    }
    if (total <= 0) return "The invoice total must be above zero.";
    if (needsState && !placeState) return "This person has no state on file. Choose the place of supply so GST can be worked out.";
    return null;
  };

  const submit = async (issueNow: boolean) => {
    const p = problem();
    if (p) return setError(p);
    setError(null);
    setBusy(issueNow ? "issue" : "draft");
    const input: ManualInvoiceInput = {
      ...(kind === "NEW"
        ? {
            buyer: {
              name: walkIn.name.trim(),
              phone: walkIn.phone.trim() || null,
              email: walkIn.email.trim() || null,
              gstin: walkInGstin || null,
              stateCode: !walkInGstin && walkIn.stateCode ? walkIn.stateCode : null,
              addressLine: walkIn.addressLine.trim() || null,
              city: walkIn.city.trim() || null,
              pincode: walkIn.pincode.trim() || null,
            },
          }
        : { buyerAccountId: party!.accountId }),
      type,
      typeLabel: type === "OTHER" ? (preBooking ? "Pre-booking" : typeLabel.trim() || null) : null,
      purpose: purpose.trim(),
      notes: notes.trim() || null,
      pricesIncludeGst: deposit ? false : includeGst,
      placeOfSupplyStateCode: needsState ? placeState : null,
      dueDate: dueDate ? startOfIstDay(dueDate) : null,
      lines: lines.map((l) => ({
        description: l.description.trim(),
        hsnSacCode: l.hsn.trim() || null,
        quantity: Number(l.quantity),
        unit: "pcs",
        unitPricePaise: rupeesToPaise(l.price),
        gstRatePercent: deposit ? 0 : Number(l.rate),
        deviceSerial: l.serial?.trim() || null,
      })),
      issueNow,
      ...(issueNow && date !== today ? { issueDate: startOfIstDay(date) } : {}),
      ...(issueNow && paid && canPay ? { payment: { paymentMode: mode, paymentReference: reference.trim() || null } } : {}),
      idempotencyKey,
    };
    const res = await createManualInvoiceAction(input);
    setBusy(null);
    if (res.success && res.data) {
      toast.success(issueNow ? `Invoice ${res.data.number ?? ""} created${paid ? " and marked paid" : ""}` : "Draft saved");
      onCreated?.(res.data);
      onClose();
    } else setError(res.error || "Could not create the invoice");
  };

  // Item table columns. A deposit has no HSN and no GST, so those columns go.
  const cols = deposit ? "grid-cols-[minmax(0,1fr)_72px_120px_110px_28px]" : "grid-cols-[minmax(0,1fr)_96px_72px_112px_92px_108px_28px]";
  const typeHint = TYPES.find((t) => t.value === type)?.hint;

  return (
    <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_320px]">
      {/* ── Left: who, what, items ── */}
      <div className="flex flex-col gap-5 p-6">
        <section>
          <h3 className="mb-2 text-xs font-semibold text-foreground">Who is it for?</h3>
          {preset ? (
            <p className="flex h-9 items-center rounded-md border border-border/60 bg-muted/30 px-3 text-xs">
              <span className="font-medium text-foreground">{preset.name}</span>
              <span className="ml-2 text-muted-foreground">{preset.accountType === "VENDOR" ? "Vendor" : "Customer"}</span>
            </p>
          ) : (
            <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-2">
              <div className={`${SEGMENT_TRACK} h-9`}>
                {(["CUSTOMER", "VENDOR", "NEW"] as const).map((k) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => {
                      setKind(k);
                      setParty(null);
                      if (k === "NEW" && type === "SECURITY_DEPOSIT") changeType("HARDWARE_SALE");
                    }}
                    className={`${segmentItem(kind === k)} h-8 px-3`}
                  >
                    {k === "CUSTOMER" ? "Customer" : k === "VENDOR" ? "Vendor" : "No account yet"}
                  </button>
                ))}
              </div>
              {kind === "NEW" ? (
                <p className="text-[12px] text-muted-foreground">For someone who is not a customer or vendor yet, like a pre-booking. Type their details below.</p>
              ) : (
              <SearchableSelect
                key={kind}
                value={party?.accountId ?? ""}
                selectedOption={party ? { value: party.accountId, label: party.name } : null}
                onSearch={search}
                onValueChange={pick}
                placeholder={kind === "CUSTOMER" ? "Search a customer by name..." : "Search a vendor by name or code..."}
                searchPlaceholder="Type a name..."
              />
              )}
            </div>
          )}
          {!preset && kind === "NEW" && (
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={LABEL}>Name (person or company)</label>
                <input className={FIELD} value={walkIn.name} onChange={(e) => setWalk({ name: e.target.value })} maxLength={200} aria-label="Buyer name" />
              </div>
              <div>
                <label className={LABEL}>Phone (optional)</label>
                <input className={FIELD} value={walkIn.phone} onChange={(e) => setWalk({ phone: e.target.value })} maxLength={20} />
              </div>
              <div>
                <label className={LABEL}>Email (optional)</label>
                <input className={FIELD} type="email" value={walkIn.email} onChange={(e) => setWalk({ email: e.target.value })} maxLength={200} />
              </div>
              <div>
                <label className={LABEL}>GSTIN (optional)</label>
                <input className={`${FIELD} font-mono uppercase`} value={walkIn.gstin} onChange={(e) => setWalk({ gstin: e.target.value })} maxLength={15} />
              </div>
              <div>
                <label className={LABEL}>State{walkInGstin.length >= 15 ? " (from GSTIN)" : ""}</label>
                <select className={FIELD} value={walkIn.stateCode} disabled={walkInGstin.length >= 15} onChange={(e) => setWalk({ stateCode: e.target.value })}>
                  <option value="">Choose a state...</option>
                  {states.map((st) => (
                    <option key={st.code} value={st.code}>
                      {st.name} ({st.code})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className={LABEL}>Address (optional)</label>
                <input className={FIELD} value={walkIn.addressLine} onChange={(e) => setWalk({ addressLine: e.target.value })} maxLength={300} />
              </div>
              <div>
                <label className={LABEL}>City (optional)</label>
                <input className={FIELD} value={walkIn.city} onChange={(e) => setWalk({ city: e.target.value })} maxLength={100} />
              </div>
              <div>
                <label className={LABEL}>Pincode (optional)</label>
                <input className={FIELD} value={walkIn.pincode} onChange={(e) => setWalk({ pincode: e.target.value.replace(/\D/g, "") })} maxLength={6} inputMode="numeric" />
              </div>
            </div>
          )}
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold text-foreground">What is it for?</h3>
          <div className="grid gap-2 sm:grid-cols-[200px_minmax(0,1fr)]">
            <div>
              <label className={LABEL}>Type</label>
              <select
                className={FIELD}
                value={preBooking ? PRE_BOOKING : type}
                onChange={(e) => {
                  const v = e.target.value;
                  setPreBooking(v === PRE_BOOKING);
                  changeType(v === PRE_BOOKING ? "OTHER" : (v as ManualInvoiceType));
                }}
              >
                {TYPE_OPTIONS.filter((t) => !(kind === "NEW" && t.value === "SECURITY_DEPOSIT")).map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className={LABEL}>Reason (kept on the record)</label>
              <input className={FIELD} value={purpose} onChange={(e) => setPurpose(e.target.value)} maxLength={500} placeholder="One-time sale of 2 EdgeBox units" />
            </div>
          </div>
          {type === "OTHER" && !preBooking && (
            <div className="mt-2">
              <label className={LABEL}>What is it? (optional, shown on the invoice)</label>
              <input className={FIELD} value={typeLabel} onChange={(e) => setTypeLabel(e.target.value)} maxLength={60} placeholder="Pre-booking" aria-label="What kind of invoice" />
            </div>
          )}
          <p className="mt-1.5 text-[12px] text-muted-foreground">{preBooking ? PRE_BOOKING_HINT : typeHint}</p>
        </section>

        <section>
          <h3 className="mb-2 text-xs font-semibold text-foreground">Items</h3>
          <div className="overflow-x-auto">
            <div className="min-w-[640px]">
              <div className={`grid ${cols} gap-2 pb-1 text-[12px] font-medium text-muted-foreground`}>
                <span>Description</span>
                {!deposit && <span>HSN/SAC</span>}
                <span className="text-right">Qty</span>
                <span className="text-right">Price (₹){!deposit && (includeGst ? " incl. GST" : " excl. GST")}</span>
                {!deposit && <span>GST</span>}
                <span className="text-right">Amount</span>
                <span />
              </div>
              <div className="flex flex-col gap-2">
                {lines.map((l, i) => (
                  <div key={l.key}>
                    <div className={`grid ${cols} items-center gap-2`}>
                      <input className={FIELD} value={l.description} onChange={(e) => setLine(l.key, { description: e.target.value })} maxLength={300} placeholder="KavachX EdgeBox (4 camera)" aria-label={`Item ${i + 1} description`} />
                      {!deposit && <input className={`${FIELD} font-mono`} value={l.hsn} onChange={(e) => setLine(l.key, { hsn: e.target.value.replace(/\D/g, "") })} maxLength={8} aria-label={`Item ${i + 1} HSN or SAC`} />}
                      <input className={NUM} type="number" min={1} step={1} value={l.quantity} onChange={(e) => setLine(l.key, { quantity: e.target.value })} aria-label={`Item ${i + 1} quantity`} />
                      <input className={NUM} type="number" min={0} step="0.01" value={l.price} onChange={(e) => setLine(l.key, { price: e.target.value })} placeholder="0.00" aria-label={`Item ${i + 1} price`} />
                      {!deposit && (
                        <select className={`${FIELD} pr-1`} value={l.rate} onChange={(e) => setLine(l.key, { rate: e.target.value })} aria-label={`Item ${i + 1} GST rate`}>
                          {settings.gstRates.map((r) => (
                            <option key={r} value={r}>
                              {r}%
                            </option>
                          ))}
                        </select>
                      )}
                      <span className="text-right text-xs tabular-nums text-foreground">{formatRupees(amounts[i].taxable + amounts[i].gst)}</span>
                      <button type="button" aria-label={`Remove item ${i + 1}`} disabled={lines.length === 1} onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="flex size-7 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-30">
                        <X className="size-3.5" />
                      </button>
                    </div>
                    {type === "HARDWARE_SALE" &&
                      (l.serial === null ? (
                        <button type="button" onClick={() => setLine(l.key, { serial: "" })} className="mt-1 text-[12px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                          + Add the device serial number
                        </button>
                      ) : (
                        <input className={`${FIELD} mt-1.5 font-mono`} value={l.serial} onChange={(e) => setLine(l.key, { serial: e.target.value })} maxLength={64} placeholder="Device serial number, printed under the item" aria-label={`Item ${i + 1} serial number`} />
                      ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={() => setLines((ls) => [...ls, emptyLine(settings, type)])} className="mt-2 h-8 gap-1.5 px-2 text-xs font-normal">
            <Plus className="size-3.5" />
            Add another item
          </Button>
        </section>

        <section>
          <label className={LABEL}>Note on the invoice (optional)</label>
          <input className={FIELD} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </section>
      </div>

      {/* ── Right: dates, payment, total, buttons ── */}
      <aside className="flex flex-col gap-4 border-t border-border/60 bg-muted/20 p-6 lg:border-l lg:border-t-0">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={LABEL}>Invoice date</label>
            <input className={FIELD} type="date" value={date} min={earliest} max={today} onChange={(e) => setDate(e.target.value || today)} />
          </div>
          <div>
            <label className={LABEL}>Due date</label>
            <input className={FIELD} type="date" value={dueDate} min={date} onChange={(e) => setDueDate(e.target.value)} />
          </div>
          <p className="col-span-2 -mt-1 text-[12px] text-muted-foreground">
            {settings.backdateDays === 0 ? "Invoices can only be dated today." : `Dated today or up to ${settings.backdateDays} days back.`}{" "}
            {dueDate === "" && (settings.dueDays != null ? `No due date: ${settings.dueDays} days after the invoice date.` : "No due date.")}
          </p>
        </div>

        {!deposit && (
          <div>
            <label className={LABEL}>The prices you typed</label>
            <select className={FIELD} value={includeGst ? "in" : "ex"} onChange={(e) => setIncludeGst(e.target.value === "in")}>
              <option value="ex">Do not include GST</option>
              <option value="in">Already include GST</option>
            </select>
          </div>
        )}

        {needsState && (
          <div>
            <label className={LABEL}>Place of supply (state)</label>
            <select className={FIELD} value={placeState} onChange={(e) => setPlaceState(e.target.value)}>
              <option value="">Choose a state...</option>
              {states.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name} ({s.code})
                </option>
              ))}
            </select>
            <p className="mt-1 text-[12px] text-muted-foreground">{kind === "NEW" ? "GST needs a state. Give a GSTIN or a state." : "This person has no state on file, and the invoice has GST."}</p>
          </div>
        )}

        {canPay && (
          <div className="rounded-md border border-border/60 bg-background p-3">
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input type="checkbox" checked={paid} onChange={(e) => setPaid(e.target.checked)} className="size-3.5" />
              Already paid
            </label>
            {paid ? (
              <div className="mt-2 grid gap-2">
                <select className={FIELD} value={mode} onChange={(e) => setMode(e.target.value as ManualPaymentMode)} aria-label="How it was paid">
                  {MODES.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <input className={FIELD} value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} placeholder="Reference (optional)" aria-label="Payment reference" />
              </div>
            ) : (
              <p className="mt-1 text-[12px] text-muted-foreground">Leave unticked to send it as unpaid. You can mark it paid later.</p>
            )}
          </div>
        )}

        <div className="mt-auto flex flex-col gap-3">
          <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-xs">
            <dt className="text-muted-foreground">Value</dt>
            <dd className="text-right tabular-nums">{formatRupees(taxable)}</dd>
            {!deposit && (
              <>
                <dt className="text-muted-foreground">GST</dt>
                <dd className="text-right tabular-nums">{formatRupees(gst)}</dd>
              </>
            )}
            <dt className="border-t border-border/60 pt-1.5 text-sm font-semibold">Total</dt>
            <dd className="border-t border-border/60 pt-1.5 text-right text-sm font-semibold tabular-nums">{formatRupees(total)}</dd>
          </dl>
          <ErrorBox message={error} />
          <Button type="button" size="sm" onClick={() => submit(true)} disabled={busy !== null} className="h-9 w-full gap-1.5 text-xs">
            {busy === "issue" && <Loader2 className="size-3.5 animate-spin" />}
            {paid ? "Create and mark paid" : "Create invoice"}
          </Button>
          <div className="grid grid-cols-2 gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => submit(false)} disabled={busy !== null} className="h-8 gap-1.5 text-xs font-normal">
              {busy === "draft" && <Loader2 className="size-3.5 animate-spin" />}
              Save as draft
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy !== null} className="h-8 text-xs font-normal">
              Cancel
            </Button>
          </div>
          <p className="text-[11px] leading-snug text-muted-foreground">Amounts are a preview. The exact figures are fixed when the invoice is created.</p>
        </div>
      </aside>
    </div>
  );
}
