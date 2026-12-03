"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  sendLoginOtp,
  sendPhoneLoginOtp,
  verifyAdminRole,
} from "@/lib/actions/auth.actions";
import { authClient } from "@/lib/auth-client";
import {
  AlertCircle,
  Mail,
  Phone,
  KeyRound,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";

type AuthMethod = "email" | "phone";
type Step = "input" | "otp";

interface LoginFormProps {
  initialError?: string;
}

export function LoginForm({ initialError }: LoginFormProps) {
  const router = useRouter();
  const [method, setMethod] = useState<AuthMethod>("email");
  const [step, setStep] = useState<Step>("input");
  const [targetIdentifier, setTargetIdentifier] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [resendCooldown, setResendCooldown] = useState(0);
  const otpInputRef = useRef<HTMLInputElement>(null);

  // If redirected with an authorization error, show message and clean up
  useEffect(() => {
    if (initialError === "unauthorized") {
      setError(
        "Access denied: This account is authenticated but does not possess SuperAdmin privileges in Kairos."
      );
      authClient.signOut().catch(() => {});
    } else if (initialError === "oauth_failed") {
      setError("Google sign-in could not be completed. Please try again.");
    } else if (initialError) {
      setError("Authentication failed. Please verify your credentials.");
    }
  }, [initialError]);

  // Resend cooldown timer
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Focus OTP input when step changes
  useEffect(() => {
    if (step === "otp") {
      otpInputRef.current?.focus();
    }
  }, [step]);

  function normalizePhone(val: string): string {
    const cleaned = val.replace(/[\s-]/g, "");
    if (!cleaned) return "";
    return cleaned.startsWith("+") ? cleaned : `+91${cleaned}`;
  }

  // ─── 1. Send OTP ──────────────────────────────────────────
  function handleSendOtp(formData: FormData) {
    setError(null);
    setSuccessNotice(null);

    startTransition(async () => {
      if (method === "email") {
        const emailVal = (formData.get("email") as string || "").trim();
        const result = await sendLoginOtp(null, formData);
        if (result.success) {
          setTargetIdentifier(emailVal);
          setStep("otp");
          setResendCooldown(30);
          setSuccessNotice(`Verification code sent to ${emailVal}`);
        } else {
          setError(result.error || "Failed to send email verification code.");
        }
      } else {
        const rawPhone = (formData.get("phoneNumber") as string || "").trim();
        const formatted = normalizePhone(rawPhone);
        const result = await sendPhoneLoginOtp(null, formData);
        if (result.success) {
          setTargetIdentifier(formatted);
          setStep("otp");
          setResendCooldown(30);
          setSuccessNotice(`Verification code sent to ${formatted}`);
        } else {
          setError(result.error || "Failed to send SMS verification code.");
        }
      }
    });
  }

  // ─── 2. Resend OTP ────────────────────────────────────────
  function handleResendOtp() {
    if (resendCooldown > 0 || !targetIdentifier) return;
    setError(null);

    startTransition(async () => {
      const fd = new FormData();
      if (method === "email") {
        fd.set("email", targetIdentifier);
        const res = await sendLoginOtp(null, fd);
        if (res.success) {
          setResendCooldown(30);
          setSuccessNotice("Verification code resent.");
        } else {
          setError(res.error || "Failed to resend code.");
        }
      } else {
        fd.set("phoneNumber", targetIdentifier);
        const res = await sendPhoneLoginOtp(null, fd);
        if (res.success) {
          setResendCooldown(30);
          setSuccessNotice("SMS verification code resent.");
        } else {
          setError(res.error || "Failed to resend SMS.");
        }
      }
    });
  }

  // ─── 3. Verify OTP & Authenticate ─────────────────────────
  function handleVerifyOtp(formData: FormData) {
    setError(null);
    setSuccessNotice(null);

    startTransition(async () => {
      const otpValue = (formData.get("otp") as string || "").trim();

      if (!otpValue || otpValue.length !== 6) {
        setError("Please enter the 6-digit verification code.");
        return;
      }

      try {
        let sessionToken: string | undefined;

        if (method === "email") {
          const signInResult = await authClient.signIn.emailOtp({
            email: targetIdentifier,
            otp: otpValue,
          });

          if (signInResult.error) {
            setError(signInResult.error.message || "Invalid code. Please try again.");
            return;
          }
          const data = signInResult.data as Record<string, any> | undefined;
          sessionToken = data?.token || data?.session?.token;
        } else {
          const verifyResult = await authClient.phoneNumber.verify({
            phoneNumber: targetIdentifier,
            code: otpValue,
          });

          if (verifyResult.error) {
            setError(verifyResult.error.message || "Invalid SMS code. Please try again.");
            return;
          }
          const data = verifyResult.data as Record<string, any> | undefined;
          sessionToken = data?.token || data?.session?.token;
        }

        // Fallback: Retrieve token from getSession if not directly in response body
        if (!sessionToken) {
          const sessionData = await authClient.getSession();
          const sess = sessionData.data as Record<string, any> | undefined;
          sessionToken = sess?.session?.token || sess?.token;
        }

        // Validate Admin Role server-side
        const adminResult = await verifyAdminRole(sessionToken);

        if (!adminResult.success) {
          await authClient.signOut();
          setError(adminResult.error || "Access denied: Account is not authorized as an administrator.");
          return;
        }

        if (adminResult.setCookie) {
          localStorage.setItem("x-business-account-id", adminResult.setCookie);
        }

        router.push("/dashboard");
        router.refresh();
      } catch {
        setError("An unexpected error occurred during authentication.");
      }
    });
  }

  // ─── 4. Google OAuth Sign In ───────────────────────────────
  function handleGoogleSignIn() {
    setError(null);
    startTransition(async () => {
      try {
        // Google lands on the backend's /oauth-bridge first: the session cookie
        // is set on the backend's domain, so the bridge mints a one-time token
        // and redirects to /auth/callback, which exchanges it and checks the
        // SuperAdmin role (same as the OTP flows).
        const origin = window.location.origin;
        const backendUrl = process.env.NEXT_PUBLIC_BACKEND_URL!.replace(/\/$/, "");
        const authBasePath = process.env.NEXT_PUBLIC_AUTH_BASE_PATH || "/api/auth";
        const callbackURL = `${backendUrl}${authBasePath}/oauth-bridge?redirect=${encodeURIComponent(
          `${origin}/auth/callback`
        )}`;
        const result = await authClient.signIn.social({
          provider: "google",
          callbackURL,
          errorCallbackURL: `${origin}/login?error=oauth_failed`,
        });
        if (result?.error) {
          setError(result.error.message || "Failed to initiate Google sign-in. Please try again.");
        }
      } catch {
        setError("Failed to initiate Google sign-in. Please try again.");
      }
    });
  }

  function handleBack() {
    setStep("input");
    setError(null);
    setSuccessNotice(null);
  }

  return (
    <div className="rounded-xl border border-border/70 bg-card p-5 shadow-xs">
      {/* Error alert */}
      {error && (
        <Alert variant="destructive" className="mb-4 text-xs py-2.5">
          <AlertCircle className="size-3.5" />
          <AlertDescription className="text-xs leading-relaxed">{error}</AlertDescription>
        </Alert>
      )}

      {/* Success notice */}
      {successNotice && !error && (
        <Alert className="mb-4 border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 text-xs py-2.5">
          <CheckCircle2 className="size-3.5" />
          <AlertDescription className="text-xs">{successNotice}</AlertDescription>
        </Alert>
      )}

      {step === "input" ? (
        <div className="space-y-4">
          {/* Segmented control tabs */}
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted/60 p-0.5 border border-border/40">
            <button
              type="button"
              onClick={() => {
                setMethod("email");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all ${
                method === "email"
                  ? "bg-background text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Mail className="size-3.5" />
              Email OTP
            </button>
            <button
              type="button"
              onClick={() => {
                setMethod("phone");
                setError(null);
              }}
              className={`flex items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-all ${
                method === "phone"
                  ? "bg-background text-foreground shadow-xs font-semibold"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Phone className="size-3.5" />
              Phone OTP
            </button>
          </div>

          {/* Form */}
          <form action={handleSendOtp} className="space-y-3">
            {method === "email" ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Admin Email
                </label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="admin@kairos.com"
                  required
                  autoFocus
                  disabled={isPending}
                  className="h-9 text-xs"
                />
              </div>
            ) : (
              <div className="space-y-1.5">
                <label
                  htmlFor="phoneNumber"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Mobile Number
                </label>
                <Input
                  id="phoneNumber"
                  name="phoneNumber"
                  type="tel"
                  placeholder="+91 98765 43210"
                  required
                  autoFocus
                  disabled={isPending}
                  className="h-9 font-mono text-xs"
                />
                <p className="text-[11px] text-muted-foreground/70">
                  Enter mobile with country code (e.g. +91)
                </p>
              </div>
            )}

            <Button type="submit" className="w-full h-9 text-xs" disabled={isPending}>
              {isPending ? (
                <>
                  <Spinner className="size-3.5" />
                  Sending code...
                </>
              ) : (
                `Send ${method === "email" ? "Email" : "SMS"} code`
              )}
            </Button>
          </form>
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-border/70" />
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground/70">or</span>
            <div className="h-px flex-1 bg-border/70" />
          </div>

          <Button
            type="button"
            variant="outline"
            className="w-full h-9 text-xs"
            onClick={handleGoogleSignIn}
            disabled={isPending}
          >
            <GoogleIcon className="size-3.5" />
            Continue with Google
          </Button>
        </div>
      ) : (
        /* OTP Step */
        <div className="space-y-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleBack}
              disabled={isPending}
              className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <ArrowLeft className="size-3.5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-foreground">Enter verification code</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Sent to <span className="font-medium text-foreground">{targetIdentifier}</span>
              </p>
            </div>
          </div>

          <form action={handleVerifyOtp} className="space-y-3">
            <div>
              <Input
                ref={otpInputRef}
                id="otp"
                name="otp"
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                placeholder="••••••"
                required
                autoFocus
                disabled={isPending}
                className="h-10 font-mono text-center text-lg tracking-widest"
              />
            </div>

            <Button type="submit" className="w-full h-9 text-xs" disabled={isPending}>
              {isPending ? (
                <>
                  <Spinner className="size-3.5" />
                  Verifying...
                </>
              ) : (
                "Verify & Sign in"
              )}
            </Button>
          </form>

          <div className="flex items-center justify-between text-[11px] pt-1">
            <button
              type="button"
              onClick={handleBack}
              disabled={isPending}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              Change {method === "email" ? "email" : "number"}
            </button>
            <button
              type="button"
              onClick={handleResendOtp}
              disabled={isPending || resendCooldown > 0}
              className={`font-medium transition-colors ${
                resendCooldown > 0
                  ? "text-muted-foreground/60 cursor-not-allowed"
                  : "text-foreground hover:underline"
              }`}
            >
              {resendCooldown > 0 ? `Resend in ${resendCooldown}s` : "Resend code"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function GoogleIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.63h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.8z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.13 0-5.78-2.11-6.72-4.95H1.27v3.1A12 12 0 0 0 12 24z" />
      <path fill="#FBBC05" d="M5.28 14.29A7.2 7.2 0 0 1 4.9 12c0-.8.14-1.57.38-2.29v-3.1H1.27A12 12 0 0 0 0 12c0 1.94.46 3.77 1.27 5.39l4.01-3.1z" />
      <path fill="#EA4335" d="M12 4.75c1.76 0 3.35.61 4.6 1.8l3.44-3.44A11.97 11.97 0 0 0 12 0 12 12 0 0 0 1.27 6.61l4.01 3.1C6.22 6.86 8.87 4.75 12 4.75z" />
    </svg>
  );
}
