import type {
  CompromiseOption,
  ConflictInstance,
  Course,
  EvidenceItem,
  TeachingGroup,
  TeachingSession,
} from "@uef-planner/domain";
import { isDemoSource, isVerifiedSource } from "@uef-planner/domain";
import { detectRawConflicts, type OverlapOptions } from "./overlap.js";

function isTrustedPolicy(sourceType: Course["recordingsSource"]): boolean {
  return isVerifiedSource(sourceType) || isDemoSource(sourceType);
}

export interface CompromiseInput {
  instances: readonly ConflictInstance[];
  courseA: Course;
  courseB: Course;
  groupA: TeachingGroup;
  groupB: TeachingGroup;
  allGroups: readonly TeachingGroup[];
  allSessions: readonly TeachingSession[];
  activeSessions: readonly TeachingSession[];
  overlapOptions?: OverlapOptions;
}

export interface CompromiseGenerationResult {
  hasConflictFreeAlternativeGroup: boolean;
  options: CompromiseOption[];
}

/**
 * Pure deterministic compromise & recommendation generator.
 * - Evaluates every alternative teaching group in the same componentSlot for both courses.
 * - Surfaces verified recording/remote options ONLY when explicitly verified (never fabricated).
 * - Never recommends automatically skipping an exam.
 * - Recommends contacting the course coordinator when no conflict-free swap exists.
 */
export function generateCompromises(input: CompromiseInput): CompromiseGenerationResult {
  const {
    instances,
    courseA,
    courseB,
    groupA,
    groupB,
    allGroups,
    allSessions,
    activeSessions,
    overlapOptions,
  } = input;

  const options: CompromiseOption[] = [];
  let hasConflictFreeAlternativeGroup = false;
  const isExamConflict = instances.some((i) => i.type === "exam_conflict");

  // 1. Evaluate alternative teaching groups for Course A and Course B
  const pairsToTest: Array<{ course: Course; currentGroup: TeachingGroup }> = [
    { course: courseA, currentGroup: groupA },
    { course: courseB, currentGroup: groupB },
  ];

  for (const { course, currentGroup } of pairsToTest) {
    const alternatives = allGroups.filter(
      (g) =>
        g.courseId === course.id &&
        g.componentSlot === currentGroup.componentSlot &&
        g.id !== currentGroup.id,
    );

    for (const altGroup of alternatives) {
      // Simulate replacing currentGroup's sessions with altGroup's sessions in activeSessions
      const altSessions = allSessions.filter(
        (s) => s.teachingGroupId === altGroup.id && !s.isCancelled,
      );
      const simulatedActive = [
        ...activeSessions.filter((s) => s.teachingGroupId !== currentGroup.id),
        ...altSessions,
      ];

      const simResult = detectRawConflicts(simulatedActive, overlapOptions);
      const conflictsInvolvingAlt = simResult.instances.filter(
        (inst) => inst.teachingGroupAId === altGroup.id || inst.teachingGroupBId === altGroup.id,
      );

      const resultingConflictsCount = conflictsInvolvingAlt.length;
      if (resultingConflictsCount === 0) {
        hasConflictFreeAlternativeGroup = true;
      }

      const score =
        resultingConflictsCount === 0 ? 100 : Math.max(40, 80 - resultingConflictsCount * 10);

      const evidence: EvidenceItem[] = [
        {
          fact: `Alternative group "${altGroup.name}" exists in component slot "${altGroup.componentSlot}" (${altSessions.length} sessions).`,
          verified: isTrustedPolicy(altGroup.sourceType),
          sourceType: altGroup.sourceType,
        },
        {
          fact: `Simulated against full active schedule: ${resultingConflictsCount} remaining conflict(s) for this group.`,
          verified: true,
          sourceType: "uef_verified",
        },
      ];

      options.push({
        id: `swap:${course.id}:${currentGroup.id}->${altGroup.id}`,
        actionType: "switch_teaching_group",
        title: `Switch ${course.code} from ${currentGroup.name} to ${altGroup.name}`,
        targetCourseId: course.id,
        fromTeachingGroupId: currentGroup.id,
        toTeachingGroupId: altGroup.id,
        resultingConflictsCount,
        missedSessionsCount: 0,
        score,
        reasoning:
          resultingConflictsCount === 0
            ? `Switching to "${altGroup.name}" eliminates all ${instances.length} conflicting session(s) with 0 missed sessions and introduces no new conflicts.`
            : `Switching to "${altGroup.name}" changes the schedule but still leaves ${resultingConflictsCount} conflict(s).`,
        benefits:
          resultingConflictsCount === 0
            ? ["Zero missed sessions", "Resolves conflict completely", "Preserves all ECTS credits"]
            : ["Preserves all ECTS credits", "May reduce overlap severity"],
        disadvantages:
          resultingConflictsCount === 0
            ? ["Requires updating teaching group registration in Peppi if already enrolled"]
            : [`Leaves ${resultingConflictsCount} remaining conflict(s)`],
        academicConsequences: "No credit loss; same course completion requirements.",
        evidenceBasis: evidence,
      });
    }
  }

  // 2. Verified recording / remote options (NEVER for exams, NEVER fabricated when unknown!)
  if (!isExamConflict) {
    for (const course of [courseA, courseB]) {
      if (course.recordingsAvailable === "yes" && isTrustedPolicy(course.recordingsSource)) {
        options.push({
          id: `recording:${course.id}`,
          actionType: "use_verified_recording",
          title: `Watch recorded sessions for ${course.code} (${course.title})`,
          targetCourseId: course.id,
          resultingConflictsCount: 0,
          missedSessionsCount: instances.length,
          score: 75,
          reasoning: `${course.code} has verified lecture/session recordings available, allowing asynchronous catch-up while attending the conflicting session live.`,
          benefits: ["Attend the other course live", "Keep both courses and full ECTS"],
          disadvantages: [
            `Misses ${instances.length} live session(s) of ${course.code}`,
            "No live Q&A during recorded viewing",
          ],
          academicConsequences:
            course.attendancePolicy === "compulsory"
              ? "Warning: attendance policy is compulsory — verify with coordinator whether recording counts."
              : "Low academic risk when recordings are reviewed promptly.",
          evidenceBasis: [
            {
              fact: `${course.code} recordings available: yes`,
              verified: true,
              sourceType: course.recordingsSource,
            },
          ],
        });
      }

      if (course.remoteAvailable === "yes" && isTrustedPolicy(course.remoteSource)) {
        options.push({
          id: `remote:${course.id}`,
          actionType: "use_verified_remote",
          title: `Attend ${course.code} remotely to eliminate travel gap`,
          targetCourseId: course.id,
          resultingConflictsCount: 0,
          missedSessionsCount: 0,
          score: 70,
          reasoning: `${course.code} has verified remote attendance available, removing campus/building travel constraints.`,
          benefits: ["No physical travel required", "Keep both courses"],
          disadvantages: ["Requires reliable remote workspace on/near campus"],
          academicConsequences: "No credit loss if remote participation meets course rules.",
          evidenceBasis: [
            {
              fact: `${course.code} remote participation available: yes`,
              verified: true,
              sourceType: course.remoteSource,
            },
          ],
        });
      }
    }
  }

  // 3. Prioritise Major over Minor (NEVER suggest skipping an exam automatically!)
  if (!isExamConflict && courseA.role !== courseB.role) {
    const majorCourse =
      courseA.role === "major" ? courseA : courseB.role === "major" ? courseB : null;
    const otherCourse = majorCourse ? (majorCourse.id === courseA.id ? courseB : courseA) : null;
    if (majorCourse && otherCourse) {
      options.push({
        id: `prioritise:${majorCourse.id}`,
        actionType: "prioritise_course",
        title: `Prioritise Major course ${majorCourse.code} over ${otherCourse.code}`,
        targetCourseId: majorCourse.id,
        resultingConflictsCount: 0,
        missedSessionsCount: instances.length,
        score: 45,
        reasoning: `${majorCourse.code} is tagged as Major while ${otherCourse.code} is ${otherCourse.role}. Attending ${majorCourse.code} results in missing ${instances.length} session(s) of ${otherCourse.code}.`,
        benefits: ["Protects core Major degree progression"],
        disadvantages: [`Misses ${instances.length} session(s) of ${otherCourse.code}`],
        academicConsequences:
          otherCourse.attendancePolicy === "compulsory"
            ? `${otherCourse.code} has compulsory attendance — missing sessions may prevent completion.`
            : `Verify attendance requirements for ${otherCourse.code} before skipping.`,
        evidenceBasis: [
          {
            fact: `${majorCourse.code} role: ${majorCourse.role}; ${otherCourse.code} role: ${otherCourse.role}`,
            verified: true,
            sourceType: majorCourse.sourceType,
          },
        ],
      });
    }
  }

  // 4. Coordinator contact (mandatory for exam conflicts or when no conflict-free alternative exists)
  if (isExamConflict || !hasConflictFreeAlternativeGroup) {
    const contactDetails = [courseA, courseB]
      .filter((c) => c.coordinatorName || c.coordinatorEmail)
      .map(
        (c) =>
          `${c.code}: ${c.coordinatorName ?? "Coordinator"}${c.coordinatorEmail ? ` (${c.coordinatorEmail})` : ""}`,
      );

    options.push({
      id: `coordinator:${courseA.id}:${courseB.id}`,
      actionType: "contact_coordinator",
      title: isExamConflict
        ? `Contact course coordinator(s) for alternative exam arrangement`
        : `Contact course coordinator(s) to request accommodation`,
      targetCourseId: courseA.id,
      resultingConflictsCount: instances.length,
      missedSessionsCount: 0,
      score: isExamConflict ? 90 : 50,
      reasoning: isExamConflict
        ? "An exam overlaps with another scheduled session. Exams must never be skipped automatically — request an alternative exam date or EXAM room booking from the coordinator."
        : "No conflict-free alternative teaching group is currently listed. Contacting the coordinator can clarify attendance flexibility or substitute assignments.",
      benefits: ["Preserves official academic standing", "Avoids unverified assumptions"],
      disadvantages: ["Requires manual approval and response time from course staff"],
      academicConsequences: isExamConflict
        ? "Prevents failing a mandatory exam assessment."
        : "Clarifies whether partial attendance or substitute work is permitted.",
      evidenceBasis: [
        {
          fact:
            contactDetails.length > 0
              ? `Known coordinator contact(s): ${contactDetails.join("; ")}`
              : "No coordinator email recorded yet; check Peppi Study Guide or Moodle.",
          verified: contactDetails.length > 0,
          sourceType: contactDetails.length > 0 ? courseA.sourceType : "unverified_assumption",
        },
      ],
    });
  }

  // Deterministic sort: highest score first, then fewest conflicts, then fewest missed sessions, then id
  options.sort(
    (a, b) =>
      b.score - a.score ||
      a.resultingConflictsCount - b.resultingConflictsCount ||
      a.missedSessionsCount - b.missedSessionsCount ||
      a.id.localeCompare(b.id),
  );

  return {
    hasConflictFreeAlternativeGroup,
    options,
  };
}
