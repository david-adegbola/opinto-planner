"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  getInstitutionById,
  normalizeFinnishLocationKey,
  type FinnishInstitution,
} from "@uef-planner/domain";
import {
  ArrowLeft,
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Link2,
  Sparkles,
  Upload,
} from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api, type FeedPreviewResult } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";
import { InstitutionPicker, getPlatformBadgeLabel } from "@/components/InstitutionPicker";
import { FeedCourseReviewModal } from "@/components/FeedCourseReviewModal";

export default function OnboardingPage() {
  const router = useRouter();
  const { user, activeSemester, loadDemoMode, refreshAll, pushToast } = usePlanner();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedInstId, setSelectedInstId] = useState<string>(user?.homeInstitutionId ?? "uef");
  const [selectedCampus, setSelectedCampus] = useState<string>(user?.homeCampus ?? "joensuu");
  const [editingInstitution, setEditingInstitution] = useState(false);

  const selectedInstitution = useMemo(
    () => getInstitutionById(selectedInstId) ?? getInstitutionById("uef")!,
    [selectedInstId],
  );

  const platformLabel = getPlatformBadgeLabel(selectedInstitution);
  const [feedUrl, setFeedUrl] = useState("");
  const [feedLabel, setFeedLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [chosenPath, setChosenPath] = useState<"feed" | "demo" | "manual" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [feedPreview, setFeedPreview] = useState<{
    normalizedUrl: string;
    label: string;
    result: FeedPreviewResult;
  } | null>(null);

  const campusOptions = useMemo(() => {
    const opts = selectedInstitution.campuses.map((label) => ({
      value: normalizeFinnishLocationKey(label) || label.toLowerCase(),
      label,
    }));
    opts.push({ value: "online", label: "Online / Remote" });
    return opts;
  }, [selectedInstitution]);

  async function handleSaveInstitution(inst: FinnishInstitution) {
    setSelectedInstId(inst.id);
    const firstCampus = inst.campuses[0]
      ? normalizeFinnishLocationKey(inst.campuses[0]) || inst.campuses[0].toLowerCase()
      : "online";
    setSelectedCampus(firstCampus);
    if (user) {
      try {
        await api.updateProfile({
          homeInstitutionId: inst.id,
          homeCampus: firstCampus,
        });
        await refreshAll();
      } catch {
        // non-blocking during onboarding
      }
    }
  }

  async function handleCampusChange(nextCampus: string) {
    setSelectedCampus(nextCampus);
    if (user) {
      try {
        await api.updateProfile({
          homeInstitutionId: selectedInstitution.id,
          homeCampus: nextCampus,
        });
        await refreshAll();
      } catch {
        // non-blocking
      }
    }
  }

  async function handleConnectFeed(e: React.FormEvent) {
    e.preventDefault();
    const normalizedUrl = feedUrl.trim().replace(/^webcal:\/\//i, "https://");
    if (!normalizedUrl || !/^https:\/\//i.test(normalizedUrl)) {
      setError(
        `Enter a valid HTTPS ${platformLabel} or ${selectedInstitution.lmsPlatform} iCal feed URL.`,
      );
      return;
    }
    setError(null);
    setBusy(true);
    try {
      const preview = await api.previewFeedUrl({
        url: normalizedUrl,
        institutionId: selectedInstitution.id,
        provider: selectedInstitution.defaultFeedProvider,
      });

      if (preview.courses.length === 0) {
        setError("No courses or sessions were found in this calendar feed URL.");
        return;
      }

      setFeedPreview({
        normalizedUrl,
        label: feedLabel.trim() || `${selectedInstitution.shortName} ${platformLabel} Feed`,
        result: preview,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load feed URL for review.");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmFeedSelection(selectedCourseCodes: string[]) {
    if (!feedPreview) return;
    setError(null);
    setBusy(true);
    try {
      let targetSemesterId = activeSemester?.id;
      if (!targetSemesterId) {
        const createdSem = await api.createSemester({
          name: "Autumn 2026",
          academicYear: "2026-2027",
          term: "autumn",
          institutionId: selectedInstitution.id,
          targetEcts: 30,
        });
        targetSemesterId = createdSem.id;
      }

      await api.createFeed({
        semesterId: targetSemesterId,
        institutionId: selectedInstitution.id,
        provider: feedPreview.result.provider,
        label: feedPreview.label,
        url: feedPreview.normalizedUrl,
        selectedCourseCodes,
      });
      setFeedPreview(null);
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

  const exampleHost =
    selectedInstitution.domainHosts[1] ?? selectedInstitution.domainHosts[0] ?? "university.fi";

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="bento-card-xl w-full max-w-2xl p-6 sm:p-10">
        {/* Stepper Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
              <OpintoMark className="h-4 w-4" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Setup Wizard · Step {step} of 3
              </div>
              <div className="font-display text-lg font-semibold text-text-primary">
                Opinto Planner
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

        {/* Step 1: Profile & Institution Summary */}
        {step === 1 && (
          <div className="mt-8 space-y-6">
            <div>
              <h1 className="font-display text-2xl font-semibold text-text-primary">
                Confirm your academic profile
              </h1>
              <p className="mt-1.5 text-sm text-text-secondary">
                We use your Finnish university or UAS and home campus to parse{" "}
                <strong className="font-semibold text-text-primary">{platformLabel}</strong>{" "}
                calendars and compute inter-campus travel buffers.
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-[14px] border border-border-default bg-subtle/60 p-4">
                <div className="text-xs font-medium text-text-secondary">Student</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.displayName ?? "Student"}
                </div>
                <div className="text-xs text-text-secondary">{user?.email ?? "Signed in"}</div>
              </div>
              <div className="rounded-[14px] border border-border-default bg-subtle/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-secondary">Home Institution</span>
                  <button
                    type="button"
                    onClick={() => setEditingInstitution((v) => !v)}
                    className="text-[11px] font-semibold text-major-accent hover:underline"
                  >
                    {editingInstitution ? "Done" : "Change"}
                  </button>
                </div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {selectedInstitution.nameEn}
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-xs text-text-secondary">
                  <span className="capitalize">{selectedCampus}</span>
                  <span>·</span>
                  <span>{platformLabel}</span>
                </div>
              </div>
              <div className="rounded-[14px] border border-major-accent/20 bg-major-bg p-4">
                <div className="text-xs font-semibold text-major-accent">Major Programme</div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.majorProgramme || "Not set yet"}
                </div>
              </div>
              <div className="rounded-[14px] border border-minor-accent/20 bg-minor-bg p-4">
                <div className="text-xs font-semibold text-minor-accent">
                  Minor / Cross-Study (RIPA)
                </div>
                <div className="mt-1 text-sm font-semibold text-text-primary">
                  {user?.minorProgramme || "Optional"}
                </div>
              </div>
            </div>

            {editingInstitution && (
              <div className="space-y-3 rounded-[16px] border border-border-default bg-surface p-4">
                <InstitutionPicker
                  value={selectedInstitution.id}
                  onChange={(inst) => void handleSaveInstitution(inst)}
                  label="Select Finnish University or UAS"
                  maxHeightClass="max-h-48"
                  compact
                />
                <div>
                  <label
                    htmlFor="onboarding-home-campus"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Home Campus
                  </label>
                  <select
                    id="onboarding-home-campus"
                    value={selectedCampus}
                    onChange={(e) => void handleCampusChange(e.target.value)}
                    className="input-field"
                  >
                    {campusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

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
                Connect your live {selectedInstitution.shortName} ({platformLabel}) `.ics` calendar
                URL, explore with Joensuu demo data, or add courses manually.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical"
              >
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

            {/* Path B: Connect Institution .ics Feed */}
            <form
              onSubmit={handleConnectFeed}
              className="rounded-[16px] border border-border-default bg-surface p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-text-primary">
                  <Link2 className="h-4 w-4 text-major-accent" />
                  Connect {selectedInstitution.shortName} ({platformLabel}) Calendar Feed
                </div>
                <span className="whitespace-nowrap rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-semibold text-text-secondary">
                  {selectedInstitution.lmsPlatform}
                </span>
              </div>

              <ol className="mt-2 list-decimal space-y-1 pl-4 text-xs text-text-secondary">
                {selectedInstitution.icsGuideSteps.map((guideStep, idx) => (
                  <li key={idx}>{guideStep}</li>
                ))}
              </ol>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                <input
                  value={feedLabel}
                  onChange={(e) => setFeedLabel(e.target.value)}
                  aria-label="Calendar feed label"
                  placeholder={`${selectedInstitution.shortName} ${platformLabel}`}
                  className="input-field sm:col-span-1"
                />
                <input
                  type="url"
                  value={feedUrl}
                  onChange={(e) => setFeedUrl(e.target.value)}
                  aria-label="Calendar feed HTTPS URL"
                  placeholder={`https://${exampleHost}/...`}
                  className="input-field sm:col-span-2"
                />
              </div>
              <div className="mt-3 flex justify-end">
                <button type="submit" disabled={busy || !feedUrl.trim()} className="btn-secondary">
                  <CalendarPlus aria-hidden="true" className="h-4 w-4" />
                  {busy ? "Loading Courses…" : "Review & Connect Feed"}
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
                    ? `Your ${selectedInstitution.shortName} calendar feed is connected. Sessions and conflicts will appear on your dashboard.`
                    : `Your ${selectedInstitution.shortName} workspace is ready. Head to My Courses or Settings to add your first courses.`}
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

      <FeedCourseReviewModal
        open={Boolean(feedPreview)}
        feedLabel={feedPreview?.label ?? ""}
        courses={feedPreview?.result.courses ?? []}
        totalSessionsCount={feedPreview?.result.sessionsCount ?? 0}
        warnings={feedPreview?.result.warnings ?? []}
        submitting={busy}
        onCancel={() => setFeedPreview(null)}
        onConfirm={(codes) => void handleConfirmFeedSelection(codes)}
      />
    </main>
  );
}
