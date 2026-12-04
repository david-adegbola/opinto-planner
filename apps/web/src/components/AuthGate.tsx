"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Sparkles, Trees } from "lucide-react";
import { usePlanner } from "@/components/PlannerProvider";
import { AppShell } from "@/components/AppShell";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, authLoading, loadDemoMode } = usePlanner();
  const [loadingDemo, setLoadingDemo] = useState(false);

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4">
        <div className="bento-card flex max-w-sm flex-col items-center gap-3 p-8 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-sidebar text-[#CBE0D2]">
            <Trees className="h-6 w-6 animate-pulse" />
          </div>
          <p className="font-display text-lg font-semibold text-text-primary">
            Loading your UEF schedule…
          </p>
          <p className="text-xs text-text-secondary">
            Evaluating courses, rooms, and Europe/Helsinki timetable windows.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-12">
        <div className="bento-card-xl w-full max-w-lg p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-sidebar text-[#CBE0D2]">
            <Trees className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-2xl font-semibold text-text-primary">
            UEF Intelligent Course Planner
          </h1>
          <p className="mt-2 text-sm text-text-secondary">
            Sign in to view your Sustainable Forest Bioeconomy + Data Science timetable, or launch
            the Joensuu Demo Semester in one click.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              disabled={loadingDemo}
              onClick={async () => {
                setLoadingDemo(true);
                await loadDemoMode();
                setLoadingDemo(false);
              }}
              className="btn-primary"
            >
              <Sparkles className="h-4 w-4" />
              {loadingDemo ? "Loading Demo…" : "Explore with UEF Joensuu Demo Data"}
            </button>
            <Link href="/login" className="btn-secondary">
              Sign In / Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AppShell>{children}</AppShell>;
}
