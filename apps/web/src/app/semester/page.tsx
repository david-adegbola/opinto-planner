"use client";

import React, { useMemo } from "react";
import Link from "next/link";
import { AlertTriangle, Calendar, Clock, GraduationCap, MapPin } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge, RoleBadge } from "@/components/Badges";
import { formatShortDate, formatTimeRange } from "@/lib/format";

export default function SemesterPage() {
  return (
    <AuthGate>
      <SemesterContent />
    </AuthGate>
  );
}

function SemesterContent() {
  const { activeSemester, overview, isDemoActive } = usePlanner();

  const workload = overview?.evaluation.workload;
  const selectedCourses = overview?.evaluation.selectedCourses ?? [];
  const activeSessions = overview?.evaluation.activeSessions ?? [];

  const coursesById = useMemo(
    () => new Map((overview?.courses ?? []).map((c) => [c.id, c])),
    [overview],
  );

  const periods = useMemo(() => {
    if (activeSemester?.periods && activeSemester.periods.length > 0) {
      return activeSemester.periods;
    }
    return [
      { id: "P1" as const, label: "Period 1", startDate: "2026-09-01", endDate: "2026-10-25" },
      { id: "P2" as const, label: "Period 2", startDate: "2026-10-26", endDate: "2026-12-18" },
    ];
  }, [activeSemester]);

  const examsAndDeadlines = useMemo(
    () =>
      activeSessions
        .filter((s) => s.activityType === "exam" || s.activityType === "deadline")
        .sort((a, b) => Date.parse(a.startAt) - Date.parse(b.startAt)),
    [activeSessions],
  );

  const maxWeekHours = useMemo(() => {
    const weeks = workload?.weeks ?? [];
    if (weeks.length === 0) return 25;
    return Math.max(20, ...weeks.map((w) => w.scheduledHours));
  }, [workload]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              {activeSemester?.name ?? "Autumn 2026"} · Target {workload?.targetEcts ?? 30} ECTS
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Semester Planner
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            See your teaching periods (P1–P4), credits (ECTS), weekly hours, and exams at a glance.
          </p>
        </div>

        <Link href="/scenarios" className="btn-secondary">
          Open Scenario Planner
        </Link>
      </div>

      {/* Period ECTS Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bento-card p-5">
          <div className="text-xs font-semibold text-text-secondary">Total Selected ECTS</div>
          <div className="font-display mt-1 text-3xl font-semibold text-text-primary tabular-nums">
            {workload?.totalEcts ?? 0}{" "}
            <span className="font-metric text-sm font-semibold text-text-secondary">
              / {workload?.targetEcts ?? 30}
            </span>
          </div>
          <div className="mt-2 text-xs text-text-secondary">
            {selectedCourses.length} active courses
          </div>
        </div>

        {(workload?.periods ?? []).slice(0, 3).map((p) => (
          <div key={p.periodId} className="bento-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-text-secondary">{p.label}</span>
              <span className="font-metric rounded-tag bg-subtle px-2 py-0.5 text-[11px] font-bold text-text-primary">
                {p.periodId}
              </span>
            </div>
            <div className="font-display mt-1 text-3xl font-semibold text-text-primary tabular-nums">
              {p.ects} <span className="font-metric text-sm text-text-secondary">ECTS</span>
            </div>
            <div className="mt-2 text-xs text-text-secondary">
              {p.courseCount} {p.courseCount === 1 ? "course" : "courses"}
            </div>
          </div>
        ))}
      </div>

      {/* Period P1–P2 Gantt Course Bars */}
      <section className="bento-card-xl p-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-text-primary">Period Timeline (Gantt)</h2>
            <p className="text-xs text-text-secondary">
              Shared-edge teaching period spans across your active courses
            </p>
          </div>
          <div className="flex items-center gap-3 text-xs font-semibold text-text-secondary">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-major-accent" />
              Major
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-minor-accent" />
              Minor
            </span>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <div className="min-w-[620px]">
            {/* Period Header Columns */}
            <div
              className="grid border-b border-border-default pb-2 text-xs font-bold text-text-secondary"
              style={{
                gridTemplateColumns: `240px repeat(${periods.length}, minmax(0, 1fr))`,
              }}
            >
              <div>Course</div>
              {periods.map((p) => (
                <div key={p.id} className="border-l border-border-default px-3">
                  <div>{p.label}</div>
                  <div className="font-metric text-[10px] font-medium opacity-80">
                    {p.startDate} → {p.endDate}
                  </div>
                </div>
              ))}
            </div>

            {/* Course Rows */}
            <div className="divide-y divide-border-default">
              {selectedCourses.map((course) => {
                const isFull =
                  course.periodTags.includes("FULL_SEMESTER") || course.periodTags.length === 0;
                return (
                  <div
                    key={course.id}
                    className="grid items-center py-3"
                    style={{
                      gridTemplateColumns: `240px repeat(${periods.length}, minmax(0, 1fr))`,
                    }}
                  >
                    <div className="pr-3">
                      <div className="truncate text-xs font-bold text-text-primary">
                        {course.code} · {course.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2">
                        <span className="font-metric text-[11px] text-text-secondary">
                          {course.ects} ECTS
                        </span>
                      </div>
                    </div>

                    {periods.map((p) => {
                      const activeInPeriod = isFull || course.periodTags.includes(p.id);
                      return (
                        <div key={p.id} className="border-l border-border-default px-2">
                          {activeInPeriod ? (
                            <div
                              className={`flex h-8 items-center justify-between rounded-[10px] px-3 text-[11px] font-bold ${
                                course.role === "minor"
                                  ? "border border-minor-accent/30 bg-minor-bg text-minor-accent"
                                  : "border border-major-accent/30 bg-major-bg text-major-accent"
                              }`}
                            >
                              <span className="truncate">{course.code}</span>
                              <span className="font-metric">{p.id}</span>
                            </div>
                          ) : (
                            <div className="h-8 rounded-[10px] bg-subtle/30" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Weekly Workload Bar Chart + Exams Strip */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Weekly Scheduled Hours Chart */}
        <section className="bento-card p-6 lg:col-span-7">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-text-primary">Weekly Scheduled Hours</h2>
              <p className="text-xs text-text-secondary">
                Peak:{" "}
                <span className="font-metric font-bold">{workload?.peakWeeklyHours ?? 0}h</span> ·
                Avg:{" "}
                <span className="font-metric font-bold">{workload?.averageWeeklyHours ?? 0}h</span>
              </p>
            </div>
            {workload?.weeks.some((w) => w.isWorkloadSpike) && (
              <span className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-2.5 py-1 text-xs font-semibold text-warning">
                <AlertTriangle className="h-3.5 w-3.5" />
                Peak week alert
              </span>
            )}
          </div>

          {(workload?.weeks ?? []).length === 0 ? (
            <p className="mt-6 text-sm text-text-secondary">No weekly session data yet.</p>
          ) : (
            <div className="mt-6 flex items-end gap-2 overflow-x-auto pb-2">
              {(workload?.weeks ?? []).map((w) => {
                const heightPct = Math.max(8, Math.round((w.scheduledHours / maxWeekHours) * 100));
                const barColor = w.hasExamCluster
                  ? "bg-critical"
                  : w.isWorkloadSpike
                    ? "bg-warning"
                    : "bg-major-accent";
                return (
                  <div
                    key={w.isoWeek}
                    className="flex min-w-[44px] flex-1 flex-col items-center gap-1.5"
                  >
                    <span className="font-metric text-[10px] font-bold text-text-secondary">
                      {w.scheduledHours}h
                    </span>
                    <div className="flex h-36 w-full items-end rounded-t-[10px] bg-subtle/50 p-1">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className={`w-full rounded-[7px] transition-all ${barColor}`}
                        title={`${w.isoWeek}: ${w.scheduledHours}h (${w.sessionCount} sessions)`}
                      />
                    </div>
                    <span className="font-metric text-[10px] font-semibold text-text-secondary">
                      {w.isoWeek.replace(/^\d{4}-/, "")}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Upcoming Exams & Deadlines Strip */}
        <section className="bento-card p-6 lg:col-span-5">
          <div className="flex items-center gap-2">
            <GraduationCap className="h-5 w-5 text-major-accent" />
            <h2 className="text-lg font-bold text-text-primary">Exams &amp; Deadlines</h2>
          </div>
          <p className="mt-1 text-xs text-text-secondary">
            Scheduled EXAM aquarium windows, written exams, and Moodle milestones
          </p>

          {examsAndDeadlines.length === 0 ? (
            <div className="mt-4 rounded-[14px] border border-border-default bg-subtle/50 p-4 text-xs text-text-secondary">
              No exams or deadlines recorded in the active scenario yet.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {examsAndDeadlines.map((ex) => {
                const course = coursesById.get(ex.courseId);
                return (
                  <div
                    key={ex.id}
                    className="rounded-[14px] border border-border-default bg-subtle/40 p-3.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-metric inline-flex items-center gap-1 text-xs font-bold text-critical">
                        <Calendar className="h-3.5 w-3.5" />
                        {formatShortDate(ex.startAt)}
                      </span>
                      {course && (
                        <RoleBadge role={course.role} programmeName={course.programmeName} />
                      )}
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-text-primary">
                      {course?.code} · {ex.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                      <span className="font-metric inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatTimeRange(ex.startAt, ex.endAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3" />
                        {[ex.building, ex.room].filter(Boolean).join(" ") || ex.campus}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
