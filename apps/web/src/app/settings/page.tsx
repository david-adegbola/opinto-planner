"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  getInstitutionById,
  normalizeFinnishLocationKey,
  type CalendarFeedProvider,
  type FinnishInstitution,
} from "@uef-planner/domain";
import {
  Building2,
  Link2,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge } from "@/components/Badges";
import { InstitutionPicker, getPlatformBadgeLabel } from "@/components/InstitutionPicker";
import { AccountSecuritySection } from "@/components/AccountSecuritySection";
import { AboutVersionSection } from "@/components/AboutVersionSection";
import { FeedCourseReviewModal } from "@/components/FeedCourseReviewModal";
import {
  api,
  type FeedPreviewCourse,
  type FeedPreviewResult,
  type UploadedIcsImportDto,
} from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";

export default function SettingsPage() {
  return (
    <AuthGate>
      <SettingsContent />
    </AuthGate>
  );
}

function SettingsContent() {
  const {
    user,
    activeSemester,
    feeds,
    isDemoActive,
    loadDemoMode,
    resetDemoMode,
    refreshAll,
    pushToast,
  } = usePlanner();

  // Home Institution & Campus profile state
  const [profileInstId, setProfileInstId] = useState<string>(user?.homeInstitutionId ?? "uef");
  const [profileCampus, setProfileCampus] = useState<string>(user?.homeCampus ?? "joensuu");
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (user?.homeInstitutionId) {
      setProfileInstId(user.homeInstitutionId);
    }
    if (user?.homeCampus) {
      setProfileCampus(user.homeCampus);
    }
  }, [user?.homeInstitutionId, user?.homeCampus]);

  const selectedInstitution = useMemo(
    () => getInstitutionById(profileInstId) ?? getInstitutionById("uef")!,
    [profileInstId],
  );

  const campusOptions = useMemo(() => {
    const opts = selectedInstitution.campuses.map((label) => ({
      value: normalizeFinnishLocationKey(label) || label.toLowerCase(),
      label,
    }));
    opts.push({ value: "online", label: "Online / Remote" });
    return opts;
  }, [selectedInstitution]);

  const normalizedDefaultProvider: CalendarFeedProvider =
    selectedInstitution.defaultFeedProvider === "uef_lukkarikone"
      ? "peppi_lukkarikone"
      : selectedInstitution.defaultFeedProvider === "uef_moodle"
        ? "moodle"
        : selectedInstitution.defaultFeedProvider;

  // Add feed form
  const [provider, setProvider] = useState<CalendarFeedProvider>(normalizedDefaultProvider);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [addingFeed, setAddingFeed] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [feedPreview, setFeedPreview] = useState<{
    normalizedUrl: string;
    label: string;
    result: FeedPreviewResult;
  } | null>(null);

  useEffect(() => {
    setProvider(normalizedDefaultProvider);
  }, [normalizedDefaultProvider]);

  // .ics upload preview + uploaded calendar history
  const [icsReview, setIcsReview] = useState<{
    filename: string;
    icsContent: string;
    courses: FeedPreviewCourse[];
    sessionsCount: number;
    warnings: string[];
  } | null>(null);
  const [importingIcs, setImportingIcs] = useState(false);
  const [isDraggingIcs, setIsDraggingIcs] = useState(false);
  const [uploadedImports, setUploadedImports] = useState<UploadedIcsImportDto[]>([]);
  const [deletingImportRef, setDeletingImportRef] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    api
      .listUploadedImports()
      .then((list) => setUploadedImports(list))
      .catch(() => undefined);
  }, [user]);

  // Local campus buffer preferences
  const [sameCampusBuffer, setSameCampusBuffer] = useState(15);
  const [crossCampusBuffer, setCrossCampusBuffer] = useState(120);

  function handleSelectInstitution(inst: FinnishInstitution) {
    setProfileInstId(inst.id);
    const firstCampus = inst.campuses[0]
      ? normalizeFinnishLocationKey(inst.campuses[0]) || inst.campuses[0].toLowerCase()
      : "online";
    setProfileCampus(firstCampus);
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.updateProfile({
        homeInstitutionId: selectedInstitution.id,
        homeCampus: profileCampus,
      });
      await refreshAll();
      pushToast(
        "success",
        `Home institution updated to ${selectedInstitution.shortName} (${profileCampus}).`,
      );
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not update profile.");
    } finally {
      setSavingProfile(false);
    }
  }

  async function ensureActiveSemesterId(): Promise<string> {
    if (activeSemester?.id) return activeSemester.id;
    const created = await api.createSemester({
      name: "Autumn 2026",
      academicYear: "2026-2027",
      term: "autumn",
      institutionId: selectedInstitution.id,
      targetEcts: 30,
    });
    return created.id;
  }

  async function handleAddFeed(e: React.FormEvent) {
    e.preventDefault();
    const rawUrl = url.trim();
    if (!rawUrl) {
      setFeedError("Paste a calendar feed URL first.");
      return;
    }
    const normalizedUrl = rawUrl.replace(/^webcal:\/\//i, "https://");
    if (!/^https:\/\//i.test(normalizedUrl)) {
      setFeedError("Enter a valid HTTPS calendar feed URL.");
      return;
    }
    setFeedError(null);
    setAddingFeed(true);
    try {
      const preview = await api.previewFeedUrl({
        url: normalizedUrl,
        institutionId: selectedInstitution.id,
        provider,
      });
      if (preview.courses.length === 0) {
        setFeedError("No courses or sessions were found in this calendar feed URL.");
        return;
      }
      setFeedPreview({
        normalizedUrl,
        label: label.trim() || `${selectedInstitution.shortName} Calendar Feed`,
        result: preview,
      });
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : "Could not load feed URL for review.");
    } finally {
      setAddingFeed(false);
    }
  }

  async function handleConfirmAddFeed(selectedCourseCodes: string[]) {
    if (!feedPreview) return;
    setFeedError(null);
    setAddingFeed(true);
    try {
      const semesterId = await ensureActiveSemesterId();
      await api.createFeed({
        semesterId,
        institutionId: selectedInstitution.id,
        provider: feedPreview.result.provider,
        label: feedPreview.label,
        url: feedPreview.normalizedUrl,
        selectedCourseCodes,
      });
      setFeedPreview(null);
      setLabel("");
      setUrl("");
      await refreshAll();
      pushToast(
        "success",
        `Calendar feed connected (${selectedCourseCodes.length} selected ${selectedCourseCodes.length === 1 ? "course" : "courses"} syncing).`,
      );
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : "Could not add feed URL.");
    } finally {
      setAddingFeed(false);
    }
  }

  async function handleSyncFeed(feedId: string) {
    setSyncingId(feedId);
    try {
      await api.syncFeed(feedId);
      await refreshAll();
      pushToast("success", "Feed sync triggered. Timetable updates will appear shortly.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Feed sync failed.");
    } finally {
      setSyncingId(null);
    }
  }

  async function handleDeleteFeed(feedId: string) {
    try {
      const res = await api.deleteFeed(feedId);
      await refreshAll();
      const sessionsRemoved = res.deletedSessionsCount ?? 0;
      const coursesRemoved = res.deletedCoursesCount ?? 0;
      if (sessionsRemoved > 0 || coursesRemoved > 0) {
        pushToast(
          "info",
          `Feed disconnected — removed ${sessionsRemoved} imported ${sessionsRemoved === 1 ? "session" : "sessions"} and ${coursesRemoved} ${coursesRemoved === 1 ? "course" : "courses"}.`,
        );
      } else {
        pushToast("info", "Calendar feed disconnected.");
      }
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not delete feed.");
    }
  }

  async function processIcsFile(file: File) {
    const isIcs =
      file.name.toLowerCase().endsWith(".ics") ||
      file.type === "text/calendar" ||
      file.type === "application/ics";
    if (!isIcs) {
      pushToast("error", "Please drop or select a valid .ics calendar file.");
      return;
    }
    setImportingIcs(true);
    try {
      const text = await file.text();
      const semesterId = await ensureActiveSemesterId();
      const preview = await api.importIcs({
        semesterId,
        institutionId: selectedInstitution.id,
        provider,
        icsContent: text,
        label: file.name,
        dryRun: true,
      });

      const sessionMetaByCode = new Map<
        string,
        { count: number; firstAt: string | null; lastAt: string | null }
      >();
      for (const s of preview.sessions ?? []) {
        const key = s.courseCode.trim().toUpperCase();
        const prev = sessionMetaByCode.get(key) ?? { count: 0, firstAt: null, lastAt: null };
        prev.count += 1;
        if (!prev.firstAt || s.startAt < prev.firstAt) prev.firstAt = s.startAt;
        if (!prev.lastAt || s.endAt > prev.lastAt) prev.lastAt = s.endAt;
        sessionMetaByCode.set(key, prev);
      }

      const reviewCourses: FeedPreviewCourse[] = (preview.courses ?? [])
        .map((c) => {
          const meta = sessionMetaByCode.get(c.code.trim().toUpperCase());
          return {
            code: c.code,
            title: c.title,
            campus: c.campus,
            sessionsCount: meta?.count ?? 0,
            estimatedEcts: 5,
            firstSessionAt: meta?.firstAt ?? null,
            lastSessionAt: meta?.lastAt ?? null,
          };
        })
        .sort((a, b) => b.sessionsCount - a.sessionsCount || a.code.localeCompare(b.code));

      if (reviewCourses.length === 0) {
        pushToast("error", "No courses or sessions were found in this .ics file.");
        return;
      }

      setIcsReview({
        filename: file.name,
        icsContent: text,
        courses: reviewCourses,
        sessionsCount: preview.sessionsCount ?? preview.sessions?.length ?? 0,
        warnings: preview.warnings ?? [],
      });
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not parse .ics file.");
    } finally {
      setImportingIcs(false);
    }
  }

  async function handleIcsFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input value so re-selecting the same file still fires onChange
    e.target.value = "";
    if (!file) return;
    await processIcsFile(file);
  }

  function handleIcsDragOver(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (!isDraggingIcs) setIsDraggingIcs(true);
  }

  function handleIcsDragLeave(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDraggingIcs(false);
  }

  async function handleIcsDrop(e: React.DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    e.stopPropagation();
    setIsDraggingIcs(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processIcsFile(file);
  }

  async function handleConfirmIcsImport(selectedCourseCodes: string[]) {
    if (!icsReview) return;
    setImportingIcs(true);
    try {
      const semesterId = await ensureActiveSemesterId();
      const result = await api.importIcs({
        semesterId,
        institutionId: selectedInstitution.id,
        provider,
        icsContent: icsReview.icsContent,
        label: icsReview.filename,
        dryRun: false,
        selectedCourseCodes,
      });
      setIcsReview(null);
      await refreshAll();
      const nextImports = await api.listUploadedImports().catch(() => uploadedImports);
      setUploadedImports(nextImports);
      pushToast(
        "success",
        `Imported ${result.sessionsCreated ?? result.sessionsCount ?? 0} sessions (${selectedCourseCodes.length} ${selectedCourseCodes.length === 1 ? "course" : "courses"}) into your schedule.`,
      );
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportingIcs(false);
    }
  }

  async function handleDeleteUploadedImport(sourceRef: string, importLabel: string) {
    setDeletingImportRef(sourceRef);
    try {
      const res = await api.deleteUploadedImport(sourceRef);
      setUploadedImports((prev) => prev.filter((item) => item.sourceRef !== sourceRef));
      await refreshAll();
      pushToast(
        "info",
        `Removed "${importLabel}" (${res.deletedSessionsCount} sessions, ${res.deletedCoursesCount} courses).`,
      );
    } catch (err) {
      pushToast(
        "error",
        err instanceof Error ? err.message : "Could not remove imported calendar.",
      );
    } finally {
      setDeletingImportRef(null);
    }
  }

  const platformLabel = getPlatformBadgeLabel(selectedInstitution);
  const exampleHost =
    selectedInstitution.domainHosts[1] ?? selectedInstitution.domainHosts[0] ?? "university.fi";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              {selectedInstitution.shortName} · Sisu, Peppi, TimeEdit &amp; Moodle Integrations
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Settings &amp; Feeds
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Select your Finnish university or UAS, connect calendar feeds, upload timetables, and
            configure travel buffers.
          </p>
        </div>
      </div>

      {/* 0. Home Institution & Campus Selector */}
      <section className="bento-card-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
              <Building2 className="h-5 w-5 text-major-accent" />
              Home Institution &amp; Campus
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Switch between any of the 35 Finnish Research Universities &amp; UAS (AMK). Updates
              your timetable parser defaults, `.ics` export instructions, and campus travel matrix.
            </p>
          </div>
          <span className="whitespace-nowrap rounded-full border border-major-accent/25 bg-major-bg px-3 py-1 text-xs font-semibold text-major-accent">
            {selectedInstitution.shortName} · {platformLabel}
          </span>
        </div>

        <form onSubmit={handleSaveProfile} className="mt-4 grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <InstitutionPicker
              value={profileInstId}
              onChange={handleSelectInstitution}
              label="Finnish University or UAS (35)"
              maxHeightClass="max-h-52"
              compact
            />
          </div>
          <div className="flex flex-col justify-between gap-4 rounded-[14px] border border-border-default bg-subtle/40 p-4 lg:col-span-4">
            <div className="space-y-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-text-secondary">
                  Selected Institution
                </div>
                <div className="mt-1 text-sm font-bold text-text-primary">
                  {selectedInstitution.nameEn}
                </div>
                <div className="text-xs text-text-secondary">{selectedInstitution.nameFi}</div>
              </div>

              <div>
                <label
                  htmlFor="settings-home-campus"
                  className="mb-1 block text-xs font-semibold text-text-primary"
                >
                  Home Campus
                </label>
                <select
                  id="settings-home-campus"
                  value={profileCampus}
                  onChange={(e) => setProfileCampus(e.target.value)}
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

            <button type="submit" disabled={savingProfile} className="btn-primary w-full">
              <Save className="h-4 w-4" />
              {savingProfile ? "Saving…" : "Save Institution & Campus"}
            </button>
          </div>
        </form>
      </section>

      <div className="grid gap-5 lg:grid-cols-12">
        {/* 1. Connected Calendar Feeds (7 cols) */}
        <section className="bento-card-xl space-y-5 p-6 lg:col-span-7">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
                <Link2 className="h-5 w-5 text-major-accent" />
                Connected `.ics` Calendar Feeds
              </h2>
              <p className="mt-1 text-xs text-text-secondary">
                Stored URLs are encrypted with AES-256-GCM and masked in all responses. HTTPS only.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-resolved" />
          </div>

          {/* Existing Feeds */}
          {feeds.length === 0 ? (
            <div className="rounded-[14px] border border-border-default bg-subtle/50 p-4 text-xs text-text-secondary">
              No live `.ics` feeds connected yet. Add your {selectedInstitution.shortName} (
              {platformLabel}) or {selectedInstitution.lmsPlatform} iCal URL below.
            </div>
          ) : (
            <div className="space-y-2.5">
              {feeds.map((feed) => {
                const feedInst = feed.institutionId
                  ? getInstitutionById(feed.institutionId)
                  : undefined;
                return (
                  <div
                    key={feed.id}
                    className="flex flex-col justify-between gap-3 rounded-[14px] border border-border-default bg-subtle/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-text-primary">{feed.label}</span>
                        {feedInst && (
                          <span className="rounded-tag bg-major-bg px-2 py-0.5 text-[10px] font-bold text-major-accent">
                            {feedInst.shortName}
                          </span>
                        )}
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            feed.status === "active"
                              ? "bg-resolved-bg text-resolved"
                              : feed.status === "error"
                                ? "bg-critical-bg text-critical"
                                : "bg-subtle text-text-secondary"
                          }`}
                        >
                          {feed.status}
                        </span>
                      </div>
                      <div className="font-metric mt-1 truncate text-xs text-text-secondary">
                        {feed.maskedUrl}
                      </div>
                      <div className="mt-1 text-[11px] text-text-secondary">
                        Last synced: {formatRelativeTime(feed.lastSyncedAt)}
                        {feed.lastError && (
                          <span className="ml-2 font-semibold text-critical">{feed.lastError}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        disabled={syncingId === feed.id}
                        onClick={() => void handleSyncFeed(feed.id)}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${syncingId === feed.id ? "animate-spin" : ""}`}
                        />
                        Sync Now
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteFeed(feed.id)}
                        aria-label="Remove feed"
                        className="rounded-[10px] border border-critical/25 bg-critical-bg p-2 text-critical hover:opacity-85"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Add New Feed Form with Dynamic Institution Guide Steps */}
          <form
            onSubmit={handleAddFeed}
            className="space-y-3 rounded-[16px] border border-border-default bg-canvas p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-text-primary">
                Add {selectedInstitution.shortName} ({platformLabel}) / Cross-Study Feed
              </div>
              <span className="whitespace-nowrap rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                {selectedInstitution.lmsPlatform}
              </span>
            </div>
            <ol className="list-decimal space-y-0.5 pl-4 text-[11px] text-text-secondary">
              {selectedInstitution.icsGuideSteps.map((stepText, idx) => (
                <li key={idx}>{stepText}</li>
              ))}
            </ol>

            {feedError && (
              <div
                role="alert"
                className="rounded-[10px] border border-critical/30 bg-critical-bg p-2.5 text-xs font-medium text-critical"
              >
                {feedError}
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as CalendarFeedProvider)}
                className="input-field"
                aria-label="Calendar feed provider"
              >
                <option value="peppi_lukkarikone">Peppi / Lukkarikone</option>
                <option value="sisu_calendar">Sisu Calendar</option>
                <option value="timeedit">TimeEdit</option>
                <option value="moodle">Moodle / LMS</option>
                <option value="generic_ics">Generic iCal (.ics)</option>
              </select>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                aria-label="Calendar feed label"
                placeholder={`Label (e.g. ${selectedInstitution.shortName} Autumn)`}
                className="input-field sm:col-span-2"
              />
            </div>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              aria-label="Calendar feed HTTPS URL"
              placeholder={`https://${exampleHost}/...`}
              className="input-field font-metric"
            />
            <div className="flex justify-end">
              <button type="submit" disabled={addingFeed} className="btn-primary">
                {addingFeed ? "Loading Courses…" : "Review & Connect Feed"}
              </button>
            </div>
          </form>
        </section>

        {/* Right Column (5 cols): .ics Upload + Demo Data + Preferences */}
        <div className="space-y-5 lg:col-span-5">
          {/* 2. Upload .ics File with Preview */}
          <section className="bento-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
              <Upload aria-hidden="true" className="h-5 w-5 text-major-accent" />
              Import .ics File
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Drag and drop or choose a downloaded Sisu, Lukkarikone, TimeEdit, or Moodle .ics file
              to preview events before importing.
            </p>

            <label
              onDragEnter={handleIcsDragOver}
              onDragOver={handleIcsDragOver}
              onDragLeave={handleIcsDragLeave}
              onDrop={(e) => void handleIcsDrop(e)}
              className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed p-5 text-center transition ${
                isDraggingIcs
                  ? "border-major-accent bg-major-bg/70"
                  : "border-border-default bg-subtle/40 hover:border-major-accent/50"
              }`}
            >
              <Upload aria-hidden="true" className="h-6 w-6 text-major-accent" />
              <span className="mt-2 text-xs font-semibold text-text-primary">
                {importingIcs
                  ? "Reading .ics file…"
                  : isDraggingIcs
                    ? "Drop your .ics calendar file here"
                    : "Drag & drop an .ics file here, or click to browse"}
              </span>
              <span className="mt-0.5 text-[11px] text-text-secondary">
                Works with .ics files from Peppi, Sisu, TimeEdit, and Moodle
              </span>
              <input
                type="file"
                accept=".ics,text/calendar"
                onChange={(e) => void handleIcsFileSelected(e)}
                className="hidden"
              />
            </label>

            {uploadedImports.length > 0 && (
              <div className="mt-4 space-y-2 border-t border-border-default pt-4">
                <div className="text-xs font-bold text-text-primary">Imported .ics Calendars</div>
                {uploadedImports.map((imp) => (
                  <div
                    key={imp.sourceRef}
                    className="flex items-center justify-between gap-2 rounded-[12px] border border-border-default bg-canvas px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-text-primary">{imp.label}</div>
                      <div className="font-metric text-[11px] text-text-secondary">
                        {imp.coursesCount} {imp.coursesCount === 1 ? "course" : "courses"} ·{" "}
                        {imp.sessionsCount} {imp.sessionsCount === 1 ? "session" : "sessions"}
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={deletingImportRef === imp.sourceRef}
                      onClick={() => void handleDeleteUploadedImport(imp.sourceRef, imp.label)}
                      aria-label={`Remove ${imp.label} from schedule`}
                      title="Delete imported calendar from schedule"
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-critical/25 bg-critical-bg text-critical transition hover:opacity-85 disabled:opacity-50"
                    >
                      <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 3. Demonstration Data Control */}
          <section className="bento-card border-warning/35 bg-warning-bg/40 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-warning">
              <Sparkles className="h-4 w-4" />
              Sample Demo Semester
            </div>
            <p className="mt-1.5 text-xs text-text-secondary">
              Explore or reset the sample major + minor semester with live timetable clashes, campus
              travel warnings, and exercise group options.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {isDemoActive ? (
                <button
                  type="button"
                  onClick={() => void resetDemoMode()}
                  className="btn-primary text-xs"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo Semester
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void loadDemoMode()}
                  className="btn-primary text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Load Demo Data
                </button>
              )}
            </div>
          </section>

          {/* 4. Travel Buffer Preferences */}
          <section className="bento-card p-6">
            <h2 className="text-base font-bold text-text-primary">
              Campus Travel Buffer Preferences
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Default thresholds used when flagging tight building transitions vs. inter-campus and
              inter-city travel across Finland.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="same-campus-buffer" className="mb-1 block text-xs font-semibold">
                  Same-Campus (min)
                </label>
                <input
                  id="same-campus-buffer"
                  type="number"
                  min={5}
                  max={45}
                  value={sameCampusBuffer}
                  onChange={(e) => setSameCampusBuffer(Number(e.target.value))}
                  className="input-field font-metric"
                />
              </div>
              <div>
                <label htmlFor="cross-campus-buffer" className="mb-1 block text-xs font-semibold">
                  Cross-Campus (min)
                </label>
                <input
                  id="cross-campus-buffer"
                  type="number"
                  min={60}
                  max={240}
                  value={crossCampusBuffer}
                  onChange={(e) => setCrossCampusBuffer(Number(e.target.value))}
                  className="input-field font-metric"
                />
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* 5. Account Security & Privacy (GDPR) */}
      <AccountSecuritySection />

      {/* 6. About & Application Version */}
      <AboutVersionSection />

      <FeedCourseReviewModal
        open={Boolean(feedPreview)}
        feedLabel={feedPreview?.label ?? ""}
        courses={feedPreview?.result.courses ?? []}
        totalSessionsCount={feedPreview?.result.sessionsCount ?? 0}
        warnings={feedPreview?.result.warnings ?? []}
        submitting={addingFeed}
        onCancel={() => setFeedPreview(null)}
        onConfirm={(codes) => void handleConfirmAddFeed(codes)}
      />

      <FeedCourseReviewModal
        open={Boolean(icsReview)}
        feedLabel={icsReview?.filename ?? ""}
        courses={icsReview?.courses ?? []}
        totalSessionsCount={icsReview?.sessionsCount ?? 0}
        warnings={icsReview?.warnings ?? []}
        submitting={importingIcs}
        onCancel={() => setIcsReview(null)}
        onConfirm={(codes) => void handleConfirmIcsImport(codes)}
      />
    </div>
  );
}
