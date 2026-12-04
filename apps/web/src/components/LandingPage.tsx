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
                className="font-medium text-text-primary underline decoration-border-default underline-offset-2 transition hover:text-major-accent hover:decoration-major-accent"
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
