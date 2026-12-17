"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createAdminUserAction } from "@/lib/actions/user.actions";
import { AccessPicker } from "@/components/dashboard/team/access-picker";
import type { TeamCatalog } from "@/lib/actions/access.actions";
import { toast } from "sonner";
import { Loader2, ShieldCheck } from "@/components/icons";

interface CreateAdminModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  catalog: TeamCatalog | null;
}

export function CreateAdminModal({
  open,
  onOpenChange,
  onSuccess,
  catalog,
}: CreateAdminModalProps) {
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [role, setRole] = useState("TEAM_MEMBER");
  const [extras, setExtras] = useState<string[]>([]);

  useEffect(() => {
    if (!open) {
      setName("");
      setEmail("");
      setPhone("");
      setRole("TEAM_MEMBER");
      setExtras([]);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter team member name");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }

    setLoading(true);
    try {
      const res = await createAdminUserAction({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        phoneNumber: phone.trim() || undefined,
        role,
        // Only what the role does not already give
        extraPermissions: extras.filter((c) => {
          const r = catalog?.roles.find((x) => x.code === role);
          return !(r?.permissions === "ALL" || (Array.isArray(r?.permissions) && r.permissions.includes(c)));
        }),
      });

      if (!res.success) {
        toast.error(res.error || "Failed to add team member");
        return;
      }

      toast.success("Team member added successfully");
      onOpenChange(false);
      setName("");
      setEmail("");
      setPhone("");
      onSuccess?.();
    } catch {
      toast.error("Network error adding team member");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-md bg-primary/10 text-primary">
              <ShieldCheck className="size-4" />
            </div>
            <DialogTitle>Add Team Member</DialogTitle>
          </div>
          <DialogDescription>
            Add a new team member to the internal platform account. They sign in with a secure email or phone code. Choose a role, then add extra permissions if they need more.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4 py-2">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-name" className="text-xs font-medium text-foreground">
              Full Name *
            </label>
            <Input
              id="admin-name"
              placeholder="e.g. Rahul Sharma"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-email" className="text-xs font-medium text-foreground">
              Email Address *
            </label>
            <Input
              id="admin-email"
              type="email"
              placeholder="e.g. rahul@kairos.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="admin-phone" className="text-xs font-medium text-foreground">
              Phone Number (Optional)
            </label>
            <Input
              id="admin-phone"
              placeholder="e.g. +919876543210"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>

          {catalog && (
            <AccessPicker
              catalog={catalog}
              role={role}
              extras={extras}
              onRole={setRole}
              onExtras={setExtras}
            />
          )}

          <DialogFooter className="pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={loading}>
              {loading && <Loader2 className="mr-2 size-4 animate-spin" />}
              Add Team Member
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
