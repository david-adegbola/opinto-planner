"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  GitCompareArrows,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { usePlanner } from "@/components/PlannerProvider";
import { LegalFooterLinks } from "@/components/CookieConsent";
import { OpintoHeroDemo } from "@/components/stageshow/OpintoHeroDemo";

export function LandingPage() {
  const { loadDemoMode } = usePlanner();
  const [loadingDemo, setLoadingDemo] = useState(false);

  async function handleDemo() {
    setLoadingDemo(true);
    await loadDemoMode();
    setLoadingDemo(false);
  }

  return (
    <div className="min-h-screen bg-canvas text-text-primary">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[12px] focus:bg-sidebar focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-floating-nav"
      >
        Skip to main content
      </a>

      {/* Minimal Top Bar */}
      <header className="border-b border-border-default bg-surface/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3.5 sm:gap-4 sm:px-6">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-sidebar text-[#CBE0D2]">
              <OpintoMark className="h-5 w-5" />
            </div>
            <span className="truncate font-display text-base font-semibold tracking-tight text-text-primary sm:text-lg">
              Opinto Planner
            </span>
          </Link>

          <nav
            aria-label="Landing navigation"
            className="flex shrink-0 items-center gap-1.5 sm:gap-3"
          >
            <Link href="/login" className="btn-secondary px-3 py-1.5 text-xs sm:px-3.5 sm:py-2">
              Sign In
            </Link>
            <Link href="/register" className="btn-primary px-3 py-1.5 text-xs sm:px-3.5 sm:py-2">
              Get Started
            </Link>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        {/* Hero */}
        <section className="mx-auto max-w-5xl px-4 pb-12 pt-14 text-center sm:px-6 sm:pt-20">
          <div className="inline-flex items-center gap-2 rounded-full border border-major-accent/25 bg-major-bg px-3.5 py-1 text-xs font-semibold text-major-accent">
            <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
            Built for all 35 Finnish Universities &amp; UAS
          </div>

          <h1
            className="mx-auto mt-5 max-w-[18ch] text-balance font-display text-4xl font-semibold leading-[1.08] tracking-[-0.025em] text-text-primary sm:text-[3.25rem]"
            style={{ fontOpticalSizing: "auto" }}
          >
            Take a minor without clashing with your major.
          </h1>

          <p className="mx-auto mt-5 max-w-[54ch] text-pretty text-base leading-[1.58] text-text-secondary sm:text-[1.0625rem]">
            Taking a minor or cross-study courses often means two classes at the same time. Connect
            your Peppi, Sisu, TimeEdit, or Moodle calendar, pick only the courses you&rsquo;re
            taking, and spot clashes before you enrol.
          </p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/register" className="btn-primary px-6 py-3 text-sm">
              <span>Get Started Free</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            {process.env.NODE_ENV !== "production" && (
              <button
                type="button"
                disabled={loadingDemo}
                onClick={() => void handleDemo()}
                className="btn-secondary px-6 py-3 text-sm"
              >
                <Sparkles aria-hidden="true" className="h-4 w-4 text-major-accent" />
                <span>{loadingDemo ? "Loading Demo…" : "Try Live Demo"}</span>
              </button>
            )}
          </div>

          <p className="mt-5 text-xs text-text-secondary">
            Real timetable data · Works with cross-study courses · Private calendar links
          </p>

          {/* Animated Stageshow Product Demo */}
          <OpintoHeroDemo />
        </section>

        {/* 3 Core Features */}
        <section
          aria-labelledby="features-heading"
          className="mx-auto max-w-5xl px-4 pb-16 sm:px-6"
        >
          <h2 id="features-heading" className="sr-only">
            Key features
          </h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="bento-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-major-bg text-major-accent">
                <Calendar aria-hidden="true" className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-[15px] font-bold leading-[1.3] tracking-[-0.01em] text-text-primary">
                Pick only your courses
              </h3>
              <p className="mt-2 text-pretty text-sm leading-[1.55] text-text-secondary">
                Paste a Lukkarikone, Sisu, TimeEdit, or Moodle link and tick only the courses
                you&rsquo;re taking before anything is added to your calendar.
              </p>
            </div>

            <div className="bento-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-critical-bg text-critical">
                <AlertTriangle aria-hidden="true" className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-[15px] font-bold leading-[1.3] tracking-[-0.01em] text-text-primary">
                Spot clashes early
              </h3>
              <p className="mt-2 text-pretty text-sm leading-[1.55] text-text-secondary">
                See overlapping classes, required attendance conflicts, and tight travel times
                between buildings or campuses across Finland.
              </p>
            </div>

            <div className="bento-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-minor-bg text-minor-accent">
                <GitCompareArrows aria-hidden="true" className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-[15px] font-bold leading-[1.3] tracking-[-0.01em] text-text-primary">
                Compare group options
              </h3>
              <p className="mt-2 text-pretty text-sm leading-[1.55] text-text-secondary">
                Test different minor exercise groups, balance P1&ndash;P4 teaching periods, and keep
                an eye on your semester credits before enrolling.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-border-default bg-surface/60">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6">
          <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-text-secondary">
            <span className="inline-flex items-center gap-2 font-semibold text-text-primary">
              <OpintoMark className="h-4 w-4 text-major-accent" />
              <span>Opinto Planner</span>
            </span>
            <span aria-hidden="true" className="opacity-40">
              ·
            </span>
            <span>
              Developed by{" "}
              <a
                href="https://github.com/david-adegbola"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-text-primary underline decoration-border-default decoration-from-font underline-offset-4 transition hover:text-major-accent hover:decoration-major-accent"
              >
                David Adegbola
              </a>
            </span>
          </div>
          <LegalFooterLinks />
        </div>
      </footer>
    </div>
  );
}
