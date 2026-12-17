import { Suspense } from "react";
import { getTeamCatalogAction, getTeamMembersAction } from "@/lib/actions/access.actions";
import { TeamPageClient } from "@/components/dashboard/team/team-page-client";
import { ListPageSkeleton } from "@/components/dashboard/page-skeletons";

export default function TeamPage() {
  return (
    <Suspense fallback={<ListPageSkeleton />}>
      <TeamPageData />
    </Suspense>
  );
}

async function TeamPageData() {
  const [members, catalog] = await Promise.all([getTeamMembersAction(), getTeamCatalogAction()]);
  return <TeamPageClient members={members.success && members.data ? members.data.items : []} catalog={catalog.success && catalog.data ? catalog.data : null} loadFailed={!members.success} />;
}
