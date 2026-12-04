"use client";

import React, { useState } from "react";
import type { CalendarFeedProvider } from "@uef-planner/domain";
import {
  CheckCircle2,
  Link2,
  Moon,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  Upload,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge } from "@/components/Badges";
import { api, type ImportIcsPreviewResult } from "@/lib/api";
import { formatRelativeTime, formatShortDate, formatTimeRange } from "@/lib/format";

export default function SettingsPage() {
  return (
    <AuthGate>
      <SettingsContent />
    </AuthGate>
  );
}

function SettingsContent() {
  const {
    activeSemester,
    feeds,
    isDemoActive,
    theme,
    toggleTheme,
    loadDemoMode,
    resetDemoMode,
    refreshAll,
    pushToast,
  } = usePlanner();

  // Add feed form
  const [provider, setProvider] = useState<CalendarFeedProvider>("uef_lukkarikone");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [addingFeed, setAddingFeed] = useState(false);
  const [syncingId, setSyncingId] = useState<string | null>(null);
  const [feedError, setFeedError] = useState<string | null>(null);

  // .ics upload preview
  const [icsContent, setIcsContent] = useState<string | null>(null);
  const [icsFilename, setIcsFilename] = useState<string | null>(null);
  const [icsPreview, setIcsPreview] = useState<ImportIcsPreviewResult | null>(null);
  const [importingIcs, setImportingIcs] = useState(false);

  // Local campus buffer preferences
  const [sameCampusBuffer, setSameCampusBuffer] = useState(15);
  const [crossCampusBuffer, setCrossCampusBuffer] = useState(120);

  async function handleAddFeed(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSemester || !url.trim()) return;
    setFeedError(null);
    setAddingFeed(true);
    try {
      await api.createFeed({
        semesterId: activeSemester.id,
        provider,
        label: label.trim() || "UEF Calendar Feed",
        url: url.trim(),
      });
      setLabel("");
      setUrl("");
      await refreshAll();
      pushToast("success", "Calendar feed connected securely (URL encrypted at rest).");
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
      await api.deleteFeed(feedId);
      await refreshAll();
      pushToast("info", "Calendar feed disconnected.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not delete feed.");
    }
  }

  async function handleIcsFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !activeSemester) return;
    const text = await file.text();
    setIcsFilename(file.name);
    setIcsContent(text);
    setImportingIcs(true);
    try {
      const preview = await api.importIcs({
        semesterId: activeSemester.id,
        icsContent: text,
        label: file.name,
        dryRun: true,
      });
      setIcsPreview(preview);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not parse .ics file.");
      setIcsPreview(null);
    } finally {
      setImportingIcs(false);
    }
  }

  async function handleConfirmIcsImport() {
    if (!activeSemester || !icsContent) return;
    setImportingIcs(true);
    try {
      const result = await api.importIcs({
        semesterId: activeSemester.id,
        icsContent,
        label: icsFilename ?? "Uploaded .ics",
        dryRun: false,
      });
      setIcsContent(null);
      setIcsFilename(null);
      setIcsPreview(null);
      await refreshAll();
      pushToast(
        "success",
        `Imported ${result.sessionsCreated ?? result.eventsFound} sessions into your semester.`,
      );
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Import failed.");
    } finally {
      setImportingIcs(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              UEF Lukkarikone &amp; Moodle Integrations
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Settings &amp; Feeds
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Connect `.ics` calendar feeds, upload timetables, manage Demo Data, and configure travel
            buffers.
          </p>
        </div>

        <button type="button" onClick={toggleTheme} className="btn-secondary">
          {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
        </button>
      </div>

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
              No live `.ics` feeds connected yet. Add your Lukkarikone or Moodle iCal URL below.
            </div>
          ) : (
            <div className="space-y-2.5">
              {feeds.map((feed) => (
                <div
                  key={feed.id}
                  className="flex flex-col justify-between gap-3 rounded-[14px] border border-border-default bg-subtle/40 p-4 sm:flex-row sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-text-primary">{feed.label}</span>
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
              ))}
            </div>
          )}

          {/* Add New Feed Form */}
          <form
            onSubmit={handleAddFeed}
            className="space-y-3 rounded-[16px] border border-border-default bg-canvas p-4"
          >
            <div className="text-xs font-bold text-text-primary">Add Lukkarikone / Moodle Feed</div>
            <ol className="list-decimal space-y-0.5 pl-4 text-[11px] text-text-secondary">
              <li>Open lukkarit.uef.fi or eLearn Moodle Calendar.</li>
              <li>Click &quot;Export / Subscribe iCal&quot; and copy the HTTPS `.ics` URL.</li>
              <li>Paste it below — we never ask for your UEF SSO password.</li>
            </ol>

            {feedError && (
              <div className="rounded-[10px] border border-critical/30 bg-critical-bg p-2.5 text-xs font-medium text-critical">
                {feedError}
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-3">
              <select
                value={provider}
                onChange={(e) => setProvider(e.target.value as CalendarFeedProvider)}
                className="input-field"
              >
                <option value="uef_lukkarikone">UEF Lukkarikone</option>
                <option value="uef_moodle">UEF Moodle</option>
                <option value="generic_ics">Generic .ics</option>
              </select>
              <input
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Label (e.g. Autumn SuFoBe)"
                className="input-field sm:col-span-2"
              />
            </div>
            <input
              type="url"
              required
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://lukkarit.uef.fi/rest/ical/..."
              className="input-field font-metric"
            />
            <div className="flex justify-end">
              <button type="submit" disabled={addingFeed} className="btn-primary">
                {addingFeed ? "Connecting…" : "Connect Feed"}
              </button>
            </div>
          </form>
        </section>

        {/* Right Column (5 cols): .ics Upload + Demo Data + Preferences */}
        <div className="space-y-5 lg:col-span-5">
          {/* 2. Upload .ics File with Preview */}
          <section className="bento-card p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold text-text-primary">
              <Upload className="h-5 w-5 text-major-accent" />
              Import `.ics` File
            </h2>
            <p className="mt-1 text-xs text-text-secondary">
              Upload a downloaded Lukkarikone or Moodle `.ics` file. Preview parsed events before
              committing.
            </p>

            <label className="mt-4 flex cursor-pointer flex-col items-center justify-center rounded-[14px] border-2 border-dashed border-border-default bg-subtle/40 p-5 text-center transition hover:border-major-accent/50">
              <Upload className="h-6 w-6 text-major-accent" />
              <span className="mt-2 text-xs font-semibold text-text-primary">
                {icsFilename ? `Selected: ${icsFilename}` : "Choose an .ics calendar file"}
              </span>
              <span className="mt-0.5 text-[11px] text-text-secondary">
                RFC 5545 .ics · Europe/Helsinki RRULE supported
              </span>
              <input
                type="file"
                accept=".ics,text/calendar"
                onChange={(e) => void handleIcsFileSelected(e)}
                className="hidden"
              />
            </label>

            {icsPreview && (
              <div className="mt-4 rounded-[14px] border border-resolved/30 bg-resolved-bg/50 p-4 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-resolved">
                  <CheckCircle2 className="h-4 w-4" />
                  Preview Ready: {icsPreview.eventsFound} events detected
                </div>
                {icsPreview.previewEvents && icsPreview.previewEvents.length > 0 && (
                  <ul className="mt-2 space-y-1 text-[11px] text-text-primary">
                    {icsPreview.previewEvents.slice(0, 4).map((ev, i) => (
                      <li key={i} className="truncate">
                        <span className="font-metric font-semibold">
                          {formatShortDate(ev.startAt)} {formatTimeRange(ev.startAt, ev.endAt)}
                        </span>{" "}
                        · {ev.summary}
                      </li>
                    ))}
                  </ul>
                )}
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    disabled={importingIcs}
                    onClick={() => void handleConfirmIcsImport()}
                    className="btn-primary text-xs"
                  >
                    {importingIcs ? "Importing…" : "Confirm & Import"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIcsPreview(null);
                      setIcsContent(null);
                      setIcsFilename(null);
                    }}
                    className="btn-secondary text-xs"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 3. Demonstration Data Control */}
          <section className="bento-card border-warning/35 bg-warning-bg/40 p-6">
            <div className="flex items-center gap-2 text-sm font-bold text-warning">
              <Sparkles className="h-4 w-4" />
              UEF Joensuu Demonstration Data
            </div>
            <p className="mt-1.5 text-xs text-text-secondary">
              Explore or reset the realistic Sustainable Forest Bioeconomy (SuFoBe) + Data Science
              Autumn 2026 sample semester.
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
                  Load Joensuu Demo Data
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
              Default thresholds used when flagging tight building transitions (Joensuu: Borealis,
              Metria, Natura, Carelia) vs. Joensuu ↔ Kuopio travel.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Same-Campus (min)</label>
                <input
                  type="number"
                  min={5}
                  max={45}
                  value={sameCampusBuffer}
                  onChange={(e) => setSameCampusBuffer(Number(e.target.value))}
                  className="input-field font-metric"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Cross-Campus (min)</label>
                <input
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
    </div>
  );
}
