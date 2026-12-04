"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type { TeachingSession } from "@uef-planner/domain";
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  RefreshCw,
  X,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge, ProvenanceBadge, RoleBadge } from "@/components/Badges";
import {
  activityLabel,
  addDaysToDateKey,
  formatLongDate,
  formatRelativeTime,
  formatShortDate,
  formatTimeRange,
  getHelsinkiMinutesOfDay,
  getMondayOfIsoDate,
  toHelsinkiDateKey,
} from "@/lib/format";
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";

type ViewMode = "week" | "month" | "agenda";
type RoleFilter = "all" | "major" | "minor" | "conflicts";

const START_HOUR = 8;
const END_HOUR = 19;
const HOUR_HEIGHT = 58;

export default function TimetablePage() {
  return (
    <AuthGate>
      <TimetableContent />
    </AuthGate>
  );
}

function TimetableContent() {
  const { overview, feeds, isDemoActive } = usePlanner();

  const [viewMode, setViewMode] = useState<ViewMode>("week");
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");
  const [weekOffset, setWeekOffset] = useState(0);
  const [mobileDayIdx, setMobileDayIdx] = useState(0);
  const [selectedSession, setSelectedSession] = useState<TeachingSession | null>(null);
  const sessionDialogRef = useAccessibleDialog(Boolean(selectedSession), () =>
    setSelectedSession(null),
  );

  const coursesById = useMemo(
    () => new Map((overview?.courses ?? []).map((c) => [c.id, c])),
    [overview],
  );

  const conflictSessionMeta = useMemo(() => {
    const map = new Map<string, { severity: string; type: string; isTravel: boolean }>();
    for (const cg of overview?.evaluation.conflictGroups ?? []) {
      const isTravel = cg.type === "cross_campus_travel" || cg.type === "tight_building_transition";
      for (const inst of cg.instances) {
        map.set(inst.sessionAId, { severity: cg.severity, type: cg.type, isTravel });
        map.set(inst.sessionBId, { severity: cg.severity, type: cg.type, isTravel });
      }
    }
    return map;
  }, [overview]);

  const activeSessions = useMemo(
    () =>
      (overview?.evaluation.activeSessions ?? [])
        .slice()
        .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)),
    [overview],
  );

  const filteredSessions = useMemo(() => {
    return activeSessions.filter((s) => {
      const course = coursesById.get(s.courseId);
      if (roleFilter === "major" && course?.role !== "major") return false;
      if (roleFilter === "minor" && course?.role !== "minor") return false;
      if (roleFilter === "conflicts" && !conflictSessionMeta.has(s.id)) return false;
      return true;
    });
  }, [activeSessions, conflictSessionMeta, coursesById, roleFilter]);

  // Anchor Monday on the first week containing sessions so Demo Autumn 2026 shows immediately
  const anchorMondayKey = useMemo(() => {
    const first = activeSessions[0];
    const baseDateKey = first
      ? toHelsinkiDateKey(first.startAt)
      : toHelsinkiDateKey(new Date().toISOString());
    return getMondayOfIsoDate(baseDateKey).toISOString().slice(0, 10);
  }, [activeSessions]);

  const currentMondayKey = useMemo(
    () => addDaysToDateKey(anchorMondayKey, weekOffset * 7),
    [anchorMondayKey, weekOffset],
  );

  const weekDays = useMemo(
    () => Array.from({ length: 5 }, (_, i) => addDaysToDateKey(currentMondayKey, i)),
    [currentMondayKey],
  );

  const sessionsByDay = useMemo(() => {
    const map = new Map<string, TeachingSession[]>();
    for (const s of filteredSessions) {
      const key = toHelsinkiDateKey(s.startAt);
      const list = map.get(key) ?? [];
      list.push(s);
      map.set(key, list);
    }
    return map;
  }, [filteredSessions]);

  const lastSync = feeds.find((f) => f.lastSyncedAt)?.lastSyncedAt ?? null;

  function getBlockTheme(session: TeachingSession): {
    surface: string;
    bar: string;
    titleColor: string;
  } {
    const conflict = conflictSessionMeta.get(session.id);
    if (conflict) {
      if (conflict.isTravel) {
        return {
          surface: "border border-warning/30 bg-warning-bg/95 text-text-primary",
          bar: "bg-warning",
          titleColor: "text-warning",
        };
      }
      return {
        surface: "border border-critical/25 bg-critical-bg/95 text-text-primary",
        bar: "bg-critical",
        titleColor: "text-critical",
      };
    }
    const course = coursesById.get(session.courseId);
    if (course?.role === "minor") {
      return {
        surface: "border border-minor-accent/20 bg-minor-bg/95 text-text-primary",
        bar: "bg-minor-accent",
        titleColor: "text-minor-accent",
      };
    }
    return {
      surface: "border border-major-accent/20 bg-major-bg/95 text-text-primary",
      bar: "bg-major-accent",
      titleColor: "text-major-accent",
    };
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-resolved/25 bg-resolved-bg px-2.5 py-0.5 text-xs font-semibold text-resolved">
              <RefreshCw className="h-3 w-3" />
              {lastSync ? `Synced ${formatRelativeTime(lastSync)}` : "Europe/Helsinki (EET/EEST)"}
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Timetable
          </h1>
        </div>

        {/* View Switcher + Week Nav */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-[12px] border border-border-default bg-surface p-1">
            {(["week", "month", "agenda"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-[9px] px-3 py-1.5 text-xs font-semibold capitalize transition ${
                  viewMode === mode
                    ? "bg-sidebar text-white"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {viewMode === "week" && (
            <div className="inline-flex items-center gap-1 rounded-[12px] border border-border-default bg-surface px-2 py-1">
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w - 1)}
                aria-label="Previous week"
                className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset(0)}
                className="font-metric px-2 text-xs font-semibold text-text-primary hover:underline"
              >
                {formatShortDate(`${weekDays[0]}T12:00:00Z`)} –{" "}
                {formatShortDate(`${weekDays[4]}T12:00:00Z`)}
              </button>
              <button
                type="button"
                onClick={() => setWeekOffset((w) => w + 1)}
                aria-label="Next week"
                className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Chips + Legend */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All Sessions"],
              ["major", "Major · SuFoBe"],
              ["minor", "Minor · Data Science"],
              ["conflicts", "Conflicts Only"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setRoleFilter(key)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                roleFilter === key
                  ? "bg-sidebar text-white"
                  : "border border-border-default bg-surface text-text-secondary hover:bg-subtle"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="hidden flex-wrap items-center gap-3 text-[11px] font-semibold text-text-secondary sm:flex">
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-major-accent" />
            Major
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-minor-accent" />
            Minor
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-critical" />
            Overlap
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-warning" />
            Travel Risk
          </span>
        </div>
      </div>

      {/* WEEK VIEW */}
      {viewMode === "week" && (
        <>
          {/* Mobile Day Strip (< md) */}
          <div className="space-y-3 md:hidden">
            <div className="grid grid-cols-5 gap-1.5">
              {weekDays.map((dayKey, idx) => {
                const count = (sessionsByDay.get(dayKey) ?? []).length;
                return (
                  <button
                    key={dayKey}
                    type="button"
                    aria-pressed={mobileDayIdx === idx}
                    onClick={() => setMobileDayIdx(idx)}
                    className={`rounded-[12px] border p-2 text-center transition ${
                      mobileDayIdx === idx
                        ? "border-sidebar bg-sidebar text-white"
                        : "border-border-default bg-surface text-text-primary"
                    }`}
                  >
                    <div className="text-[11px] font-semibold">
                      {["Mon", "Tue", "Wed", "Thu", "Fri"][idx]}
                    </div>
                    <div className="font-metric text-xs font-bold">{dayKey.slice(8)}</div>
                    <div className="mt-0.5 text-[10px] opacity-75">{count}</div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2.5">
              {(sessionsByDay.get(weekDays[mobileDayIdx]!) ?? []).length === 0 ? (
                <div className="bento-card p-6 text-center text-xs text-text-secondary">
                  Free study day — no sessions scheduled.
                </div>
              ) : (
                (sessionsByDay.get(weekDays[mobileDayIdx]!) ?? []).map((s) => {
                  const course = coursesById.get(s.courseId);
                  const conflict = conflictSessionMeta.get(s.id);
                  const theme = getBlockTheme(s);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedSession(s)}
                      className={`relative w-full rounded-[10px] py-3 pl-4 pr-3.5 text-left transition hover:brightness-[0.98] ${theme.surface}`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute bottom-2 left-1.5 top-2 w-[3px] rounded-full ${theme.bar}`}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className={`font-metric text-xs font-semibold ${theme.titleColor}`}>
                          {formatTimeRange(s.startAt, s.endAt)}
                        </span>
                        {conflict && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-critical">
                            <AlertTriangle aria-hidden="true" className="h-3 w-3" />
                            Conflict
                          </span>
                        )}
                      </div>
                      <div className="mt-1 text-sm font-semibold text-text-primary">
                        {course?.code} · {s.title}
                      </div>
                      <div className="mt-0.5 text-xs text-text-secondary">
                        {[s.building, s.room].filter(Boolean).join(" ") || s.campus}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Desktop Weekly Grid (>= md) */}
          <div className="bento-card hidden overflow-x-auto md:block">
            <div className="min-w-[780px]">
              {/* Day Headers */}
              <div className="grid grid-cols-[68px_repeat(5,minmax(0,1fr))] border-b border-border-default bg-subtle/40">
                <div className="p-3 text-[11px] font-semibold text-text-secondary">EET</div>
                {weekDays.map((dayKey) => (
                  <div
                    key={dayKey}
                    className="border-l border-border-default px-3 py-3 text-xs font-bold text-text-primary"
                  >
                    {formatShortDate(`${dayKey}T12:00:00Z`)}
                  </div>
                ))}
              </div>

              {/* Time Grid */}
              <div
                className="relative grid grid-cols-[68px_repeat(5,minmax(0,1fr))]"
                style={{ height: `${(END_HOUR - START_HOUR) * HOUR_HEIGHT}px` }}
              >
                {/* Hour Labels */}
                <div className="relative">
                  {Array.from({ length: END_HOUR - START_HOUR }, (_, i) => (
                    <div
                      key={i}
                      style={{ height: `${HOUR_HEIGHT}px` }}
                      className="font-metric border-b border-border-default/60 pr-2 pt-1 text-right text-[11px] text-text-secondary"
                    >
                      {String(START_HOUR + i).padStart(2, "0")}:00
                    </div>
                  ))}
                </div>

                {/* Day Columns */}
                {weekDays.map((dayKey) => {
                  const daySessions = sessionsByDay.get(dayKey) ?? [];
                  return (
                    <div
                      key={dayKey}
                      className="relative border-l border-border-default"
                      style={{
                        backgroundImage:
                          "linear-gradient(to bottom, var(--color-border-default) 1px, transparent 1px)",
                        backgroundSize: `100% ${HOUR_HEIGHT}px`,
                      }}
                    >
                      {daySessions.map((session, idx) => {
                        const startMin = getHelsinkiMinutesOfDay(session.startAt);
                        const endMin = getHelsinkiMinutesOfDay(session.endAt);
                        const top = Math.max(0, ((startMin - START_HOUR * 60) / 60) * HOUR_HEIGHT);
                        const height = Math.max(36, ((endMin - startMin) / 60) * HOUR_HEIGHT);
                        const course = coursesById.get(session.courseId);
                        const conflict = conflictSessionMeta.get(session.id);

                        // Simple side-by-side offset if overlapping previous session
                        const overlapsPrev = daySessions.some(
                          (other, oIdx) =>
                            oIdx < idx &&
                            Date.parse(other.startAt) < Date.parse(session.endAt) &&
                            Date.parse(other.endAt) > Date.parse(session.startAt),
                        );

                        const theme = getBlockTheme(session);

                        return (
                          <button
                            key={session.id}
                            type="button"
                            onClick={() => setSelectedSession(session)}
                            style={{
                              top: `${top + 2}px`,
                              height: `${height - 4}px`,
                              left: overlapsPrev ? "48%" : "5px",
                              right: "5px",
                            }}
                            className={`absolute z-10 flex flex-col items-stretch justify-start overflow-hidden rounded-[8px] py-1.5 pl-3 pr-2 text-left ring-1 ring-surface transition hover:z-20 hover:shadow-md ${theme.surface}`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute bottom-1.5 left-1 top-1.5 w-[3px] rounded-full ${theme.bar}`}
                            />
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`font-metric truncate text-[10px] font-semibold ${theme.titleColor}`}
                              >
                                {formatTimeRange(session.startAt, session.endAt)}
                              </span>
                              {conflict && (
                                <AlertTriangle
                                  aria-hidden="true"
                                  className="h-3 w-3 shrink-0 text-critical"
                                />
                              )}
                            </div>
                            <div className="mt-0.5 truncate text-xs font-semibold text-text-primary">
                              {course?.code ?? ""} {session.title}
                            </div>
                            {height >= 54 && (
                              <div className="mt-0.5 truncate text-[10px] text-text-secondary">
                                {[session.building, session.room].filter(Boolean).join(" ") ||
                                  session.campus}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* MONTH VIEW */}
      {viewMode === "month" && (
        <div className="bento-card p-5">
          <div className="mb-4 flex items-center gap-2 text-sm font-bold text-text-primary">
            <CalendarIcon className="h-4 w-4 text-major-accent" />
            4-Week Overview starting {formatShortDate(`${currentMondayKey}T12:00:00Z`)}
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {Array.from({ length: 20 }, (_, i) => {
              const weekIdx = Math.floor(i / 5);
              const dayOfWeek = i % 5;
              const dateKey = addDaysToDateKey(currentMondayKey, weekIdx * 7 + dayOfWeek);
              const items = sessionsByDay.get(dateKey) ?? [];
              return (
                <div
                  key={dateKey}
                  className="min-h-[104px] rounded-[14px] border border-border-default bg-subtle/30 p-2.5"
                >
                  <div className="font-metric text-[11px] font-bold text-text-secondary">
                    {formatShortDate(`${dateKey}T12:00:00Z`)}
                  </div>
                  <div className="mt-1.5 space-y-1">
                    {items.slice(0, 3).map((s) => {
                      const theme = getBlockTheme(s);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSession(s)}
                          className={`relative block w-full truncate rounded-[6px] py-0.5 pl-2.5 pr-1.5 text-left text-[10px] font-semibold ${theme.surface}`}
                        >
                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute bottom-1 left-1 top-1 w-[2.5px] rounded-full ${theme.bar}`}
                          />
                          {formatTimeRange(s.startAt, s.endAt).slice(0, 5)} {s.title}
                        </button>
                      );
                    })}
                    {items.length > 3 && (
                      <div className="text-[10px] font-semibold text-text-secondary">
                        +{items.length - 3} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* AGENDA VIEW */}
      {viewMode === "agenda" && (
        <div className="bento-card divide-y divide-border-default">
          {filteredSessions.length === 0 ? (
            <div className="p-8 text-center text-sm text-text-secondary">
              No sessions match the current filter.
            </div>
          ) : (
            filteredSessions.slice(0, 40).map((s) => {
              const course = coursesById.get(s.courseId);
              const conflict = conflictSessionMeta.get(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSession(s)}
                  className="flex w-full flex-col justify-between gap-2 p-4 text-left transition hover:bg-subtle/40 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-metric text-xs font-bold text-text-primary">
                        {formatShortDate(s.startAt)} · {formatTimeRange(s.startAt, s.endAt)}
                      </span>
                      {course && (
                        <RoleBadge role={course.role} programmeName={course.programmeName} />
                      )}
                      {conflict && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-critical-bg px-2 py-0.5 text-[11px] font-bold text-critical">
                          <AlertTriangle className="h-3 w-3" />
                          Conflict
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-sm font-semibold text-text-primary">
                      {course?.code} · {s.title}
                    </div>
                  </div>
                  <div className="text-xs font-medium text-text-secondary">
                    {[s.building, s.room].filter(Boolean).join(" ") || s.campus}
                  </div>
                </button>
              );
            })
          )}
        </div>
      )}

      {/* Click-to-Inspect Session Popover Modal */}
      {selectedSession && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
          onClick={() => setSelectedSession(null)}
        >
          <div
            ref={sessionDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="session-detail-title"
            className="bento-card-xl w-full max-w-md p-6 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                {coursesById.get(selectedSession.courseId) && (
                  <RoleBadge
                    role={coursesById.get(selectedSession.courseId)!.role}
                    programmeName={coursesById.get(selectedSession.courseId)!.programmeName}
                  />
                )}
                <h2
                  id="session-detail-title"
                  className="mt-2 font-display text-xl font-semibold text-text-primary"
                >
                  {selectedSession.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                aria-label="Close session details"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 rounded-[14px] border border-border-default bg-subtle/50 p-4 text-sm">
              <div className="flex items-center gap-2 text-text-primary">
                <Clock className="h-4 w-4 text-major-accent" />
                <span className="font-metric font-semibold">
                  {formatLongDate(selectedSession.startAt)} ·{" "}
                  {formatTimeRange(selectedSession.startAt, selectedSession.endAt)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-text-secondary">
                <MapPin className="h-4 w-4 text-major-accent" />
                <span>
                  {selectedSession.isOnline
                    ? "Online / Moodle"
                    : [selectedSession.building, selectedSession.room, selectedSession.campus]
                        .filter(Boolean)
                        .join(" · ")}
                </span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <span className="rounded-tag bg-surface px-2 py-0.5 text-xs font-semibold text-text-secondary">
                  {activityLabel(selectedSession.activityType)}
                </span>
                <ProvenanceBadge sourceType={selectedSession.sourceType} />
              </div>
            </div>

            {conflictSessionMeta.has(selectedSession.id) && (
              <div className="mt-4 rounded-[14px] border border-critical/30 bg-critical-bg p-3.5 text-xs text-critical">
                <div className="font-bold">This session is part of an active conflict.</div>
                <p className="mt-1">
                  Open Conflict Centre to see other group times and ways to fix this clash.
                </p>
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedSession(null)}
                className="btn-secondary"
              >
                Close
              </button>
              {conflictSessionMeta.has(selectedSession.id) && (
                <Link href="/conflicts" className="btn-primary">
                  Inspect in Conflict Centre
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
