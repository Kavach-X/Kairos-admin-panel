"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, Layers } from "lucide-react";

const TABS = [
  { href: "/dashboard/subscriptions", label: "Subscriptions", hint: "who is paying", icon: CreditCard },
  { href: "/dashboard/plans", label: "Plans & prices", hint: "what we sell", icon: Layers },
];

/**
 * Tab bar shared by Subscriptions and Plans, so billing reads as one place (same idea as the Finance tabs).
 * The line under it says how the three words relate, because people mix them up: a PLAN is what we sell, a PRICE is what one
 * camera costs on it, and a SUBSCRIPTION is one customer's device on a plan at the price it started with.
 */
export function BillingNav() {
  const path = usePathname() ?? "";
  return (
    <div className="flex flex-col gap-2">
      <nav aria-label="Billing sections" className="flex gap-1 overflow-x-auto overflow-y-hidden shadow-[inset_0_-1px_0_var(--border)] [scrollbar-width:none]">
        {TABS.map((t) => {
          const active = path.startsWith(t.href);
          const Icon = t.icon;
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`-mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-xs transition-colors ${active ? "border-foreground font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
            >
              <Icon className="size-3.5" />
              {t.label}
              <span className="font-normal text-muted-foreground/70">· {t.hint}</span>
            </Link>
          );
        })}
      </nav>
      <p className="text-[11px] text-muted-foreground">
        A <strong className="font-medium text-foreground">plan</strong> is what we sell. Its <strong className="font-medium text-foreground">price</strong> is what one camera costs per month. A{" "}
        <strong className="font-medium text-foreground">subscription</strong> is one customer&apos;s device on a plan, and it keeps the price it started with when you set a new one.
      </p>
    </div>
  );
}
