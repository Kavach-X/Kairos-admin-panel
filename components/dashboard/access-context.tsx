"use client";

import * as React from "react";
import { getMyAccessAction } from "@/lib/actions/access.actions";

/**
 * What the signed-in admin may do, loaded once and shared. It only tidies the screen (hides what a person cannot use);
 * the backend checks every request again, so nothing here is a lock.
 */
type Access = { role: string | null; permissions: string[]; ready: boolean };
const EMPTY: Access = { role: null, permissions: [], ready: false };

let shared: Promise<Access> | null = null;
const load = () => (shared ??= getMyAccessAction().then((a) => ({ ...a, ready: true })).catch(() => ({ ...EMPTY, ready: true })));

export function useMyAccess() {
  const [access, setAccess] = React.useState<Access>(EMPTY);
  React.useEffect(() => {
    let cancelled = false;
    load().then((a) => !cancelled && setAccess(a));
    return () => {
      cancelled = true;
    };
  }, []);
  const isSuper = access.role === "SUPER_ADMIN";
  /** True when the person holds any of the permissions (a SUPER_ADMIN holds all). */
  const can = (...codes: string[]) => isSuper || codes.some((c) => access.permissions.includes(c));
  return { ...access, isSuper, can };
}
