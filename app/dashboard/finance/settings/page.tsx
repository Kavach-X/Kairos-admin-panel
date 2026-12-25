import { Suspense } from "react";
import { getFinanceSettingsAction, getTermsAction } from "@/lib/actions/finance.actions";
import { getGstStatesAction } from "@/lib/actions/billing.actions";
import { FinanceSettingsClient } from "@/components/dashboard/finance/finance-settings-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function FinanceSettingsPage() {
  return (
    <Suspense fallback={<ListPageSkeleton rows={6} />}>
      <FinanceSettingsData />
    </Suspense>
  );
}

async function FinanceSettingsData() {
  const [config, terms, states] = await Promise.all([getFinanceSettingsAction(), getTermsAction(), getGstStatesAction()]);
  return (
    <FinanceSettingsClient
      config={config.success && config.data ? config.data : null}
      terms={terms.success && terms.data ? terms.data : null}
      states={states.success && states.data ? states.data : []}
    />
  );
}
