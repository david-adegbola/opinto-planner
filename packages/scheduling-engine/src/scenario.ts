import type {
  ConflictGroup,
  ConflictInstance,
  ConflictSeverity,
  Course,
  DataQualityWarning,
  MultiWayCollision,
  PeriodDefinition,
  Scenario,
  TeachingGroup,
  TeachingSession,
} from "@uef-planner/domain";
import { SEVERITY_RANK } from "@uef-planner/domain";
import { generateCompromises } from "./compromise.js";
import { detectRawConflicts, type OverlapOptions } from "./overlap.js";
import { classifyConflictGroupSeverity } from "./severity.js";
import { analyzeWorkload, type WorkloadSummary } from "./workload.js";

export interface ScheduleEvaluationInput {
  scenario: Scenario;
  courses: readonly Course[];
  teachingGroups: readonly TeachingGroup[];
  sessions: readonly TeachingSession[];
  periods?: readonly PeriodDefinition[];
  targetEcts?: number;
  overlapOptions?: OverlapOptions;
}

export interface ScenarioKpis {
  scenarioId: string;
  scenarioName: string;
  totalEcts: number;
  selectedCoursesCount: number;
  activeSessionsCount: number;
  totalConflictsCount: number;
  conflictsBySeverity: Record<ConflictSeverity, number>;
  peakWeeklyHours: number;
  averageWeeklyHours: number;
  freeWeekdaysCount: number;
}

export interface ScheduleEvaluationResult {
  scenarioId: string;
  activeSessions: TeachingSession[];
  selectedCourses: Course[];
  conflictGroups: ConflictGroup[];
  multiWayCollisions: MultiWayCollision[];
  dataQualityWarnings: DataQualityWarning[];
  workload: WorkloadSummary;
  kpis: ScenarioKpis;
}

export interface GroupSwitchDiff {
  courseId: string;
  componentSlot: string;
  fromTeachingGroupId: string;
  toTeachingGroupId: string;
}

export interface ScenarioComparison {
  baseline: ScenarioKpis;
  candidate: ScenarioKpis;
  ectsDelta: number;
  totalConflictDelta: number;
  conflictDeltaBySeverity: Record<ConflictSeverity, number>;
  peakWeeklyHoursDelta: number;
  freeWeekdaysDelta: number;
  addedCourseIds: string[];
  removedCourseIds: string[];
  switchedGroups: GroupSwitchDiff[];
}

export function evaluateScenario(input: ScheduleEvaluationInput): ScheduleEvaluationResult {
  const { scenario, courses, teachingGroups, sessions, periods, targetEcts, overlapOptions } =
    input;

  const coursesById = new Map(courses.map((c) => [c.id, c]));
  const groupsById = new Map(teachingGroups.map((g) => [g.id, g]));
  const sessionsById = new Map(sessions.map((s) => [s.id, s]));

  const includedSelections = scenario.selections.filter((s) => s.isIncluded);
  const selectedGroupIds = new Set(includedSelections.map((s) => s.teachingGroupId));
  const selectedCourseIds = new Set(includedSelections.map((s) => s.courseId));

  const selectedCourses = Array.from(selectedCourseIds)
    .map((id) => coursesById.get(id))
    .filter((c): c is Course => c !== undefined);

  const activeSessions = sessions.filter(
    (s) => !s.isCancelled && selectedGroupIds.has(s.teachingGroupId),
  );

  // Detect incomplete timetable / policy metadata without fabricating assumptions
  const dataQualityWarnings: DataQualityWarning[] = [];
  for (const course of selectedCourses) {
    const courseSessions = activeSessions.filter((s) => s.courseId === course.id);
    if (courseSessions.length === 0) {
      dataQualityWarnings.push({
        code: "COURSE_NO_SESSIONS",
        courseId: course.id,
        message: `${course.code} (${course.title}) has 0 scheduled sessions in the selected groups.`,
      });
    }
    if (course.attendancePolicy === "unknown") {
      dataQualityWarnings.push({
        code: "UNKNOWN_ATTENDANCE_POLICY",
        courseId: course.id,
        message: `${course.code} has an unverified/unknown attendance policy.`,
      });
    }
    if (course.recordingsAvailable === "unknown") {
      dataQualityWarnings.push({
        code: "UNKNOWN_RECORDINGS_POLICY",
        courseId: course.id,
        message: `${course.code} has unknown lecture recording availability.`,
      });
    }
    if (course.remoteAvailable === "unknown") {
      dataQualityWarnings.push({
        code: "UNKNOWN_REMOTE_POLICY",
        courseId: course.id,
        message: `${course.code} has unknown remote attendance availability.`,
      });
    }
  }

  // Raw overlap, multi-way & travel-time detection
  const raw = detectRawConflicts(activeSessions, overlapOptions);

  const multiWaySessionIds = new Set<string>();
  for (const m of raw.multiWayCollisions) {
    for (const sid of m.sessionIds) {
      multiWaySessionIds.add(sid);
    }
  }

  // Group recurring instances by (type, teachingGroupAId, teachingGroupBId)
  const grouped = new Map<string, ConflictInstance[]>();
  for (const inst of raw.instances) {
    const key = `${inst.type}:${inst.teachingGroupAId}:${inst.teachingGroupBId}`;
    const list = grouped.get(key) ?? [];
    list.push(inst);
    grouped.set(key, list);
  }

  const conflictGroups: ConflictGroup[] = [];
  for (const [key, instances] of grouped) {
    const first = instances[0]!;
    const courseA = coursesById.get(first.courseAId);
    const courseB = coursesById.get(first.courseBId);
    const groupA = groupsById.get(first.teachingGroupAId);
    const groupB = groupsById.get(first.teachingGroupBId);
    if (!courseA || !courseB || !groupA || !groupB) {
      continue;
    }

    const compromiseRes = generateCompromises({
      instances,
      courseA,
      courseB,
      groupA,
      groupB,
      allGroups: teachingGroups,
      allSessions: sessions,
      activeSessions,
      overlapOptions,
    });

    const isPartOfMultiWay = instances.some(
      (i) => multiWaySessionIds.has(i.sessionAId) || multiWaySessionIds.has(i.sessionBId),
    );

    const classification = classifyConflictGroupSeverity({
      instances,
      courseA,
      courseB,
      sessionsById,
      hasConflictFreeAlternativeGroup: compromiseRes.hasConflictFreeAlternativeGroup,
      isPartOfMultiWayCollision: isPartOfMultiWay,
    });

    const stampedInstances = instances.map((inst) => ({
      ...inst,
      severity: classification.severity,
      reasonCodes: classification.reasonCodes,
    }));

    const affectedWeeksCount = new Set(instances.map((i) => i.helsinkiIsoWeek)).size;
    const totalOverlapMinutes = instances.reduce((acc, i) => acc + i.overlapMinutes, 0);

    conflictGroups.push({
      id: `group:${key}`,
      type: first.type,
      severity: classification.severity,
      reasonCodes: classification.reasonCodes,
      courseAId: first.courseAId,
      courseBId: first.courseBId,
      teachingGroupAId: first.teachingGroupAId,
      teachingGroupBId: first.teachingGroupBId,
      occurrencesCount: instances.length,
      affectedWeeksCount,
      totalOverlapMinutes,
      hasAlternativeGroup: compromiseRes.hasConflictFreeAlternativeGroup,
      instances: stampedInstances,
      evidenceBasis: classification.evidenceBasis,
      compromises: compromiseRes.options,
    });
  }

  // Deterministic sort: highest severity first, then most occurrences, then id
  conflictGroups.sort(
    (a, b) =>
      SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity] ||
      b.occurrencesCount - a.occurrencesCount ||
      a.id.localeCompare(b.id),
  );

  const conflictsBySeverity: Record<ConflictSeverity, number> = {
    CRITICAL: 0,
    HIGH: 0,
    MODERATE: 0,
    LOW: 0,
  };
  for (const cg of conflictGroups) {
    conflictsBySeverity[cg.severity] += 1;
  }

  const workload = analyzeWorkload({
    selectedCourses,
    activeSessions,
    periods,
    targetEcts,
  });

  const kpis: ScenarioKpis = {
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    totalEcts: workload.totalEcts,
    selectedCoursesCount: selectedCourses.length,
    activeSessionsCount: activeSessions.length,
    totalConflictsCount: conflictGroups.length,
    conflictsBySeverity,
    peakWeeklyHours: workload.peakWeeklyHours,
    averageWeeklyHours: workload.averageWeeklyHours,
    freeWeekdaysCount: workload.freeWeekdaysCount,
  };

  return {
    scenarioId: scenario.id,
    activeSessions,
    selectedCourses,
    conflictGroups,
    multiWayCollisions: raw.multiWayCollisions,
    dataQualityWarnings,
    workload,
    kpis,
  };
}

export function compareScenarios(
  baselineInput: ScheduleEvaluationInput,
  candidateInput: ScheduleEvaluationInput,
): ScenarioComparison {
  const baseEval = evaluateScenario(baselineInput);
  const candEval = evaluateScenario(candidateInput);

  const baseCourses = new Set(baseEval.selectedCourses.map((c) => c.id));
  const candCourses = new Set(candEval.selectedCourses.map((c) => c.id));

  const addedCourseIds = Array.from(candCourses)
    .filter((id) => !baseCourses.has(id))
    .sort();
  const removedCourseIds = Array.from(baseCourses)
    .filter((id) => !candCourses.has(id))
    .sort();

  const groupsById = new Map(
    [...baselineInput.teachingGroups, ...candidateInput.teachingGroups].map((g) => [g.id, g]),
  );

  // Detect teaching-group swaps within the same (courseId, componentSlot)
  const baseSlotMap = new Map<string, string>();
  for (const sel of baselineInput.scenario.selections) {
    if (!sel.isIncluded) continue;
    const g = groupsById.get(sel.teachingGroupId);
    if (g) {
      baseSlotMap.set(`${sel.courseId}:${g.componentSlot}`, sel.teachingGroupId);
    }
  }

  const switchedGroups: GroupSwitchDiff[] = [];
  for (const sel of candidateInput.scenario.selections) {
    if (!sel.isIncluded) continue;
    const g = groupsById.get(sel.teachingGroupId);
    if (!g) continue;
    const key = `${sel.courseId}:${g.componentSlot}`;
    const prevGroupId = baseSlotMap.get(key);
    if (prevGroupId && prevGroupId !== sel.teachingGroupId) {
      switchedGroups.push({
        courseId: sel.courseId,
        componentSlot: g.componentSlot,
        fromTeachingGroupId: prevGroupId,
        toTeachingGroupId: sel.teachingGroupId,
      });
    }
  }

  const severities: ConflictSeverity[] = ["CRITICAL", "HIGH", "MODERATE", "LOW"];
  const conflictDeltaBySeverity = {} as Record<ConflictSeverity, number>;
  for (const sev of severities) {
    conflictDeltaBySeverity[sev] =
      candEval.kpis.conflictsBySeverity[sev] - baseEval.kpis.conflictsBySeverity[sev];
  }

  return {
    baseline: baseEval.kpis,
    candidate: candEval.kpis,
    ectsDelta: Math.round((candEval.kpis.totalEcts - baseEval.kpis.totalEcts) * 10) / 10,
    totalConflictDelta: candEval.kpis.totalConflictsCount - baseEval.kpis.totalConflictsCount,
    conflictDeltaBySeverity,
    peakWeeklyHoursDelta:
      Math.round((candEval.kpis.peakWeeklyHours - baseEval.kpis.peakWeeklyHours) * 100) / 100,
    freeWeekdaysDelta: candEval.kpis.freeWeekdaysCount - baseEval.kpis.freeWeekdaysCount,
    addedCourseIds,
    removedCourseIds,
    switchedGroups,
  };
}
