"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  compareScenarios,
  evaluateScenario,
  type ScenarioComparison,
} from "@uef-planner/scheduling-engine";
import { ArrowRight, CheckCircle2, GitCompareArrows, Plus, Sparkles, X } from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge, ResolvedBadge, SeverityBadge } from "@/components/Badges";
import { api } from "@/lib/api";
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";

export default function ScenariosPage() {
  return (
    <AuthGate>
      <ScenariosContent />
    </AuthGate>
  );
}

function ScenariosContent() {
  const router = useRouter();
  const {
    activeSemester,
    overview,
    isDemoActive,
    activateScenario,
    switchScenario,
    refreshAll,
    pushToast,
  } = usePlanner();

  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [cloneFromId, setCloneFromId] = useState("");
  const [creating, setCreating] = useState(false);
  const createDialogRef = useAccessibleDialog(showCreate, () => setShowCreate(false));
  const [activatingId, setActivatingId] = useState<string | null>(null);
  const [serverComparisons, setServerComparisons] = useState<ScenarioComparison[] | null>(null);

  const scenarios = overview?.scenarios ?? [];
  const coursesById = useMemo(
    () => new Map((overview?.courses ?? []).map((c) => [c.id, c])),
    [overview],
  );
  const groupsById = useMemo(
    () => new Map((overview?.teachingGroups ?? []).map((g) => [g.id, g])),
    [overview],
  );

  // Also fetch server comparison when >= 2 scenarios exist
  useEffect(() => {
    if (!activeSemester || scenarios.length < 2) {
      setServerComparisons(null);
      return;
    }
    let cancelled = false;
    api
      .compareScenarios(
        activeSemester.id,
        scenarios.map((s) => s.id),
      )
      .then((res) => {
        if (!cancelled && Array.isArray(res.comparisons)) {
          setServerComparisons(res.comparisons);
        }
      })
      .catch(() => {
        // Fallback to pure local deterministic engine below
      });
    return () => {
      cancelled = true;
    };
  }, [activeSemester, scenarios]);

  const evaluatedList = useMemo(() => {
    if (!overview) return [];
    return scenarios.map((sc) => {
      const result = evaluateScenario({
        scenario: sc,
        courses: overview.courses,
        teachingGroups: overview.teachingGroups,
        sessions: overview.sessions,
        periods: overview.semester.periods,
        targetEcts: overview.semester.targetEcts,
      });
      return { scenario: sc, result };
    });
  }, [overview, scenarios]);

  const baselineItem = useMemo(
    () => evaluatedList.find((e) => e.scenario.isBaseline) ?? evaluatedList[0] ?? null,
    [evaluatedList],
  );

  const comparisonsById = useMemo(() => {
    const map = new Map<string, ScenarioComparison>();
    if (serverComparisons) {
      for (const c of serverComparisons) {
        map.set(c.candidate.scenarioId, c);
      }
      return map;
    }
    if (!overview || !baselineItem) return map;
    for (const item of evaluatedList) {
      if (item.scenario.id === baselineItem.scenario.id) continue;
      const cmp = compareScenarios(
        {
          scenario: baselineItem.scenario,
          courses: overview.courses,
          teachingGroups: overview.teachingGroups,
          sessions: overview.sessions,
          periods: overview.semester.periods,
          targetEcts: overview.semester.targetEcts,
        },
        {
          scenario: item.scenario,
          courses: overview.courses,
          teachingGroups: overview.teachingGroups,
          sessions: overview.sessions,
          periods: overview.semester.periods,
          targetEcts: overview.semester.targetEcts,
        },
      );
      map.set(item.scenario.id, cmp);
    }
    return map;
  }, [baselineItem, evaluatedList, overview, serverComparisons]);

  // Identify best (fewest critical, then fewest total conflicts) scenario
  const recommendedId = useMemo(() => {
    if (evaluatedList.length < 2) return null;
    const sorted = evaluatedList
      .slice()
      .sort(
        (a, b) =>
          a.result.kpis.conflictsBySeverity.CRITICAL - b.result.kpis.conflictsBySeverity.CRITICAL ||
          a.result.kpis.totalConflictsCount - b.result.kpis.totalConflictsCount ||
          b.result.kpis.totalEcts - a.result.kpis.totalEcts,
      );
    return sorted[0]?.scenario.id ?? null;
  }, [evaluatedList]);

  async function handleCreateScenario(e: React.FormEvent) {
    e.preventDefault();
    if (!activeSemester || !newName.trim()) return;
    setCreating(true);
    try {
      const source = scenarios.find((s) => s.id === (cloneFromId || overview?.activeScenarioId));
      await api.createScenario(activeSemester.id, {
        name: newName.trim(),
        description: newDesc.trim() || undefined,
        cloneFromScenarioId: source?.id,
        selections: source?.selections,
      });
      setNewName("");
      setNewDesc("");
      setShowCreate(false);
      await refreshAll();
      pushToast("success", "New scenario created for side-by-side comparison.");
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not create scenario");
    } finally {
      setCreating(false);
    }
  }

  async function handleActivate(id: string) {
    setActivatingId(id);
    try {
      await activateScenario(id);
    } finally {
      setActivatingId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              Side-by-Side What-If Analysis
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            Scenario Planner
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Compare teaching-group swaps and course combinations side-by-side before activating.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCloneFromId(overview?.activeScenarioId ?? scenarios[0]?.id ?? "");
            setShowCreate(true);
          }}
          className="btn-primary"
        >
          <Plus className="h-4 w-4" />
          New Scenario
        </button>
      </div>

      {/* Single-Scenario Hint */}
      {evaluatedList.length <= 1 && (
        <div className="bento-card flex flex-col items-start justify-between gap-3 border-major-accent/25 bg-major-bg/50 p-5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <GitCompareArrows className="mt-0.5 h-5 w-5 text-major-accent" />
            <div>
              <div className="text-sm font-bold text-text-primary">
                Create a second scenario to compare side-by-side
              </div>
              <p className="text-xs text-text-secondary">
                Clone your baseline plan or click &quot;Preview in Scenario Planner&quot; on any
                Conflict Centre recommendation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="btn-primary shrink-0"
          >
            Clone Baseline
          </button>
        </div>
      )}

      {/* Side-by-Side Scenario Cards */}
      <div className="grid gap-5 lg:grid-cols-3">
        {evaluatedList.map(({ scenario, result }) => {
          const isRecommended = scenario.id === recommendedId;
          const isCurrentlyActive = scenario.isActive;
          const cmp = comparisonsById.get(scenario.id);
          const k = result.kpis;

          return (
            <article
              key={scenario.id}
              className={`bento-card-xl flex flex-col justify-between p-6 ${
                isRecommended
                  ? "border-resolved/55 ring-1 ring-resolved/20"
                  : isCurrentlyActive
                    ? "border-sidebar/40"
                    : ""
              }`}
            >
              <div>
                {/* Card Header Pills */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {scenario.isBaseline && (
                      <span className="rounded-full bg-subtle px-2.5 py-0.5 text-[11px] font-bold text-text-secondary">
                        Baseline
                      </span>
                    )}
                    {isCurrentlyActive && (
                      <span className="rounded-full bg-sidebar px-2.5 py-0.5 text-[11px] font-bold text-white">
                        Active
                      </span>
                    )}
                    {isRecommended && (
                      <ResolvedBadge
                        label={
                          k.conflictsBySeverity.CRITICAL === 0
                            ? "Recommended · 0 Critical"
                            : "Lowest Conflicts"
                        }
                      />
                    )}
                  </div>
                </div>

                <h2 className="mt-3 font-display text-xl font-semibold text-text-primary">
                  {scenario.name}
                </h2>
                {scenario.description && (
                  <p className="mt-1 text-xs text-text-secondary">{scenario.description}</p>
                )}

                {/* KPI Matrix */}
                <div className="mt-5 space-y-2.5">
                  <KpiRow
                    label="Total ECTS"
                    value={`${k.totalEcts} ECTS`}
                    delta={
                      cmp && cmp.ectsDelta !== 0
                        ? `${cmp.ectsDelta > 0 ? "+" : ""}${cmp.ectsDelta}`
                        : undefined
                    }
                  />
                  <KpiRow
                    label="Total Conflicts"
                    value={String(k.totalConflictsCount)}
                    delta={
                      cmp && cmp.totalConflictDelta !== 0
                        ? `${cmp.totalConflictDelta > 0 ? "+" : ""}${cmp.totalConflictDelta}`
                        : undefined
                    }
                    goodWhenNegative
                  />
                  <KpiRow
                    label="Peak Weekly Hours"
                    value={`${k.peakWeeklyHours}h`}
                    delta={
                      cmp && cmp.peakWeeklyHoursDelta !== 0
                        ? `${cmp.peakWeeklyHoursDelta > 0 ? "+" : ""}${cmp.peakWeeklyHoursDelta}h`
                        : undefined
                    }
                    goodWhenNegative
                  />
                  <KpiRow
                    label="Free Weekdays"
                    value={`${k.freeWeekdaysCount} / 5`}
                    delta={
                      cmp && cmp.freeWeekdaysDelta !== 0
                        ? `${cmp.freeWeekdaysDelta > 0 ? "+" : ""}${cmp.freeWeekdaysDelta}`
                        : undefined
                    }
                  />
                </div>

                {/* Conflict Severity Breakdown */}
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <SeverityBadge
                    severity="CRITICAL"
                    labelOverride={`${k.conflictsBySeverity.CRITICAL} Crit`}
                  />
                  <SeverityBadge
                    severity="HIGH"
                    labelOverride={`${k.conflictsBySeverity.HIGH} High`}
                  />
                  <SeverityBadge
                    severity="MODERATE"
                    labelOverride={`${k.conflictsBySeverity.MODERATE} Mod`}
                  />
                  <SeverityBadge
                    severity="LOW"
                    labelOverride={`${k.conflictsBySeverity.LOW} Low`}
                  />
                </div>

                {/* Visual Diff vs Baseline */}
                {cmp && (
                  <div className="mt-4 rounded-[14px] border border-border-default bg-subtle/50 p-3.5 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-text-primary">
                      <Sparkles className="h-3.5 w-3.5 text-major-accent" />
                      Changes vs. Baseline
                    </div>
                    {cmp.switchedGroups.length === 0 &&
                    cmp.addedCourseIds.length === 0 &&
                    cmp.removedCourseIds.length === 0 ? (
                      <p className="mt-1 text-text-secondary">Identical selections to baseline.</p>
                    ) : (
                      <div className="mt-2 space-y-1.5">
                        {cmp.switchedGroups.map((sw, i) => (
                          <div
                            key={i}
                            className="rounded-tag border border-resolved/25 bg-resolved-bg/60 px-2.5 py-1.5 text-[11px] font-medium text-text-primary"
                          >
                            <strong>{coursesById.get(sw.courseId)?.code ?? sw.courseId}:</strong>{" "}
                            {groupsById.get(sw.fromTeachingGroupId)?.name ?? "Group A"}{" "}
                            <ArrowRight className="inline h-3 w-3" />{" "}
                            <span className="font-bold text-resolved">
                              {groupsById.get(sw.toTeachingGroupId)?.name ?? "Group B"}
                            </span>
                          </div>
                        ))}
                        {cmp.removedCourseIds.map((id) => (
                          <div
                            key={id}
                            className="rounded-tag bg-critical-bg px-2.5 py-1 text-[11px] font-semibold text-critical"
                          >
                            − Dropped {coursesById.get(id)?.title ?? id}
                          </div>
                        ))}
                        {cmp.addedCourseIds.map((id) => (
                          <div
                            key={id}
                            className="rounded-tag bg-major-bg px-2.5 py-1 text-[11px] font-semibold text-major-accent"
                          >
                            + Added {coursesById.get(id)?.title ?? id}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="mt-5 flex flex-col gap-2 border-t border-border-default pt-4">
                {isCurrentlyActive ? (
                  <div className="inline-flex w-full items-center justify-center gap-1.5 rounded-[12px] bg-resolved-bg py-2.5 text-xs font-bold text-resolved">
                    <CheckCircle2 className="h-4 w-4" />
                    Currently Active Scenario
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={activatingId === scenario.id}
                    onClick={() => void handleActivate(scenario.id)}
                    className="btn-primary w-full"
                  >
                    {activatingId === scenario.id ? "Activating…" : "Activate Scenario"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await switchScenario(scenario.id);
                    router.push("/timetable");
                  }}
                  className="btn-secondary w-full text-xs"
                >
                  Inspect in Timetable &amp; Conflicts
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Create Scenario Modal */}
      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
          onClick={() => setShowCreate(false)}
        >
          <div
            ref={createDialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-scenario-title"
            className="bento-card-xl w-full max-w-md p-6 focus:outline-none"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2
                id="create-scenario-title"
                className="font-display text-xl font-semibold text-text-primary"
              >
                Create New Scenario
              </h2>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
              >
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreateScenario} className="mt-4 space-y-4">
              <div>
                <label htmlFor="scenario-name-input" className="mb-1 block text-xs font-semibold">
                  Scenario Name
                </label>
                <input
                  id="scenario-name-input"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Scenario B · Move Python to Group 2"
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="scenario-desc-input" className="mb-1 block text-xs font-semibold">
                  Description (optional)
                </label>
                <input
                  id="scenario-desc-input"
                  value={newDesc}
                  onChange={(e) => setNewDesc(e.target.value)}
                  placeholder="Resolves Tuesday GIS Lab overlap"
                  className="input-field"
                />
              </div>
              <div>
                <label htmlFor="scenario-clone-select" className="mb-1 block text-xs font-semibold">
                  Clone Selections From
                </label>
                <select
                  id="scenario-clone-select"
                  value={cloneFromId}
                  onChange={(e) => setCloneFromId(e.target.value)}
                  className="input-field"
                >
                  {scenarios.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {sc.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={creating} className="btn-primary">
                  {creating ? "Creating…" : "Create Scenario"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiRow({
  label,
  value,
  delta,
  goodWhenNegative = false,
}: {
  label: string;
  value: string;
  delta?: string;
  goodWhenNegative?: boolean;
}) {
  const isNeg = delta?.startsWith("-");
  const isGood = goodWhenNegative ? isNeg : !isNeg;
  return (
    <div className="flex items-center justify-between rounded-[12px] border border-border-default bg-subtle/40 px-3.5 py-2">
      <span className="text-xs font-medium text-text-secondary">{label}</span>
      <span className="flex items-center gap-2">
        <span className="font-metric text-sm font-bold text-text-primary">{value}</span>
        {delta && (
          <span
            className={`font-metric rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
              isGood ? "bg-resolved-bg text-resolved" : "bg-warning-bg text-warning"
            }`}
          >
            {delta}
          </span>
        )}
      </span>
    </div>
  );
}
