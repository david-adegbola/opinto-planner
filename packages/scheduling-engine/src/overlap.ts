import type {
  ConflictInstance,
  ConflictType,
  MultiWayCollision,
  TeachingSession,
} from "@uef-planner/domain";
import { getRequiredTravelTime } from "@uef-planner/domain";
import { durationMinutes, toHelsinkiDate, toHelsinkiIsoWeek } from "./time.js";

export interface OverlapOptions {
  crossCampusMinMinutes?: number;
  sameCampusBuildingMinMinutes?: number;
}

export interface RawConflictDetectionResult {
  instances: ConflictInstance[];
  multiWayCollisions: MultiWayCollision[];
}

interface IndexedSession {
  session: TeachingSession;
  startMs: number;
  endMs: number;
  helsinkiDate: string;
  helsinkiIsoWeek: string;
}

/**
 * Deterministic O(n log n + k) sweep-line detector for:
 * 1. Pairwise session overlaps (complete, partial, exam)
 * 2. Multi-way collisions (3+ overlapping sessions)
 * 3. Same-day consecutive in-person travel-time conflicts (cross-campus & tight building switch)
 */
export function detectRawConflicts(
  sessions: readonly TeachingSession[],
  options?: OverlapOptions,
): RawConflictDetectionResult {
  const active: IndexedSession[] = sessions
    .filter((s) => !s.isCancelled && s.activityType !== "deadline")
    .map((session) => ({
      session,
      startMs: Date.parse(session.startAt),
      endMs: Date.parse(session.endAt),
      helsinkiDate: toHelsinkiDate(session.startAt),
      helsinkiIsoWeek: toHelsinkiIsoWeek(session.startAt),
    }))
    .sort(
      (a, b) =>
        a.startMs - b.startMs || a.endMs - b.endMs || a.session.id.localeCompare(b.session.id),
    );

  const instances: ConflictInstance[] = [];

  // 1. Pairwise sweep-line overlap detection
  for (let i = 0; i < active.length; i++) {
    const a = active[i]!;
    for (let j = i + 1; j < active.length; j++) {
      const b = active[j]!;
      // Since sorted by startMs, no later session can overlap `a`
      if (b.startMs >= a.endMs) {
        break;
      }

      // Skip sessions from the exact same teaching group
      if (a.session.teachingGroupId === b.session.teachingGroupId) {
        continue;
      }

      const overlapStartMs = Math.max(a.startMs, b.startMs);
      const overlapEndMs = Math.min(a.endMs, b.endMs);
      const overlapMinutes = Math.round((overlapEndMs - overlapStartMs) / 60_000);
      if (overlapMinutes <= 0) {
        continue;
      }

      const durA = durationMinutes(a.session.startAt, a.session.endAt);
      const durB = durationMinutes(b.session.startAt, b.session.endAt);
      const isExam = a.session.activityType === "exam" || b.session.activityType === "exam";
      const isComplete = overlapMinutes >= Math.min(durA, durB);

      const type: ConflictType = isExam
        ? "exam_conflict"
        : isComplete
          ? "complete_overlap"
          : "partial_overlap";

      const [first, second] = a.session.courseId <= b.session.courseId ? [a, b] : [b, a];

      instances.push({
        id: `overlap:${first.session.id}:${second.session.id}`,
        type,
        severity: isExam ? "CRITICAL" : isComplete ? "HIGH" : "MODERATE",
        reasonCodes: [],
        sessionAId: first.session.id,
        sessionBId: second.session.id,
        courseAId: first.session.courseId,
        courseBId: second.session.courseId,
        teachingGroupAId: first.session.teachingGroupId,
        teachingGroupBId: second.session.teachingGroupId,
        overlapStartAt: new Date(overlapStartMs).toISOString(),
        overlapEndAt: new Date(overlapEndMs).toISOString(),
        overlapMinutes,
        gapMinutes: null,
        requiredTravelMinutes: null,
        helsinkiDate: first.helsinkiDate,
        helsinkiIsoWeek: first.helsinkiIsoWeek,
      });
    }
  }

  // 2. Multi-way collision detection (3+ simultaneous sessions)
  const multiWayCollisions = detectMultiWayCollisions(active);

  // 3. Consecutive in-person transition checks on the same Europe/Helsinki day
  const byDay = new Map<string, IndexedSession[]>();
  for (const item of active) {
    const list = byDay.get(item.helsinkiDate) ?? [];
    list.push(item);
    byDay.set(item.helsinkiDate, list);
  }

  for (const [, daySessions] of byDay) {
    for (let i = 0; i < daySessions.length; i++) {
      const a = daySessions[i]!;
      for (let j = i + 1; j < daySessions.length; j++) {
        const b = daySessions[j]!;
        if (a.session.teachingGroupId === b.session.teachingGroupId) {
          continue;
        }
        // Only check non-overlapping consecutive sessions (b starts at or after a ends)
        if (b.startMs < a.endMs) {
          continue;
        }

        const gapMinutes = Math.round((b.startMs - a.endMs) / 60_000);
        const travel = getRequiredTravelTime(
          {
            campus: a.session.campus,
            building: a.session.building,
            room: a.session.room,
            isOnline: a.session.isOnline,
          },
          {
            campus: b.session.campus,
            building: b.session.building,
            room: b.session.room,
            isOnline: b.session.isOnline,
          },
          options,
        );

        if (travel.kind !== "none" && gapMinutes < travel.requiredMinutes) {
          const type: ConflictType =
            travel.kind === "cross_campus" ? "cross_campus_travel" : "tight_building_transition";

          instances.push({
            id: `travel:${a.session.id}:${b.session.id}`,
            type,
            severity: travel.kind === "cross_campus" ? "CRITICAL" : "LOW",
            reasonCodes: [],
            sessionAId: a.session.id,
            sessionBId: b.session.id,
            courseAId: a.session.courseId,
            courseBId: b.session.courseId,
            teachingGroupAId: a.session.teachingGroupId,
            teachingGroupBId: b.session.teachingGroupId,
            overlapStartAt: null,
            overlapEndAt: null,
            overlapMinutes: 0,
            gapMinutes,
            requiredTravelMinutes: travel.requiredMinutes,
            helsinkiDate: a.helsinkiDate,
            helsinkiIsoWeek: a.helsinkiIsoWeek,
          });
        }

        // Once gap exceeds max possible threshold (longest inter-city Finnish transit), later sessions on this day are safe
        const maxThreshold = Math.max(
          360,
          options?.crossCampusMinMinutes ?? 150,
          options?.sameCampusBuildingMinMinutes ?? 15,
        );
        if (gapMinutes >= maxThreshold) {
          break;
        }
      }
    }
  }

  return { instances, multiWayCollisions };
}

function detectMultiWayCollisions(active: readonly IndexedSession[]): MultiWayCollision[] {
  interface EventPoint {
    timeMs: number;
    delta: 1 | -1;
    item: IndexedSession;
  }

  const events: EventPoint[] = [];
  for (const item of active) {
    events.push({ timeMs: item.startMs, delta: 1, item });
    events.push({ timeMs: item.endMs, delta: -1, item });
  }
  // Process end events (-1) before start events (+1) at the same timestamp so touching intervals don't collide
  events.sort((a, b) => a.timeMs - b.timeMs || a.delta - b.delta);

  const current = new Set<IndexedSession>();
  const collisions: MultiWayCollision[] = [];
  let idx = 0;

  while (idx < events.length) {
    const t = events[idx]!.timeMs;
    while (idx < events.length && events[idx]!.timeMs === t) {
      const ev = events[idx]!;
      if (ev.delta === 1) {
        current.add(ev.item);
      } else {
        current.delete(ev.item);
      }
      idx++;
    }

    const nextTime = idx < events.length ? events[idx]!.timeMs : null;
    if (current.size >= 3 && nextTime !== null && nextTime > t) {
      const members = Array.from(current).sort((a, b) => a.session.id.localeCompare(b.session.id));
      const uniqueCourses = Array.from(new Set(members.map((m) => m.session.courseId))).sort();
      const overlapMinutes = Math.round((nextTime - t) / 60_000);
      if (overlapMinutes > 0 && uniqueCourses.length >= 3) {
        collisions.push({
          id: `multi:${t}:${members.map((m) => m.session.id).join("+")}`,
          sessionIds: members.map((m) => m.session.id),
          courseIds: uniqueCourses,
          overlapStartAt: new Date(t).toISOString(),
          overlapEndAt: new Date(nextTime).toISOString(),
          overlapMinutes,
          helsinkiDate: members[0]!.helsinkiDate,
        });
      }
    }
  }

  return collisions;
}
