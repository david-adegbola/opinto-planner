"use client";

import React from "react";
import { Cookie, SlidersHorizontal } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";
import { COOKIE_CONSENT_VERSION, useCookieConsent } from "@/components/CookieConsent";

const TOC: LegalTocItem[] = [
  { id: "framework", label: "1. Legal Framework (ePrivacy & Finland)" },
  { id: "cookie-table", label: "2. Exact Cookies & Local Storage Used" },
  { id: "analytics", label: "3. Optional Analytics (Off by Default)" },
  { id: "manage", label: "4. Manage or Withdraw Consent" },
];

export default function CookiePolicyPage() {
  const { consent, openPreferences } = useCookieConsent();

  return (
    <LegalLayout
      title="Cookie Policy"
      subtitle="Transparent inventory of every cookie and browser storage key used by Opinto Planner in compliance with the EU ePrivacy Directive and Finland's Act on Electronic Communications Services (917/2014)."
      lastUpdated="April 2026"
      badge="ePrivacy & Finnish Act 917/2014"
      toc={TOC}
    >
      <section id="framework" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. Legal Framework (EU ePrivacy &amp; Finnish Act 917/2014)
        </h2>
        <p className="text-text-secondary">
          Under Section 205 of the Finnish Act on Electronic Communications Services (
          <em>Laki sähköisen viestinnän palveluista</em>, 917/2014) and EU GDPR Article 7, we only
          set strictly necessary cookies automatically. All non-essential preference and analytics
          cookies remain <strong>disabled by default</strong> unless you actively consent.
        </p>
        <p className="text-text-secondary">
          We never load third-party advertising trackers, cross-site behavioural pixels, or social
          media tracking scripts.
        </p>
      </section>

      <section id="cookie-table" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. Exact Cookies &amp; Browser Storage Inventory
        </h2>
        <div className="overflow-x-auto rounded-[14px] border border-border-default">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-default bg-subtle/60 text-text-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Purpose</th>
                <th className="px-4 py-3 font-semibold">Duration / Flags</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default text-text-primary">
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">uef_session</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-major-bg px-2 py-0.5 text-[10px] font-bold text-major-accent">
                    Strictly Necessary
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Authenticates your active planner session securely with the API server.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  7 days · <code>HttpOnly</code>, <code>SameSite=Lax</code>, <code>Secure</code> in
                  production.
                </td>
              </tr>
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">opinto_cookie_consent</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-major-bg px-2 py-0.5 text-[10px] font-bold text-major-accent">
                    Strictly Necessary
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Stores your cookie consent decision and policy version (
                  <code>{COOKIE_CONSENT_VERSION}</code>) so we honour your choices on every visit.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  180 days · <code>SameSite=Lax</code>, first-party only.
                </td>
              </tr>
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">opinto_theme</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                    Preferences (Optional)
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Remembers your chosen light or dark colour theme and UI display preferences across
                  sessions.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Persistent browser preference (first-party only).
                </td>
              </tr>
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">Aggregated Diagnostics</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                    Analytics (Optional)
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Privacy-respecting, non-identifying diagnostics to improve Finnish HEI `.ics`
                  timetable parsing reliability.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  <strong>Off by default.</strong> Only enabled if you opt in.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="analytics" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          3. Optional Analytics (Off by Default)
        </h2>
        <p className="text-text-secondary">
          Optional analytics are strictly opt-in and turned off by default. Even when enabled, we do
          not share personal timetable data, course lists, or email addresses with advertising
          brokers or third-party analytics platforms.
        </p>
      </section>

      <section id="manage" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          4. Manage or Withdraw Your Consent
        </h2>
        <p className="text-text-secondary">
          You can change or withdraw your cookie preferences at any time with a single click. Your
          updated choice takes effect immediately and is recorded with a timestamp for GDPR Art. 7
          accountability.
        </p>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
          <div className="flex items-start gap-2.5">
            <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-major-accent" />
            <div>
              <div className="font-bold text-text-primary">Current Consent Status</div>
              <div className="mt-0.5 text-text-secondary">
                {consent ? (
                  <>
                    Strictly Necessary: <strong>On</strong> · Preferences:{" "}
                    <strong>{consent.preferences ? "On" : "Off"}</strong> · Analytics:{" "}
                    <strong>{consent.analytics ? "On" : "Off"}</strong>
                  </>
                ) : (
                  "No optional cookies accepted yet (Strictly Necessary only)."
                )}
              </div>
            </div>
          </div>
          <button type="button" onClick={openPreferences} className="btn-primary px-4 py-2 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Manage Cookie Preferences
          </button>
        </div>
      </section>
    </LegalLayout>
  );
}
