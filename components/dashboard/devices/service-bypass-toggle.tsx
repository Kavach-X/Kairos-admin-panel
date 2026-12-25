"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmModal } from "@/components/ui/confirm-modal";
import { setServiceBypassAction } from "@/lib/actions/device.actions";

/**
 * Service bypass: the box keeps its cameras and uploads without a subscription (test and demo units).
 * Only access changes; billing, invoices and commission run as usual. It switches off when the box leaves its owner.
 */
export function ServiceBypassToggle({ deviceId, initial, disabled }: { deviceId: string; initial: boolean; disabled?: boolean }) {
  const [on, setOn] = useState(initial);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const change = async () => {
    setLoading(true);
    const res = await setServiceBypassAction(deviceId, !on);
    setLoading(false);
    setOpen(false);
    if (!res.success) {
      toast.error(res.error || "Couldn't change the service bypass");
      return;
    }
    setOn(!on);
    toast.success(!on ? "Service bypass is on" : "Service bypass is off");
  };

  return (
    <>
      {on && (
        <Badge variant="outline" className="border-amber-500/40 px-1.5 py-0 text-[11px] text-amber-600 dark:text-amber-400">
          Service bypass
        </Badge>
      )}
      {!disabled && (
        <Button size="sm" variant="outline" className="h-6 px-2 text-[11px]" onClick={() => setOpen(true)}>
          {on ? "Turn bypass off" : "Turn bypass on"}
        </Button>
      )}
      <ConfirmModal
        open={open}
        onOpenChange={setOpen}
        title={on ? "Turn the service bypass off" : "Turn the service bypass on"}
        description={
          on
            ? "This box will follow its subscription again. Without a live subscription it stops receiving its cameras."
            : "This box keeps its cameras and uploads without a subscription. Billing is not changed. The bypass switches off by itself when the box leaves its owner."
        }
        loading={loading}
        onConfirm={change}
      />
    </>
  );
}
