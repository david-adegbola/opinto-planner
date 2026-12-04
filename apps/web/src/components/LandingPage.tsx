"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  GitCompareArrows,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { usePlanner } from "@/components/PlannerProvider";
import { LegalFooterLinks } from "@/components/CookieConsent";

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
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[11px] bg-sidebar text-[#CBE0D2]">
              <OpintoMark className="h-5 w-5" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight text-text-primary">
              Opinto Planner
            </span>
          </Link>

          <nav aria-label="Landing navigation" className="flex items-center gap-2 sm:gap-3">
            <Link
              href="/changelog"
              className="hidden rounded-[10px] px-3 py-2 text-xs font-semibold text-text-secondary transition hover:bg-subtle hover:text-text-primary sm:inline-flex"
            >
              Changelog
            </Link>
            <Link href="/login" className="btn-secondary px-3.5 py-2 text-xs">
              Sign In
            </Link>
            <Link href="/register" className="btn-primary px-3.5 py-2 text-xs">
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

          <h1 className="mx-auto mt-5 max-w-2xl font-display text-3xl font-semibold tracking-tight text-text-primary sm:text-5xl sm:leading-[1.12]">
            Plan your semester without timetable clashes.
          </h1>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-text-secondary sm:text-base">
            Connect your Peppi, Sisu, TimeEdit, or Moodle calendar feed, pick only the courses
            you&apos;re taking, and resolve overlaps or campus travel conflicts deterministically.
          </p>

          <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <Link href="/register" className="btn-primary px-6 py-3 text-sm">
              <span>Get Started Free</span>
              <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button
              type="button"
              disabled={loadingDemo}
              onClick={() => void handleDemo()}
              className="btn-secondary px-6 py-3 text-sm"
            >
              <Sparkles aria-hidden="true" className="h-4 w-4 text-major-accent" />
              <span>{loadingDemo ? "Loading Demo…" : "Try Live Demo"}</span>
            </button>
          </div>

          <p className="mt-5 text-xs text-text-secondary">
            Zero AI guesswork · RIPA cross-study ready · Encrypted feed URLs
          </p>

          {/* Clean Visual Timetable Snippet */}
          <div
            aria-hidden="true"
            className="bento-card-xl mx-auto mt-12 max-w-3xl overflow-hidden p-4 text-left sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-default pb-3.5">
              <div className="flex items-center gap-2">
                <span className="font-metric rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  Europe/Helsinki
                </span>
                <span className="text-xs font-semibold text-text-primary">
                  Autumn Semester · Scenario B
                </span>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-resolved-bg px-2.5 py-0.5 text-[11px] font-bold text-resolved">
                <CheckCircle2 className="h-3 w-3" />0 Critical Overlaps · 30 ECTS
              </span>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {/* Day 1 */}
              <div className="space-y-2 rounded-[14px] bg-canvas/70 p-3">
                <div className="font-metric text-[11px] font-bold text-text-secondary">MON</div>
                <div className="relative rounded-[8px] border border-major-accent/20 bg-major-bg/95 py-2 pl-3.5 pr-2.5">
                  <span className="absolute bottom-1.5 left-1 top-1.5 w-[3px] rounded-full bg-major-accent" />
                  <div className="font-metric text-[10px] font-semibold text-major-accent">
                    10:15–12:00
                  </div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-text-primary">
                    Forest Bioeconomy Lecture
                  </div>
                  <div className="text-[10px] text-text-secondary">Borealis BOR100</div>
                </div>
              </div>

              {/* Day 2 */}
              <div className="space-y-2 rounded-[14px] bg-canvas/70 p-3">
                <div className="font-metric text-[11px] font-bold text-text-secondary">TUE</div>
                <div className="relative rounded-[8px] border border-minor-accent/20 bg-minor-bg/95 py-2 pl-3.5 pr-2.5">
                  <span className="absolute bottom-1.5 left-1 top-1.5 w-[3px] rounded-full bg-minor-accent" />
                  <div className="font-metric text-[10px] font-semibold text-minor-accent">
                    12:15–14:00
                  </div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-text-primary">
                    Python for Data Science · G2
                  </div>
                  <div className="text-[10px] text-text-secondary">Metria M101</div>
                </div>
              </div>

              {/* Day 3 */}
              <div className="space-y-2 rounded-[14px] bg-canvas/70 p-3">
                <div className="font-metric text-[11px] font-bold text-text-secondary">THU</div>
                <div className="relative rounded-[8px] border border-warning/30 bg-warning-bg/95 py-2 pl-3.5 pr-2.5">
                  <span className="absolute bottom-1.5 left-1 top-1.5 w-[3px] rounded-full bg-warning" />
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-metric text-[10px] font-semibold text-warning">
                      14:15–16:00
                    </span>
                    <AlertTriangle className="h-3 w-3 text-warning" />
                  </div>
                  <div className="mt-0.5 truncate text-xs font-semibold text-text-primary">
                    GIS Lab · 15 min walk buffer
                  </div>
                  <div className="text-[10px] text-text-secondary">Natura N100</div>
                </div>
              </div>
            </div>
          </div>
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
              <h3 className="mt-4 text-sm font-bold text-text-primary">Selective Feed Sync</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                Connect Lukkarikone, Sisu, TimeEdit, or Moodle calendar links and choose only the
                courses you&apos;re taking before anything hits your schedule.
              </p>
            </div>

            <div className="bento-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-critical-bg text-critical">
                <AlertTriangle aria-hidden="true" className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-text-primary">
                Deterministic Conflict Engine
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                Flags exact session overlaps, compulsory attendance clashes, and tight inter-campus
                or inter-city travel windows across Finland.
              </p>
            </div>

            <div className="bento-card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-minor-bg text-minor-accent">
                <GitCompareArrows aria-hidden="true" className="h-5 w-5" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-text-primary">
                Side-by-Side Scenarios
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                Compare exercise group swaps, balance P1–P4 teaching periods, and track your
                semester ECTS load before enrolling.
              </p>
            </div>
          </div>
        </section>
      </main>

      {/* Simple Footer */}
      <footer className="border-t border-border-default bg-surface/60">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
            <OpintoMark className="h-4 w-4 text-major-accent" />
            <span>Opinto Planner</span>
          </div>
          <LegalFooterLinks />
        </div>
      </footer>
    </div>
  );
}
