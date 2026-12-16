import { Suspense } from "react";
import Link from "next/link";
import { ChartColumn } from "@/components/icons";
import { Skeleton } from "@/components/ui/skeleton";
import { OverviewKpis } from "@/components/dashboard/overview/overview-kpis";
import { NeedsAttention } from "@/components/dashboard/overview/needs-attention";
import { RecentEvents } from "@/components/dashboard/overview/recent-events";
import { FleetHealth } from "@/components/dashboard/overview/fleet-health";
import { DailyOutcomesChart } from "@/components/dashboard/analytics/daily-outcomes-chart";
import { getOverviewInsights } from "@/lib/data/overview-data";
import { HomeLayout, type HomeCard } from "@/components/dashboard/overview/home-layout";
import { RangeSelect } from "@/components/dashboard/range-select";

const TREND_RANGES = [
  { value: 7, label: "Last 7 days" },
  { value: 30, label: "Last 30 days" },
  { value: 90, label: "Last 90 days" },
];
type SearchParams = Promise<{ trend?: string }>;

export default function DashboardPage({ searchParams }: { searchParams: SearchParams }) {
  // Each card streams on its own; the admin can hide or reorder them (Customize), saved on this browser.
  const cards: HomeCard[] = [
    { id: "kpis", title: "Key numbers", span: 3, node: <Suspense fallback={<KpiSkeleton />}><OverviewKpis /></Suspense> },
    { id: "trend", title: "Events trend", span: 2, node: <Suspense fallback={<CardSkeleton bodyClass="h-72" />}><Trend searchParams={searchParams} /></Suspense> },
    { id: "inbox", title: "Waiting on you", span: 1, node: <Suspense fallback={<CardSkeleton rows={6} />}><NeedsAttention /></Suspense> },
    { id: "recent", title: "Recent events", span: 2, node: <Suspense fallback={<CardSkeleton rows={8} thumbs />}><RecentEvents /></Suspense> },
    { id: "fleet", title: "Fleet health", span: 1, node: <Suspense fallback={<CardSkeleton bodyClass="h-80" />}><FleetHealth /></Suspense> },
  ];
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground">Home</h1>
          <p className="mt-1 text-xs text-muted-foreground">How the platform is doing, and what is waiting on you.</p>
        </div>
      </div>
      <HomeLayout
        cards={cards}
        actions={
          <Link href="/dashboard/analytics" className="flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:bg-card hover:text-foreground">
            <ChartColumn className="size-4" />
            Full analytics
          </Link>
        }
      />
    </div>
  );
}

async function Trend({ searchParams }: { searchParams: SearchParams }) {
  const { trend } = await searchParams;
  const days = TREND_RANGES.some((r) => String(r.value) === trend) ? Number(trend) : 7;
  const res = await getOverviewInsights(days);
  if (!res.data) {
    return (
      <div className="rounded-lg border border-border bg-card px-4 py-10 text-center text-xs text-muted-foreground">
        Couldn&apos;t load the trend{res.error ? `: ${res.error}` : ""}
      </div>
    );
  }
  return (
    <DailyOutcomesChart
      daily={res.data.daily}
      title="Events trend"
      subtitle="Every detection per day, by how it ended"
      heightClass="h-56"
      action={<RangeSelect param="trend" value={days} options={TREND_RANGES} />}
    />
  );
}

function KpiSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-busy="true">
      {Array.from({ length: 5 }).map((_, i) => (
        <div key={i} className="space-y-2 rounded-lg border border-border/80 bg-card p-4">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-7 w-16" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

function CardSkeleton({ rows = 0, thumbs = false, bodyClass }: { rows?: number; thumbs?: boolean; bodyClass?: string }) {
  return (
    <div className="h-full rounded-lg border border-border/80 bg-card" aria-busy="true">
      <div className="space-y-1.5 border-b border-border/40 px-4 py-3">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-2.5 w-48" />
      </div>
      {bodyClass ? (
        <div className="p-4">
          <Skeleton className={`w-full ${bodyClass}`} />
        </div>
      ) : (
        <div className="divide-y divide-border/40">
          {Array.from({ length: rows }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-4 py-2.5">
              {thumbs ? <Skeleton className="h-10 w-14 shrink-0" /> : <Skeleton className="size-4 shrink-0 rounded-full" />}
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3 w-40" />
                <Skeleton className="h-2.5 w-56" />
              </div>
              <Skeleton className="h-2.5 w-10" />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
