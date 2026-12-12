import { Suspense } from "react";
import { getPayoutsAction, getWithdrawalsAction } from "@/lib/actions/finance.actions";
import { PayoutsClient } from "@/components/dashboard/finance/payouts-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function PayoutsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={5} columns={7} />}>
      <PayoutsData />
    </Suspense>
  );
}

async function PayoutsData() {
  const [withdrawals, statements] = await Promise.all([getWithdrawalsAction({ limit: 100 }), getPayoutsAction({ limit: 100 })]);
  return (
    <PayoutsClient
      withdrawals={withdrawals.success && withdrawals.data ? withdrawals.data.items : []}
      statements={statements.success && statements.data ? statements.data.items : []}
      loadFailed={!withdrawals.success || !statements.success}
    />
  );
}
