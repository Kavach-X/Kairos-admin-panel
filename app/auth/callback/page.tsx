import { Suspense } from "react";
import { Spinner } from "@/components/ui/spinner";
import { OAuthCallback } from "./oauth-callback";

export const metadata = {
  title: "Signing in… · Kairos Admin Console",
};

// Landing page for Google sign-in. The backend's /api/auth/oauth-bridge
// redirects here with ?ott=<one-time token> (or ?error=...).
export default function AuthCallbackPage({
  searchParams,
}: {
  searchParams: Promise<{ ott?: string; error?: string }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-4">
      <Suspense fallback={<Pending />}>
        <CallbackWithParams searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CallbackWithParams({
  searchParams,
}: {
  searchParams: Promise<{ ott?: string; error?: string }>;
}) {
  const { ott, error } = await searchParams;
  return <OAuthCallback ott={ott} error={error} />;
}

function Pending() {
  return (
    <div className="flex items-center gap-2 text-xs text-muted-foreground">
      <Spinner className="size-3.5" />
      Completing Google sign-in…
    </div>
  );
}
