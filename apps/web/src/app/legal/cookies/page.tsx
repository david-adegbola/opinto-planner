"use client";

import React from "react";
import { Cookie, SlidersHorizontal } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";
import { COOKIE_CONSENT_VERSION, useCookieConsent } from "@/components/CookieConsent";

const TOC: LegalTocItem[] = [
  { id: "cookies-used", label: "1. Cookies We Use" },
  { id: "manage", label: "2. Change Your Choices" },
];

export default function CookiePolicyPage() {
  const { consent, openPreferences } = useCookieConsent();

  return (
    <LegalLayout
      title="Cookie Policy"
      subtitle="A quick list of the cookies Opinto Planner uses — no ad trackers, no third-party marketing scripts."
      lastUpdated="December 2026"
      badge="Simple Cookie Summary"
      toc={TOC}
    >
      <section id="cookies-used" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. Cookies We Use
        </h2>
        <div className="overflow-x-auto rounded-[14px] border border-border-default">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-default bg-subtle/60 text-text-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Name</th>
                <th className="px-4 py-3 font-semibold">Type</th>
                <th className="px-4 py-3 font-semibold">What it does</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default text-text-primary">
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">opinto_session</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-major-bg px-2 py-0.5 text-[10px] font-bold text-major-accent">
                    Essential
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Keeps you signed in securely (HTTP-only cookie).
                </td>
              </tr>
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">opinto_cookie_consent</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-major-bg px-2 py-0.5 text-[10px] font-bold text-major-accent">
                    Essential
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Remembers your cookie choice (version <code>{COOKIE_CONSENT_VERSION}</code>).
                </td>
              </tr>
              <tr>
                <td className="font-metric px-4 py-3 font-semibold">opinto_theme</td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-bold text-text-secondary">
                    Optional
                  </span>
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Remembers light or dark mode if you enable preference cookies.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-text-secondary">
          Optional analytics are off by default and we do not load third-party ad or tracking
          scripts.
        </p>
      </section>

      <section id="manage" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. Change Your Choices
        </h2>
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
          <div className="flex items-start gap-2.5">
            <Cookie className="mt-0.5 h-4 w-4 shrink-0 text-major-accent" />
            <div>
              <div className="font-bold text-text-primary">Current Cookie Settings</div>
              <div className="mt-0.5 text-text-secondary">
                {consent ? (
                  <>
                    Essential: <strong>On</strong> · Preferences:{" "}
                    <strong>{consent.preferences ? "On" : "Off"}</strong> · Analytics:{" "}
                    <strong>{consent.analytics ? "On" : "Off"}</strong>
                  </>
                ) : (
                  "Essential cookies only."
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
