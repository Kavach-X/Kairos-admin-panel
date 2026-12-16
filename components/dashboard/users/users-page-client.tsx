"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ListToolbar, PageHeader, SearchBox } from "@/components/dashboard/list-page";
import { Button } from "@/components/ui/button";

import { Skeleton } from "@/components/ui/skeleton";
import {
  Plus,
  Loader2,
  Trash2,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Phone,
} from "@/components/icons";
import { getUsersAction, deleteUserAction } from "@/lib/actions/user.actions";
import { CreateAdminModal } from "@/components/dashboard/users/create-admin-modal";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { useSession } from "@/lib/auth-client";
import { toast } from "sonner";
import type { AdminUserItem } from "@/lib/types";

/**
 * A user can belong to several business accounts (e.g. a customer owner who was
 * later added to the internal team). The Team page is about the internal team, so
 * show the role from the INTERNAL / SUPER_ADMIN membership, not memberships[0].
 */
function getTeamMembership(user: AdminUserItem) {
  const memberships = (user.memberships ?? []) as any[];
  return (
    memberships.find((m) => m.businessAccount?.accountType === "INTERNAL") ??
    memberships.find(
      (m) => m.roleCode === "SUPER_ADMIN" || m.roleDefinition?.code === "SUPER_ADMIN"
    ) ??
    memberships[0]
  );
}

export function UsersPageClient({ initialUsers }: { initialUsers: AdminUserItem[] }) {
  const { data: session } = useSession();
  const [users, setUsers] = useState<AdminUserItem[]>(initialUsers);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState<AdminUserItem | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [, startTransition] = useTransition();

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await getUsersAction();
      if (res.success && res.data) {
        setUsers(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (user: AdminUserItem) => {
    setDeletingId(user.id);
    try {
      const res = await deleteUserAction(user.id);
      if (!res.success) {
        toast.error(res.error || "Failed to remove team member");
        return;
      }
      toast.success("Team member removed successfully");
      setUsers((prev) => prev.filter((u) => u.id !== user.id));
    } catch {
      toast.error("Network error removing team member");
    } finally {
      setDeletingId(null);
      setConfirmDeleteUser(null);
    }
  };

  // Internal team members: all users belonging to the INTERNAL platform account
  const teamMembers = users.filter((u) => {
    return u.memberships?.some(
      (m: any) =>
        m.businessAccount?.accountType === "INTERNAL" ||
        m.roleCode === "SUPER_ADMIN" ||
        m.roleDefinition?.code === "SUPER_ADMIN"
    );
  });

  const filteredTeam = teamMembers.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.phoneNumber && u.phoneNumber.includes(q))
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Team" count={teamMembers.length}
        subtitle="People who can sign in to this console and their roles."
        actions={
          <Button size="sm" className="h-8 gap-1.5 text-xs font-normal" onClick={() => setCreateOpen(true)}>
            <Plus className="size-3.5" />
            Add team member
          </Button>
        }
      />

      {/* Team Table Card */}
      <div className="overflow-hidden rounded-lg border border-border/80 bg-card">
        <ListToolbar summary={`${filteredTeam.length} ${filteredTeam.length === 1 ? "member" : "members"}`}>
          <SearchBox value={search} onChange={setSearch} placeholder="Search by name or email" />
        </ListToolbar>
        {loading ? (
          <div className="space-y-3 p-4">
            <Skeleton className="h-9 w-full rounded" />
            <Skeleton className="h-9 w-full rounded" />
            <Skeleton className="h-9 w-full rounded" />
          </div>
        ) : filteredTeam.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center text-muted-foreground">
            <ShieldCheck className="size-8 mb-2 stroke-1 opacity-40" />
            <p className="text-sm font-medium">No team members found</p>
            <p className="text-xs text-muted-foreground/70 mt-0.5">Add a team member to grant console access.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border bg-muted/30 text-[12px] font-medium text-muted-foreground">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Member</th>
                  <th className="px-4 py-2.5 font-medium">Role</th>
                  <th className="px-4 py-2.5 font-medium">Contact</th>
                  <th className="px-4 py-2.5 font-medium">Email Status</th>
                  <th className="px-4 py-2.5 font-medium">Created On</th>
                  <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredTeam.map((user) => {
                  const isDeleting = deletingId === user.id;
                  const teamMembership = getTeamMembership(user);
                  const roleCode =
                    teamMembership?.roleCode ||
                    (teamMembership as any)?.roleDefinition?.code ||
                    "SUPER_ADMIN";
                  const roleLabel = roleCode
                    .replace(/_/g, " ")
                    .toLowerCase()
                    .replace(/\b\w/g, (c: string) => c.toUpperCase());
                  const isSuperAdmin = roleCode === "SUPER_ADMIN";
                  const isSelf = session?.user?.id === user.id;

                  return (
                    <tr key={user.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-8">
                            <AvatarFallback className="text-xs bg-primary/10 text-primary font-medium">
                              {user.name
                                .split(" ")
                                .map((n) => n[0])
                                .join("")
                                .toUpperCase()
                                .slice(0, 2)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="font-medium text-foreground">{user.name}</p>
                              {isSelf && (
                                <Badge variant="secondary" className="text-[11px] px-1.5 py-0 font-normal">
                                  You
                                </Badge>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground font-mono">{user.email}</p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <Badge
                          variant="outline"
                          className={
                            isSuperAdmin
                              ? "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 font-medium"
                              : "border-zinc-500/20 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300 font-medium"
                          }
                        >
                          {roleLabel}
                        </Badge>
                      </td>

                      <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                        {user.phoneNumber ? (
                          <span className="flex items-center gap-1.5">
                            <Phone className="size-3" />
                            {user.phoneNumber}
                          </span>
                        ) : (
                          <span className="italic text-muted-foreground/50">No phone</span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        {user.emailVerified ? (
                          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="size-3.5" />
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            <AlertCircle className="size-3.5 text-amber-500" />
                            Pending Verification
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-xs text-muted-foreground font-mono">
                        {new Date(user.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 w-8 p-0 text-destructive hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                          disabled={isDeleting || isSelf}
                          onClick={() => setConfirmDeleteUser(user)}
                          title={isSelf ? "You cannot remove your own account" : "Remove Administrator"}
                        >
                          {isDeleting ? (
                            <Loader2 className="size-3.5 animate-spin" />
                          ) : (
                            <Trash2 className="size-3.5" />
                          )}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CreateAdminModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onSuccess={loadData}
      />

      <ConfirmModal
        open={Boolean(confirmDeleteUser)}
        onOpenChange={(open) => !open && setConfirmDeleteUser(null)}
        title="Remove Team Member"
        description={
          confirmDeleteUser ? (
            <span>
              Are you sure you want to remove administrator{" "}
              <strong className="text-foreground">{confirmDeleteUser.name}</strong> (
              <span className="font-mono">{confirmDeleteUser.email}</span>)? Their console access and internal account membership will be revoked.
            </span>
          ) : ""
        }
        confirmText="Remove Member"
        variant="destructive"
        loading={Boolean(deletingId)}
        onConfirm={() => {
          if (confirmDeleteUser) handleDeleteUser(confirmDeleteUser);
        }}
      />
    </div>
  );
}
