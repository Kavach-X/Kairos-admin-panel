import { Suspense } from "react";
import { getPayoutsAction, getWithdrawalsAction } from "@/lib/actions/finance.actions";
import { VendorPaymentsClient } from "@/components/dashboard/finance/vendor-payments-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function VendorPaymentsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={4} columns={8} />}>
      <VendorPaymentsData />
    </Suspense>
  );
}

async function VendorPaymentsData() {
  const [statements, withdrawals] = await Promise.all([getPayoutsAction({ limit: 100 }), getWithdrawalsAction({ limit: 100 })]);
  return <VendorPaymentsClient statements={statements.success && statements.data ? statements.data.items : []} withdrawals={withdrawals.success && withdrawals.data ? withdrawals.data.items : []} loadFailed={!statements.success || !withdrawals.success} />;
}
