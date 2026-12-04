import { describe, expect, it } from "vitest";
import {
  CourseSchema,
  CROSS_CAMPUS_MIN_TRANSITION_MINUTES,
  DEMO_SOURCE_TYPE,
  getRequiredTravelTime,
  inferCampusFromBuilding,
  isDemoSource,
  isVerifiedSource,
  SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
  TeachingSessionSchema,
} from "../index.js";

describe("@uef-planner/domain", () => {
  it("validates provenance helpers accurately", () => {
    expect(isVerifiedSource("uef_verified")).toBe(true);
    expect(isVerifiedSource("ics_import")).toBe(true);
    expect(isVerifiedSource("manual")).toBe(true);
    expect(isVerifiedSource("unverified_assumption")).toBe(false);
    expect(isVerifiedSource("ai_suggestion")).toBe(false);
    expect(isDemoSource(DEMO_SOURCE_TYPE)).toBe(true);
    expect(isDemoSource("uef_verified")).toBe(false);
  });

  it("computes UEF cross-campus and same-campus building travel times", () => {
    expect(
      getRequiredTravelTime(
        { campus: "joensuu", building: "Borealis", isOnline: false },
        { campus: "kuopio", building: "Snellmania", isOnline: false },
      ),
    ).toEqual({
      requiredMinutes: CROSS_CAMPUS_MIN_TRANSITION_MINUTES,
      kind: "cross_campus",
    });

    expect(
      getRequiredTravelTime(
        { campus: "joensuu", building: "Borealis", isOnline: false },
        { campus: "joensuu", building: "Carelia", isOnline: false },
      ),
    ).toEqual({
      requiredMinutes: SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
      kind: "same_campus_building",
    });

    expect(
      getRequiredTravelTime(
        { campus: "joensuu", building: "Borealis", isOnline: false },
        { campus: "joensuu", building: "BOR", isOnline: false },
      ),
    ).toEqual({ requiredMinutes: 0, kind: "none" });

    expect(
      getRequiredTravelTime(
        { campus: "joensuu", building: "Borealis", isOnline: false },
        { campus: "kuopio", building: "Canthia", isOnline: true },
      ),
    ).toEqual({ requiredMinutes: 0, kind: "none" });

    expect(inferCampusFromBuilding("Borealis")).toBe("joensuu");
    expect(inferCampusFromBuilding("Snellmania")).toBe("kuopio");
  });

  it("validates CourseSchema and rejects invalid TeachingSessionSchema intervals", () => {
    const validCourse = CourseSchema.parse({
      id: "c1",
      code: "3513142",
      title: "Introduction to Sustainable Forest Bioeconomy",
      ects: 5,
      role: "major",
      campus: "joensuu",
      periodTags: ["P1"],
      sourceType: "demo_data",
      isDemo: true,
    });
    expect(validCourse.attendancePolicy).toBe("unknown");

    const invalidSession = TeachingSessionSchema.safeParse({
      id: "s1",
      teachingGroupId: "g1",
      courseId: "c1",
      title: "Invalid Session",
      activityType: "lecture",
      startAt: "2026-09-07T10:00:00Z",
      endAt: "2026-09-07T09:00:00Z",
      campus: "joensuu",
      isOnline: false,
      isCancelled: false,
      sourceType: "manual",
    });
    expect(invalidSession.success).toBe(false);
  });
});
