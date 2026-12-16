"use client";

import * as React from "react";
import { toast } from "sonner";
import { CheckCircle2, Circle, Loader2 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { PageHeader } from "@/components/dashboard/list-page";
import { backfillReferralsAction, publishTermsAction, saveCompanyAction, updateFinanceSettingsAction } from "@/lib/actions/finance.actions";
import type { BackfillResult, FinanceConfig, TermsList, TermsVersionDetail } from "@/lib/finance-types";
import type { GstState } from "@/lib/types";
import { ErrorBox, Field, SELECT_CLASS, SectionCard, TEXTAREA_CLASS, formatDate, inputDate, startOfIstDay } from "./finance-ui";
import { TermsViewer } from "./terms-viewer";

type Section = "company" | "numbering" | "terms" | "payouts" | "manual" | "golive";

export function FinanceSettingsClient({ config: initialConfig, terms: initialTerms, states }: { config: FinanceConfig | null; terms: TermsList | null; states: GstState[] }) {
  const [config, setConfig] = React.useState(initialConfig);
  const [terms, setTerms] = React.useState(initialTerms);
  const [section, setSection] = React.useState<Section>(() => {
    if (!initialConfig?.company) return "company";
    if (!initialConfig.invoiceSacCode || !initialConfig.invoiceNumberPrefix || !initialConfig.invoicingStartsAt) return "numbering";
    if (!initialTerms?.current) return "terms";
    return "company";
  });
  if (!config) return <p className="text-xs text-muted-foreground">Could not load the finance settings.</p>;

  const steps: Array<{ key: Section; title: string; text: string; done: boolean; optional?: boolean }> = [
    { key: "company", title: "Company details", text: "Who the invoices come from", done: !!config.company?.gstin && !!config.company.addressLine },
    { key: "numbering", title: "Numbering and rules", text: "Prefix, SAC code, go-live date, hold and validity", done: !!config.invoiceSacCode && !!config.invoiceNumberPrefix && !!config.invoicingStartsAt },
    { key: "terms", title: "Commission terms", text: "The text vendors accept", done: !!terms?.current },
    { key: "payouts", title: "Payouts and tax", text: "TDS, GST and minimum withdrawal. Needed before the first settlement", done: config.payoutReady, optional: true },
    { key: "manual", title: "Manual invoices", text: "Back-dating limit, GST rates and defaults for one-time invoices", done: false, optional: true },
    { key: "golive", title: "Going live", text: "Referrals for existing customers", done: false, optional: true },
  ];
  const required = steps.filter((x) => !x.optional);
  const doneCount = required.filter((x) => x.done).length;

  return (
    <div className="flex flex-col gap-4">
      <PageHeader title="Finance settings" subtitle="Set these up once. Invoices start being written when the first three are done." />

      <div className="rounded-lg border border-border/80 bg-card p-3">
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-xs font-medium text-foreground">
            Setup: {doneCount} of {required.length} done
            {doneCount === required.length && config.invoicingReady && " · invoicing is on"}
          </p>
          <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${(doneCount / required.length) * 100}%` }} />
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {steps.map((st, i) => {
            const active = section === st.key;
            return (
              <button
                key={st.key}
                type="button"
                onClick={() => setSection(st.key)}
                aria-current={active ? "step" : undefined}
                className={`flex items-start gap-2.5 rounded-md border p-2.5 text-left transition-colors ${active ? "border-primary/50 bg-primary/5" : "border-border/60 hover:bg-muted/40"}`}
              >
                {st.done ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <Circle className="mt-0.5 size-4 shrink-0 text-muted-foreground/50" />}
                <span>
                  <span className="block text-xs font-medium text-foreground">
                    {i + 1}. {st.title}
                    {st.optional && <span className="ml-1 font-normal text-muted-foreground">(optional)</span>}
                  </span>
                  <span className="block text-[12px] text-muted-foreground">{st.text}</span>
                </span>
              </button>
            );
          })}
        </div>
        {!config.invoicingReady && config.missing.length > 0 && (
          <p className="mt-3 text-[12px] text-muted-foreground">Still missing: {config.missing.join(" · ")}</p>
        )}
      </div>

      {section === "company" && <CompanyForm config={config} states={states} onSaved={setConfig} />}
      {section === "numbering" && <SettingsForm config={config} onSaved={setConfig} />}
      {section === "terms" && <TermsSection terms={terms} onPublished={(t) => setTerms(t)} />}
      {section === "payouts" && <PayoutSettingsForm config={config} onSaved={setConfig} />}
      {section === "manual" && <ManualInvoiceSettingsForm config={config} onSaved={setConfig} />}
      {section === "golive" && <GoLiveTools />}
    </div>
  );
}

// ─── Manual invoices ─────────────────────────────────────────

const ALL_RATES = [0, 5, 12, 18, 28];

function ManualInvoiceSettingsForm({ config, onSaved }: { config: FinanceConfig; onSaved: (c: FinanceConfig) => void }) {
  const m = config.manualInvoice;
  const [backdate, setBackdate] = React.useState(String(m.backdateDays));
  const [rates, setRates] = React.useState<number[]>(m.gstRates);
  const [defaultRate, setDefaultRate] = React.useState(String(m.defaultGstRate));
  const [hsn, setHsn] = React.useState(m.defaultHsn ?? "");
  const [dueDays, setDueDays] = React.useState(m.dueDays === null ? "" : String(m.dueDays));
  const [includeGst, setIncludeGst] = React.useState(m.pricesIncludeGst);
  const [note, setNote] = React.useState(m.paymentNote ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const toggle = (r: number) => setRates((cur) => (cur.includes(r) ? cur.filter((x) => x !== r) : [...cur, r].sort((a, b) => a - b)));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const days = Number(backdate);
    if (!Number.isInteger(days) || days < 0 || days > 90) return setError("Back-dating must be a whole number from 0 to 90 days.");
    if (rates.length === 0) return setError("Allow at least one GST rate.");
    if (!rates.includes(Number(defaultRate))) return setError("The default GST rate must be one of the allowed rates.");
    setSaving(true);
    const res = await updateFinanceSettingsAction({
      manualInvoiceBackdateDays: days,
      manualInvoiceGstRates: rates,
      manualInvoiceDefaultGstRate: Number(defaultRate),
      manualInvoiceDefaultHsn: hsn.trim() || null,
      manualInvoiceDueDays: dueDays === "" ? null : Math.round(Number(dueDays)),
      manualInvoicePricesIncludeGst: includeGst,
      manualInvoicePaymentNote: note.trim() || null,
    });
    setSaving(false);
    if (res.success && res.data) {
      onSaved(res.data);
      toast.success("Manual invoice settings saved");
    } else setError(res.error || "Could not save");
  };

  return (
    <SectionCard title="Manual invoices" subtitle="How one-time invoices (a device sold once, a security deposit, a service) behave. These are rules, not suggestions: the server refuses anything outside them. Invoices already issued are never changed.">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="How far back an invoice may be dated (days)" hint="0 means today only. The most you can set is 90. An invoice can never be dated in the future or in an earlier financial year (that year's GST returns are already filed).">
          <Input type="number" min={0} max={90} step={1} value={backdate} onChange={(e) => setBackdate(e.target.value)} className="text-xs" />
        </Field>
        <Field label="GST rates you can choose" hint="Untick the rates you never use, so they cannot be picked by mistake. A security deposit is always 0%.">
          <div className="flex flex-wrap gap-3 pt-1">
            {ALL_RATES.map((r) => (
              <label key={r} className="flex items-center gap-1.5 text-xs">
                <input type="checkbox" checked={rates.includes(r)} onChange={() => toggle(r)} className="size-3.5" />
                {r}%
              </label>
            ))}
          </div>
        </Field>
        <Field label="Default GST rate" hint="Filled in on new items. 18% is usual for hardware and services.">
          <select className={SELECT_CLASS} value={defaultRate} onChange={(e) => setDefaultRate(e.target.value)}>
            {ALL_RATES.filter((r) => rates.includes(r)).map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </select>
        </Field>
        <Field label="Default HSN for hardware" hint="Optional. 4 to 8 digits, filled in on hardware items. Ask your CA for the code for your device.">
          <Input value={hsn} onChange={(e) => setHsn(e.target.value.replace(/\D/g, ""))} maxLength={8} className="font-mono text-xs" />
        </Field>
        <Field label="Payment due after (days)" hint="Optional. The due date printed when you do not pick one. Empty means no due date.">
          <Input type="number" min={0} max={365} step={1} value={dueDays} onChange={(e) => setDueDays(e.target.value)} className="text-xs" />
        </Field>
        <Field label="Prices you type" hint="The starting choice on the form. You can still change it per invoice.">
          <select className={SELECT_CLASS} value={includeGst ? "in" : "ex"} onChange={(e) => setIncludeGst(e.target.value === "in")}>
            <option value="ex">Without GST (GST added on top)</option>
            <option value="in">With GST (GST is inside)</option>
          </select>
        </Field>
        <div className="sm:col-span-2">
          <Field label="How to pay (optional)" hint="For example your bank or UPI details. Printed only on invoices that are not paid yet, so it is only useful when you issue an invoice first and the customer pays later. Leave it empty if you always collect payment before invoicing. Subscriptions are paid in the app and never show this.">
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} className={TEXTAREA_CLASS} />
          </Field>
        </div>
        <div className="flex items-end justify-end gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={saving} className="h-8 gap-1.5 text-xs font-normal">
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save manual invoice settings
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorBox message={error} />
        </div>
      </form>
    </SectionCard>
  );
}

// ─── Company ─────────────────────────────────────────────────

function CompanyForm({ config, states, onSaved }: { config: FinanceConfig; states: GstState[]; onSaved: (c: FinanceConfig) => void }) {
  const c = config.company;
  const [legalName, setLegalName] = React.useState(c?.legalName ?? "");
  const [gstin, setGstin] = React.useState(c?.gstin ?? "");
  const [stateCode, setStateCode] = React.useState(c?.stateCode ?? "");
  const [addressLine, setAddressLine] = React.useState(c?.addressLine ?? "");
  const [city, setCity] = React.useState(c?.city ?? "");
  const [pincode, setPincode] = React.useState(c?.pincode ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const res = await saveCompanyAction({ legalName, gstin, stateCode, addressLine, city, pincode });
    setSaving(false);
    if (res.success && res.data) {
      onSaved(res.data);
      toast.success("Company details saved");
    } else setError(res.error || "Could not save");
  };

  return (
    <SectionCard title="Company details" subtitle="Printed as the seller on every invoice. Each invoice keeps a copy as it was when issued, so a later change never rewrites old invoices.">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="Legal name">
          <Input value={legalName} onChange={(e) => setLegalName(e.target.value)} className="text-xs" required />
        </Field>
        <Field label="GSTIN" hint="15 characters. The first two digits must match the state.">
          <Input value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} className="font-mono text-xs" maxLength={15} required />
        </Field>
        <Field label="State" hint="Decides CGST + SGST (same state) or IGST (another state).">
          <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className={SELECT_CLASS} required>
            <option value="">Choose a state</option>
            {states.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Pincode">
          <Input value={pincode} onChange={(e) => setPincode(e.target.value.replace(/\D/g, ""))} className="text-xs" maxLength={6} required />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Address">
            <Input value={addressLine} onChange={(e) => setAddressLine(e.target.value)} className="text-xs" required />
          </Field>
        </div>
        <Field label="City">
          <Input value={city} onChange={(e) => setCity(e.target.value)} className="text-xs" required />
        </Field>
        <div className="flex items-end justify-end sm:col-span-2">
          <Button type="submit" size="sm" disabled={saving} className="h-8 gap-1.5 text-xs font-normal">
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save company details
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorBox message={error} />
        </div>
      </form>
    </SectionCard>
  );
}

// ─── Settings ────────────────────────────────────────────────

function SettingsForm({ config, onSaved }: { config: FinanceConfig; onSaved: (c: FinanceConfig) => void }) {
  const [sac, setSac] = React.useState(config.invoiceSacCode ?? "");
  const [prefix, setPrefix] = React.useState(config.invoiceNumberPrefix ?? "");
  const [startsAt, setStartsAt] = React.useState(inputDate(config.invoicingStartsAt));
  const [validity, setValidity] = React.useState(String(config.referralValidityMonths));
  const [hold, setHold] = React.useState(String(config.holdDays));
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const body: Parameters<typeof updateFinanceSettingsAction>[0] = {
      referralValidityMonths: Number(validity),
      holdDays: Number(hold),
    };
    if (sac.trim()) body.invoiceSacCode = sac.trim();
    if (prefix.trim()) body.invoiceNumberPrefix = prefix.trim();
    if (startsAt) body.invoicingStartsAt = startOfIstDay(startsAt);
    const res = await updateFinanceSettingsAction(body);
    setSaving(false);
    if (res.success && res.data) {
      onSaved(res.data);
      toast.success("Settings saved");
    } else setError(res.error || "Could not save");
  };

  return (
    <SectionCard title="Invoice numbering, hold and validity">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <Field label="Invoice prefix" hint="1 to 3 letters or digits, for example KX. Invoice numbers look like KX/26-27/000123. Locked once an invoice exists.">
          <Input value={prefix} onChange={(e) => setPrefix(e.target.value.toUpperCase())} className="font-mono text-xs" maxLength={3} />
        </Field>
        <Field label="SAC code" hint="The service code printed on invoices, 4 to 8 digits. Ask your CA.">
          <Input value={sac} onChange={(e) => setSac(e.target.value.replace(/\D/g, ""))} className="font-mono text-xs" maxLength={8} />
        </Field>
        <Field label="Invoicing starts on" hint="Payments captured before this day are never invoiced (the go-live date). Locked once an invoice exists.">
          <Input type="date" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} className="text-xs" />
        </Field>
        <div />
        <Field label="Referral validity (months)" hint="How long a referral stays pending. A purchase inside this time earns the bonus. Applies to new referrals only.">
          <Input type="number" min={1} max={36} value={validity} onChange={(e) => setValidity(e.target.value)} className="text-xs" />
        </Field>
        <Field label="Hold (days)" hint="Days a commission or bonus waits before it can be paid. Applies to new entries only.">
          <Input type="number" min={0} max={90} value={hold} onChange={(e) => setHold(e.target.value)} className="text-xs" />
        </Field>
        <div className="flex items-end justify-between gap-2 sm:col-span-2">
          <p className="text-[12px] text-muted-foreground">{config.invoicingStartsAt ? `Invoicing starts ${formatDate(config.invoicingStartsAt)}.` : "Invoicing start date is not set."}</p>
          <Button type="submit" size="sm" disabled={saving} className="h-8 gap-1.5 text-xs font-normal">
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save settings
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorBox message={error} />
        </div>
      </form>
    </SectionCard>
  );
}

// ─── Payouts and tax ─────────────────────────────────────────

const rupeesFromPaise = (paise: number | null) => (paise === null ? "" : String(paise / 100));
const percentFromBpsText = (bps: number | null) => (bps === null ? "" : String(bps / 100));

function PayoutSettingsForm({ config, onSaved }: { config: FinanceConfig; onSaved: (c: FinanceConfig) => void }) {
  const p = config.payout;
  const [minimum, setMinimum] = React.useState(rupeesFromPaise(p.payoutMinimumPaise));
  const [section, setSection] = React.useState(p.tdsSection ?? "");
  const [rate, setRate] = React.useState(percentFromBpsText(p.tdsRateBps));
  const [noPanRate, setNoPanRate] = React.useState(percentFromBpsText(p.tdsNoPanRateBps));
  const [threshold, setThreshold] = React.useState(rupeesFromPaise(p.tdsAnnualThresholdPaise));
  const [gst, setGst] = React.useState(p.commissionGstRatePercent === null ? "" : String(p.commissionGstRatePercent));
  const [commissionSac, setCommissionSac] = React.useState(p.commissionSacCode ?? "");
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const body: Parameters<typeof updateFinanceSettingsAction>[0] = {};
    if (minimum !== "") body.payoutMinimumPaise = Math.round(Number(minimum) * 100);
    if (section.trim()) body.tdsSection = section.trim();
    if (rate !== "") body.tdsRateBps = Math.round(Number(rate) * 100);
    if (noPanRate !== "") body.tdsNoPanRateBps = Math.round(Number(noPanRate) * 100);
    if (threshold !== "") body.tdsAnnualThresholdPaise = Math.round(Number(threshold) * 100);
    if (gst !== "") body.commissionGstRatePercent = Math.round(Number(gst));
    if (commissionSac.trim()) body.commissionSacCode = commissionSac.trim();
    const res = await updateFinanceSettingsAction(body);
    setSaving(false);
    if (res.success && res.data) {
      onSaved(res.data);
      toast.success("Payout settings saved");
    } else setError(res.error || "Could not save");
  };

  return (
    <SectionCard title="Payouts and tax" subtitle="Used when commission is settled each month. Each statement keeps the values it was made with, so changing them later never changes an old statement.">
      <form onSubmit={save} className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-foreground sm:col-span-2">
          Nothing here is assumed. Ask your CA for the TDS section, rates and yearly limit, for the GST rate inside vendor commission, and for the SAC code of the commission invoice, then enter them. The monthly settlement does not run until the first six are set.
          {!config.payoutReady && config.payoutMissing.length > 0 && <span className="mt-1 block text-muted-foreground">Still missing: {config.payoutMissing.join(" · ")}</span>}
        </div>
        <Field label="Minimum withdrawal (₹)" hint="The smallest amount a vendor can ask to take out. Settlements happen whatever the amount, because tax cannot wait.">
          <Input type="number" min={0} step="1" value={minimum} onChange={(e) => setMinimum(e.target.value)} className="text-xs" />
        </Field>
        <Field label="TDS section" hint="Write it the way your CA does, for example 393(1). Printed on the statement.">
          <Input value={section} onChange={(e) => setSection(e.target.value.toUpperCase())} className="font-mono text-xs" maxLength={20} />
        </Field>
        <Field label="TDS rate (%)" hint="The standard rate on commission.">
          <Input type="number" min={0} max={100} step="0.01" value={rate} onChange={(e) => setRate(e.target.value)} className="text-xs" />
        </Field>
        <Field label="TDS rate when the PAN is not valid (%)" hint="The higher rate the law requires without a valid PAN.">
          <Input type="number" min={0} max={100} step="0.01" value={noPanRate} onChange={(e) => setNoPanRate(e.target.value)} className="text-xs" />
        </Field>
        <Field label="TDS yearly limit (₹)" hint="No TDS while a vendor's total for the financial year is at or under this. The statement that takes them over it deducts on the whole year so far.">
          <Input type="number" min={0} step="1" value={threshold} onChange={(e) => setThreshold(e.target.value)} className="text-xs" />
        </Field>
        <Field label="GST inside vendor commission (%)" hint="The commission is all-in for every vendor, registered or not: 18% means the amount is split as amount / 1.18 plus GST, and TDS is on the part without GST. Needed before any settlement. 0 to 28.">
          <Input type="number" min={0} max={28} step="1" value={gst} onChange={(e) => setGst(e.target.value)} className="text-xs" />
        </Field>
        <Field label="SAC code for commission invoices" hint="The service code printed on the tax invoices we prepare for GST-registered vendors, 4 to 8 digits. Ask your CA. Needed before such a vendor can be settled.">
          <Input value={commissionSac} onChange={(e) => setCommissionSac(e.target.value.replace(/\D/g, ""))} className="font-mono text-xs" maxLength={8} />
        </Field>
        <div className="flex items-end justify-end gap-2 sm:col-span-2">
          <Button type="submit" size="sm" disabled={saving} className="h-8 gap-1.5 text-xs font-normal">
            {saving && <Loader2 className="size-3.5 animate-spin" />}
            Save payout settings
          </Button>
        </div>
        <div className="sm:col-span-2">
          <ErrorBox message={error} />
        </div>
      </form>
    </SectionCard>
  );
}

// ─── Terms ───────────────────────────────────────────────────

function TermsSection({ terms, onPublished }: { terms: TermsList | null; onPublished: (t: TermsList | null) => void }) {
  const [version, setVersion] = React.useState("");
  const [body, setBody] = React.useState("");
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [viewing, setViewing] = React.useState<string | null>(null);
  const [publishing, setPublishing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  /** Copy a version's text into the form and suggest the next number (1.0 becomes 1.1), so a change starts from what vendors accepted. */
  const useAsStart = (d: TermsVersionDetail) => {
    const m = d.version.match(/^(\d+)\.(\d+)$/);
    setVersion(m ? `${m[1]}.${Number(m[2]) + 1}` : "");
    setBody(d.bodyMarkdown);
    setViewing(null);
    toast.message("The text was copied into the form below. Change it, then publish it as a new version.");
  };

  const publish = async () => {
    setPublishing(true);
    setError(null);
    const res = await publishTermsAction({ version: version.trim(), bodyMarkdown: body });
    setPublishing(false);
    setConfirmOpen(false);
    if (res.success && res.data) {
      toast.success(`Version ${res.data.version} published. Vendors accept it in the vendor app.`);
      onPublished({ current: res.data.version, vendorsTotal: terms?.vendorsTotal ?? 0, versions: [{ version: res.data.version, publishedAt: res.data.publishedAt, createdByUserId: "", _count: { acceptances: 0 } }, ...(terms?.versions ?? [])] });
      setVersion("");
      setBody("");
    } else setError(res.error || "Could not publish");
  };

  return (
    <SectionCard title="Vendor commission terms" subtitle="The text vendors accept. Each publish is a new version; the newest is the current one and old versions are kept forever as proof. A new deal can only be approved after the vendor accepted the current version, and each deal records which version it was approved under. Publishing a new version does not stop deals that are already running.">
      <div className="mb-4 overflow-hidden rounded-md border border-border/50">
        <table className="w-full text-left text-xs">
          <thead className="bg-muted/30 text-[12px] uppercase tracking-wider text-muted-foreground">
            <tr>
              <th className="px-3 py-2 font-medium">Version</th>
              <th className="px-3 py-2 font-medium">Published</th>
              <th className="px-3 py-2 text-right font-medium">Accepted by</th>
              <th className="px-3 py-2" aria-label="View" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border/40">
            {!terms || terms.versions.length === 0 ? (
              <tr>
                <td colSpan={4} className="px-3 py-4 text-center text-muted-foreground">
                  No terms published yet. Publish the reviewed text below.
                </td>
              </tr>
            ) : (
              terms.versions.map((v) => (
                <tr key={v.version}>
                  <td className="px-3 py-2 font-mono">
                    {v.version} {terms.current === v.version && <Badge variant="success" className="ml-1 px-1.5 py-0 text-[11px]">Current</Badge>}
                  </td>
                  <td className="px-3 py-2 text-muted-foreground">{formatDate(v.publishedAt)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {v._count.acceptances} of {terms.vendorsTotal} vendors
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button size="xs" variant="outline" onClick={() => setViewing(v.version)} className="font-normal">
                      View text
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      <div className="grid gap-3">
        <Field label="New version number" hint="Never reused. Example: 1.0, then 1.1.">
          <Input value={version} onChange={(e) => setVersion(e.target.value)} className="max-w-48 font-mono text-xs" maxLength={20} />
        </Field>
        <Field label="Terms text (Markdown)" hint="Publish only text a lawyer and your CA have reviewed.">
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={10} className={TEXTAREA_CLASS} />
        </Field>
        <ErrorBox message={error} />
        <div className="flex justify-end">
          <Button size="sm" disabled={!version.trim() || body.trim().length < 20} onClick={() => setConfirmOpen(true)} className="h-8 text-xs font-normal">
            Publish new version
          </Button>
        </div>
      </div>
      <TermsViewer version={viewing} onClose={() => setViewing(null)} onUseAsStart={useAsStart} />
      <ConfirmModal
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title={`Publish version ${version.trim()}?`}
        description="Every vendor will have to accept this version before you can approve their next deal. A published version cannot be edited or removed."
        confirmText="Publish"
        variant="warning"
        loading={publishing}
        onConfirm={publish}
      />
    </SectionCard>
  );
}

// ─── Going live ──────────────────────────────────────────────

function GoLiveTools() {
  const [result, setResult] = React.useState<BackfillResult | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [applyOpen, setApplyOpen] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const dryRun = async () => {
    setLoading(true);
    setError(null);
    const res = await backfillReferralsAction({ dryRun: true });
    setLoading(false);
    if (res.success && res.data) setResult(res.data);
    else setError(res.error || "The check failed");
  };
  const apply = async () => {
    setLoading(true);
    const res = await backfillReferralsAction({ dryRun: false });
    setLoading(false);
    setApplyOpen(false);
    if (res.success && res.data) {
      setResult(res.data);
      toast.success(`${res.data.created} referrals created`);
    } else setError(res.error || "The back-fill failed");
  };

  return (
    <SectionCard
      title="Going live: referrals for existing customers"
      subtitle="Customers a vendor brought in before this feature have no referral record, so their NEW subscriptions would earn nothing. This creates the records."
    >
      <ul className="mb-3 list-disc space-y-0.5 pl-4 text-xs text-muted-foreground">
        <li>A customer who already subscribed is recorded as already converted: their new subscriptions earn commission, but no bonus can ever be earned.</li>
        <li>A customer who never subscribed is recorded as pending, with a fresh validity window from today.</li>
        <li>Always check first. Running it again does nothing for customers that already have a record.</li>
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="outline" disabled={loading} onClick={dryRun} className="h-8 gap-1.5 text-xs font-normal">
          {loading && <Loader2 className="size-3.5 animate-spin" />}
          Check (changes nothing)
        </Button>
        <Button size="sm" disabled={loading || !result || !result.dryRun || result.customers === 0} onClick={() => setApplyOpen(true)} className="h-8 text-xs font-normal">
          Create the referrals
        </Button>
      </div>
      {result && (
        <div className="mt-3 rounded-md border border-border/50 bg-muted/20 p-3 text-xs">
          <p className="font-medium text-foreground">
            {result.dryRun ? "Check result (nothing was changed)" : "Done"}: {result.customers} customers
            {result.dryRun ? "" : `, ${result.created} created`}
          </p>
          <p className="text-muted-foreground">
            {result.alreadyConverted} already converted, {result.pending} pending.
          </p>
          {result.sample.length > 0 && (
            <ul className="mt-2 space-y-0.5 text-muted-foreground">
              {result.sample.map((s, i) => (
                <li key={i}>
                  {s.customerName}: {s.status}
                </li>
              ))}
              {result.customers > result.sample.length && <li>and {result.customers - result.sample.length} more</li>}
            </ul>
          )}
        </div>
      )}
      <div className="mt-2">
        <ErrorBox message={error} />
      </div>
      <ConfirmModal
        open={applyOpen}
        onOpenChange={setApplyOpen}
        title="Create the referral records?"
        description={`This adds ${result?.customers ?? 0} referral records for customers a vendor brought in earlier. It cannot be undone from here.`}
        confirmText="Create"
        variant="warning"
        loading={loading}
        onConfirm={apply}
      />
    </SectionCard>
  );
}
