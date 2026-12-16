"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ChevronDown, ChevronUp, Eye, EyeOff, LayoutGrid } from "@/components/icons";

export interface HomeCard {
  id: string;
  title: string;
  /** Columns out of 3 on a wide screen. */
  span: 1 | 2 | 3;
  node: React.ReactNode;
}

const KEY = "kairos.home.layout.v2"; // v2: numbers first, inbox beside the trend
interface Saved {
  order: string[];
  hidden: string[];
}

/**
 * The Home cards in the order the admin chose, with the ones they hid left out. Saved on this browser.
 * Starts with the default layout, so the first render matches the server; a saved layout applies right after.
 */
export function HomeLayout({ cards, actions }: { cards: HomeCard[]; actions?: React.ReactNode }) {
  const defaults = React.useMemo<Saved>(() => ({ order: cards.map((c) => c.id), hidden: [] }), [cards]);
  const [layout, setLayout] = React.useState<Saved>(defaults);
  const [open, setOpen] = React.useState(false);

  React.useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "null") as Saved | null;
      if (saved?.order) {
        // Cards added later go at the end; cards that no longer exist are dropped
        const known = saved.order.filter((id) => defaults.order.includes(id));
        // eslint-disable-next-line react-hooks/set-state-in-effect -- reading browser storage after the first render
        setLayout({ order: [...known, ...defaults.order.filter((id) => !known.includes(id))], hidden: saved.hidden ?? [] });
      }
    } catch {
      /* ignore a broken value */
    }
  }, [defaults]);

  const save = (next: Saved) => {
    setLayout(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  };
  const move = (id: string, by: -1 | 1) => {
    const order = [...layout.order];
    const i = order.indexOf(id);
    const j = i + by;
    if (j < 0 || j >= order.length) return;
    [order[i], order[j]] = [order[j], order[i]];
    save({ ...layout, order });
  };
  const toggle = (id: string) => save({ ...layout, hidden: layout.hidden.includes(id) ? layout.hidden.filter((h) => h !== id) : [...layout.hidden, id] });

  const byId = new Map(cards.map((c) => [c.id, c]));
  const visible = layout.order.filter((id) => !layout.hidden.includes(id)).map((id) => byId.get(id)!).filter(Boolean);
  const span = { 1: "lg:col-span-1", 2: "lg:col-span-2", 3: "lg:col-span-3" } as const;

  return (
    <>
      <div className="flex items-center justify-end gap-2">
        {actions}
        <Button variant="outline" size="sm" onClick={() => setOpen(true)} className="h-8 gap-1.5 text-xs">
          <LayoutGrid className="size-4" />
          Customize
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {visible.map((c) => (
          <div key={c.id} className={`min-w-0 [&>*]:h-full ${span[c.span]}`}>
            {c.node}
          </div>
        ))}
        {visible.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-10 text-center text-xs text-muted-foreground lg:col-span-3">Every card is hidden. Use Customize to show some.</p>
        )}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Customize Home</DialogTitle>
            <DialogDescription>Choose which cards to show and their order. Saved on this browser.</DialogDescription>
          </DialogHeader>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {layout.order.map((id, i) => {
              const c = byId.get(id);
              if (!c) return null;
              const hidden = layout.hidden.includes(id);
              return (
                <li key={id} className="flex items-center gap-2 px-3 py-2">
                  <button type="button" onClick={() => toggle(id)} aria-label={hidden ? `Show ${c.title}` : `Hide ${c.title}`} className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
                    {hidden ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                  <span className={`flex-1 text-xs ${hidden ? "text-muted-foreground line-through" : "font-medium text-foreground"}`}>{c.title}</span>
                  <button type="button" onClick={() => move(id, -1)} disabled={i === 0} aria-label="Move up" className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30">
                    <ChevronUp className="size-4" />
                  </button>
                  <button type="button" onClick={() => move(id, 1)} disabled={i === layout.order.length - 1} aria-label="Move down" className="rounded p-1 text-muted-foreground hover:bg-muted disabled:opacity-30">
                    <ChevronDown className="size-4" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex justify-between">
            <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={() => save(defaults)}>
              Reset to default
            </Button>
            <Button size="sm" className="h-8 text-xs" onClick={() => setOpen(false)}>
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
