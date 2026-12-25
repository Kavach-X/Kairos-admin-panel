import { Suspense } from "react";
import { getFinanceVendorsAction } from "@/lib/actions/finance.actions";
import { FinanceVendorsClient } from "@/components/dashboard/finance/finance-vendors-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function FinanceVendorsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={5} columns={7} />}>
      <FinanceVendorsData />
    </Suspense>
  );
}

async function FinanceVendorsData() {
  const res = await getFinanceVendorsAction();
  return <FinanceVendorsClient vendors={res.success && res.data ? res.data : []} />;
}
