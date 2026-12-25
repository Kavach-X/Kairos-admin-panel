"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, CreditCard, FilePlus2, Search, type LucideIcon } from "@/components/icons";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { NAV_ITEMS_FLAT } from "@/lib/nav-config";
import { useMyAccess } from "@/components/dashboard/access-context";

interface Entry {
  id: string;
  label: string;
  hint: string;
  href: string;
  icon: LucideIcon;
  words: string;
}

/** Things people start often, reachable from search. Each opens the page with its form already open. */
type Guarded = Entry & { perms?: string[] };
const ACTIONS: Guarded[] = [
  { id: "a-subscription", label: "Create a subscription", hint: "Start billing a device", href: "/dashboard/subscriptions?new=1", icon: CreditCard, words: "new subscription start billing device plan", perms: ["SUBSCRIPTION_MANAGE"] },
  { id: "a-invoice", label: "Create an invoice", hint: "Hardware sale, deposit or service", href: "/dashboard/finance/manual-invoices?new=1", icon: FilePlus2, words: "new invoice bill sell device deposit", perms: ["MANUAL_INVOICE_CREATE"] },
];

const PAGES: Guarded[] = NAV_ITEMS_FLAT.map((i) => ({ id: i.href, label: i.label, hint: i.group || "Go to", href: i.href, icon: i.icon, words: `${i.label} ${i.group} ${i.keywords ?? ""}`.toLowerCase(), perms: i.perms }));

/** Ctrl+K (or Cmd+K): jump to any page or start a common task without hunting through the sidebar. */
export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [query, setQuery] = React.useState("");
  const [index, setIndex] = React.useState(0);
  const me = useMyAccess();

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const q = query.trim().toLowerCase();
  const match = (e: Entry) => !q || q.split(/\s+/).every((w) => e.words.includes(w) || e.label.toLowerCase().includes(w));
  const allowed = (e: Guarded) => !e.perms || (me.ready && me.can(...e.perms));
  const results = [...ACTIONS.filter(allowed).filter(match), ...PAGES.filter(allowed).filter(match)];

  const go = (e: Entry | undefined) => {
    if (!e) return;
    setOpen(false);
    setQuery("");
    setIndex(0);
    router.push(e.href);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(results[index]);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex h-9 w-full items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-[13px] text-muted-foreground shadow-xs transition-colors hover:text-foreground"
      >
        <Search className="size-4" />
        <span className="flex-1 text-left">Search</span>
        <kbd className="rounded border border-border bg-muted px-1.5 font-mono text-[11px]">Ctrl K</kbd>
      </button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setQuery("");
            setIndex(0);
          }
        }}
      >
        <DialogContent className="max-w-xl gap-0 p-0" showCloseButton={false}>
          <DialogTitle className="sr-only">Search the admin panel</DialogTitle>
          <div className="flex items-center gap-2 border-b border-border/60 px-3">
            <Search className="size-4 text-muted-foreground" />
            <input
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setIndex(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Type a page or a task: withdrawals, invoice, plans..."
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
          </div>
          <ul className="max-h-[60vh] overflow-y-auto p-1.5" role="listbox">
            {results.length === 0 && <li className="px-3 py-6 text-center text-xs text-muted-foreground">Nothing matches &ldquo;{query}&rdquo;.</li>}
            {results.map((r, i) => {
              const Icon = r.icon;
              const selected = i === index;
              return (
                <li key={r.id} role="option" aria-selected={selected}>
                  <button
                    type="button"
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => go(r)}
                    className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-xs ${selected ? "bg-accent text-accent-foreground" : "text-foreground"}`}
                  >
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="flex-1 font-medium">{r.label}</span>
                    <span className="text-[12px] text-muted-foreground">{r.hint}</span>
                    {selected && <CornerDownLeft className="size-3.5 text-muted-foreground" />}
                  </button>
                </li>
              );
            })}
          </ul>
        </DialogContent>
      </Dialog>
    </>
  );
}
