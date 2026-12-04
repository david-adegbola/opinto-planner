"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowLeft, Cookie, FileText, Scale, ShieldCheck } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { useCookieConsent } from "@/components/CookieConsent";

export interface LegalTocItem {
  id: string;
  label: string;
}

const LEGAL_NAV = [
  { href: "/legal/privacy", label: "Privacy Policy", icon: ShieldCheck },
  { href: "/legal/terms", label: "Terms of Service", icon: Scale },
  { href: "/legal/cookies", label: "Cookie Policy", icon: Cookie },
];

export function LegalLayout({
  title,
  subtitle,
  lastUpdated,
  badge,
  toc,
  children,
}: {
  title: string;
  subtitle: string;
  lastUpdated: string;
  badge?: string;
  toc: LegalTocItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { openPreferences } = useCookieConsent();

  return (
    <div className="min-h-screen bg-canvas text-text-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[12px] focus:bg-sidebar focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-floating-nav"
      >
        Skip to main content
      </a>
      {/* Top Editorial Header */}
      <header className="border-b border-border-default bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-text-primary transition hover:opacity-85"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
                <OpintoMark className="h-4 w-4" />
              </div>
              <div>
                <div className="font-display text-base font-semibold leading-tight">
                  Opinto Planner
                </div>
                <div className="text-[11px] font-medium text-text-secondary">
                  Legal &amp; Privacy Centre
                </div>
              </div>
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={openPreferences}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              <Cookie className="h-3.5 w-3.5" />
              Cookie Preferences
            </button>
            <Link href="/" className="btn-primary px-3 py-1.5 text-xs">
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Planner
            </Link>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-6xl px-4 py-8 focus:outline-none sm:px-6 lg:px-8 lg:py-12"
      >
        {/* Legal Document Switcher Tabs */}
        <nav
          aria-label="Legal documents"
          className="mb-8 flex flex-wrap items-center gap-2"
        >
          {LEGAL_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-2 rounded-[12px] border px-3.5 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-sidebar bg-sidebar text-text-on-dark"
                    : "border-border-default bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary"
                }`}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Sticky Table of Contents */}
          <aside className="lg:col-span-4 xl:col-span-3">
            <div className="bento-card sticky top-8 p-5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-secondary">
                <FileText className="h-3.5 w-3.5 text-major-accent" />
                On This Page
              </div>
              <ul className="mt-3 space-y-1.5">
                {toc.map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="block rounded-[8px] px-2.5 py-1.5 text-xs font-medium text-text-secondary transition hover:bg-subtle hover:text-text-primary"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-border-default pt-4 text-[11px] text-text-secondary">
                <div>Last updated:</div>
                <div className="font-metric mt-0.5 font-semibold text-text-primary">
                  {lastUpdated}
                </div>
              </div>
            </div>
          </aside>

          {/* Document Body */}
          <article className="bento-card-xl p-6 sm:p-8 lg:col-span-8 lg:p-10 xl:col-span-9">
            {badge && (
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-major-accent/25 bg-major-bg px-3 py-1 text-[11px] font-bold text-major-accent">
                {badge}
              </div>
            )}
            <h1 className="font-display text-3xl font-semibold text-text-primary lg:text-[34px] lg:leading-[42px]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-text-secondary">{subtitle}</p>

            <div className="mt-8 space-y-8 text-sm leading-relaxed text-text-primary">
              {children}
            </div>
          </article>
        </div>
      </main>
    </div>
  );
}
