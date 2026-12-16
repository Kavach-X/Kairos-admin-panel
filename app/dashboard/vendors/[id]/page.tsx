import { Suspense } from "react";
import { getVendorDetailsAction } from "@/lib/actions/vendor.actions";
import { loadVendorCommission, loadVendorSetup } from "@/lib/data/vendor-commission-data";
import { VendorProfileClient, type VendorTab } from "@/components/dashboard/vendors/vendor-profile-client";
import { DetailPageSkeleton } from "@/components/dashboard/page-skeletons";

const TABS: VendorTab[] = ["overview", "custody", "installed", "customers", "money"];

/** The ONE page for a vendor: who they are, the devices they hold, their customers, and their commission and payouts (?tab=money). */
export default function VendorProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <VendorProfilePageData params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function VendorProfilePageData({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const tab: VendorTab = TABS.includes(sp.tab as VendorTab) ? (sp.tab as VendorTab) : "overview";
  const [res, setup] = await Promise.all([getVendorDetailsAction(id), loadVendorSetup(id)]);
  const vendor = res.success && res.data ? res.data : null;
  // The money tab is heavy (eleven calls), so it is loaded only when it is open
  const commission = tab === "money" && vendor ? await loadVendorCommission(id, vendor.vendorProfile?.companyName || vendor.name || "Vendor") : null;
  const initial = {
    vendor,
    error: vendor ? null : res.error || "Failed to load vendor profile",
    tab,
    setup,
    commission,
  };
  return <VendorProfileClient key={id} initial={initial} />;
}
