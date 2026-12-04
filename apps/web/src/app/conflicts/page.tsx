"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { CompromiseOption, ConflictGroup, ConflictSeverity } from "@uef-planner/domain";
import {
  ArrowRight,
  CheckCircle2,
  GitCompareArrows,
  HelpCircle,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import {
  DemoDataBadge,
  ProvenanceBadge,
  ResolvedBadge,
  RoleBadge,
  SeverityBadge,
} from "@/components/Badges";
import { api } from "@/lib/api";
import { conflictTypeLabel, formatShortDate, formatTimeRange } from "@/lib/format";

export default function ConflictsPage() {
  return (
    <AuthGate>
      <ConflictsContent />
    </AuthGate>
  );
}

function ConflictsContent() {
  const router = useRouter();
  const { activeSemester, overview, isDemoActive, applyGroupSwap, refreshAll, pushToast } =
    usePlanner();

  const [severityFilter, setSeverityFilter] = useState<ConflictSeverity | "ALL">("ALL");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [applyingId, setApplyingId] = useState<string | null>(null);

  const coursesById = useMemo(
    () => new Map((overview?.courses ?? []).map((c) => [c.id, c])),
    [overview],
  );
  const groupsById = useMemo(
    () => new Map((overview?.teachingGroups ?? []).map((g) => [g.id, g])),
    [overview],
  );

  const allConflicts = overview?.evaluation.conflictGroups ?? [];
  const filteredConflicts = useMemo(() => {
    if (severityFilter === "ALL") return allConflicts;
    return allConflicts.filter((c) => c.severity === severityFilter);
  }, [allConflicts, severityFilter]);

  useEffect(() => {
    if (filteredConflicts.length === 0) {
      setSelectedId(null);
      return;
    }
    if (!selectedId || !filteredConflicts.some((c) => c.id === selectedId)) {
      setSelectedId(filteredConflicts[0]!.id);
    }
  }, [filteredConflicts, selectedId]);

  const activeConflict: ConflictGroup | null = useMemo(
    () => filteredConflicts.find((c) => c.id === selectedId) ?? filteredConflicts[0] ?? null,
    [filteredConflicts, selectedId],
  );

  async function handleApplyOption(opt: CompromiseOption) {
    if (!opt.fromTeachingGroupId || !opt.toTeachingGroupId) return;
    setApplyingId(opt.id);
    try {
      await applyGroupSwap({
        courseId: opt.targetCourseId,
        fromTeachingGroupId: opt.fromTeachingGroupId,
        toTeachingGroupId: opt.toTeachingGroupId,
      });
    } finally {
      setApplyingId(null);
    }
  }

  async function handlePreviewInScenario(opt: CompromiseOption) {
    if (!activeSemester || !overview) return;
    setApplyingId(opt.id);
    try {
      const currentScenario = overview.scenarios.find((s) => s.id === overview.activeScenarioId);
      const baseSelections = currentScenario?.selections ?? [];
      const nextSelections =
        opt.fromTeachingGroupId && opt.toTeachingGroupId
          ? baseSelections
              .filter(
                (s) =>
                  !(
                    s.courseId === opt.targetCourseId &&
                    s.teachingGroupId === opt.fromTeachingGroupId
                  ),
              )
              .concat({
                courseId: opt.targetCourseId,
                teachingGroupId: opt.toTeachingGroupId,
                isIncluded: true,
              })
          : baseSelections;

      await api.createScenario(activeSemester.id, {
        name: `Preview: ${opt.title.slice(0, 32)}`,
        description: opt.reasoning,
        selections: nextSelections,
      });
      await refreshAll();
      pushToast("success", "Created preview scenario. Comparing side-by-side now.");
      router.push("/scenarios");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not create preview scenario");
    } finally {
      setApplyingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Deterministic Compromise Engine
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Conflict Centre
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Every recommendation is computed deterministically from verified timetable data and
            explicit policy provenance.
          </p>
        </div>

        {/* Severity Filter Chips */}
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "CRITICAL", "HIGH", "MODERATE", "LOW"] as const).map((sev) => (
            <button
              key={sev}
              type="button"
              onClick={() => setSeverityFilter(sev)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                severityFilter === sev
                  ? "bg-sidebar text-white"
                  : "border border-border-default bg-surface text-text-secondary hover:bg-subtle"
              }`}
            >
              {sev === "ALL" ? `All (${allConflicts.length})` : sev}
            </button>
          ))}
        </div>
      </div>

      {/* Zero-Conflict Celebration State */}
      {allConflicts.length === 0 ? (
        <div className="bento-card-xl p-10 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-resolved-bg text-resolved">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-semibold text-text-primary">
            Zero conflicts in your active scenario!
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-text-secondary">
            All selected courses, exercise groups, exams, and campus travel windows fit cleanly
            without overlaps.
          </p>
        </div>
      ) : (
        /* Split Workspace: Left List (380px) + Right Analysis & Compromise Deck */
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Left Column: Severity-sorted Conflict List */}
          <div className="space-y-2.5 lg:col-span-5 xl:col-span-4">
            {filteredConflicts.length === 0 ? (
              <div className="bento-card p-6 text-center text-xs text-text-secondary">
                No conflicts at this severity level.
              </div>
            ) : (
              filteredConflicts.map((cg) => {
                const courseA = coursesById.get(cg.courseAId);
                const courseB = coursesById.get(cg.courseBId);
                const isSelected = activeConflict?.id === cg.id;
                return (
                  <button
                    key={cg.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedId(cg.id)}
                    className={`w-full rounded-[18px] border p-4 text-left transition ${
                      isSelected
                        ? "border-sidebar bg-surface shadow-bento ring-1 ring-sidebar/20"
                        : "border-border-default bg-surface/80 hover:bg-surface"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <SeverityBadge severity={cg.severity} />
                      <span className="font-metric text-[11px] font-semibold text-text-secondary">
                        {cg.occurrencesCount}× · {cg.affectedWeeksCount}w
                      </span>
                    </div>
                    <div className="mt-2.5 text-sm font-bold text-text-primary">
                      {courseA?.title ?? cg.courseAId}
                    </div>
                    <div className="text-xs text-text-secondary">
                      vs. {courseB?.title ?? cg.courseBId}
                    </div>
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-text-secondary">
                        {conflictTypeLabel(cg.type)}
                      </span>
                      {cg.hasAlternativeGroup && (
                        <span className="inline-flex items-center gap-1 font-semibold text-resolved">
                          <Sparkles className="h-3 w-3" />
                          Alt group available
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Right Column: Deep Analysis + Evidence Box + Ranked Compromise Cards */}
          {activeConflict && (
            <div className="space-y-5 lg:col-span-7 xl:col-span-8">
              <section className="bento-card-xl p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <SeverityBadge severity={activeConflict.severity} />
                    <span className="rounded-full bg-subtle px-3 py-0.5 text-xs font-semibold text-text-secondary">
                      {conflictTypeLabel(activeConflict.type)}
                    </span>
                  </div>
                  <span className="font-metric text-xs font-bold text-text-secondary">
                    {activeConflict.occurrencesCount} occurrences ·{" "}
                    {activeConflict.affectedWeeksCount}{" "}
                    {activeConflict.affectedWeeksCount === 1 ? "week" : "weeks"}
                    {activeConflict.totalOverlapMinutes > 0
                      ? ` · ${activeConflict.totalOverlapMinutes} min overlap`
                      : ""}
                  </span>
                </div>

                {/* Conflicting Course Pair */}
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  {[
                    {
                      course: coursesById.get(activeConflict.courseAId),
                      group: groupsById.get(activeConflict.teachingGroupAId),
                    },
                    {
                      course: coursesById.get(activeConflict.courseBId),
                      group: groupsById.get(activeConflict.teachingGroupBId),
                    },
                  ].map((item, idx) => (
                    <div
                      key={idx}
                      className="rounded-[14px] border border-border-default bg-subtle/50 p-3.5"
                    >
                      {item.course && (
                        <RoleBadge
                          role={item.course.role}
                          programmeName={item.course.programmeName}
                        />
                      )}
                      <div className="mt-2 text-sm font-bold text-text-primary">
                        {item.course?.code} · {item.course?.title}
                      </div>
                      <div className="mt-0.5 text-xs text-text-secondary">
                        {item.group?.name ?? "Selected group"}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Affected Dates Sample */}
                {activeConflict.instances.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {activeConflict.instances.slice(0, 6).map((inst) => (
                      <span
                        key={inst.id}
                        className="font-metric rounded-tag border border-border-default bg-canvas px-2.5 py-1 text-[11px] font-medium text-text-secondary"
                      >
                        {inst.overlapStartAt && inst.overlapEndAt
                          ? `${formatShortDate(inst.overlapStartAt)} · ${formatTimeRange(
                              inst.overlapStartAt,
                              inst.overlapEndAt,
                            )}`
                          : `${inst.helsinkiDate} · ${inst.gapMinutes ?? 0}m gap (need ${
                              inst.requiredTravelMinutes ?? 15
                            }m)`}
                      </span>
                    ))}
                    {activeConflict.instances.length > 6 && (
                      <span className="font-metric rounded-tag bg-subtle px-2.5 py-1 text-[11px] font-semibold text-text-secondary">
                        +{activeConflict.instances.length - 6} more dates
                      </span>
                    )}
                  </div>
                )}

                {/* Mandatory Evidence & Provenance Box */}
                <div className="mt-5 rounded-[16px] border border-border-default bg-canvas p-4">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-text-primary">
                    <ShieldCheck className="h-4 w-4 text-major-accent" />
                    Evidence &amp; Provenance Basis
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    Verified facts from university timetables &amp; policies are strictly separated from
                    unverified assumptions.
                  </p>
                  <div className="mt-3 space-y-2">
                    {activeConflict.evidenceBasis.map((ev, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-start justify-between gap-2 rounded-[10px] border border-border-default bg-surface px-3 py-2 text-xs"
                      >
                        <span className="flex items-start gap-2 text-text-primary">
                          {ev.verified ? (
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-resolved" />
                          ) : (
                            <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning" />
                          )}
                          <span>{ev.fact}</span>
                        </span>
                        <ProvenanceBadge sourceType={ev.sourceType} />
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Ranked Deterministic Compromise Recommendations */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-xl font-semibold text-text-primary">
                    Deterministic Compromise Options
                  </h2>
                  <span className="text-xs font-medium text-text-secondary">
                    Ranked by remaining conflicts &amp; academic impact
                  </span>
                </div>

                {activeConflict.compromises.map((opt, idx) => {
                  const isRecommended = idx === 0 && opt.resultingConflictsCount === 0;
                  const canApplyDirectly =
                    opt.actionType === "switch_teaching_group" &&
                    Boolean(opt.fromTeachingGroupId) &&
                    Boolean(opt.toTeachingGroupId);

                  return (
                    <article
                      key={opt.id}
                      className={`bento-card p-5 ${
                        isRecommended ? "border-resolved/50 ring-1 ring-resolved/15" : ""
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-metric rounded-full bg-sidebar px-2.5 py-0.5 text-[11px] font-bold text-white">
                            Option #{idx + 1}
                          </span>
                          {isRecommended && <ResolvedBadge label="Recommended · 0 Conflicts" />}
                        </div>
                        <span className="font-metric text-xs font-semibold text-text-secondary">
                          {opt.resultingConflictsCount} remaining · {opt.missedSessionsCount} missed
                        </span>
                      </div>

                      <h3 className="mt-2.5 text-base font-bold text-text-primary">{opt.title}</h3>
                      <p className="mt-1 text-sm text-text-secondary">{opt.reasoning}</p>

                      <div className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div className="rounded-[12px] bg-resolved-bg/60 p-3 text-xs">
                          <div className="font-bold text-resolved">Benefits</div>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-text-primary">
                            {opt.benefits.map((b, i) => (
                              <li key={i}>{b}</li>
                            ))}
                          </ul>
                        </div>
                        <div className="rounded-[12px] bg-warning-bg/60 p-3 text-xs">
                          <div className="font-bold text-warning">Trade-offs &amp; Risks</div>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-text-primary">
                            {opt.disadvantages.length > 0 ? (
                              opt.disadvantages.map((d, i) => <li key={i}>{d}</li>)
                            ) : (
                              <li>No direct schedule trade-offs detected.</li>
                            )}
                          </ul>
                        </div>
                      </div>

                      <div className="mt-3 rounded-[10px] border border-border-default bg-subtle/40 px-3 py-2 text-xs text-text-secondary">
                        <strong className="text-text-primary">Academic Impact:</strong>{" "}
                        {opt.academicConsequences}
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2.5">
                        {canApplyDirectly && (
                          <button
                            type="button"
                            disabled={applyingId === opt.id}
                            onClick={() => void handleApplyOption(opt)}
                            className="btn-primary"
                          >
                            {applyingId === opt.id ? "Applying…" : "Apply Group Switch"}
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={applyingId === opt.id}
                          onClick={() => void handlePreviewInScenario(opt)}
                          className="btn-secondary"
                        >
                          <GitCompareArrows className="h-4 w-4" />
                          Preview in Scenario Planner
                        </button>
                      </div>
                    </article>
                  );
                })}
              </section>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
