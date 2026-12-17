"use client";

import * as React from "react";
import type { TeamCatalog } from "@/lib/actions/access.actions";
import { useMyAccess } from "@/components/dashboard/access-context";

const FIELD = "h-9 w-full min-w-0 rounded-md border border-input bg-transparent px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50";

const label = (code: string) => code.replace(/_/g, " ").toLowerCase().replace(/^\w/, (c) => c.toUpperCase());

/**
 * Pick a role, then tick extra permissions on top of it. What the role already gives is shown ticked and locked.
 * A permission the signed-in person cannot hand out (a sensitive one, or one they do not hold) is locked too;
 * the backend enforces the same rules.
 */
export function AccessPicker({ catalog, role, extras, onRole, onExtras, roleLocked }: { catalog: TeamCatalog; role: string; extras: string[]; onRole: (r: string) => void; onExtras: (e: string[]) => void; roleLocked?: boolean }) {
  const me = useMyAccess();
  const current = catalog.roles.find((r) => r.code === role);
  const fromRole = (code: string) => current?.permissions === "ALL" || (Array.isArray(current?.permissions) && current.permissions.includes(code));
  const groups = React.useMemo(() => {
    const m = new Map<string, TeamCatalog["permissions"]>();
    for (const p of catalog.permissions) m.set(p.group, [...(m.get(p.group) ?? []), p]);
    return [...m.entries()];
  }, [catalog]);
  const canGive = (p: TeamCatalog["permissions"][number]) => me.isSuper || (!p.sensitive && me.can(p.code));
  const canAssign = (code: string) => me.isSuper || (code !== "SUPER_ADMIN" && me.can("ROLE_MANAGE"));

  return (
    <div className="flex flex-col gap-3">
      <div>
        <label className="mb-1 block text-[12px] font-medium text-muted-foreground">Role</label>
        <select className={FIELD} value={role} disabled={roleLocked} onChange={(e) => onRole(e.target.value)} aria-label="Role">
          {catalog.roles.map((r) => (
            <option key={r.code} value={r.code} disabled={!canAssign(r.code) && r.code !== role}>
              {label(r.code)}
            </option>
          ))}
        </select>
        <p className="mt-1 text-[12px] text-muted-foreground">{current?.description}</p>
      </div>
      <div>
        <p className="mb-1 text-[12px] font-medium text-muted-foreground">Extra permissions, on top of the role</p>
        <div className="max-h-72 overflow-y-auto rounded-md border border-border/60 p-2">
          {groups.map(([group, perms]) => (
            <div key={group} className="mb-2 last:mb-0">
              <p className="mb-1 text-[12px] font-semibold text-foreground">{group}</p>
              <ul className="grid gap-1 sm:grid-cols-2">
                {perms.map((p) => {
                  const included = fromRole(p.code);
                  const given = extras.includes(p.code);
                  const locked = included || (!given && !canGive(p)) || (given && !canGive(p) && !me.isSuper && p.sensitive);
                  return (
                    <li key={p.code}>
                      <label className={`flex items-start gap-2 rounded px-1.5 py-1 text-[12px] ${locked ? "opacity-60" : "hover:bg-muted/40"}`} title={p.description}>
                        <input
                          type="checkbox"
                          className="mt-0.5 size-3.5"
                          checked={included || given}
                          disabled={locked}
                          onChange={(e) => onExtras(e.target.checked ? [...extras, p.code] : extras.filter((x) => x !== p.code))}
                        />
                        <span>
                          <span className="block text-foreground">{p.description}</span>
                          <span className="block text-[11px] text-muted-foreground">
                            {included ? "from the role" : p.sensitive ? "sensitive: super admin only" : label(p.code)}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
