import { Suspense } from "react";
import { getPayoutsAction } from "@/lib/actions/finance.actions";
import { SettlementsClient } from "@/components/dashboard/finance/settlements-client";
import { TablePageSkeleton } from "@/components/dashboard/page-skeletons";

export default function SettlementsPage() {
  return (
    <Suspense fallback={<TablePageSkeleton tiles={4} tabs={4} columns={8} />}>
      <SettlementsData />
    </Suspense>
  );
}

async function SettlementsData() {
  const statements = await getPayoutsAction({ limit: 100 });
  return <SettlementsClient statements={statements.success && statements.data ? statements.data.items : []} loadFailed={!statements.success} />;
}
