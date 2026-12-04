"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Footprints,
  Info,
  MapPin,
  RefreshCw,
  Wrench,
  X,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge, ResolvedBadge, RoleBadge, SeverityBadge } from "@/components/Badges";
import { api, type PlatformAnnouncementDto } from "@/lib/api";
import {
  activityLabel,
  conflictTypeLabel,
  formatRelativeTime,
  formatShortDate,
  formatTimeRange,
  toHelsinkiDateKey,
} from "@/lib/format";

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  return (
    <AuthGate>
      <DashboardContent />
    </AuthGate>
  );
}

function DashboardContent() {
  const {
    user,
    activeSemester,
    overview,
    feeds,
    notifications,
    isDemoActive,
    switchScenario,
    refreshAll,
  } = usePlanner();

  const [announcements, setAnnouncements] = useState<PlatformAnnouncementDto[]>([]);
  const [dismissedIds, setDismissedIds] = useState<string[]>([]);

  useEffect(() => {
    let active = true;
    void api
      .listActiveAnnouncements()
      .then((list) => {
        if (active) setAnnouncements(list);
      })
      .catch(() => {
        // Non-blocking: dashboard still renders if announcements endpoint fails
      });
    return () => {
      active = false;
    };
  }, []);

  const visibleAnnouncements = useMemo(
    () => announcements.filter((a) => !dismissedIds.includes(a.id)),
    [announcements, dismissedIds],
  );

  const coursesById = useMemo(
    () => new Map((overview?.courses ?? []).map((c) => [c.id, c])),
    [overview],
  );

  const evaluation = overview?.evaluation;
  const kpis = evaluation?.kpis;
  const workload = evaluation?.workload;
  const conflictGroups = evaluation?.conflictGroups ?? [];
  const topConflict = conflictGroups[0] ?? null;

  // Choose upcoming / today's sessions (fallback to first scheduled day of semester for demo dates)
  const flowSessions = useMemo(() => {
    const sessions = (overview?.evaluation.activeSessions ?? [])
      .slice()
      .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt));
    if (sessions.length === 0) return { label: "Today's Flow", items: [] as typeof sessions };

    const todayKey = toHelsinkiDateKey(new Date().toISOString());
    const todayItems = sessions.filter((s) => toHelsinkiDateKey(s.startAt) === todayKey);
    if (todayItems.length > 0) {
      return { label: "Today's Flow", items: todayItems };
    }

    const upcoming = sessions.filter((s) => Date.parse(s.startAt) >= Date.now());
    const referenceSession = upcoming[0] ?? sessions[0]!;
    const refDateKey = toHelsinkiDateKey(referenceSession.startAt);
    const dayItems = sessions.filter((s) => toHelsinkiDateKey(s.startAt) === refDateKey);
    return {
      label: `Next Study Day · ${formatShortDate(referenceSession.startAt)}`,
      items: dayItems,
    };
  }, [overview]);

  const majorEcts = workload?.ectsByRole.major ?? 0;
  const minorEcts = workload?.ectsByRole.minor ?? 0;
  const otherEcts = (workload?.ectsByRole.elective ?? 0) + (workload?.ectsByRole.general ?? 0);
  const targetEcts = workload?.targetEcts ?? activeSemester?.targetEcts ?? 30;
  const totalEcts = workload?.totalEcts ?? 0;
  const majorPct = Math.min(100, (majorEcts / targetEcts) * 100);
  const minorPct = Math.min(100 - majorPct, (minorEcts / targetEcts) * 100);
  const otherPct = Math.min(100 - majorPct - minorPct, (otherEcts / targetEcts) * 100);

  const peakWeek = useMemo(
    () => workload?.weeks.find((w) => w.isWorkloadSpike) ?? null,
    [workload],
  );

  const firstName = user?.displayName.split(" ")[0] ?? "Student";
  const lastSync = feeds.find((f) => f.lastSyncedAt)?.lastSyncedAt ?? null;

  async function handleMarkRead(id: string) {
    await api.markNotificationRead(id);
    await refreshAll();
  }

  return (
    <div className="space-y-6">
      {/* Platform Announcements Banner */}
      {visibleAnnouncements.length > 0 && (
        <div className="space-y-2" role="region" aria-label="Platform announcements">
          {visibleAnnouncements.map((item) => {
            const isMaintenance = item.severity === "maintenance";
            const isWarning = item.severity === "warning";
            const toneClass = isMaintenance
              ? "border-critical/30 bg-critical-bg/70 text-critical"
              : isWarning
                ? "border-warning/35 bg-warning-bg/70 text-warning"
                : "border-major-accent/25 bg-major-bg/70 text-major-accent";
            const Icon = isMaintenance ? Wrench : isWarning ? AlertTriangle : Info;
            return (
              <div
                key={item.id}
                className={`flex items-start justify-between gap-3 rounded-[14px] border px-4 py-3 text-xs ${toneClass}`}
              >
                <div className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-bold text-text-primary">{item.title}</div>
                    <p className="mt-0.5 text-text-secondary">{item.body}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDismissedIds((prev) => [...prev, item.id])}
                  aria-label="Dismiss announcement"
                  className="shrink-0 rounded-lg p-1 text-text-secondary transition hover:bg-black/5 hover:text-text-primary"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Header Row: Greeting + Period Pill + Scenario Switcher + Demo Badge */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-surface px-3 py-1 text-xs font-semibold text-text-secondary">
              <Calendar className="h-3.5 w-3.5 text-major-accent" />
              {activeSemester?.name ?? "Autumn 2026"} · Period 1
            </span>
            {isDemoActive && <DemoDataBadge />}
          </div>
          <h1 className="mt-2.5 font-display text-3xl font-semibold text-text-primary lg:text-[34px] lg:leading-[42px]">
            {getGreeting()}, {firstName}
          </h1>
        </div>

        {/* Active Scenario Switcher */}
        {overview && overview.scenarios.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5">
            <label htmlFor="dash-scenario" className="text-xs font-semibold text-text-secondary">
              Active Scenario:
            </label>
            <select
              id="dash-scenario"
              value={overview.activeScenarioId}
              onChange={(e) => void switchScenario(e.target.value)}
              className="rounded-[12px] border border-border-default bg-surface px-3.5 py-2 text-sm font-semibold text-text-primary shadow-sm outline-none focus:border-major-accent"
            >
              {overview.scenarios.map((sc) => (
                <option key={sc.id} value={sc.id}>
                  {sc.name} {sc.isActive ? "(Active)" : ""}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Empty State if no courses */}
      {overview && overview.courses.length === 0 ? (
        <div className="bento-card-xl p-8 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-major-accent" />
          <h2 className="mt-3 font-display text-xl font-semibold">No courses in this semester yet</h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-text-secondary">
            Add your UEF courses manually, upload a Lukkarikone `.ics` file, or explore with the
            Joensuu SuFoBe + Data Science demo semester.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link href="/courses" className="btn-primary">
              Add First Course
            </Link>
            <Link href="/settings" className="btn-secondary">
              Connect `.ics` Feed
            </Link>
          </div>
        </div>
      ) : (
        /* Main Asymmetric Bento Grid */
        <div className="grid gap-5 lg:grid-cols-12">
          {/* 1. Conflict Spotlight Card (7 cols) */}
          <section
            className={`bento-card-xl flex flex-col justify-between p-6 lg:col-span-7 ${
              (kpis?.conflictsBySeverity.CRITICAL ?? 0) > 0
                ? "border-critical/45 ring-1 ring-critical/15"
                : ""
            }`}
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-[12px] ${
                      (kpis?.totalConflictsCount ?? 0) > 0
                        ? "bg-critical-bg text-critical"
                        : "bg-resolved-bg text-resolved"
                    }`}
                  >
                    {(kpis?.totalConflictsCount ?? 0) > 0 ? (
                      <AlertTriangle className="h-5 w-5" />
                    ) : (
                      <CheckCircle2 className="h-5 w-5" />
                    )}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-text-primary">Conflict Spotlight</h2>
                    <p className="text-xs text-text-secondary">
                      Deterministic overlap &amp; Joensuu/Kuopio travel analysis
                    </p>
                  </div>
                </div>
                {(kpis?.totalConflictsCount ?? 0) === 0 ? (
                  <ResolvedBadge label="Conflict-Free Schedule" />
                ) : (
                  <span className="font-metric rounded-full bg-critical-bg px-3 py-1 text-xs font-bold text-critical">
                    {kpis?.totalConflictsCount} active{" "}
                    {kpis?.totalConflictsCount === 1 ? "conflict" : "conflicts"}
                  </span>
                )}
              </div>

              {/* Severity Breakdown Row */}
              <div className="mt-4 flex flex-wrap gap-2">
                <SeverityBadge
                  severity="CRITICAL"
                  labelOverride={`${kpis?.conflictsBySeverity.CRITICAL ?? 0} Critical`}
                />
                <SeverityBadge
                  severity="HIGH"
                  labelOverride={`${kpis?.conflictsBySeverity.HIGH ?? 0} High`}
                />
                <SeverityBadge
                  severity="MODERATE"
                  labelOverride={`${kpis?.conflictsBySeverity.MODERATE ?? 0} Moderate`}
                />
                <SeverityBadge
                  severity="LOW"
                  labelOverride={`${kpis?.conflictsBySeverity.LOW ?? 0} Low`}
                />
              </div>

              {/* Top Urgent Conflict Preview */}
              {topConflict ? (
                <div className="mt-4 rounded-[14px] border border-border-default bg-subtle/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SeverityBadge severity={topConflict.severity} />
                    <span className="font-metric text-xs font-semibold text-text-secondary">
                      {topConflict.occurrencesCount}× across {topConflict.affectedWeeksCount}{" "}
                      {topConflict.affectedWeeksCount === 1 ? "week" : "weeks"}
                      {topConflict.totalOverlapMinutes > 0
                        ? ` · ${topConflict.totalOverlapMinutes} min total`
                        : ""}
                    </span>
                  </div>
                  <div className="mt-2.5 text-sm font-bold text-text-primary">
                    {coursesById.get(topConflict.courseAId)?.title ?? "Course A"}{" "}
                    <span className="font-normal text-text-secondary">vs.</span>{" "}
                    {coursesById.get(topConflict.courseBId)?.title ?? "Course B"}
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    {conflictTypeLabel(topConflict.type)}
                    {topConflict.hasAlternativeGroup
                      ? " · Conflict-free alternative teaching group available!"
                      : " · Inspect deterministic compromise options in Conflict Centre."}
                  </p>
                </div>
              ) : (
                <div className="mt-4 rounded-[14px] border border-resolved/25 bg-resolved-bg p-4 text-sm text-resolved">
                  All selected courses and teaching groups fit cleanly with adequate campus travel
                  buffers.
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href="/conflicts" className="btn-primary w-full sm:w-auto">
                Open Conflict Centre
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/scenarios" className="btn-secondary w-full sm:w-auto">
                Compare Scenarios
              </Link>
            </div>
          </section>

          {/* 2. Semester Load Card (5 cols) */}
          <section className="bento-card-xl flex flex-col justify-between p-6 lg:col-span-5">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-text-primary">Semester Load</h2>
                <Link
                  href="/semester"
                  className="text-xs font-semibold text-major-accent hover:underline"
                >
                  Full Planner →
                </Link>
              </div>

              <div className="mt-3 flex items-baseline gap-2">
                <span className="font-display text-4xl font-semibold text-text-primary tabular-nums">
                  {totalEcts}
                </span>
                <span className="font-metric text-sm font-semibold text-text-secondary">
                  / {targetEcts} ECTS
                </span>
              </div>

              {/* Segmented Filled Progress Bar */}
              <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-subtle">
                <div className="flex h-full w-full">
                  <div
                    style={{ width: `${majorPct}%`, backgroundColor: "var(--color-major-accent)" }}
                    className="h-full transition-all"
                    title={`Major: ${majorEcts} ECTS`}
                  />
                  <div
                    style={{ width: `${minorPct}%`, backgroundColor: "var(--color-minor-accent)" }}
                    className="h-full transition-all"
                    title={`Minor: ${minorEcts} ECTS`}
                  />
                  {otherPct > 0 && (
                    <div
                      style={{
                        width: `${otherPct}%`,
                        backgroundColor: "var(--color-text-secondary)",
                      }}
                      className="h-full transition-all"
                    />
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                <span className="flex items-center gap-1.5 font-medium text-text-primary">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: "var(--color-major-accent)" }}
                  />
                  Major (SuFoBe): <strong className="font-metric">{majorEcts} ECTS</strong>
                </span>
                <span className="flex items-center gap-1.5 font-medium text-text-primary">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: "var(--color-minor-accent)" }}
                  />
                  Minor (DS): <strong className="font-metric">{minorEcts} ECTS</strong>
                </span>
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3">
                <div className="rounded-[12px] border border-border-default bg-subtle/50 p-3">
                  <div className="text-[11px] font-medium text-text-secondary">Peak Week</div>
                  <div className="font-metric mt-0.5 text-base font-bold text-text-primary">
                    {kpis?.peakWeeklyHours ?? 0}h
                  </div>
                </div>
                <div className="rounded-[12px] border border-border-default bg-subtle/50 p-3">
                  <div className="text-[11px] font-medium text-text-secondary">Free Weekdays</div>
                  <div className="font-metric mt-0.5 text-base font-bold text-text-primary">
                    {kpis?.freeWeekdaysCount ?? 0} / 5
                  </div>
                </div>
              </div>
            </div>

            {peakWeek && (
              <div className="mt-4 rounded-[12px] border border-warning/30 bg-warning-bg px-3.5 py-2.5 text-xs font-medium text-warning">
                Workload spike in <span className="font-metric font-bold">{peakWeek.isoWeek}</span>:{" "}
                <span className="font-metric font-bold">{peakWeek.scheduledHours}h</span> scheduled
                {peakWeek.hasExamCluster ? " (exam cluster)" : ""}.
              </div>
            )}
          </section>

          {/* 3. Today's Flow (7 cols) */}
          <section className="bento-card p-6 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-text-primary">{flowSessions.label}</h2>
                <p className="text-xs text-text-secondary">
                  Europe/Helsinki (EET/EEST) · Chronological campus sessions
                </p>
              </div>
              <Link
                href="/timetable"
                className="text-xs font-semibold text-major-accent hover:underline"
              >
                Full Timetable →
              </Link>
            </div>

            {flowSessions.items.length === 0 ? (
              <p className="mt-4 text-sm text-text-secondary">No sessions scheduled.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {flowSessions.items.slice(0, 6).map((session, idx) => {
                  const course = coursesById.get(session.courseId);
                  const prev = idx > 0 ? flowSessions.items[idx - 1] : null;
                  const gapMins = prev
                    ? Math.round((Date.parse(session.startAt) - Date.parse(prev.endAt)) / 60_000)
                    : null;

                  return (
                    <React.Fragment key={session.id}>
                      {gapMins !== null && gapMins >= 0 && gapMins <= 20 && (
                        <div className="flex items-center gap-2 px-3 py-1 text-[11px] font-semibold text-warning">
                          <Footprints className="h-3.5 w-3.5" />
                          <span className="font-metric">{gapMins} min</span> transition between{" "}
                          {prev?.building || "campus"} → {session.building || "next room"}
                        </div>
                      )}
                      <div className="flex flex-col justify-between gap-2 rounded-[14px] border border-border-default bg-subtle/40 p-3.5 sm:flex-row sm:items-center">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-metric inline-flex items-center gap-1 text-xs font-bold text-text-primary">
                              <Clock className="h-3.5 w-3.5 text-text-secondary" />
                              {formatTimeRange(session.startAt, session.endAt)}
                            </span>
                            {course && (
                              <RoleBadge
                                role={course.role}
                                programmeName={course.programmeName}
                              />
                            )}
                            <span className="rounded-tag bg-surface px-2 py-0.5 text-[11px] font-semibold text-text-secondary">
                              {activityLabel(session.activityType)}
                            </span>
                          </div>
                          <div className="mt-1.5 truncate text-sm font-semibold text-text-primary">
                            {course ? `${course.code} · ` : ""}
                            {session.title}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-text-secondary">
                          <MapPin className="h-3.5 w-3.5 text-major-accent" />
                          {session.isOnline
                            ? "Online / Moodle"
                            : [session.building, session.room].filter(Boolean).join(" ") ||
                              session.campus}
                        </div>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            )}
          </section>

          {/* 4. Recent Feed Changes & Notifications (5 cols) */}
          <section className="bento-card p-6 lg:col-span-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-major-accent" />
                <h2 className="text-lg font-bold text-text-primary">Recent Feed Changes</h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary">
                <RefreshCw className="h-3 w-3" />
                {formatRelativeTime(lastSync)}
              </span>
            </div>

            {notifications.length === 0 ? (
              <div className="mt-4 rounded-[14px] border border-border-default bg-subtle/50 p-4 text-xs text-text-secondary">
                No timetable changes detected yet. Connect a Lukkarikone or Moodle `.ics` feed in{" "}
                <Link href="/settings" className="font-semibold text-major-accent underline">
                  Settings
                </Link>{" "}
                to monitor schedule updates automatically.
              </div>
            ) : (
              <div className="mt-4 space-y-2.5">
                {notifications.slice(0, 4).map((n) => (
                  <div
                    key={n.id}
                    className={`rounded-[14px] border p-3.5 text-xs ${
                      n.isRead
                        ? "border-border-default bg-subtle/30 opacity-80"
                        : "border-warning/30 bg-warning-bg/60"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-semibold text-text-primary">{n.title}</div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => void handleMarkRead(n.id)}
                          className="shrink-0 text-[11px] font-semibold text-major-accent hover:underline"
                        >
                          Mark read
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-text-secondary">{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
