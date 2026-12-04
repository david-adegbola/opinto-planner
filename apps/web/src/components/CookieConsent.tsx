"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Cookie, Lock, ShieldCheck, SlidersHorizontal, X } from "lucide-react";
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";
import { api } from "@/lib/api";

export const COOKIE_CONSENT_NAME = "opinto_cookie_consent";
export const COOKIE_CONSENT_VERSION = "2026-04-v1";
const COOKIE_MAX_AGE_SECONDS = 15_552_000; // 180 days

export interface CookieConsentState {
  version: string;
  necessary: true;
  preferences: boolean;
  analytics: boolean;
  updatedAt: string;
}

interface CookieConsentContextValue {
  consent: CookieConsentState | null;
  openPreferences: () => void;
  saveConsent: (opts: { preferences: boolean; analytics: boolean }) => void;
}

const CookieConsentContext = createContext<CookieConsentContextValue | undefined>(undefined);

function readConsentCookie(): CookieConsentState | null {
  if (typeof document === "undefined") return null;
  const cookies = document.cookie.split(";").map((c) => c.trim());
  const prefix = `${COOKIE_CONSENT_NAME}=`;
  const match = cookies.find((c) => c.startsWith(prefix));
  if (!match) return null;

  try {
    const raw = decodeURIComponent(match.slice(prefix.length));
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (
      parsed &&
      typeof parsed.version === "string" &&
      parsed.version === COOKIE_CONSENT_VERSION &&
      typeof parsed.preferences === "boolean" &&
      typeof parsed.analytics === "boolean"
    ) {
      return {
        version: parsed.version,
        necessary: true,
        preferences: parsed.preferences,
        analytics: parsed.analytics,
        updatedAt:
          typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      };
    }
  } catch {
    // malformed cookie; re-prompt
  }
  return null;
}

function writeConsentCookie(state: CookieConsentState): void {
  if (typeof document === "undefined") return;
  const encoded = encodeURIComponent(JSON.stringify(state));
  document.cookie = `${COOKIE_CONSENT_NAME}=${encoded}; SameSite=Lax; Path=/; Max-Age=${COOKIE_MAX_AGE_SECONDS}`;
}

export function CookieConsentProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [consent, setConsent] = useState<CookieConsentState | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Draft toggle state for modal
  const [draftPreferences, setDraftPreferences] = useState(false);
  const [draftAnalytics, setDraftAnalytics] = useState(false);
  const dialogRef = useAccessibleDialog(modalOpen, () => setModalOpen(false));

  useEffect(() => {
    const existing = readConsentCookie();
    if (existing) {
      setConsent(existing);
      setDraftPreferences(existing.preferences);
      setDraftAnalytics(existing.analytics);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!modalOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setModalOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const saveConsent = useCallback((opts: { preferences: boolean; analytics: boolean }) => {
    const record: CookieConsentState = {
      version: COOKIE_CONSENT_VERSION,
      necessary: true,
      preferences: opts.preferences,
      analytics: opts.analytics,
      updatedAt: new Date().toISOString(),
    };
    writeConsentCookie(record);
    setConsent(record);
    setDraftPreferences(record.preferences);
    setDraftAnalytics(record.analytics);
    setModalOpen(false);

    // Log GDPR Art. 7 proof in PostgreSQL silently
    void api
      .recordConsent({
        consentVersion: COOKIE_CONSENT_VERSION,
        preferences: opts.preferences,
        analytics: opts.analytics,
      })
      .catch(() => {
        // Non-blocking: cookie consent still persisted client-side
      });
  }, []);

  const openPreferences = useCallback(() => {
    setDraftPreferences(consent?.preferences ?? false);
    setDraftAnalytics(consent?.analytics ?? false);
    setModalOpen(true);
  }, [consent]);

  const value = useMemo<CookieConsentContextValue>(
    () => ({
      consent,
      openPreferences,
      saveConsent,
    }),
    [consent, openPreferences, saveConsent],
  );

  const showBanner = hydrated && consent === null && !modalOpen;

  return (
    <CookieConsentContext.Provider value={value}>
      {children}

      {/* Non-blocking Floating Cookie Banner (EU ePrivacy & GDPR Art. 7) */}
      {showBanner && (
        <aside
          role="region"
          aria-label="Cookie consent"
          data-testid="cookie-consent-banner"
          className="fixed bottom-20 left-3 right-3 z-40 sm:left-auto sm:right-5 sm:max-w-[440px] lg:bottom-5"
        >
          <div className="bento-card-xl border-border-default bg-surface p-3.5 shadow-floating-nav sm:p-5">
            <div className="flex items-start gap-2.5 sm:gap-3">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-major-bg text-major-accent sm:flex">
                <Cookie className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="text-xs font-bold text-text-primary sm:text-sm">
                  Your Privacy &amp; Cookies
                </h2>
                <p className="mt-0.5 text-[11px] leading-snug text-text-secondary sm:mt-1 sm:text-xs sm:leading-relaxed">
                  Strictly necessary cookies keep your session secure. Optional cookies are off by
                  default.{" "}
                  <Link
                    href="/legal/cookies"
                    className="font-semibold text-major-accent underline underline-offset-2"
                  >
                    Cookie Policy
                  </Link>
                </p>
              </div>
            </div>

            {/* Equal-prominence buttons — zero dark patterns */}
            <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:mt-4 sm:grid-cols-3 sm:gap-2">
              <button
                type="button"
                onClick={() => saveConsent({ preferences: true, analytics: true })}
                className="btn-primary w-full whitespace-normal px-2.5 py-2 text-center text-xs"
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() => saveConsent({ preferences: false, analytics: false })}
                className="btn-secondary w-full whitespace-normal px-2.5 py-2 text-center text-xs"
              >
                Reject Non-Essential
              </button>
              <button
                type="button"
                onClick={openPreferences}
                className="btn-secondary w-full whitespace-normal px-2.5 py-2 text-center text-xs"
              >
                Manage Preferences
              </button>
            </div>
          </div>
        </aside>
      )}

      {/* Granular Cookie Preferences Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setModalOpen(false)}
        >
          <div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-prefs-title"
            data-testid="cookie-preferences-modal"
            className="bento-card-xl w-full max-w-lg bg-surface p-6 shadow-floating-nav focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-major-bg text-major-accent">
                  <SlidersHorizontal className="h-4 w-4" />
                </div>
                <div>
                  <h2
                    id="cookie-prefs-title"
                    className="font-display text-lg font-semibold text-text-primary"
                  >
                    Cookie Preferences
                  </h2>
                  <p className="text-xs text-text-secondary">
                    EU GDPR &amp; Finnish Electronic Communications Services Act (917/2014)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close cookie preferences"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary transition hover:bg-subtle hover:text-text-primary"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              {/* Strictly Necessary */}
              <div className="flex items-start justify-between gap-4 rounded-[14px] border border-border-default bg-subtle/40 p-4">
                <div>
                  <div className="flex items-center gap-2 text-xs font-bold text-text-primary">
                    <Lock className="h-3.5 w-3.5 text-major-accent" />
                    Strictly Necessary
                    <span className="rounded-full bg-major-bg px-2 py-0.5 text-[10px] font-semibold text-major-accent">
                      Always Active
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    Required for HTTP-only authentication sessions (<code>opinto_session</code>) and
                    storing your cookie consent choice (<code>opinto_cookie_consent</code>). Cannot
                    be disabled.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked
                  disabled
                  aria-label="Strictly necessary cookies (always active)"
                  className="mt-1 h-4 w-4 shrink-0 accent-[#1E3F31]"
                />
              </div>

              {/* Preferences / Functional */}
              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-[14px] border border-border-default bg-surface p-4 transition hover:bg-subtle/30">
                <div>
                  <div className="text-xs font-bold text-text-primary">
                    Preferences &amp; Functional
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    Remembers your light/dark theme (<code>opinto_theme</code>) and UI layout
                    preferences across visits.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftPreferences}
                  onChange={(e) => setDraftPreferences(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#1E3F31]"
                />
              </label>

              {/* Analytics */}
              <label className="flex cursor-pointer items-start justify-between gap-4 rounded-[14px] border border-border-default bg-surface p-4 transition hover:bg-subtle/30">
                <div>
                  <div className="text-xs font-bold text-text-primary">
                    Analytics (Privacy-Respecting)
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    Optional aggregated usage diagnostics to improve Finnish HEI timetable parsing.
                    Off by default — zero third-party ad trackers are ever loaded.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={draftAnalytics}
                  onChange={(e) => setDraftAnalytics(e.target.checked)}
                  className="mt-1 h-4 w-4 shrink-0 accent-[#1E3F31]"
                />
              </label>
            </div>

            <div className="mt-4 flex items-center justify-between text-[11px] text-text-secondary">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-resolved" />
                Consent version <span className="font-metric">{COOKIE_CONSENT_VERSION}</span>
              </span>
              <Link
                href="/legal/cookies"
                onClick={() => setModalOpen(false)}
                className="font-semibold text-major-accent hover:underline"
              >
                Read full Cookie Policy →
              </Link>
            </div>

            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => saveConsent({ preferences: false, analytics: false })}
                className="btn-secondary text-xs"
              >
                Reject Non-Essential
              </button>
              <button
                type="button"
                onClick={() => saveConsent({ preferences: true, analytics: true })}
                className="btn-secondary text-xs"
              >
                Accept All
              </button>
              <button
                type="button"
                onClick={() =>
                  saveConsent({ preferences: draftPreferences, analytics: draftAnalytics })
                }
                className="btn-primary text-xs"
              >
                Save Preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </CookieConsentContext.Provider>
  );
}

export function useCookieConsent(): CookieConsentContextValue {
  const ctx = useContext(CookieConsentContext);
  if (!ctx) {
    throw new Error("useCookieConsent must be used within CookieConsentProvider");
  }
  return ctx;
}

export function LegalFooterLinks({
  variant = "light",
  className = "",
}: {
  variant?: "light" | "dark";
  className?: string;
}) {
  const { openPreferences } = useCookieConsent();
  const baseClass =
    variant === "dark"
      ? "text-white/80 hover:text-white transition-colors"
      : "text-text-secondary hover:text-text-primary transition-colors";

  return (
    <div
      className={`flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] font-medium ${className}`}
    >
      <Link href="/legal/privacy" className={baseClass}>
        Privacy Policy
      </Link>
      <span className="opacity-35">·</span>
      <Link href="/legal/terms" className={baseClass}>
        Terms of Service
      </Link>
      <span className="opacity-35">·</span>
      <Link href="/legal/cookies" className={baseClass}>
        Cookie Policy
      </Link>
      <span className="opacity-35">·</span>
      <Link href="/changelog" className={baseClass}>
        Version History
      </Link>
      <span className="opacity-35">·</span>
      <button
        type="button"
        onClick={openPreferences}
        className={`${baseClass} underline-offset-2 hover:underline`}
      >
        Cookie Preferences
      </button>
    </div>
  );
}
