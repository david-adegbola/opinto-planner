"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Mail, RefreshCw } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";
import { LegalFooterLinks } from "@/components/CookieConsent";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const { user, refreshAll } = usePlanner();

  const [status, setStatus] = useState<"idle" | "verifying" | "success" | "error">(
    token ? "verifying" : "idle",
  );
  const [message, setMessage] = useState<string>(
    token
      ? "Verifying your email address…"
      : "No verification token was provided in this link.",
  );
  const [resending, setResending] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  const attemptedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!token || attemptedRef.current === token) return;
    attemptedRef.current = token;
    setStatus("verifying");

    void api
      .confirmEmailVerification(token)
      .then(async (res) => {
        setStatus("success");
        setMessage(
          `Your email (${res.user.email}) is now verified. Thank you for securing your account.`,
        );
        await refreshAll().catch(() => undefined);
      })
      .catch((err) => {
        setStatus("error");
        setMessage(
          err instanceof Error
            ? err.message
            : "This verification link is invalid or has expired.",
        );
      });
  }, [token, refreshAll]);

  async function handleResend() {
    setResending(true);
    setResendInfo(null);
    setPreviewToken(null);
    try {
      const res = await api.requestEmailVerification();
      setResendInfo(res.message || "A new verification email has been sent.");
      if (res.verificationPreviewToken) {
        setPreviewToken(res.verificationPreviewToken);
      }
    } catch (err) {
      setResendInfo(
        err instanceof Error
          ? err.message
          : "Sign in to your account to request a new verification link.",
      );
    } finally {
      setResending(false);
    }
  }

  return (
    <div className="bento-card-xl w-full max-w-md bg-surface p-8 sm:p-10">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
          <OpintoMark className="h-5 w-5" />
        </div>
        <div>
          <div className="font-display text-lg font-semibold leading-tight text-text-primary">
            Opinto Planner
          </div>
          <div className="text-xs text-text-secondary">Email Verification</div>
        </div>
      </div>

      <h1 className="mt-6 font-display text-2xl font-semibold text-text-primary">
        {status === "success"
          ? "Email verified"
          : status === "verifying"
            ? "Verifying your email…"
            : "Verify your email address"}
      </h1>

      <div className="mt-4">
        {status === "verifying" && (
          <div className="flex items-center gap-2.5 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs text-text-secondary">
            <RefreshCw className="h-4 w-4 animate-spin text-major-accent" />
            <span>{message}</span>
          </div>
        )}

        {status === "success" && (
          <div
            role="status"
            className="rounded-[14px] border border-resolved/30 bg-resolved-bg p-4 text-xs text-resolved"
          >
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Verification complete
            </div>
            <p className="mt-1.5 leading-relaxed">{message}</p>
          </div>
        )}

        {(status === "error" || status === "idle") && (
          <div
            role="alert"
            className="rounded-[14px] border border-warning/35 bg-warning-bg/60 p-4 text-xs text-warning"
          >
            <div className="flex items-center gap-2 font-bold">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Verification needed
            </div>
            <p className="mt-1.5 leading-relaxed text-text-secondary">{message}</p>
          </div>
        )}
      </div>

      {resendInfo && (
        <div className="mt-4 rounded-[12px] border border-border-default bg-subtle/40 p-3 text-xs text-text-secondary">
          {resendInfo}
          {previewToken && (
            <div className="mt-2">
              <Link
                href={`/verify-email?token=${encodeURIComponent(previewToken)}`}
                className="font-semibold text-major-accent underline"
              >
                Open dev verification link →
              </Link>
            </div>
          )}
        </div>
      )}

      <div className="mt-6 flex flex-col gap-2.5">
        {status === "success" ? (
          <Link href="/" className="btn-primary w-full py-2.5 text-xs">
            Go to Dashboard
          </Link>
        ) : (
          <>
            {user ? (
              <button
                type="button"
                disabled={resending}
                onClick={() => void handleResend()}
                className="btn-primary w-full py-2.5 text-xs"
              >
                <Mail className="h-3.5 w-3.5" />
                {resending ? "Sending…" : "Resend Verification Email"}
              </button>
            ) : (
              <Link href="/login" className="btn-primary w-full py-2.5 text-xs">
                Sign In to Resend Verification
              </Link>
            )}
            <Link href="/settings" className="btn-secondary w-full py-2.5 text-xs">
              Open Account Settings
            </Link>
          </>
        )}
      </div>

      <div className="mt-8 border-t border-border-default pt-4">
        <LegalFooterLinks />
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <Suspense
        fallback={
          <div className="bento-card p-8 text-center text-sm text-text-secondary">
            Checking verification token…
          </div>
        }
      >
        <VerifyEmailContent />
      </Suspense>
    </main>
  );
}
