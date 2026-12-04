"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { usePlanner } from "@/components/PlannerProvider";
import { AppShell } from "@/components/AppShell";
import { LegalFooterLinks } from "@/components/CookieConsent";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, authLoading, loadDemoMode } = usePlanner();
  const [loadingDemo, setLoadingDemo] = useState(false);

  if (authLoading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="bento-card flex max-w-sm flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-sidebar text-[#CBE0D2]">
            <OpintoMark className="h-6 w-6 animate-pulse" />
          </div>
          <p className="font-display text-lg font-semibold text-text-primary">
            Loading your schedule…
          </p>
          <p className="text-xs text-text-secondary">
            Evaluating courses, campuses, and Europe/Helsinki timetable windows.
          </p>
        </div>
      </main>
    );
  }

  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <div className="bento-card-xl w-full max-w-xl p-8 text-center sm:p-10">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-sidebar text-[#CBE0D2]">
            <OpintoMark className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-text-primary">
            Opinto Planner
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
            Deterministic timetable conflict analysis across all 35 Finnish Universities &amp; UAS
            (Sisu, Peppi, TimeEdit &amp; RIPA cross-study), or launch the Joensuu Demo Semester in
            one click.
          </p>
          <div className="mt-6 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
            <button
              type="button"
              disabled={loadingDemo}
              onClick={async () => {
                setLoadingDemo(true);
                await loadDemoMode();
                setLoadingDemo(false);
              }}
              className="btn-primary whitespace-nowrap"
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{loadingDemo ? "Loading Demo…" : "Launch Joensuu Demo"}</span>
            </button>
            <Link href="/login" className="btn-secondary whitespace-nowrap">
              Sign In / Register
            </Link>
          </div>
          <div className="mt-7 border-t border-border-default pt-4">
            <LegalFooterLinks />
          </div>
        </div>
      </main>
    );
  }

  return <AppShell>{children}</AppShell>;
}
