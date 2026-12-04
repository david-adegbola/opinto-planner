import { describe, expect, it } from "vitest";
import type {
  Course,
  PeriodDefinition,
  Scenario,
  TeachingGroup,
  TeachingSession,
} from "@uef-planner/domain";
import {
  compareScenarios,
  diffTimetableChange,
  evaluateScenario,
  toHelsinkiDate,
  toHelsinkiIsoWeek,
} from "../index.js";

const AUTUMN_PERIODS: PeriodDefinition[] = [
  { id: "P1", label: "Period 1", startDate: "2026-09-07", endDate: "2026-10-23" },
  { id: "P2", label: "Period 2", startDate: "2026-10-26", endDate: "2026-12-18" },
];

function makeCourse(overrides: Partial<Course> & Pick<Course, "id" | "code" | "title">): Course {
  return {
    ects: 5,
    role: "major",
    campus: "joensuu",
    periodTags: ["P1"],
    attendancePolicy: "unknown",
    attendancePolicySource: "unverified_assumption",
    recordingsAvailable: "unknown",
    recordingsSource: "unverified_assumption",
    remoteAvailable: "unknown",
    remoteSource: "unverified_assumption",
    sourceType: "uef_verified",
    isDemo: false,
    ...overrides,
  };
}

function makeGroup(
  overrides: Partial<TeachingGroup> & Pick<TeachingGroup, "id" | "courseId" | "name">,
): TeachingGroup {
  return {
    activityType: "lecture",
    isRequiredComponent: true,
    componentSlot: "lecture",
    sourceType: "uef_verified",
    ...overrides,
  };
}

function makeSession(
  overrides: Partial<TeachingSession> &
    Pick<TeachingSession, "id" | "courseId" | "teachingGroupId" | "startAt" | "endAt">,
): TeachingSession {
  return {
    title: "Session",
    activityType: "lecture",
    campus: "joensuu",
    building: "Borealis",
    room: "BOR101",
    isOnline: false,
    isCancelled: false,
    sourceType: "uef_verified",
    ...overrides,
  };
}

describe("@uef-planner/scheduling-engine — Mandatory 8 UEF Scenarios", () => {
  it("Scenario 1: Major + Minor combination (SuFoBe + Data Science) without false positives", () => {
    const sufobe = makeCourse({
      id: "c-sufobe",
      code: "3513142",
      title: "Introduction to Sustainable Forest Bioeconomy",
      ects: 5,
      role: "major",
      periodTags: ["P1"],
    });
    const forestEco = makeCourse({
      id: "c-eco",
      code: "3513210",
      title: "Forest Ecology",
      ects: 5,
      role: "major",
      periodTags: ["P1", "P2"],
    });
    const dsPython = makeCourse({
      id: "c-ds",
      code: "3621310",
      title: "Introduction to Data Science & Python",
      ects: 5,
      role: "minor",
      periodTags: ["P1"],
    });

    const groups = [
      makeGroup({ id: "g-sufobe", courseId: sufobe.id, name: "Lectures" }),
      makeGroup({ id: "g-eco", courseId: forestEco.id, name: "Lectures" }),
      makeGroup({ id: "g-ds", courseId: dsPython.id, name: "Lectures" }),
    ];

    const sessions = [
      makeSession({
        id: "s1",
        courseId: sufobe.id,
        teachingGroupId: "g-sufobe",
        startAt: "2026-09-07T07:15:00Z", // 10:15 EEST Mon
        endAt: "2026-09-07T09:00:00Z", // 12:00 EEST Mon
        building: "Borealis",
      }),
      makeSession({
        id: "s2",
        courseId: dsPython.id,
        teachingGroupId: "g-ds",
        startAt: "2026-09-07T10:15:00Z", // 13:15 EEST Mon (75 min gap — safe)
        endAt: "2026-09-07T12:00:00Z",
        building: "Carelia",
      }),
      makeSession({
        id: "s3",
        courseId: forestEco.id,
        teachingGroupId: "g-eco",
        startAt: "2026-09-08T07:15:00Z", // Tue
        endAt: "2026-09-08T09:00:00Z",
        building: "Borealis",
      }),
    ];

    const scenario: Scenario = {
      id: "sc-1",
      name: "SuFoBe + DS Clean",
      isActive: true,
      isBaseline: true,
      selections: groups.map((g) => ({
        courseId: g.courseId,
        teachingGroupId: g.id,
        isIncluded: true,
      })),
    };

    const result = evaluateScenario({
      scenario,
      courses: [sufobe, forestEco, dsPython],
      teachingGroups: groups,
      sessions,
      periods: AUTUMN_PERIODS,
      targetEcts: 30,
    });

    expect(result.conflictGroups).toHaveLength(0);
    expect(result.workload.totalEcts).toBe(15);
    expect(result.workload.ectsByRole.major).toBe(10);
    expect(result.workload.ectsByRole.minor).toBe(5);
    const p1 = result.workload.periods.find((p) => p.periodId === "P1");
    const p2 = result.workload.periods.find((p) => p.periodId === "P2");
    expect(p1?.ects).toBe(12.5); // 5 + 2.5 + 5
    expect(p2?.ects).toBe(2.5); // 2.5 from P1+P2 course
    expect(result.kpis.freeWeekdaysCount).toBe(3); // Wed, Thu, Fri free
  });

  it("Scenario 2: Complete overlap (identical window across multiple weeks) -> HIGH/CRITICAL", () => {
    const cA = makeCourse({
      id: "cA",
      code: "3513245",
      title: "GIS Lab",
      attendancePolicy: "compulsory",
      attendancePolicySource: "uef_verified",
    });
    const cB = makeCourse({
      id: "cB",
      code: "3621310",
      title: "Data Science Workshop",
      role: "minor",
      attendancePolicy: "compulsory",
      attendancePolicySource: "uef_verified",
    });

    const groups = [
      makeGroup({
        id: "gA",
        courseId: "cA",
        name: "GIS Lab A",
        activityType: "lab",
        componentSlot: "lab",
      }),
      makeGroup({
        id: "gB",
        courseId: "cB",
        name: "DS Workshop",
        activityType: "workshop",
        componentSlot: "workshop",
      }),
    ];

    const sessions = [
      makeSession({
        id: "sA1",
        courseId: "cA",
        teachingGroupId: "gA",
        activityType: "lab",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      makeSession({
        id: "sB1",
        courseId: "cB",
        teachingGroupId: "gB",
        activityType: "workshop",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      makeSession({
        id: "sA2",
        courseId: "cA",
        teachingGroupId: "gA",
        activityType: "lab",
        startAt: "2026-09-16T09:15:00Z",
        endAt: "2026-09-16T11:00:00Z",
      }),
      makeSession({
        id: "sB2",
        courseId: "cB",
        teachingGroupId: "gB",
        activityType: "workshop",
        startAt: "2026-09-16T09:15:00Z",
        endAt: "2026-09-16T11:00:00Z",
      }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-2",
        name: "Complete Overlap",
        isActive: true,
        isBaseline: true,
        selections: [
          { courseId: "cA", teachingGroupId: "gA", isIncluded: true },
          { courseId: "cB", teachingGroupId: "gB", isIncluded: true },
        ],
      },
      courses: [cA, cB],
      teachingGroups: groups,
      sessions,
    });

    expect(result.conflictGroups).toHaveLength(1);
    const cg = result.conflictGroups[0]!;
    expect(cg.type).toBe("complete_overlap");
    expect(cg.severity).toBe("CRITICAL"); // both verified compulsory, no alt group
    expect(cg.occurrencesCount).toBe(2);
    expect(cg.affectedWeeksCount).toBe(2);
    expect(cg.totalOverlapMinutes).toBe(210); // 105 min * 2
    expect(cg.reasonCodes).toContain("BOTH_VERIFIED_COMPULSORY_NO_ALT");
  });

  it("Scenario 3: Partial overlap (30-min boundary -> MODERATE; 15-min edge -> LOW)", () => {
    const cA = makeCourse({ id: "cA", code: "3513142", title: "SuFoBe Intro" });
    const cB = makeCourse({ id: "cB", code: "3621310", title: "DS Python", role: "minor" });
    const cC = makeCourse({ id: "cC", code: "3621420", title: "DS Stats", role: "minor" });

    const groups = [
      makeGroup({ id: "gA", courseId: "cA", name: "Lectures" }),
      makeGroup({ id: "gB", courseId: "cB", name: "Lectures" }),
      makeGroup({ id: "gC", courseId: "cC", name: "Lectures" }),
    ];

    const sessions = [
      // 30-min partial overlap: 08:00-10:00 vs 09:30-11:00
      makeSession({
        id: "sA",
        courseId: "cA",
        teachingGroupId: "gA",
        startAt: "2026-09-07T08:00:00Z",
        endAt: "2026-09-07T10:00:00Z",
      }),
      makeSession({
        id: "sB",
        courseId: "cB",
        teachingGroupId: "gB",
        startAt: "2026-09-07T09:30:00Z",
        endAt: "2026-09-07T11:00:00Z",
      }),
      // 15-min edge overlap: 10:45-12:00 with sB
      makeSession({
        id: "sC",
        courseId: "cC",
        teachingGroupId: "gC",
        startAt: "2026-09-07T10:45:00Z",
        endAt: "2026-09-07T12:00:00Z",
      }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-3",
        name: "Partial Overlaps",
        isActive: true,
        isBaseline: true,
        selections: groups.map((g) => ({
          courseId: g.courseId,
          teachingGroupId: g.id,
          isIncluded: true,
        })),
      },
      courses: [cA, cB, cC],
      teachingGroups: groups,
      sessions,
    });

    const thirtyMin = result.conflictGroups.find(
      (c) => c.courseAId === "cA" && c.courseBId === "cB",
    );
    const fifteenMin = result.conflictGroups.find(
      (c) => c.courseAId === "cB" && c.courseBId === "cC",
    );

    expect(thirtyMin?.type).toBe("partial_overlap");
    expect(thirtyMin?.totalOverlapMinutes).toBe(30);
    expect(thirtyMin?.severity).toBe("MODERATE");
    expect(thirtyMin?.instances[0]?.overlapStartAt).toBe("2026-09-07T09:30:00.000Z");
    expect(thirtyMin?.instances[0]?.overlapEndAt).toBe("2026-09-07T10:00:00.000Z");

    expect(fifteenMin?.type).toBe("partial_overlap");
    expect(fifteenMin?.totalOverlapMinutes).toBe(15);
    expect(fifteenMin?.severity).toBe("LOW");
    expect(fifteenMin?.reasonCodes).toContain("MINOR_EDGE_OVERLAP");
  });

  it("Scenario 4: Multiple teaching groups (Python Exercise Groups 1, 2, 3) recommends conflict-free Group 2", () => {
    const gis = makeCourse({
      id: "c-gis",
      code: "3513245",
      title: "GIS & Remote Sensing",
      role: "major",
    });
    const python = makeCourse({
      id: "c-py",
      code: "3621310",
      title: "Data Science & Python",
      role: "minor",
    });

    const groups = [
      makeGroup({
        id: "g-gis-a",
        courseId: "c-gis",
        name: "GIS Lab A",
        activityType: "lab",
        componentSlot: "lab",
      }),
      makeGroup({
        id: "g-py-1",
        courseId: "c-py",
        name: "Python Exercise Group 1",
        activityType: "workshop",
        componentSlot: "exercise",
      }),
      makeGroup({
        id: "g-py-2",
        courseId: "c-py",
        name: "Python Exercise Group 2",
        activityType: "workshop",
        componentSlot: "exercise",
      }),
      makeGroup({
        id: "g-py-3",
        courseId: "c-py",
        name: "Python Exercise Group 3",
        activityType: "workshop",
        componentSlot: "exercise",
      }),
    ];

    const sessions = [
      // GIS Lab A: Wed 09:15-11:00 UTC
      makeSession({
        id: "s-gis",
        courseId: "c-gis",
        teachingGroupId: "g-gis-a",
        activityType: "lab",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      // Python Group 1: identical Wed 09:15-11:00 UTC (selected -> conflicts)
      makeSession({
        id: "s-py-1",
        courseId: "c-py",
        teachingGroupId: "g-py-1",
        activityType: "workshop",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      // Python Group 2: Thu 11:15-13:00 UTC (CONFLICT-FREE!)
      makeSession({
        id: "s-py-2",
        courseId: "c-py",
        teachingGroupId: "g-py-2",
        activityType: "workshop",
        startAt: "2026-09-10T11:15:00Z",
        endAt: "2026-09-10T13:00:00Z",
      }),
      // Python Group 3: Wed 10:30-12:00 UTC (still partially conflicts!)
      makeSession({
        id: "s-py-3",
        courseId: "c-py",
        teachingGroupId: "g-py-3",
        activityType: "workshop",
        startAt: "2026-09-09T10:30:00Z",
        endAt: "2026-09-09T12:00:00Z",
      }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-4",
        name: "Multiple Teaching Groups",
        isActive: true,
        isBaseline: true,
        selections: [
          { courseId: "c-gis", teachingGroupId: "g-gis-a", isIncluded: true },
          { courseId: "c-py", teachingGroupId: "g-py-1", isIncluded: true },
        ],
      },
      courses: [gis, python],
      teachingGroups: groups,
      sessions,
    });

    expect(result.conflictGroups).toHaveLength(1);
    const cg = result.conflictGroups[0]!;
    expect(cg.hasAlternativeGroup).toBe(true);
    const bestOption = cg.compromises[0]!;
    expect(bestOption.actionType).toBe("switch_teaching_group");
    expect(bestOption.toTeachingGroupId).toBe("g-py-2");
    expect(bestOption.resultingConflictsCount).toBe(0);
    expect(bestOption.missedSessionsCount).toBe(0);
  });

  it("Scenario 5: Exam conflicting with a lecture -> CRITICAL, never suggests skipping exam", () => {
    const cExam = makeCourse({
      id: "c-exam",
      code: "3513142",
      title: "Forest Bioeconomy",
      coordinatorName: "Prof. Mikko Laine",
      coordinatorEmail: "mikko.laine@uef.example",
      recordingsAvailable: "yes",
      recordingsSource: "uef_verified",
    });
    const cLec = makeCourse({
      id: "c-lec",
      code: "3621310",
      title: "Data Science",
      role: "minor",
    });

    const groups = [
      makeGroup({
        id: "g-exam",
        courseId: "c-exam",
        name: "Final Exam",
        activityType: "exam",
        componentSlot: "exam",
      }),
      makeGroup({
        id: "g-lec",
        courseId: "c-lec",
        name: "Lectures",
        activityType: "lecture",
        componentSlot: "lecture",
      }),
    ];

    // Even a tiny 10-minute overlap with an exam MUST be CRITICAL
    const sessions = [
      makeSession({
        id: "s-exam",
        courseId: "c-exam",
        teachingGroupId: "g-exam",
        activityType: "exam",
        startAt: "2026-10-20T09:00:00Z",
        endAt: "2026-10-20T12:00:00Z",
      }),
      makeSession({
        id: "s-lec",
        courseId: "c-lec",
        teachingGroupId: "g-lec",
        activityType: "lecture",
        startAt: "2026-10-20T11:50:00Z",
        endAt: "2026-10-20T13:30:00Z",
      }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-5",
        name: "Exam Conflict",
        isActive: true,
        isBaseline: true,
        selections: [
          { courseId: "c-exam", teachingGroupId: "g-exam", isIncluded: true },
          { courseId: "c-lec", teachingGroupId: "g-lec", isIncluded: true },
        ],
      },
      courses: [cExam, cLec],
      teachingGroups: groups,
      sessions,
    });

    expect(result.conflictGroups).toHaveLength(1);
    const cg = result.conflictGroups[0]!;
    expect(cg.type).toBe("exam_conflict");
    expect(cg.severity).toBe("CRITICAL");
    expect(cg.reasonCodes).toContain("EXAM_OVERLAP");
    // Must NEVER suggest skipping exam via prioritise_course or use_verified_recording
    expect(cg.compromises.some((o) => o.actionType === "prioritise_course")).toBe(false);
    expect(cg.compromises.some((o) => o.actionType === "contact_coordinator")).toBe(true);
  });

  it("Scenario 6: Timetable change creating a new conflict emits session_rescheduled + new_conflict", () => {
    const cA = makeCourse({ id: "cA", code: "3513142", title: "SuFoBe" });
    const cB = makeCourse({ id: "cB", code: "3621310", title: "Data Science", role: "minor" });
    const groups = [
      makeGroup({ id: "gA", courseId: "cA", name: "Lectures" }),
      makeGroup({ id: "gB", courseId: "cB", name: "Lectures" }),
    ];
    const scenario: Scenario = {
      id: "sc-6",
      name: "Live Feed Scenario",
      isActive: true,
      isBaseline: true,
      selections: [
        { courseId: "cA", teachingGroupId: "gA", isIncluded: true },
        { courseId: "cB", teachingGroupId: "gB", isIncluded: true },
      ],
    };

    const beforeSessions = [
      makeSession({
        id: "sA",
        courseId: "cA",
        teachingGroupId: "gA",
        startAt: "2026-09-08T07:15:00Z",
        endAt: "2026-09-08T09:00:00Z",
      }),
      makeSession({
        id: "sB",
        courseId: "cB",
        teachingGroupId: "gB",
        startAt: "2026-09-08T11:15:00Z", // originally afternoon, no conflict
        endAt: "2026-09-08T13:00:00Z",
      }),
    ];

    const afterSessions = [
      beforeSessions[0]!,
      makeSession({
        id: "sB",
        courseId: "cB",
        teachingGroupId: "gB",
        startAt: "2026-09-08T07:15:00Z", // rescheduled right onto sA!
        endAt: "2026-09-08T09:00:00Z",
      }),
    ];

    const diff = diffTimetableChange(
      { scenario, courses: [cA, cB], teachingGroups: groups, sessions: beforeSessions },
      { scenario, courses: [cA, cB], teachingGroups: groups, sessions: afterSessions },
    );

    expect(diff.rescheduledSessionIds).toEqual(["sB"]);
    expect(diff.newlyIntroducedConflicts).toHaveLength(1);
    expect(diff.notifications.some((n) => n.type === "session_rescheduled")).toBe(true);
    expect(diff.notifications.some((n) => n.type === "new_conflict")).toBe(true);
  });

  it("Scenario 7: Incomplete timetable information flags warnings without fabricating assumptions", () => {
    const emptyCourse = makeCourse({
      id: "c-empty",
      code: "3513315",
      title: "Forest Economics (TBA)",
      attendancePolicy: "unknown",
      recordingsAvailable: "unknown",
      remoteAvailable: "unknown",
    });
    const otherCourse = makeCourse({
      id: "c-other",
      code: "3621420",
      title: "Stats",
      role: "minor",
      attendancePolicy: "unknown",
      recordingsAvailable: "unknown",
      remoteAvailable: "unknown",
    });

    const groups = [
      makeGroup({ id: "g-empty", courseId: "c-empty", name: "Lectures" }),
      makeGroup({ id: "g-other", courseId: "c-other", name: "Lectures" }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-7",
        name: "Incomplete Data",
        isActive: true,
        isBaseline: true,
        selections: [
          { courseId: "c-empty", teachingGroupId: "g-empty", isIncluded: true },
          { courseId: "c-other", teachingGroupId: "g-other", isIncluded: true },
        ],
      },
      courses: [emptyCourse, otherCourse],
      teachingGroups: groups,
      sessions: [], // 0 sessions!
    });

    expect(result.conflictGroups).toHaveLength(0);
    expect(
      result.dataQualityWarnings.some(
        (w) => w.code === "COURSE_NO_SESSIONS" && w.courseId === "c-empty",
      ),
    ).toBe(true);
    expect(result.dataQualityWarnings.some((w) => w.code === "UNKNOWN_ATTENDANCE_POLICY")).toBe(
      true,
    );
    expect(result.dataQualityWarnings.some((w) => w.code === "UNKNOWN_RECORDINGS_POLICY")).toBe(
      true,
    );
    expect(result.dataQualityWarnings.some((w) => w.code === "UNKNOWN_REMOTE_POLICY")).toBe(true);
  });

  it("Scenario 8: Student changing selected courses / scenarios computes exact KPI & group diffs", () => {
    const gis = makeCourse({ id: "c-gis", code: "3513245", title: "GIS", ects: 5, role: "major" });
    const python = makeCourse({
      id: "c-py",
      code: "3621310",
      title: "Python",
      ects: 5,
      role: "minor",
    });
    const elective = makeCourse({
      id: "c-elec",
      code: "8010001",
      title: "Finnish 1",
      ects: 3,
      role: "general",
    });

    const groups = [
      makeGroup({
        id: "g-gis",
        courseId: "c-gis",
        name: "GIS Lab A",
        activityType: "lab",
        componentSlot: "lab",
      }),
      makeGroup({
        id: "g-py-1",
        courseId: "c-py",
        name: "Python Ex 1",
        activityType: "workshop",
        componentSlot: "exercise",
      }),
      makeGroup({
        id: "g-py-2",
        courseId: "c-py",
        name: "Python Ex 2",
        activityType: "workshop",
        componentSlot: "exercise",
      }),
      makeGroup({
        id: "g-elec",
        courseId: "c-elec",
        name: "Lectures",
        activityType: "lecture",
        componentSlot: "lecture",
      }),
    ];

    const sessions = [
      makeSession({
        id: "s-gis",
        courseId: "c-gis",
        teachingGroupId: "g-gis",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      makeSession({
        id: "s-py-1",
        courseId: "c-py",
        teachingGroupId: "g-py-1",
        startAt: "2026-09-09T09:15:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
      makeSession({
        id: "s-py-2",
        courseId: "c-py",
        teachingGroupId: "g-py-2",
        startAt: "2026-09-10T11:15:00Z",
        endAt: "2026-09-10T13:00:00Z",
      }),
      makeSession({
        id: "s-elec",
        courseId: "c-elec",
        teachingGroupId: "g-elec",
        startAt: "2026-09-11T08:00:00Z",
        endAt: "2026-09-11T10:00:00Z",
      }),
    ];

    const baseline: Scenario = {
      id: "base",
      name: "Baseline",
      isActive: true,
      isBaseline: true,
      selections: [
        { courseId: "c-gis", teachingGroupId: "g-gis", isIncluded: true },
        { courseId: "c-py", teachingGroupId: "g-py-1", isIncluded: true },
      ],
    };

    const candidate: Scenario = {
      id: "cand",
      name: "Resolved + Elective",
      isActive: false,
      isBaseline: false,
      selections: [
        { courseId: "c-gis", teachingGroupId: "g-gis", isIncluded: true },
        { courseId: "c-py", teachingGroupId: "g-py-2", isIncluded: true },
        { courseId: "c-elec", teachingGroupId: "g-elec", isIncluded: true },
      ],
    };

    const diff = compareScenarios(
      { scenario: baseline, courses: [gis, python, elective], teachingGroups: groups, sessions },
      { scenario: candidate, courses: [gis, python, elective], teachingGroups: groups, sessions },
    );

    expect(diff.baseline.totalEcts).toBe(10);
    expect(diff.candidate.totalEcts).toBe(13);
    expect(diff.ectsDelta).toBe(3);
    expect(diff.baseline.totalConflictsCount).toBe(1);
    expect(diff.candidate.totalConflictsCount).toBe(0);
    expect(diff.totalConflictDelta).toBe(-1);
    expect(diff.addedCourseIds).toEqual(["c-elec"]);
    expect(diff.removedCourseIds).toEqual([]);
    expect(diff.switchedGroups).toEqual([
      {
        courseId: "c-py",
        componentSlot: "exercise",
        fromTeachingGroupId: "g-py-1",
        toTeachingGroupId: "g-py-2",
      },
    ]);
  });
});

describe("@uef-planner/scheduling-engine — Travel Time, Multi-Way & Helsinki DST", () => {
  it("flags cross-campus Joensuu <-> Kuopio travel (< 150 min) as CRITICAL and tight building switch (< 15 min) as LOW", () => {
    const cJoensuu = makeCourse({ id: "cJ", code: "3513142", title: "Joensuu Course" });
    const cKuopio = makeCourse({
      id: "cK",
      code: "4421001",
      title: "Kuopio Course",
      campus: "kuopio",
    });
    const cCarelia = makeCourse({
      id: "cC",
      code: "3621310",
      title: "Carelia Course",
      role: "minor",
    });

    const groups = [
      makeGroup({ id: "gJ", courseId: "cJ", name: "Lectures" }),
      makeGroup({ id: "gK", courseId: "cK", name: "Lectures" }),
      makeGroup({ id: "gC", courseId: "cC", name: "Lectures" }),
    ];

    const sessions = [
      makeSession({
        id: "sJ",
        courseId: "cJ",
        teachingGroupId: "gJ",
        campus: "joensuu",
        building: "Borealis",
        startAt: "2026-09-07T06:00:00Z", // 09:00-10:00 EEST
        endAt: "2026-09-07T07:00:00Z",
      }),
      makeSession({
        id: "sC",
        courseId: "cC",
        teachingGroupId: "gC",
        campus: "joensuu",
        building: "Carelia",
        startAt: "2026-09-07T07:10:00Z", // 10 min gap -> tight building switch
        endAt: "2026-09-07T08:00:00Z",
      }),
      makeSession({
        id: "sK",
        courseId: "cK",
        teachingGroupId: "gK",
        campus: "kuopio",
        building: "Snellmania",
        startAt: "2026-09-07T09:00:00Z", // 60 min after Carelia, 120 min after Borealis -> both < 150 min!
        endAt: "2026-09-07T10:30:00Z",
      }),
    ];

    const result = evaluateScenario({
      scenario: {
        id: "sc-travel",
        name: "Travel Checks",
        isActive: true,
        isBaseline: true,
        selections: groups.map((g) => ({
          courseId: g.courseId,
          teachingGroupId: g.id,
          isIncluded: true,
        })),
      },
      courses: [cJoensuu, cKuopio, cCarelia],
      teachingGroups: groups,
      sessions,
    });

    const tight = result.conflictGroups.find((c) => c.type === "tight_building_transition");
    const cross = result.conflictGroups.find((c) => c.type === "cross_campus_travel");

    expect(tight?.severity).toBe("LOW");
    expect(tight?.instances[0]?.gapMinutes).toBe(10);
    expect(cross?.severity).toBe("CRITICAL");
    expect(cross?.instances[0]?.requiredTravelMinutes).toBe(150);
  });

  it("detects 3-way multi-way collisions accurately", () => {
    const courses = [
      makeCourse({ id: "c1", code: "C1", title: "Course 1" }),
      makeCourse({ id: "c2", code: "C2", title: "Course 2" }),
      makeCourse({ id: "c3", code: "C3", title: "Course 3" }),
    ];
    const groups = courses.map((c) => makeGroup({ id: `g-${c.id}`, courseId: c.id, name: "Lec" }));
    const sessions = courses.map((c) =>
      makeSession({
        id: `s-${c.id}`,
        courseId: c.id,
        teachingGroupId: `g-${c.id}`,
        startAt: "2026-09-09T09:00:00Z",
        endAt: "2026-09-09T11:00:00Z",
      }),
    );

    const result = evaluateScenario({
      scenario: {
        id: "sc-multi",
        name: "3-way",
        isActive: true,
        isBaseline: true,
        selections: groups.map((g) => ({
          courseId: g.courseId,
          teachingGroupId: g.id,
          isIncluded: true,
        })),
      },
      courses,
      teachingGroups: groups,
      sessions,
    });

    expect(result.multiWayCollisions).toHaveLength(1);
    expect(result.multiWayCollisions[0]?.courseIds).toEqual(["c1", "c2", "c3"]);
    expect(result.multiWayCollisions[0]?.overlapMinutes).toBe(120);
  });

  it("handles Europe/Helsinki EET/EEST DST boundaries correctly", () => {
    // 2026-10-24 22:30 UTC is 2026-10-25 01:30 EEST (UTC+3) in Helsinki!
    expect(toHelsinkiDate("2026-10-24T22:30:00Z")).toBe("2026-10-25");
    // 2026-10-25 22:30 UTC is 2026-10-26 00:30 EET (UTC+2) in Helsinki (after DST fallback)
    expect(toHelsinkiDate("2026-10-25T22:30:00Z")).toBe("2026-10-26");
    expect(toHelsinkiIsoWeek("2026-10-25T22:30:00Z")).toBe("2026-W44");
  });
});
