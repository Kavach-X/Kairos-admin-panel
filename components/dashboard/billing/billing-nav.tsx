"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, Layers } from "lucide-react";

const TABS = [
  { href: "/dashboard/subscriptions", label: "Subscriptions", icon: CreditCard },
  { href: "/dashboard/plans", label: "Plans & prices", icon: Layers },
];

/** Tab bar shared by Subscriptions and Plans, so billing reads as one place (same idea as the Finance tabs). */
export function BillingNav() {
  const path = usePathname() ?? "";
  return (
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
          </Link>
        );
      })}
    </nav>
  );
}
