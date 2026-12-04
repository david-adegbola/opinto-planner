"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api } from "@/lib/api";
import { LegalFooterLinks } from "@/components/CookieConsent";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim()) {
      setError("Please enter your account email address.");
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.requestPasswordReset(email.trim());
      setSubmittedMessage(
        res.message ||
          "If an account with that email exists, a password reset link has been sent.",
      );
      setPreviewToken(res.resetPreviewToken ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not process password reset request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <div className="bento-card-xl w-full max-w-md bg-surface p-8 sm:p-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
            <OpintoMark className="h-5 w-5" />
          </div>
          <div>
            <div className="font-display text-lg font-semibold leading-tight text-text-primary">
              Opinto Planner
            </div>
            <div className="text-xs text-text-secondary">Account Recovery</div>
          </div>
        </div>

        <h1 className="mt-6 font-display text-2xl font-semibold text-text-primary">
          Reset your password
        </h1>
        <p className="mt-1.5 text-sm text-text-secondary">
          Enter your email address and we will send a single-use reset link valid for 60 minutes.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical"
          >
            {error}
          </div>
        )}

        {submittedMessage ? (
          <div className="mt-5 space-y-4">
            <div
              role="status"
              className="rounded-[14px] border border-resolved/30 bg-resolved-bg p-4 text-xs text-resolved"
            >
              <div className="flex items-center gap-2 font-bold">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Check your inbox
              </div>
              <p className="mt-1.5 leading-relaxed">{submittedMessage}</p>
            </div>

            {previewToken && (
              <div className="rounded-[14px] border border-warning/35 bg-warning-bg/60 p-4 text-xs">
                <div className="font-bold text-warning">Local / Dev Preview Link</div>
                <p className="mt-1 text-text-secondary">
                  In local development, use this direct reset link instead of SMTP delivery:
                </p>
                <Link
                  href={`/reset-password?token=${encodeURIComponent(previewToken)}`}
                  className="btn-primary mt-3 w-full text-xs"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Continue to Reset Password
                </Link>
              </div>
            )}

            <Link href="/login" className="btn-secondary w-full text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Return to Sign In
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="forgot-email"
                className="mb-1.5 block text-xs font-semibold text-text-primary"
              >
                Email address
              </label>
              <input
                id="forgot-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@university.fi"
                className="input-field"
              />
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              <Mail className="h-4 w-4" />
              {submitting ? "Sending reset link…" : "Send Reset Link"}
            </button>

            <div className="text-center">
              <Link
                href="/login"
                className="inline-flex items-center gap-1 text-xs font-semibold text-major-accent hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Sign In
              </Link>
            </div>
          </form>
        )}

        <div className="mt-8 border-t border-border-default pt-4">
          <LegalFooterLinks />
        </div>
      </div>
    </main>
  );
}
