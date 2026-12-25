"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { ListToolbar, PageHeader, SearchBox } from "@/components/dashboard/list-page";
import { Loader2, Plus, ShieldCheck, Trash2 } from "@/components/icons";
import { CreateAdminModal } from "@/components/dashboard/users/create-admin-modal";
import { useMyAccess } from "@/components/dashboard/access-context";
import { TeamAccessDialog } from "./team-access-dialog";
import { deleteUserAction } from "@/lib/actions/user.actions";
import type { TeamCatalog, TeamMember } from "@/lib/actions/access.actions";
import { useSession } from "@/lib/auth-client";

const roleLabel = (code: string) => code.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

/** The internal team: who can sign in, their role, the extra permissions they hold, and where to change them. */
export function TeamPageClient({ members, catalog, loadFailed }: { members: TeamMember[]; catalog: TeamCatalog | null; loadFailed: boolean }) {
  const router = useRouter();
  const { data: session } = useSession();
  const me = useMyAccess();
  const [search, setSearch] = React.useState("");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<TeamMember | null>(null);
  const [removing, setRemoving] = React.useState<TeamMember | null>(null);
  const [busy, setBusy] = React.useState(false);

  const term = search.trim().toLowerCase();
  const rows = members.filter((m) => !term || m.user.name.toLowerCase().includes(term) || m.user.email.toLowerCase().includes(term));
  const canManage = me.can("ROLE_MANAGE", "MEMBER_MANAGE");

  const remove = async (m: TeamMember) => {
    setBusy(true);
    const res = await deleteUserAction(m.user.id);
    setBusy(false);
    setRemoving(null);
    if (!res.success) return toast.error(res.error || "Failed to remove team member");
    toast.success("Team member removed");
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Team"
        count={members.length}
        subtitle="People who can sign in to this console, their role, and any extra permissions."
        actions={
          me.can("MEMBER_INVITE") && catalog ? (
            <Button size="sm" className="h-8 gap-1.5 text-xs font-normal" onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" />
              Add team member
            </Button>
          ) : null
        }
      />
      {loadFailed && <p className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs text-destructive">Could not load the team. You may not have permission to see it.</p>}

      <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
        <ListToolbar summary={`${rows.length} ${rows.length === 1 ? "member" : "members"}`}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name or email" />
        </ListToolbar>
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center text-muted-foreground">
            <ShieldCheck className="mb-2 size-8 stroke-1 opacity-40" />
            <p className="text-sm font-medium">No team members found</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Member</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Extra permissions</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {rows.map((m) => {
                  const isSelf = session?.user?.id === m.user.id;
                  return (
                    <tr key={m.memberId} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-8">
                            <AvatarFallback className="bg-primary/10 text-xs font-medium text-primary">
                              {m.user.name.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <p className="flex items-center gap-2 font-medium text-foreground">
                              {m.user.name}
                              {isSelf && <Badge variant="secondary" className="px-1.5 py-0 text-[11px] font-normal">You</Badge>}
                            </p>
                            <p className="font-mono text-xs text-muted-foreground">{m.user.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={m.roleCode === "SUPER_ADMIN" ? "border-indigo-500/25 bg-indigo-500/10 font-medium text-indigo-700 dark:text-indigo-300" : "border-zinc-500/20 bg-zinc-500/10 font-medium text-zinc-700 dark:text-zinc-300"}>
                          {roleLabel(m.roleCode)}
                        </Badge>
                      </td>
                      <td className="max-w-xs px-4 py-3 text-muted-foreground">
                        {m.extraPermissions.length === 0 ? "None" : <span title={m.extraPermissions.join(", ")}>{m.extraPermissions.length} extra</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={m.status === "ACTIVE" ? "success" : "warning"} className="px-1.5 py-0 text-[11px]">
                          {m.status === "ACTIVE" ? "Active" : m.status === "SUSPENDED" ? "Suspended" : "Invited"}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManage && catalog && (
                          <Button variant="ghost" size="sm" className="h-8 px-2 text-xs font-normal" onClick={() => setEditing(m)}>
                            Access
                          </Button>
                        )}
                        {me.can("MEMBER_MANAGE") && (
                          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-30" disabled={isSelf || busy} onClick={() => setRemoving(m)} title={isSelf ? "You cannot remove your own account" : "Remove team member"}>
                            {busy && removing?.memberId === m.memberId ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateAdminModal open={createOpen} onOpenChange={setCreateOpen} catalog={catalog} onSuccess={() => router.refresh()} />
      {editing && catalog && <TeamAccessDialog member={editing} catalog={catalog} isSelf={session?.user?.id === editing.user.id} onClose={() => setEditing(null)} onSaved={() => router.refresh()} />}
      <ConfirmModal
        open={Boolean(removing)}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove team member"
        description={removing ? <span>Remove <strong className="text-foreground">{removing.user.name}</strong> ({removing.user.email})? Their console access is revoked and the removal is recorded.</span> : ""}
        confirmText="Remove member"
        variant="destructive"
        loading={busy}
        onConfirm={() => {
          if (removing) void remove(removing);
        }}
      />
    </div>
  );
}
