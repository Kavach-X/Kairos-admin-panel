import { Suspense } from "react";
import {
  getVendorDealsAction,
  getVendorEntriesAction,
  getVendorFinanceSummaryAction,
  getFinanceVendorsAction,
  getVendorReferralsAction,
  getVendorSalesAction,
  getPayoutsAction,
  getVendorPayoutAccountsAction,
  getVendorTaxAction,
  getVendorBalanceAction,
  getWithdrawalsAction,
} from "@/lib/actions/finance.actions";
import { getVendorDetailsAction } from "@/lib/actions/vendor.actions";
import { VendorCommissionClient } from "@/components/dashboard/finance/vendor-commission-client";
import { DetailPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function VendorCommissionPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<DetailPageSkeleton />}>
      <VendorCommissionData params={params} />
    </Suspense>
  );
}

async function VendorCommissionData({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [vendor, summary, deals, referrals, sales, entries, vendorList, accounts, tax, statements, balance, withdrawals] = await Promise.all([
    getVendorDetailsAction(id),
    getVendorFinanceSummaryAction(id),
    getVendorDealsAction(id),
    getVendorReferralsAction(id, { limit: 50 }),
    getVendorSalesAction(id, { limit: 50 }),
    getVendorEntriesAction(id, { limit: 50 }),
    getFinanceVendorsAction(),
    getVendorPayoutAccountsAction(id),
    getVendorTaxAction(id),
    getPayoutsAction({ vendorId: id, limit: 50 }),
    getVendorBalanceAction(id),
    getWithdrawalsAction({ vendorId: id, limit: 50 }),
  ]);
  return (
    <VendorCommissionClient
      initial={{
        vendorId: id,
        vendorName: (vendor.success && vendor.data?.name) || "Vendor",
        summary: summary.success && summary.data ? summary.data : null,
        deals: deals.success && deals.data ? deals.data : null,
        referrals: referrals.success && referrals.data ? referrals.data : null,
        sales: sales.success && sales.data ? sales.data : null,
        entries: entries.success && entries.data ? entries.data : null,
        payout: {
          accounts: accounts.success && accounts.data ? accounts.data : null,
          tax: tax.success && tax.data ? tax.data : null,
          statements: statements.success && statements.data ? statements.data.items : null,
          balance: balance.success && balance.data ? balance.data : null,
          withdrawals: withdrawals.success && withdrawals.data ? withdrawals.data.items : null,
        },
        terms: (vendorList.success && vendorList.data?.find((v) => v.vendorAccountId === id)?.terms) || null,
      }}
    />
  );
}
