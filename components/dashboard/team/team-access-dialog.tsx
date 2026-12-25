"use client";

import * as React from "react";
import { toast } from "sonner";
import { Loader2 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getAuditLogAction, updateTeamMemberAction, type AuditLine, type TeamCatalog, type TeamMember } from "@/lib/actions/access.actions";
import { AccessPicker } from "./access-picker";

const fmt = (iso: string) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const sentence = (a: AuditLine) => {
  const after = (a.after ?? {}) as { roleCode?: string; extraPermissions?: string[]; status?: string };
  if (a.action === "MEMBER_ROLE_CHANGED") return `Role set to ${after.roleCode}`;
  if (a.action === "MEMBER_PERMISSIONS_CHANGED") return `Extra permissions: ${after.extraPermissions?.length ? after.extraPermissions.join(", ") : "none"}`;
  if (a.action === "MEMBER_STATUS_CHANGED") return after.status === "SUSPENDED" ? "Suspended" : "Made active";
  if (a.action === "MEMBER_ADDED") return `Added as ${after.roleCode}`;
  return a.action;
};

/** Change one team member's role, extra permissions and status, and see what was changed before. */
export function TeamAccessDialog({ member, catalog, isSelf, onClose, onSaved }: { member: TeamMember; catalog: TeamCatalog; isSelf: boolean; onClose: () => void; onSaved: () => void }) {
  const [role, setRole] = React.useState(member.roleCode);
  const [extras, setExtras] = React.useState<string[]>(member.extraPermissions);
  const [busy, setBusy] = React.useState(false);
  const [history, setHistory] = React.useState<AuditLine[] | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    getAuditLogAction({ targetType: "MEMBER", targetId: member.memberId }).then((r) => !cancelled && setHistory(r.success && r.data ? r.data.items : []));
    return () => {
      cancelled = true;
    };
  }, [member.memberId]);

  const changed = role !== member.roleCode || JSON.stringify([...extras].sort()) !== JSON.stringify([...member.extraPermissions].sort());
  const save = async (patch: { roleCode?: string; extraPermissions?: string[]; status?: "ACTIVE" | "SUSPENDED" }, done: string) => {
    setBusy(true);
    const res = await updateTeamMemberAction(member.memberId, patch);
    setBusy(false);
    if (!res.success) return toast.error(res.error || "Could not save");
    toast.success(done);
    onSaved();
    onClose();
  };
  const submit = () => {
    // Only what the role does not already give is kept as an extra
    const r = catalog.roles.find((x) => x.code === role);
    const kept = extras.filter((c) => !(r?.permissions === "ALL" || (Array.isArray(r?.permissions) && r.permissions.includes(c))));
    return save({ ...(role !== member.roleCode ? { roleCode: role } : {}), extraPermissions: kept }, "Access saved");
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{member.user.name}</DialogTitle>
          <DialogDescription>
            {member.user.email}. {isSelf ? "You cannot change your own access." : "Changes take effect on their next request."}
          </DialogDescription>
        </DialogHeader>
        <AccessPicker catalog={catalog} role={role} extras={extras} onRole={setRole} onExtras={setExtras} roleLocked={isSelf} />
        {history && history.length > 0 && (
          <div>
            <p className="mb-1 text-[12px] font-medium text-muted-foreground">History</p>
            <ul className="max-h-28 overflow-y-auto text-[12px] text-muted-foreground">
              {history.map((h) => (
                <li key={h.id} className="flex justify-between gap-3 border-b border-border/40 py-1 last:border-0">
                  <span className="truncate">{sentence(h)}</span>
                  <span className="shrink-0 tabular-nums">{fmt(h.createdAt)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <DialogFooter className="items-center sm:justify-between">
          <Button type="button" variant="ghost" size="sm" disabled={busy || isSelf} onClick={() => save({ status: member.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED" }, member.status === "SUSPENDED" ? "Made active" : "Suspended")} className="text-xs font-normal">
            {member.status === "SUSPENDED" ? "Make active" : "Suspend"}
          </Button>
          <span className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={submit} disabled={busy || isSelf || !changed}>
              {busy && <Loader2 className="mr-2 size-3.5 animate-spin" />}
              Save
            </Button>
          </span>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
