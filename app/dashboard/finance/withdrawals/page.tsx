import { Suspense } from "react";
import { getWithdrawalsAction } from "@/lib/actions/finance.actions";
import { WithdrawalsClient } from "@/components/dashboard/finance/withdrawals-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function WithdrawalsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={7} columns={8} />}>
      <WithdrawalsData />
    </Suspense>
  );
}

async function WithdrawalsData() {
  const withdrawals = await getWithdrawalsAction({ limit: 100 });
  return <WithdrawalsClient withdrawals={withdrawals.success && withdrawals.data ? withdrawals.data.items : []} loadFailed={!withdrawals.success} />;
}
