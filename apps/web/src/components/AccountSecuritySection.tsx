"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Cookie,
  Download,
  KeyRound,
  Laptop,
  Mail,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { api, type AuthSessionDto } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";
import { useCookieConsent } from "@/components/CookieConsent";
import { formatRelativeTime } from "@/lib/format";
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";

export function AccountSecuritySection() {
  const router = useRouter();
  const { user, logout, pushToast } = usePlanner();
  const { openPreferences } = useCookieConsent();

  // Email verification
  const [sendingVerify, setSendingVerify] = useState(false);
  const [verifyPreviewToken, setVerifyPreviewToken] = useState<string | null>(null);

  // Change password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Active sessions
  const [sessions, setSessions] = useState<AuthSessionDto[]>([]);
  const [loadingSessions, setLoadingSessions] = useState(true);
  const [revokingId, setRevokingId] = useState<string | null>(null);

  // GDPR export
  const [exporting, setExporting] = useState(false);

  // Delete account modal
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const deleteDialogRef = useAccessibleDialog(deleteModalOpen, () => setDeleteModalOpen(false));

  const loadSessions = useCallback(async () => {
    setLoadingSessions(true);
    try {
      const list = await api.listSessions();
      setSessions(list);
    } catch {
      // Non-blocking
    } finally {
      setLoadingSessions(false);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void loadSessions();
    }
  }, [user, loadSessions]);

  async function handleSendVerification() {
    setSendingVerify(true);
    setVerifyPreviewToken(null);
    try {
      const res = await api.requestEmailVerification();
      if (res.verificationPreviewToken) {
        setVerifyPreviewToken(res.verificationPreviewToken);
      }
      pushToast("success", res.message || "Verification email sent.");
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Could not send verification email.",
      );
    } finally {
      setSendingVerify(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setChangingPassword(true);
    try {
      const res = await api.changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      pushToast("success", res.message || "Password updated successfully.");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "Could not change password.");
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleRevokeSession(sessionId: string, isCurrent: boolean) {
    setRevokingId(sessionId);
    try {
      await api.revokeSession(sessionId);
      if (isCurrent) {
        await logout();
        router.push("/login");
        return;
      }
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      pushToast("info", "Session revoked.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not revoke session.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleExportData() {
    setExporting(true);
    try {
      const payload = await api.exportAccountData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const dateStr = new Date().toISOString().slice(0, 10);
      link.href = objectUrl;
      link.download = `opinto-planner-gdpr-export-${dateStr}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      pushToast("success", "GDPR JSON data export downloaded.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not export account data.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount(e: React.FormEvent) {
    e.preventDefault();
    setDeleteError(null);
    if (!deletePassword) {
      setDeleteError("Please enter your password to confirm account deletion.");
      return;
    }
    setDeleting(true);
    try {
      await api.deleteAccount(deletePassword);
      setDeleteModalOpen(false);
      await logout().catch(() => undefined);
      router.push("/login");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Could not delete account.");
    } finally {
      setDeleting(false);
    }
  }

  const isVerified = Boolean(user?.emailVerifiedAt);
  const isDemo = Boolean(user?.isDemo);

  return (
    <section
      aria-label="Account Security and Privacy"
      className="bento-card-xl space-y-6 p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
            <ShieldCheck className="h-5 w-5 text-major-accent" />
            Account Security &amp; Privacy (GDPR)
          </h2>
          <p className="mt-1 text-xs text-text-secondary">
            Manage email verification, password credentials, active sign-in sessions, cookie
            consent, and EU GDPR Art. 15–20 data portability or erasure.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isVerified ? (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-resolved/30 bg-resolved-bg px-3 py-1 text-xs font-bold text-resolved">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Verified
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning-bg px-3 py-1 text-xs font-bold text-warning">
              <AlertTriangle className="h-3.5 w-3.5" />
              Unverified
            </span>
          )}
        </div>
      </div>

      {/* Email Verification Banner */}
      {!isVerified && (
        <div className="flex flex-col justify-between gap-3 rounded-[14px] border border-warning/35 bg-warning-bg/50 p-4 sm:flex-row sm:items-center">
          <div className="text-xs">
            <div className="font-bold text-text-primary">Verify your email address</div>
            <p className="mt-0.5 text-text-secondary">
              Confirm <span className="font-metric font-semibold">{user?.email}</span> to secure
              account recovery and feed alerts.
            </p>
            {verifyPreviewToken && (
              <div className="mt-2">
                <Link
                  href={`/verify-email?token=${encodeURIComponent(verifyPreviewToken)}`}
                  className="font-semibold text-major-accent underline"
                >
                  Open local dev verification link →
                </Link>
              </div>
            )}
          </div>
          <button
            type="button"
            disabled={sendingVerify}
            onClick={() => void handleSendVerification()}
            className="btn-primary shrink-0 px-3.5 py-2 text-xs"
          >
            <Mail className="h-3.5 w-3.5" />
            {sendingVerify ? "Sending…" : "Send Verification Email"}
          </button>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Change Password (6 cols) */}
        <form
          onSubmit={handleChangePassword}
          className="space-y-3 rounded-[16px] border border-border-default bg-canvas p-5 lg:col-span-6"
        >
          <div className="flex items-center gap-2 text-sm font-bold text-text-primary">
            <KeyRound className="h-4 w-4 text-major-accent" />
            Change Password
          </div>
          <p className="text-xs text-text-secondary">
            Passwords are hashed with Argon2id. Changing your password keeps your current session
            active.
          </p>

          {passwordError && (
            <div
              role="alert"
              className="rounded-[10px] border border-critical/30 bg-critical-bg p-2.5 text-xs font-medium text-critical"
            >
              {passwordError}
            </div>
          )}

          <div>
            <label
              htmlFor="sec-current-pw"
              className="mb-1 block text-xs font-semibold text-text-primary"
            >
              Current password
            </label>
            <input
              id="sec-current-pw"
              type="password"
              autoComplete="current-password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="input-field"
              placeholder="••••••••"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="sec-new-pw"
                className="mb-1 block text-xs font-semibold text-text-primary"
              >
                New password (min. 8)
              </label>
              <input
                id="sec-new-pw"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="input-field"
                placeholder="New password"
              />
            </div>
            <div>
              <label
                htmlFor="sec-confirm-pw"
                className="mb-1 block text-xs font-semibold text-text-primary"
              >
                Confirm new password
              </label>
              <input
                id="sec-confirm-pw"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
                placeholder="Confirm password"
              />
            </div>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={changingPassword || isDemo}
              className="btn-primary text-xs"
            >
              {changingPassword ? "Updating…" : "Update Password"}
            </button>
          </div>
          {isDemo && (
            <p className="text-[11px] text-text-secondary">
              Password changes are disabled for the shared Joensuu demo account.
            </p>
          )}
        </form>

        {/* Right: Active Sessions (6 cols) */}
        <div className="space-y-3 rounded-[16px] border border-border-default bg-canvas p-5 lg:col-span-6">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-text-primary">
              <Laptop className="h-4 w-4 text-major-accent" />
              Active Sessions
            </div>
            <span className="font-metric text-[11px] font-semibold text-text-secondary">
              {sessions.length} active
            </span>
          </div>

          {loadingSessions ? (
            <div className="text-xs text-text-secondary">Loading active sessions…</div>
          ) : sessions.length === 0 ? (
            <div className="text-xs text-text-secondary">No active sessions found.</div>
          ) : (
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {sessions.map((sess) => (
                <div
                  key={sess.id}
                  className="flex items-center justify-between gap-3 rounded-[12px] border border-border-default bg-surface p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-semibold text-text-primary">
                        {sess.userAgent
                          ? sess.userAgent.slice(0, 48)
                          : "Browser Session"}
                      </span>
                      {sess.isCurrent && (
                        <span className="shrink-0 rounded-full bg-resolved-bg px-2 py-0.5 text-[10px] font-bold text-resolved">
                          This device
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[11px] text-text-secondary">
                      Started {formatRelativeTime(sess.createdAt)} · Expires{" "}
                      {new Date(sess.expiresAt).toLocaleDateString()}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={revokingId === sess.id}
                    onClick={() => void handleRevokeSession(sess.id, sess.isCurrent)}
                    className="btn-secondary shrink-0 px-2.5 py-1 text-[11px]"
                  >
                    {revokingId === sess.id ? "Revoking…" : "Revoke"}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* GDPR Data Portability & Cookie Preferences */}
      <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-border-default bg-subtle/40 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="text-sm font-bold text-text-primary">
            GDPR Data Portability &amp; Cookie Consent
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            Export a complete machine-readable JSON archive of your profile, semesters, courses,
            scenarios, and consent records (GDPR Art. 15 &amp; Art. 20), or adjust your cookie
            preferences.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportData()}
            className="btn-secondary text-xs"
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? "Preparing JSON…" : "Download My Data (JSON)"}
          </button>
          <button type="button" onClick={openPreferences} className="btn-secondary text-xs">
            <Cookie className="h-3.5 w-3.5" />
            Cookie Preferences
          </button>
        </div>
      </div>

      {/* Danger Zone: Delete Account */}
      <div className="flex flex-col justify-between gap-4 rounded-[16px] border border-critical/30 bg-critical-bg/40 p-5 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2 text-sm font-bold text-critical">
            <ShieldAlert className="h-4 w-4" />
            Danger Zone — Delete Account (GDPR Art. 17)
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            Permanently erases your account, semesters, courses, encrypted `.ics` feeds, and
            sessions. This action cannot be undone.
            {isDemo && " (Protected for the shared Joensuu demo account.)"}
          </p>
        </div>
        <button
          type="button"
          disabled={isDemo}
          onClick={() => {
            setDeletePassword("");
            setDeleteError(null);
            setDeleteModalOpen(true);
          }}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-[12px] border border-critical/40 bg-critical px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Delete Account
        </button>
      </div>

      {/* Delete Account Password Confirmation Modal */}
      {deleteModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setDeleteModalOpen(false)}
        >
          <div
            ref={deleteDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-account-title"
            className="bento-card-xl w-full max-w-md bg-surface p-6 shadow-floating-nav focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2 text-critical">
                <ShieldAlert aria-hidden="true" className="h-5 w-5" />
                <h3 id="delete-account-title" className="font-display text-lg font-semibold">
                  Confirm Account Deletion
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModalOpen(false)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-text-secondary">
              Enter your current password to permanently delete your Opinto Planner account and all
              associated schedule data.
            </p>

            {deleteError && (
              <div
                role="alert"
                className="mt-3 rounded-[10px] border border-critical/30 bg-critical-bg p-2.5 text-xs font-medium text-critical"
              >
                {deleteError}
              </div>
            )}

            <form onSubmit={handleDeleteAccount} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="delete-confirm-pw"
                  className="mb-1 block text-xs font-semibold text-text-primary"
                >
                  Current password
                </label>
                <input
                  id="delete-confirm-pw"
                  type="password"
                  required
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  className="input-field"
                  placeholder="Enter your password"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeleteModalOpen(false)}
                  className="btn-secondary text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 rounded-[12px] bg-critical px-4 py-2 text-xs font-semibold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? "Deleting…" : "Permanently Delete"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
