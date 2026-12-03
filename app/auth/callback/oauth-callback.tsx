"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "@/components/ui/spinner";
import { completeOAuthSignIn } from "@/lib/actions/auth.actions";
import { authClient } from "@/lib/auth-client";

export function OAuthCallback({ ott, error }: { ott?: string; error?: string }) {
  const router = useRouter();
  // The token is single-use: guard against React Strict Mode's double effect.
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    if (error || !ott) {
      router.replace("/login?error=oauth_failed");
      return;
    }

    (async () => {
      const result = await completeOAuthSignIn(ott);

      if (!result.success) {
        // Drop the backend-domain session too, so a non-admin Google account
        // isn't left signed in there.
        await authClient.signOut().catch(() => {});
        router.replace(
          result.error?.startsWith("Access denied")
            ? "/login?error=unauthorized"
            : "/login?error=oauth_failed"
        );
        return;
      }

      if (result.setCookie) {
        localStorage.setItem("x-business-account-id", result.setCookie);
      }
      // replace() keeps the spent token out of browser history.
      router.replace("/dashboard");
      router.refresh();
    })();
  }, [ott, error, router]);

  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Spinner className="size-3.5" />
      Completing Google sign-in…
    </div>
  );
}
