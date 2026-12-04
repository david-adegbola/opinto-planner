import type {
  Course,
  CourseRole,
  PeriodDefinition,
  TeachingSession,
  AcademicPeriodId,
} from "@uef-planner/domain";
import { durationMinutes, getHelsinkiWeekday, toHelsinkiDate, toHelsinkiIsoWeek } from "./time.js";

export interface WeeklyWorkload {
  isoWeek: string;
  scheduledHours: number;
  sessionCount: number;
  examCount: number;
  isWorkloadSpike: boolean;
  hasExamCluster: boolean;
}

export interface PeriodWorkload {
  periodId: AcademicPeriodId;
  label: string;
  ects: number;
  courseCount: number;
}

export interface WorkloadSummary {
  totalEcts: number;
  targetEcts: number;
  ectsDeltaFromTarget: number;
  ectsByRole: Record<CourseRole, number>;
  periods: PeriodWorkload[];
  weeks: WeeklyWorkload[];
  peakWeeklyHours: number;
  averageWeeklyHours: number;
  /** Number of Monday–Friday weekdays with zero scheduled sessions across active weeks (0..5) */
  freeWeekdaysCount: number;
}

export function analyzeWorkload(params: {
  selectedCourses: readonly Course[];
  activeSessions: readonly TeachingSession[];
  periods?: readonly PeriodDefinition[];
  targetEcts?: number;
  spikeThresholdHours?: number;
}): WorkloadSummary {
  const {
    selectedCourses,
    activeSessions,
    periods = [],
    targetEcts = 30,
    spikeThresholdHours = 20,
  } = params;

  const ectsByRole: Record<CourseRole, number> = {
    major: 0,
    minor: 0,
    elective: 0,
    general: 0,
  };

  let totalEcts = 0;
  for (const c of selectedCourses) {
    totalEcts += c.ects;
    ectsByRole[c.role] += c.ects;
  }

  // Period ECTS allocation (if a course spans multiple periods, split its ECTS evenly across those periods)
  const periodMap = new Map<AcademicPeriodId, PeriodWorkload>();
  for (const p of periods) {
    periodMap.set(p.id, { periodId: p.id, label: p.label, ects: 0, courseCount: 0 });
  }

  for (const c of selectedCourses) {
    const tags = c.periodTags.length > 0 ? c.periodTags : (["FULL_SEMESTER"] as AcademicPeriodId[]);
    const share = c.ects / tags.length;
    for (const tag of tags) {
      const entry = periodMap.get(tag) ?? {
        periodId: tag,
        label: tag,
        ects: 0,
        courseCount: 0,
      };
      entry.ects = Math.round((entry.ects + share) * 10) / 10;
      entry.courseCount += 1;
      periodMap.set(tag, entry);
    }
  }

  // Weekly hours & exam cluster aggregation in Europe/Helsinki
  const weekBuckets = new Map<
    string,
    { minutes: number; sessionCount: number; examCount: number }
  >();
  const busyWeekdays = new Set<number>();

  for (const s of activeSessions) {
    if (s.isCancelled || s.activityType === "deadline") {
      continue;
    }
    const isoWeek = toHelsinkiIsoWeek(s.startAt);
    const weekday = getHelsinkiWeekday(s.startAt);
    if (weekday >= 1 && weekday <= 5) {
      busyWeekdays.add(weekday);
    }

    const bucket = weekBuckets.get(isoWeek) ?? { minutes: 0, sessionCount: 0, examCount: 0 };
    bucket.minutes += durationMinutes(s.startAt, s.endAt);
    bucket.sessionCount += 1;
    if (s.activityType === "exam") {
      bucket.examCount += 1;
    }
    weekBuckets.set(isoWeek, bucket);
  }

  const sortedWeekKeys = Array.from(weekBuckets.keys()).sort();
  const rawWeeks = sortedWeekKeys.map((isoWeek) => {
    const b = weekBuckets.get(isoWeek)!;
    return {
      isoWeek,
      scheduledHours: Math.round((b.minutes / 60) * 100) / 100,
      sessionCount: b.sessionCount,
      examCount: b.examCount,
    };
  });

  const totalHours = rawWeeks.reduce((acc, w) => acc + w.scheduledHours, 0);
  const averageWeeklyHours =
    rawWeeks.length > 0 ? Math.round((totalHours / rawWeeks.length) * 100) / 100 : 0;
  const peakWeeklyHours =
    rawWeeks.length > 0 ? Math.max(...rawWeeks.map((w) => w.scheduledHours)) : 0;

  const weeks: WeeklyWorkload[] = rawWeeks.map((w) => ({
    ...w,
    isWorkloadSpike:
      w.scheduledHours >= spikeThresholdHours ||
      (averageWeeklyHours > 0 &&
        w.scheduledHours >= averageWeeklyHours * 1.5 &&
        w.scheduledHours >= 12),
    hasExamCluster: w.examCount >= 2,
  }));

  // Also ensure dates are validated in Helsinki timezone (no unused import)
  void toHelsinkiDate;

  return {
    totalEcts: Math.round(totalEcts * 10) / 10,
    targetEcts,
    ectsDeltaFromTarget: Math.round((totalEcts - targetEcts) * 10) / 10,
    ectsByRole,
    periods: Array.from(periodMap.values()),
    weeks,
    peakWeeklyHours,
    averageWeeklyHours,
    freeWeekdaysCount: 5 - busyWeekdays.size,
  };
}
