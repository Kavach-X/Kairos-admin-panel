"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Store,
  CheckCircle2,
  XCircle,
  FileText,
  User,
} from "@/components/icons";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { toast } from "sonner";
import {
  getVendorDetailsAction,
  verifyVendorAction,
} from "@/lib/actions/vendor.actions";
import type { VerificationStatus } from "@/lib/types";
import { VendorCommissionClient, type VendorCommissionInitial } from "@/components/dashboard/finance/vendor-commission-client";
import { AccountTransactionsList } from "@/components/dashboard/finance/account-transactions";
import { StatusTabs } from "@/components/dashboard/list-page";
import { DetailHeader } from "@/components/dashboard/detail-header";
import { StatTile, StatGroup } from "@/components/dashboard/stat-tile";
import { SetupChecklist, type SetupStep } from "@/components/dashboard/setup-checklist";
import type { PayoutAccountRow, VendorFinanceRow } from "@/lib/finance-types";

export type VendorTab = "overview" | "custody" | "installed" | "customers" | "money";

export interface VendorProfileInitial {
  vendor: any | null;
  error: string | null;
  tab: VendorTab;
  setup: { finance: VendorFinanceRow | null; accounts: PayoutAccountRow[] | null };
  /** Loaded only when the Commission & payouts tab is open. */
  commission: VendorCommissionInitial | null;
}

export function VendorProfileClient({ initial }: { initial: VendorProfileInitial }) {
  const params = useParams();
  const router = useRouter();
  const vendorId = params?.id as string;

  const [vendor, setVendor] = React.useState<any | null>(initial.vendor);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(initial.error);
  const [verifying, setVerifying] = React.useState(false);
  const [confirmStatus, setConfirmStatus] = React.useState<VerificationStatus | null>(null);
  const [activeTab, setActiveTab] = React.useState<VendorTab>(initial.tab);
  // The tab is in the URL, so a link can open a vendor straight on their money, and the money tab loads its data on the server
  const openTab = React.useCallback(
    (t: VendorTab) => {
      setActiveTab(t);
      router.replace(`/dashboard/vendors/${encodeURIComponent(vendorId)}${t === "overview" ? "" : `?tab=${t}`}`, { scroll: false });
    },
    [router, vendorId]
  );

  const fetchVendor = React.useCallback(async () => {
    if (!vendorId) return;
    setLoading(true);
    setError(null);
    const res = await getVendorDetailsAction(vendorId);
    if (res.success && res.data) {
      setVendor(res.data);
    } else {
      setError(res.error || "Failed to load vendor profile");
    }
    setLoading(false);
  }, [vendorId]);

  // The server already loaded this vendor; only refetch when the id changes.
  const loadedId = React.useRef(vendorId);
  React.useEffect(() => {
    if (loadedId.current === vendorId) return;
    loadedId.current = vendorId;
    fetchVendor();
  }, [vendorId, fetchVendor]);

  async function handleVerify(status: VerificationStatus) {
    if (!vendorId) return;

    setVerifying(true);
    const res = await verifyVendorAction(vendorId, status);
    setVerifying(false);
    setConfirmStatus(null);

    if (res.success) {
      toast.success(
        status === "VERIFIED"
          ? "Vendor KYC approved successfully"
          : "Vendor KYC rejected"
      );
      fetchVendor();
    } else {
      toast.error(res.error || "Failed to update verification status");
    }
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6 p-1">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-24" />
          <Skeleton className="h-8 w-48" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <div className="flex flex-col items-center justify-center py-16 gap-3">
        <Store className="h-10 w-10 text-muted-foreground/40" />
        <h2 className="text-lg font-semibold text-foreground">Vendor Not Found</h2>
        <p className="text-xs text-muted-foreground">{error || "The requested vendor could not be located."}</p>
        <Link
          href="/dashboard/vendors"
          className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium text-foreground hover:bg-muted transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Vendors
        </Link>


      </div>
    );
  }

  const profile = vendor.vendorProfile;
  const owner = vendor.owner;
  const custodianDevices = vendor.custodianDevices || [];
  const installedDevices = vendor.installedDevices || [];
  const managedCustomers = vendor.managedCustomers || [];

  const kycStatus = profile?.verificationStatus || "PENDING";
  const kycConfig = {
    VERIFIED: {
      label: "KYC Verified",
      className: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
    },
    PENDING: {
      label: "KYC Pending Review",
      className: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20",
    },
    REJECTED: {
      label: "KYC Rejected",
      className: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20",
    },
  }[kycStatus as "VERIFIED" | "PENDING" | "REJECTED"] || {
    label: kycStatus,
    className: "bg-zinc-500/10 text-zinc-700 dark:text-zinc-400 border-zinc-500/20",
  };

  const fin = initial.setup.finance;
  const accounts = initial.setup.accounts ?? [];
  const setupSteps: SetupStep[] | null = fin
    ? [
        {
          label: "KYC verified",
          done: kycStatus === "VERIFIED",
          hint: kycStatus === "REJECTED" ? "KYC was rejected. The vendor must correct their documents." : "Check their company documents, then approve.",
          action: kycStatus === "PENDING" ? { label: "Approve KYC", onClick: () => setConfirmStatus("VERIFIED") } : undefined,
        },
        {
          label: "Deal given",
          done: fin.deal.status === "RUNNING" || fin.deal.status === "WAITING",
          hint: "Without a deal the vendor earns nothing on new sales.",
          action: { label: "Give a deal", onClick: () => openTab("money") },
        },
        {
          label: "Bank account checked",
          done: accounts.some((a) => a.active && a.verificationStatus === "VERIFIED"),
          hint: accounts.length ? "The vendor added a bank account. Check it before the first payout." : "The vendor adds a bank account in their app; you check it before the first payout.",
          action: accounts.length ? { label: "Check the bank account", onClick: () => openTab("money") } : undefined,
        },
      ]
    : null;

  return (
    <div className="flex flex-col gap-5 pb-12">
      <DetailHeader
        back={{ href: "/dashboard/vendors", label: "Vendors" }}
        title={profile?.companyName || vendor.name}
        badges={
          <>
            {profile?.vendorCode && (
              <Badge variant="outline" className="px-1.5 py-0 font-mono text-[11px]">
                {profile.vendorCode}
              </Badge>
            )}
            <Badge variant={kycStatus === "VERIFIED" ? "success" : kycStatus === "REJECTED" ? "destructive" : "warning"} className="px-1.5 py-0 text-[11px]">
              {kycConfig.label}
            </Badge>
            {vendor.status && vendor.status !== "ACTIVE" && (
              <Badge variant="secondary" className="px-1.5 py-0 text-[11px]">
                {String(vendor.status).charAt(0) + String(vendor.status).slice(1).toLowerCase()}
              </Badge>
            )}
          </>
        }
        meta={[
          (profile?.legalName || profile?.companyName) && <>Legal name: {profile?.legalName || profile?.companyName}</>,
          profile?.panNumber && <span className="font-mono">PAN {profile.panNumber}</span>,
          profile?.gstNumber ? <span className="font-mono">GSTIN {profile.gstNumber}</span> : <>No GSTIN</>,
        ]}
        actions={
          kycStatus === "PENDING" ? (
            <>
              <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs text-destructive" onClick={() => setConfirmStatus("REJECTED")} disabled={verifying}>
                <XCircle className="size-3.5" />
                Reject KYC
              </Button>
              <Button size="sm" className="h-8 gap-1.5 text-xs" onClick={() => setConfirmStatus("VERIFIED")} disabled={verifying}>
                <CheckCircle2 className="size-3.5" />
                Approve KYC
              </Button>
            </>
          ) : undefined
        }
      />

      <StatGroup>
        <StatTile label="Devices they hold" value={String(custodianDevices.length)} info="Boxes we gave this vendor that are not installed yet: their shelf stock." />
        <StatTile label="Installed by them" value={String(installedDevices.length)} info="Boxes this vendor installed at customer sites." />
        <StatTile label="Customers they manage" value={String(managedCustomers.length)} info="Customer accounts this vendor services now." />
      </StatGroup>

      {setupSteps && <SetupChecklist title="Vendor setup" steps={setupSteps} />}

      <StatusTabs<VendorTab>
        label="Vendor sections"
        active={activeTab}
        onChange={openTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "custody", label: "Devices they hold", count: custodianDevices.length },
          { value: "installed", label: "Installed", count: installedDevices.length },
          { value: "customers", label: "Customers", count: managedCustomers.length },
          { value: "money", label: "Commission & payouts" },
        ]}
      />

      {activeTab === "money" &&
        (initial.commission ? (
          <div className="flex flex-col gap-4">
            <VendorCommissionClient initial={initial.commission} embedded />
            <AccountTransactionsList accountId={vendorId} accountName={profile?.companyName || vendor.name} accountType="VENDOR" />
          </div>
        ) : (
          <div className="flex flex-col gap-3" aria-busy="true">
            <Skeleton className="h-24" />
            <Skeleton className="h-64" />
          </div>
        ))}

      {/* Tab 1: Overview & Compliance */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
              <FileText className="size-3.5" />
              Tax & KYB Compliance
            </h3>
            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">PAN Number</span>
                <span className="font-mono font-medium text-foreground">{profile?.panNumber || "N/A"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">GSTIN</span>
                <span className="font-mono font-medium text-foreground">{profile?.gstNumber || "Not registered"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">KYC Verification Status</span>
                <Badge variant="outline" className={kycConfig.className}>
                  {kycConfig.label}
                </Badge>
              </div>
              <div className="flex flex-col gap-1 py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">Registered Address</span>
                <span className="font-medium text-foreground">
                  {profile?.address || "No address provided"}
                </span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-muted-foreground">Onboarded On</span>
                <span className="text-foreground">
                  {new Date(vendor.createdAt).toLocaleDateString()}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="mb-3 flex items-center gap-1.5 text-[12px] font-medium uppercase tracking-wider text-muted-foreground">
              <User className="size-3.5" />
              Primary Contact & Banking
            </h3>
            <div className="flex flex-col gap-2.5 text-xs">
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">Account Owner</span>
                <span className="font-medium text-foreground">{owner?.name || "N/A"}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">Email Address</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-foreground">{owner?.email || "N/A"}</span>
                  {owner?.emailVerified && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                </div>
              </div>
              <div className="flex justify-between py-1.5 border-b border-border/40">
                <span className="text-muted-foreground">Phone Number</span>
                <div className="flex items-center gap-1.5">
                  <span className="font-mono text-foreground">{owner?.phoneNumber || "N/A"}</span>
                  {owner?.phoneNumberVerified && <CheckCircle2 className="h-3 w-3 text-emerald-500" />}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Tab 2: Shelf Custody Stock */}
      {activeTab === "custody" && (
        <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Device ID</th>
                  <th className="px-4 py-3 font-semibold">Model</th>
                  <th className="px-4 py-3 font-semibold">Inventory Status</th>
                  <th className="px-4 py-3 font-semibold">Dispatched At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {custodianDevices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-10 text-center text-muted-foreground">
                      No devices currently in shelf custody.
                    </td>
                  </tr>
                ) : (
                  custodianDevices.map((d: any) => (
                    <tr key={d.device_id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-mono font-medium text-foreground">
                        {d.device_id}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {d.model?.name || d.modelCode}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className="bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20">
                          {d.inventory_status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {new Date(d.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Installed Field Devices */}
      {activeTab === "installed" && (
        <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Device ID</th>
                  <th className="px-4 py-3 font-semibold">Model</th>
                  <th className="px-4 py-3 font-semibold">Customer Store</th>
                  <th className="px-4 py-3 font-semibold">Live State</th>
                  <th className="px-4 py-3 font-semibold">Installed Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {installedDevices.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No devices installed in the field by this vendor.
                    </td>
                  </tr>
                ) : (
                  installedDevices.map((d: any) => {
                    const isOnline = d.runtimeState?.online;
                    return (
                      <tr key={d.device_id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-mono font-medium text-foreground">
                          {d.device_id}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {d.model?.name || d.modelCode}
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">
                          {d.ownerBusinessAccount?.name || "Direct Customer"}
                        </td>
                        <td className="px-4 py-3">
                          <span className="flex items-center gap-1.5">
                            <span
                              className={`h-2 w-2 rounded-full ${
                                isOnline ? "bg-emerald-500 animate-pulse" : "bg-zinc-400"
                              }`}
                            />
                            <span className="text-[12px] font-medium">
                              {isOnline ? "Online" : "Offline"}
                            </span>
                          </span>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground truncate max-w-xs">
                          {d.installation_address || "On-site"}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 4: Managed Customers */}
      {activeTab === "customers" && (
        <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Store Name</th>
                  <th className="px-4 py-3 font-semibold">Owner Contact</th>
                  <th className="px-4 py-3 font-semibold">Hardware Count</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Joined On</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {managedCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-muted-foreground">
                      No customer stores currently managed by this vendor.
                    </td>
                  </tr>
                ) : (
                  managedCustomers.map((cp: any) => {
                    const c = cp.businessAccount;
                    if (!c) return null;
                    return (
                      <tr key={c.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium text-foreground">
                          {c.name}
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          <div className="text-foreground">{c.owner?.name}</div>
                          <div className="text-[12px] font-mono">{c.owner?.email}</div>
                        </td>
                        <td className="px-4 py-3 font-medium text-foreground">
                          {c._count?.devices || 0} Units
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant="outline"
                            className={
                              c.status === "ACTIVE"
                                ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20"
                                : "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20"
                            }
                          >
                            {c.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {new Date(c.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Systematic Confirmation Modal for KYC Verification */}
      <ConfirmModal
        open={confirmStatus !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmStatus(null);
        }}
        title={confirmStatus === "VERIFIED" ? "Approve Vendor KYC" : "Reject Vendor KYC"}
        description={
          confirmStatus === "VERIFIED"
            ? `Are you sure you want to approve KYC for "${profile?.businessName || vendor?.name}"? They will be granted full access to receive and deploy hardware inventory.`
            : `Are you sure you want to reject KYC verification for "${profile?.businessName || vendor?.name}"? The vendor will need to submit rectified documentation.`
        }
        confirmText={confirmStatus === "VERIFIED" ? "Approve KYC" : "Reject KYC"}
        variant={confirmStatus === "VERIFIED" ? "default" : "destructive"}
        loading={verifying}
        onConfirm={() => {
          if (confirmStatus) {
            handleVerify(confirmStatus);
          }
        }}
      />
    </div>
  );
}
