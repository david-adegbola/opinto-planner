"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Link2,
  Sparkles,
  Trees,
  Upload,
} from "lucide-react";
import { api } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, activeSemester, loadDemoMode, refreshAll, pushToast } = usePlanner();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [feedUrl, setFeedUrl] = useState("");
  const [feedLabel, setFeedLabel] = useState("UEF Lukkarikone Autumn 2026");
  const [busy, setBusy] = useState(false);
  const [chosenPath, setChosenPath] = useState<"feed" | "demo" | "manual" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleConnectFeed(e: React.FormEvent) {
    e.preventDefault();
    if (!feedUrl.trim() || !activeSemester) {
      setError("Enter a valid HTTPS Lukkarikone or Moodle .ics URL.");
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await api.createFeed({
        semesterId: activeSemester.id,
        provider: "uef_lukkarikone",
        label: feedLabel.trim() || "UEF Lukkarikone Feed",
        url: feedUrl.trim(),
      });
      await refreshAll();
      setChosenPath("feed");
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect feed URL.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLoadDemo() {
    setBusy(true);
    const ok = await loadDemoMode();
    setBusy(false);
    if (ok) {
      setChosenPath("demo");
      setStep(3);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="bento-card-xl w-full max-w-2xl p-6 sm:p-10">
        {/* Stepper Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
              <Trees className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Setup Wizard · Step {step} of 3
              </div>
              <div className="font-display text-lg font-semibold text-text-primary">
                UEF Course Planner
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {[1, 2, 3].map((s) => (
              <span
                key={s}
                className={`h-2 rounded-full transition-all ${
                  s === step
                    ? "w-8 bg-sidebar"
                    : s < step
                      ? "w-2.5 bg-resolved"
                      : "w-2.5 bg-border-default"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step 1: Profile Summary */}
        {step === 1 && (
          <div className="mt-8 space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-text-primary">
                Confirm your academic profile
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary">
                We use your home campus and major/minor programmes to compute Joensuu/Kuopio
                building travel times and prioritise compulsory major sessions.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] border border-border-default bg-subtle/60 p-4">
                <div className="text-xs font-medium text-text-secondary">Student</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.displayName ?? "UEF Student"}
                </div>
                <div className="text-xs text-text-secondary">{user?.email ?? "Signed in"}</div>
              </div>
              <div className="rounded-[14px] border border-border-default bg-subtle/60 p-4">
                <div className="text-xs font-medium text-text-secondary">Home Campus</div>
                <div className="mt-1 text-sm font-semibold capitalize text-text-primary">
                  {user?.homeCampus ?? "Joensuu"} Campus
                </div>
                <div className="text-xs text-text-secondary">Europe/Helsinki (EET/EEST)</div>
              </div>
              <div className="rounded-[14px] border border-major-accent/20 bg-major-bg p-4">
                <div className="text-xs font-semibold text-major-accent">Major Programme</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.majorProgramme || "Sustainable Forest Bioeconomy (SuFoBe)"}
                </div>
              </div>
              <div className="rounded-[14px] border border-minor-accent/20 bg-minor-bg p-4">
                <div className="text-xs font-semibold text-minor-accent">Minor Programme</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.minorProgramme || "Data Science"}
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="button" onClick={() => setStep(2)} className="btn-primary">
                Next: Connect Timetable
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Step 2: Import / Demo Path */}
        {step === 2 && (
          <div className="mt-8 space-y-5">
            <div>
              <h1 className="font-display text-2xl font-semibold text-text-primary">
                How would you like to start?
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary">
                Connect your live Lukkarikone `.ics` calendar URL, explore with Joensuu demo data,
                or add courses manually.
              </p>
            </div>

            {error && (
              <div className="rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical">
                {error}
              </div>
            )}

            {/* Path A: Demo Data */}
            <div className="rounded-[16px] border border-warning/35 bg-warning-bg/70 p-4">
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-bold text-warning">
                    <Sparkles className="h-4 w-4" />
                    Explore with UEF Joensuu Demo Data
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    Loads a realistic SuFoBe + Data Science Autumn 2026 semester with live
                    conflicts, travel warnings, and alternative exercise groups.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLoadDemo()}
                  className="btn-primary shrink-0"
                >
                  {busy ? "Loading…" : "Load Demo"}
                </button>
              </div>
            </div>

            {/* Path B: Connect Lukkarikone .ics */}
            <form
              onSubmit={handleConnectFeed}
              className="rounded-[16px] border border-border-default bg-surface p-4"
            >
              <div className="flex items-center gap-2 text-sm font-bold text-text-primary">
                <Link2 className="h-4 w-4 text-major-accent" />
                Connect UEF Lukkarikone or Moodle `.ics` Feed
              </div>
              <p className="mt-1 text-xs text-text-secondary">
                In <span className="font-medium">lukkarit.uef.fi</span> → Calendar → Copy iCal
                subscription URL (HTTPS only).
              </p>
              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <input
                  value={feedLabel}
                  onChange={(e) => setFeedLabel(e.target.value)}
                  placeholder="Feed label"
                  className="input-field sm:col-span-1"
                />
                <input
                  type="url"
                  value={feedUrl}
                  onChange={(e) => setFeedUrl(e.target.value)}
                  placeholder="https://lukkarit.uef.fi/..."
                  className="input-field sm:col-span-2"
                />
              </div>
              <div className="mt-3 flex justify-end">
                <button type="submit" disabled={busy || !feedUrl.trim()} className="btn-secondary">
                  <CalendarPlus className="h-4 w-4" />
                  Connect Feed
                </button>
              </div>
            </form>

            {/* Path C: Skip / Manual */}
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => setStep(1)} className="btn-secondary">
                <ArrowLeft className="h-4 w-4" />
                Back
              </button>
              <button
                type="button"
                onClick={() => {
                  setChosenPath("manual");
                  pushToast("info", "You can add courses manually or upload .ics files anytime.");
                  setStep(3);
                }}
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-secondary hover:text-text-primary"
              >
                <Upload className="h-4 w-4" />
                Skip for now &amp; add courses manually
              </button>
            </div>
          </div>
        )}

        {/* Step 3: Ready */}
        {step === 3 && (
          <div className="mt-8 space-y-6 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-resolved-bg text-resolved">
              <CheckCircle2 className="h-7 w-7" />
            </div>
            <div>
              <h1 className="font-display text-2xl font-semibold text-text-primary">
                You&apos;re all set!
              </h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
                {chosenPath === "demo"
                  ? "Your Joensuu SuFoBe + Data Science demo semester is ready. Inspect the Conflict Centre or compare scenarios side-by-side."
                  : chosenPath === "feed"
                    ? "Your UEF calendar feed is connected. Sessions and conflicts will appear on your dashboard."
                    : "Your workspace is ready. Head to My Courses or Settings to add your first UEF courses."}
              </p>
            </div>
            <div className="flex justify-center gap-3">
              <button type="button" onClick={() => router.push("/")} className="btn-primary px-6">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
