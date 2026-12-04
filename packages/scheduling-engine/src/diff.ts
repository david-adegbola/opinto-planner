import type {
  ConflictGroup,
  NotificationSeverity,
  NotificationType,
  TeachingSession,
} from "@uef-planner/domain";
import { evaluateScenario, type ScheduleEvaluationInput } from "./scenario.js";

export interface ChangeNotificationEvent {
  type: NotificationType;
  severity: NotificationSeverity;
  sessionId?: string;
  conflictGroupId?: string;
  title: string;
  body: string;
}

export interface TimetableChangeReport {
  addedSessionIds: string[];
  cancelledSessionIds: string[];
  rescheduledSessionIds: string[];
  locationChangedSessionIds: string[];
  newlyIntroducedConflicts: ConflictGroup[];
  resolvedConflictIds: string[];
  notifications: ChangeNotificationEvent[];
}

/**
 * Deterministic timetable change detector (used when an ICS feed updates or a session moves).
 * Detects added, cancelled, rescheduled, and location-changed sessions, re-runs conflict
 * evaluation, and emits structured notification events including `session_rescheduled`
 * and `new_conflict`.
 */
export function diffTimetableChange(
  beforeInput: ScheduleEvaluationInput,
  afterInput: ScheduleEvaluationInput,
): TimetableChangeReport {
  const beforeEval = evaluateScenario(beforeInput);
  const afterEval = evaluateScenario(afterInput);

  const beforeMap = new Map<string, TeachingSession>(beforeInput.sessions.map((s) => [s.id, s]));
  const afterMap = new Map<string, TeachingSession>(afterInput.sessions.map((s) => [s.id, s]));

  const addedSessionIds: string[] = [];
  const cancelledSessionIds: string[] = [];
  const rescheduledSessionIds: string[] = [];
  const locationChangedSessionIds: string[] = [];
  const notifications: ChangeNotificationEvent[] = [];

  for (const [id, afterSession] of afterMap) {
    const beforeSession = beforeMap.get(id);
    if (!beforeSession) {
      addedSessionIds.push(id);
      notifications.push({
        type: "session_added",
        severity: "info",
        sessionId: id,
        title: `New session added: ${afterSession.title}`,
        body: `Scheduled ${afterSession.startAt} – ${afterSession.endAt}.`,
      });
      continue;
    }

    if (!beforeSession.isCancelled && afterSession.isCancelled) {
      cancelledSessionIds.push(id);
      notifications.push({
        type: "session_cancelled",
        severity: "warning",
        sessionId: id,
        title: `Session cancelled: ${afterSession.title}`,
        body: `Previously scheduled ${beforeSession.startAt} – ${beforeSession.endAt}.`,
      });
      continue;
    }

    if (
      beforeSession.startAt !== afterSession.startAt ||
      beforeSession.endAt !== afterSession.endAt
    ) {
      rescheduledSessionIds.push(id);
      notifications.push({
        type: "session_rescheduled",
        severity: "warning",
        sessionId: id,
        title: `Session rescheduled: ${afterSession.title}`,
        body: `Moved from ${beforeSession.startAt} to ${afterSession.startAt}.`,
      });
    }

    if (
      beforeSession.campus !== afterSession.campus ||
      (beforeSession.building ?? "") !== (afterSession.building ?? "") ||
      (beforeSession.room ?? "") !== (afterSession.room ?? "")
    ) {
      locationChangedSessionIds.push(id);
      notifications.push({
        type: "location_changed",
        severity: "info",
        sessionId: id,
        title: `Location changed: ${afterSession.title}`,
        body: `New location: ${afterSession.campus}${afterSession.building ? ` / ${afterSession.building}` : ""}${afterSession.room ? ` ${afterSession.room}` : ""}.`,
      });
    }
  }

  const beforeConflictIds = new Set(beforeEval.conflictGroups.map((c) => c.id));
  const afterConflictIds = new Set(afterEval.conflictGroups.map((c) => c.id));

  const newlyIntroducedConflicts = afterEval.conflictGroups.filter(
    (c) => !beforeConflictIds.has(c.id),
  );
  const resolvedConflictIds = beforeEval.conflictGroups
    .filter((c) => !afterConflictIds.has(c.id))
    .map((c) => c.id);

  for (const conflict of newlyIntroducedConflicts) {
    notifications.push({
      type: "new_conflict",
      severity: conflict.severity === "CRITICAL" ? "critical" : "warning",
      conflictGroupId: conflict.id,
      title: `New ${conflict.severity} conflict introduced`,
      body: `Timetable update created a ${conflict.type} conflict (${conflict.occurrencesCount} occurrence(s)).`,
    });
  }

  return {
    addedSessionIds,
    cancelledSessionIds,
    rescheduledSessionIds,
    locationChangedSessionIds,
    newlyIntroducedConflicts,
    resolvedConflictIds,
    notifications,
  };
}
