import "server-only";
import {
  getFinanceVendorsAction,
  getPayoutsAction,
  getVendorBalanceAction,
  getVendorDealsAction,
  getVendorEntriesAction,
  getVendorFinanceSummaryAction,
  getVendorPayoutAccountsAction,
  getVendorReferralsAction,
  getVendorSalesAction,
  getVendorTaxAction,
  getWithdrawalsAction,
} from "@/lib/actions/finance.actions";
import type { VendorCommissionInitial } from "@/components/dashboard/finance/vendor-commission-client";
import type { PayoutAccountRow, VendorFinanceRow } from "@/lib/finance-types";

/** Everything the vendor's "Commission & payouts" tab needs, loaded in parallel on the server. */
export async function loadVendorCommission(id: string, vendorName: string): Promise<VendorCommissionInitial> {
  const [summary, deals, referrals, sales, entries, vendorList, accounts, tax, statements, balance, withdrawals] = await Promise.all([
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
  return {
    vendorId: id,
    vendorName,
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
  };
}

/** The few facts the vendor setup checklist needs (cheap: two calls). */
export async function loadVendorSetup(id: string): Promise<{ finance: VendorFinanceRow | null; accounts: PayoutAccountRow[] | null }> {
  const [list, accounts] = await Promise.all([getFinanceVendorsAction(), getVendorPayoutAccountsAction(id)]);
  return {
    finance: (list.success && list.data?.find((v) => v.vendorAccountId === id)) || null,
    accounts: accounts.success && accounts.data ? accounts.data : null,
  };
}
