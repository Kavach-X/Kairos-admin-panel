"use client";

import * as React from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Copy, KeyRound, Loader2, RefreshCw, Terminal } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { getRemoteAccessAction, requestRemoteAccessAction } from "@/lib/actions/device.actions";
import { parseSshPublicKey, type ParsedSshKey } from "@/lib/ssh-key";
import type { RemoteAccessInfo } from "@/lib/types";
import { useMyAccess } from "../access-context";
import { CARD, Field, SectionTitle } from "./section";

const POLL_MS = 3_000;
// Same as the backend: no answer after 90 seconds is "No response". Nothing is retried.
const WAIT_MS = 90_000;
const DURATIONS = [5, 10, 30, 60, 120];

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = React.useState(false);
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-xs"
      aria-label={`Copy ${label}`}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          toast.error("Could not copy to the clipboard");
        }
      }}
    >
      {copied ? <Check className="text-emerald-500" /> : <Copy />}
    </Button>
  );
}

/** Mount with `key={deviceId}` so state resets per device. */
export function DeviceRemoteAccessPanel({ deviceId }: { deviceId: string }) {
  const { isSuper, ready } = useMyAccess();
  const [info, setInfo] = React.useState<RemoteAccessInfo | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [now, setNow] = React.useState(() => Date.now());
  const [sending, setSending] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [waitStarted, setWaitStarted] = React.useState<number | null>(null);

  const [keyText, setKeyText] = React.useState("");
  const [minutes, setMinutes] = React.useState(10);
  const [parsed, setParsed] = React.useState<{ key?: ParsedSshKey; error?: string }>({});

  const refresh = React.useCallback(async () => {
    const res = await getRemoteAccessAction(deviceId);
    if (res.success && res.data) {
      setInfo(res.data);
      setLoadError(null);
    } else {
      setLoadError(res.error || "Could not load SSH status");
    }
  }, [deviceId]);

  React.useEffect(() => {
    if (!ready || !isSuper) return;
    let cancelled = false;
    void getRemoteAccessAction(deviceId).then((res) => {
      if (cancelled) return;
      if (res.success && res.data) setInfo(res.data);
      else setLoadError(res.error || "Could not load SSH status");
    });
    return () => {
      cancelled = true;
    };
  }, [ready, isSuper, deviceId]);

  // Check the pasted key as it is typed.
  React.useEffect(() => {
    let cancelled = false;
    void parseSshPublicKey(keyText).then((p) => !cancelled && setParsed(p));
    return () => {
      cancelled = true;
    };
  }, [keyText]);

  const state = info?.state;
  // Poll while a request waits for the device; tick every second while a countdown shows.
  React.useEffect(() => {
    if (state !== "pending") return;
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [state, refresh]);
  React.useEffect(() => {
    if (state !== "pending" && state !== "open") return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [state]);

  // Local guard: show "No response" after 90 s even before the backend marks it.
  const waitedOut = state === "pending" && waitStarted !== null && now - waitStarted > WAIT_MS;
  const expiresMs = info?.expires_at ? new Date(info.expires_at).getTime() : null;
  const expired = state === "open" && expiresMs !== null && expiresMs <= now;

  const send = async (body: Parameters<typeof requestRemoteAccessAction>[1]) => {
    setSending(true);
    const res = await requestRemoteAccessAction(deviceId, body);
    setSending(false);
    if (!res.success) {
      toast.error(res.error || "Could not send the request");
      return false;
    }
    setWaitStarted(Date.now());
    setNow(Date.now());
    await refresh();
    return true;
  };

  const submitOpen = async () => {
    if (!parsed.key) return;
    const ok = await send({ mode: "open", ttl: minutes * 60, public_key: parsed.key.normalized });
    if (ok) {
      setDialogOpen(false);
      setKeyText("");
    }
  };

  if (!ready || !isSuper) return null;

  const closed = state === "closed" || expired;
  let badge: React.ReactNode = <Badge variant="outline">Checking</Badge>;
  if (waitedOut || state === "timeout") badge = <Badge variant="warning">No response</Badge>;
  else if (state === "pending") badge = <Badge variant="info">Opening</Badge>;
  else if (state === "failed") badge = <Badge variant="destructive">Failed</Badge>;
  else if (state === "open" && !expired) {
    const until = expiresMs ? new Date(expiresMs).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";
    badge = <Badge variant="success">Open until {until}{expiresMs ? ` (${mmss(expiresMs - now)})` : ""}</Badge>;
  } else if (closed) badge = <Badge variant="outline">Closed</Badge>;

  const host = `ssh-${deviceId.toLowerCase()}.kavachx.io`;
  const command = `ssh -i <path-to-your-private-key> devuser@${host}`;
  const showConnect = state === "open" && !expired;
  const busy = sending || (state === "pending" && !waitedOut);

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle icon={Terminal}>Remote access (SSH)</SectionTitle>
      <div className={`${CARD} flex flex-col gap-4`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {badge}
            {busy && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={busy} onClick={() => setDialogOpen(true)}>
              <KeyRound /> Open SSH access
            </Button>
            <Button size="sm" variant="outline" disabled={busy || closed} onClick={() => void send({ mode: "close" })}>
              Close now
            </Button>
            <Button size="sm" variant="ghost" disabled={sending} onClick={() => void send({ mode: "status" })}>
              <RefreshCw /> Refresh status
            </Button>
          </div>
        </div>

        {loadError && <p className="text-xs text-destructive">{loadError}</p>}
        {(state === "failed" || state === "timeout" || waitedOut) && (
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
            {state === "failed"
              ? info?.error || "The device refused the request."
              : "The device did not answer (offline or busy). Nothing is retried; send a new request when it is back."}
          </p>
        )}

        {info?.key_fingerprint && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Key fingerprint" mono>{info.key_fingerprint}</Field>
            <Field label="Requested by" mono>{info.requested_by ?? "-"}</Field>
          </div>
        )}

        {showConnect && (
          <div className="flex flex-col gap-2 rounded-md bg-muted/50 p-3">
            <div className="flex items-center justify-between gap-2">
              <code className="min-w-0 break-all font-mono text-xs">{command}</code>
              <CopyButton value={command} label="connect command" />
            </div>
            <p className="text-xs text-muted-foreground">
              You will be asked to log in with Cloudflare first. Only emails on the allowed admin list can pass.
            </p>
          </div>
        )}
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Open SSH access</DialogTitle>
            <DialogDescription>
              Paste your own public key. It is not taken from your profile. SSH closes by itself when the time ends.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Public key
              <textarea
                value={keyText}
                onChange={(e) => setKeyText(e.target.value)}
                rows={4}
                spellCheck={false}
                placeholder="ssh-ed25519 AAAA... name@host"
                className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            {parsed.error && <p className="text-xs text-destructive">{parsed.error}</p>}
            {parsed.key && (
              <div className="grid grid-cols-1 gap-2 rounded-md bg-muted/50 p-3 sm:grid-cols-3">
                <Field label="Type" mono>{parsed.key.type}</Field>
                <Field label="Comment" mono>{parsed.key.comment ?? "-"}</Field>
                <div className="sm:col-span-3">
                  <Field label="Fingerprint" mono>{parsed.key.fingerprint}</Field>
                </div>
              </div>
            )}
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Duration
              <select
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {DURATIONS.map((m) => (
                  <option key={m} value={m}>{m} minutes</option>
                ))}
              </select>
            </label>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button disabled={!parsed.key || sending} onClick={() => void submitOpen()}>
              {sending ? <Loader2 className="animate-spin" /> : <KeyRound />} Open for {minutes} minutes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
