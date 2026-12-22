"use client";

import * as React from "react";
import { Suspense } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { Sidebar, SidebarContent, SidebarFooter, SidebarHeader, SidebarInset, SidebarProvider, useSidebar } from "@/components/ui/sidebar";
import { ChevronDown, PanelLeftIcon } from "@/components/icons";
import { NAV, findNavItem, pageTrail, type NavCountKey, type NavItem } from "@/lib/nav-config";
import { useMyAccess } from "@/components/dashboard/access-context";
import { getNavCountsAction } from "@/lib/actions/dashboard.actions";
import { CommandMenu } from "@/components/dashboard/command-menu";
import { ThemeSwitch } from "@/components/dashboard/theme-toggle";

interface DashboardShellProps {
  /** Per-user sidebar footer; streams in behind its own <Suspense> so the shell stays static. */
  footer: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The frame of every page. One grey canvas: the sidebar sits on it, and each page lays white cards on it.
 * Sidebar: workspace, search, grouped navigation (groups fold and remember it), live counts, the signed-in admin.
 */
export function DashboardShell({ footer, children }: DashboardShellProps) {
  return (
    <SidebarProvider>
      <Sidebar variant="sidebar">
        <SidebarHeader className="gap-3 px-2 pb-1 pt-2">
          <div className="flex items-center gap-1">
            <Link href="/dashboard" className="flex min-w-0 flex-1 select-none items-center gap-2.5 rounded-lg px-1.5 py-1.5 transition-colors hover:bg-card/60">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground shadow-sm">K</span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-semibold leading-tight text-foreground">Kairos</span>
                <span className="truncate text-[12px] leading-tight text-muted-foreground">Admin console</span>
              </span>
            </Link>
            <CollapseSidebar />
          </div>
          <CommandMenu />
        </SidebarHeader>

        <SidebarContent className="gap-0 px-2 pb-2">
          <Suspense fallback={<NavGroups pathname={null} />}>
            <ActiveNavGroups />
          </Suspense>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border/70 p-2">{footer}</SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border/70 bg-background px-4 md:px-8">
          <SidebarToggle />
          <Suspense fallback={<span className="text-xs font-medium text-foreground">Home</span>}>
            <Breadcrumb />
          </Suspense>
          <div className="ml-auto flex items-center gap-2">
            <ThemeSwitch />
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-4 pb-10 pt-6 md:px-8">{children}</main>
      </SidebarInset>
    </SidebarProvider>
  );
}

/** Hide the sidebar, from inside it (top right of the sidebar). */
function CollapseSidebar() {
  const { toggleSidebar, isMobile } = useSidebar();
  return (
    <button
      type="button"
      onClick={toggleSidebar}
      aria-label="Hide sidebar"
      title={isMobile ? "Close menu" : "Hide sidebar (Ctrl+B)"}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-card hover:text-foreground"
    >
      <PanelLeftIcon className="size-[18px]" />
    </button>
  );
}

/**
 * Show the sidebar again. In the top bar only while the sidebar is hidden (and on phones, where it is a drawer), so there
 * is always exactly one visible way to open or close it.
 */
function SidebarToggle() {
  const { toggleSidebar, state, openMobile, isMobile } = useSidebar();
  const open = isMobile ? openMobile : state === "expanded";
  if (open && !isMobile) return null;
  return (
    <button
      type="button"
      onClick={toggleSidebar}
      aria-label={open ? "Hide sidebar" : "Show sidebar"}
      aria-expanded={open}
      title={`${open ? "Hide" : "Show"} sidebar (Ctrl+B)`}
      className="-ml-1 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-foreground/80 shadow-xs transition-colors hover:bg-muted hover:text-foreground"
    >
      <PanelLeftIcon className="size-[18px]" />
    </button>
  );
}

// Reading the pathname is runtime data, so it lives in leaf components behind <Suspense>; the rest of the shell prerenders statically.
function ActiveNavGroups() {
  return <NavGroups pathname={usePathname()} />;
}

function Breadcrumb() {
  const trail = pageTrail(usePathname());
  return (
    <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 truncate text-xs text-muted-foreground">
      {trail.map((part, i) => (
        <React.Fragment key={`${part.label}-${i}`}>
          {i > 0 && <span className="text-muted-foreground/40">/</span>}
          {part.href && i < trail.length - 1 ? (
            <Link href={part.href} className="hover:text-foreground">
              {part.label}
            </Link>
          ) : (
            <span className={i === trail.length - 1 ? "font-medium text-foreground" : ""}>{part.label}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

/**
 * Counts of things waiting on an admin. Loaded once, then refreshed when the window regains focus and every minute.
 * Not on every page change: the client runs server actions one at a time, so a refetch per click would queue in front of
 * the page's own actions.
 */
function useNavCounts() {
  const [counts, setCounts] = React.useState<Partial<Record<NavCountKey, number>>>({});
  React.useEffect(() => {
    let cancelled = false;
    let last = 0;
    const load = () => {
      if (Date.now() - last < 20_000) return; // focus events can fire in bursts
      last = Date.now();
      getNavCountsAction()
        .then((c) => {
          if (!cancelled) setCounts(c);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(load, 60_000);
    window.addEventListener("focus", load);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      window.removeEventListener("focus", load);
    };
  }, []);
  return counts;
}

const FOLD_KEY = "kairos.nav.folded";

/** Which groups are folded, remembered on this browser. Starts open, so the first render matches the server. */
function useFolded() {
  const [folded, setFolded] = React.useState<string[]>([]);
  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(FOLD_KEY) || "[]");
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after the first render
      if (Array.isArray(saved)) setFolded(saved);
    } catch {
      /* ignore a broken value */
    }
  }, []);
  const toggle = (group: string) =>
    setFolded((f) => {
      const next = f.includes(group) ? f.filter((g) => g !== group) : [...f, group];
      localStorage.setItem(FOLD_KEY, JSON.stringify(next));
      return next;
    });
  return { folded, toggle };
}

function NavGroups({ pathname }: { pathname: string | null }) {
  const active = findNavItem(pathname);
  const counts = useNavCounts();
  const { folded, toggle } = useFolded();
  const me = useMyAccess();
  // Pages the person cannot use are left out (until their access has loaded, only the pages for everyone show)
  const visible = (item: NavItem) => !item.perms || (me.ready && me.can(...item.perms));
  return (
    <nav aria-label="Main" className="flex flex-col gap-3 pt-2">
      {NAV.map((fullGroup) => {
        const group = { ...fullGroup, items: fullGroup.items.filter(visible) };
        if (group.items.length === 0) return null;
        // A folded group still opens when the page you are on is inside it
        const open = !group.group || !folded.includes(group.group) || group.items.some((i) => i.href === active?.href);
        return (
          <div key={group.group || "home"}>
            {group.group && (
              <button
                type="button"
                onClick={() => toggle(group.group)}
                aria-expanded={open}
                className="group/fold mb-0.5 flex h-7 w-full items-center justify-between rounded-md px-2.5 text-[12px] font-medium text-muted-foreground/80 hover:text-foreground"
              >
                {group.group}
                <ChevronDown className={`size-3.5 opacity-0 transition group-hover/fold:opacity-100 ${open ? "" : "-rotate-90 opacity-100"}`} />
              </button>
            )}
            {open && (
              <ul className="flex flex-col gap-px">
                {group.items.map((item) => {
                  const isActive = active?.href === item.href;
                  const Icon = item.icon;
                  const count = item.count ? counts[item.count] : undefined;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={isActive ? "page" : undefined}
                        className={`flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-[13px] transition-colors ${
                          isActive
                            ? "bg-card font-medium text-foreground shadow-[0_1px_2px_rgba(16,24,40,0.06),0_0_0_1px_rgba(16,24,40,0.04)]"
                            : "text-sidebar-foreground hover:bg-card/60 hover:text-foreground"
                        }`}
                      >
                        <Icon className={`size-[18px] shrink-0 ${isActive ? "text-foreground" : "text-muted-foreground"}`} strokeWidth={1.7} />
                        <span className="flex-1 truncate">{item.label}</span>
                        {count ? (
                          <span className="ml-auto min-w-5 rounded-md bg-amber-500/15 px-1.5 text-center text-[11px] font-semibold tabular-nums text-amber-700 dark:text-amber-400" aria-label={`${count} waiting`}>
                            {count > 99 ? "99+" : count}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}
