"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, KeyRound } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api } from "@/lib/api";
import { LegalFooterLinks } from "@/components/CookieConsent";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const tokenFromUrl = searchParams.get("token") ?? "";

  const [token, setToken] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (tokenFromUrl) {
      setToken(tokenFromUrl);
    }
  }, [tokenFromUrl]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!token.trim()) {
      setError("Please enter or open a valid password reset token.");
      return;
    }
    if (newPassword.length < 8) {
      setError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.confirmPasswordReset(token.trim(), newPassword);
      setSuccessMessage(
        res.message || "Your password has been updated. All previous sessions were signed out.",
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "This reset token is invalid or has expired. Please request a new one.",
      );
    } finally {
      setSubmitting(false);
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
          <div className="text-xs text-text-secondary">Choose a New Password</div>
        </div>
      </div>

      <h1 className="mt-6 font-display text-2xl font-semibold text-text-primary">
        Set a new password
      </h1>
      <p className="mt-1.5 text-sm text-text-secondary">
        Create a strong password (minimum 8 characters) separate from your institutional SSO login.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical"
        >
          {error}
        </div>
      )}

      {successMessage ? (
        <div className="mt-5 space-y-4">
          <div
            role="status"
            className="rounded-[14px] border border-resolved/30 bg-resolved-bg p-4 text-xs text-resolved"
          >
            <div className="flex items-center gap-2 font-bold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Password updated
            </div>
            <p className="mt-1.5 leading-relaxed">{successMessage}</p>
          </div>
          <Link href="/login" className="btn-primary w-full py-2.5 text-xs">
            Continue to Sign In
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {!tokenFromUrl && (
            <div>
              <label
                htmlFor="reset-token"
                className="mb-1.5 block text-xs font-semibold text-text-primary"
              >
                Reset token
              </label>
              <input
                id="reset-token"
                required
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token from your reset email"
                className="input-field font-metric"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="reset-new-password"
              className="mb-1.5 block text-xs font-semibold text-text-primary"
            >
              New password (min. 8 characters)
            </label>
            <input
              id="reset-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Enter new password"
              className="input-field"
            />
          </div>

          <div>
            <label
              htmlFor="reset-confirm-password"
              className="mb-1.5 block text-xs font-semibold text-text-primary"
            >
              Confirm new password
            </label>
            <input
              id="reset-confirm-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="input-field"
            />
          </div>

          <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
            <KeyRound className="h-4 w-4" />
            {submitting ? "Updating password…" : "Update Password"}
          </button>

          <div className="flex items-center justify-between text-xs">
            <Link
              href="/forgot-password"
              className="font-semibold text-text-secondary hover:text-text-primary"
            >
              Need a new link?
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-semibold text-major-accent hover:underline"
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
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-canvas px-4 py-10">
      <Suspense
        fallback={
          <div className="bento-card p-8 text-center text-sm text-text-secondary">
            Loading password reset form…
          </div>
        }
      >
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
