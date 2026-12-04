"use client";

import React from "react";
import { OpintoMark } from "@/components/OpintoMark";
import { usePlanner } from "@/components/PlannerProvider";
import { AppShell } from "@/components/AppShell";
import { LandingPage } from "@/components/LandingPage";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, authLoading } = usePlanner();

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
    return <LandingPage />;
  }

  return <AppShell>{children}</AppShell>;
}
