import type {
  ConflictInstance,
  ConflictReasonCode,
  ConflictSeverity,
  Course,
  EvidenceItem,
  TeachingSession,
} from "@uef-planner/domain";
import { isDemoSource, isVerifiedSource } from "@uef-planner/domain";

export interface SeverityClassification {
  severity: ConflictSeverity;
  reasonCodes: ConflictReasonCode[];
  evidenceBasis: EvidenceItem[];
}

function isTrustedPolicySource(sourceType: Course["attendancePolicySource"]): boolean {
  return isVerifiedSource(sourceType) || isDemoSource(sourceType);
}

/**
 * Deterministic severity classification matching docs/REQUIREMENTS.md FR-5:
 * - CRITICAL: Exam conflict, cross-campus impossible travel, or both verified compulsory with no alternative group.
 * - HIGH: Recurring complete overlap or recurring lab/seminar/workshop clash (>= 2 weeks).
 * - MODERATE: Partial overlap (> 15 min), single-instance overlap, or overlap with an alternative group available.
 * - LOW: Minor edge overlap (<= 15 min), tight same-campus building transition, or verified flexible/recorded mitigation.
 */
export function classifyConflictGroupSeverity(params: {
  instances: readonly ConflictInstance[];
  courseA: Course;
  courseB: Course;
  sessionsById: ReadonlyMap<string, TeachingSession>;
  hasConflictFreeAlternativeGroup: boolean;
  isPartOfMultiWayCollision: boolean;
}): SeverityClassification {
  const {
    instances,
    courseA,
    courseB,
    sessionsById,
    hasConflictFreeAlternativeGroup,
    isPartOfMultiWayCollision,
  } = params;

  const reasonCodes: ConflictReasonCode[] = [];
  const evidenceBasis: EvidenceItem[] = [];

  const first = instances[0]!;
  const affectedWeeks = new Set(instances.map((i) => i.helsinkiIsoWeek)).size;
  const maxOverlapMinutes = Math.max(...instances.map((i) => i.overlapMinutes));

  const compA =
    courseA.attendancePolicy === "compulsory" &&
    isTrustedPolicySource(courseA.attendancePolicySource);
  const compB =
    courseB.attendancePolicy === "compulsory" &&
    isTrustedPolicySource(courseB.attendancePolicySource);

  const flexOrRecordedA =
    (courseA.attendancePolicy === "flexible" &&
      isTrustedPolicySource(courseA.attendancePolicySource)) ||
    (courseA.recordingsAvailable === "yes" && isTrustedPolicySource(courseA.recordingsSource)) ||
    (courseA.remoteAvailable === "yes" && isTrustedPolicySource(courseA.remoteSource));

  const flexOrRecordedB =
    (courseB.attendancePolicy === "flexible" &&
      isTrustedPolicySource(courseB.attendancePolicySource)) ||
    (courseB.recordingsAvailable === "yes" && isTrustedPolicySource(courseB.recordingsSource)) ||
    (courseB.remoteAvailable === "yes" && isTrustedPolicySource(courseB.remoteSource));

  // Record transparent evidence basis
  evidenceBasis.push({
    fact: `${courseA.code} attendance policy: ${courseA.attendancePolicy}`,
    verified: isTrustedPolicySource(courseA.attendancePolicySource),
    sourceType: courseA.attendancePolicySource,
  });
  evidenceBasis.push({
    fact: `${courseB.code} attendance policy: ${courseB.attendancePolicy}`,
    verified: isTrustedPolicySource(courseB.attendancePolicySource),
    sourceType: courseB.attendancePolicySource,
  });

  if (courseA.recordingsAvailable !== "unknown") {
    evidenceBasis.push({
      fact: `${courseA.code} recordings available: ${courseA.recordingsAvailable}`,
      verified: isTrustedPolicySource(courseA.recordingsSource),
      sourceType: courseA.recordingsSource,
    });
  }
  if (courseB.recordingsAvailable !== "unknown") {
    evidenceBasis.push({
      fact: `${courseB.code} recordings available: ${courseB.recordingsAvailable}`,
      verified: isTrustedPolicySource(courseB.recordingsSource),
      sourceType: courseB.recordingsSource,
    });
  }

  if (isPartOfMultiWayCollision) {
    reasonCodes.push("MULTI_WAY_COLLISION");
  }

  // 1. CRITICAL rules
  if (first.type === "exam_conflict") {
    reasonCodes.push("EXAM_OVERLAP");
    return { severity: "CRITICAL", reasonCodes, evidenceBasis };
  }

  if (first.type === "cross_campus_travel") {
    reasonCodes.push("CROSS_CAMPUS_IMPOSSIBLE_TRAVEL");
    return { severity: "CRITICAL", reasonCodes, evidenceBasis };
  }

  if (compA && compB && !hasConflictFreeAlternativeGroup) {
    reasonCodes.push("BOTH_VERIFIED_COMPULSORY_NO_ALT");
    return { severity: "CRITICAL", reasonCodes, evidenceBasis };
  }

  // 2. Tight same-campus building transition -> LOW
  if (first.type === "tight_building_transition") {
    reasonCodes.push("TIGHT_SAME_CAMPUS_TRANSITION");
    return { severity: "LOW", reasonCodes, evidenceBasis };
  }

  // 3. Minor edge overlap (<= 15 min) -> LOW
  if (first.type === "partial_overlap" && maxOverlapMinutes <= 15) {
    reasonCodes.push("MINOR_EDGE_OVERLAP");
    if (flexOrRecordedA || flexOrRecordedB) {
      reasonCodes.push("VERIFIED_FLEXIBLE_OR_RECORDED");
    }
    return { severity: "LOW", reasonCodes, evidenceBasis };
  }

  // Check if either session is a lab/seminar/workshop
  const involvesInteractiveGroup = instances.some((inst) => {
    const sA = sessionsById.get(inst.sessionAId);
    const sB = sessionsById.get(inst.sessionBId);
    const interactive = new Set(["lab", "seminar", "workshop", "field"]);
    return (
      (sA !== undefined && interactive.has(sA.activityType)) ||
      (sB !== undefined && interactive.has(sB.activityType))
    );
  });

  // 4. Recurring complete overlap or lab/seminar clash
  if (affectedWeeks >= 2 && (first.type === "complete_overlap" || involvesInteractiveGroup)) {
    if (first.type === "complete_overlap") {
      reasonCodes.push("RECURRING_COMPLETE_OVERLAP");
    }
    if (involvesInteractiveGroup) {
      reasonCodes.push("RECURRING_LAB_OR_SEMINAR_CLASH");
    }

    if (hasConflictFreeAlternativeGroup) {
      reasonCodes.push("ALTERNATIVE_GROUP_EXISTS");
      // Still HIGH for recurring complete overlap, or MODERATE if partial with alt group
      return {
        severity: first.type === "complete_overlap" ? "HIGH" : "MODERATE",
        reasonCodes,
        evidenceBasis,
      };
    }

    if (flexOrRecordedA || flexOrRecordedB) {
      reasonCodes.push("VERIFIED_FLEXIBLE_OR_RECORDED");
      return { severity: "MODERATE", reasonCodes, evidenceBasis };
    }

    return { severity: "HIGH", reasonCodes, evidenceBasis };
  }

  // 5. Partial overlap (> 15 min) or single-instance overlap
  if (first.type === "partial_overlap") {
    reasonCodes.push("PARTIAL_OVERLAP");
    if (hasConflictFreeAlternativeGroup) {
      reasonCodes.push("ALTERNATIVE_GROUP_EXISTS");
    }
    if (flexOrRecordedA || flexOrRecordedB) {
      reasonCodes.push("VERIFIED_FLEXIBLE_OR_RECORDED");
      return { severity: "LOW", reasonCodes, evidenceBasis };
    }
    return { severity: "MODERATE", reasonCodes, evidenceBasis };
  }

  // Single-instance complete overlap
  reasonCodes.push("SINGLE_INSTANCE_OVERLAP");
  if (hasConflictFreeAlternativeGroup) {
    reasonCodes.push("ALTERNATIVE_GROUP_EXISTS");
  }
  if (flexOrRecordedA || flexOrRecordedB) {
    reasonCodes.push("VERIFIED_FLEXIBLE_OR_RECORDED");
    return { severity: "LOW", reasonCodes, evidenceBasis };
  }

  return { severity: "MODERATE", reasonCodes, evidenceBasis };
}
