import { Suspense } from "react";
import { getFinanceDashboardAction, getFinanceSettingsAction } from "@/lib/actions/finance.actions";
import { FinanceOverviewClient } from "@/components/dashboard/finance/finance-overview-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function FinancePage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={0} columns={4} rows={4} />}>
      <FinanceData />
    </Suspense>
  );
}

async function FinanceData() {
  const [dashboard, config] = await Promise.all([getFinanceDashboardAction(), getFinanceSettingsAction()]);
  return <FinanceOverviewClient dashboard={dashboard.success && dashboard.data ? dashboard.data : null} config={config.success && config.data ? config.data : null} />;
}
