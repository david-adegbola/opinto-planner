import { describe, expect, it } from "vitest";
import {
  CalendarFeedProviderSchema,
  CalendarFeedSchema,
  CourseSchema,
  CROSS_CAMPUS_MIN_TRANSITION_MINUTES,
  DEMO_SOURCE_TYPE,
  detectInstitutionByHostname,
  FINNISH_INSTITUTIONS,
  getFinnishTravelTimeMinutes,
  getInstitutionById,
  getRequiredTravelTime,
  HomeCampusSchema,
  inferCampusFromBuilding,
  isDemoSource,
  isVerifiedSource,
  SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
  searchInstitutions,
  SemesterSchema,
  SessionCampusSchema,
  TeachingSessionSchema,
  UserProfileSchema,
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

  it("registers all 35 Finnish HEIs (13 Research Universities + 22 UAS) with accurate platforms and lookup helpers", () => {
    expect(FINNISH_INSTITUTIONS).toHaveLength(35);

    const universities = FINNISH_INSTITUTIONS.filter((i) => i.sector === "university");
    const uas = FINNISH_INSTITUTIONS.filter((i) => i.sector === "uas");
    expect(universities).toHaveLength(13);
    expect(uas).toHaveLength(22);

    // Ensure every ID is unique and every institution has non-empty guide steps & RIPA support
    const uniqueIds = new Set(FINNISH_INSTITUTIONS.map((i) => i.id));
    expect(uniqueIds.size).toBe(35);
    for (const inst of FINNISH_INSTITUTIONS) {
      expect(inst.icsGuideSteps.length).toBeGreaterThanOrEqual(3);
      expect(inst.supportsRipaCrossStudy).toBe(true);
      expect(inst.domainHosts.length).toBeGreaterThan(0);
    }

    // Lookup by ID
    expect(getInstitutionById("uef")?.defaultFeedProvider).toBe("uef_lukkarikone");
    expect(getInstitutionById("aalto")?.sisPlatform).toBe("sisu");
    expect(getInstitutionById("aalto")?.timetablePlatform).toBe("sisu_calendar");
    expect(getInstitutionById("lut")?.timetablePlatform).toBe("timeedit");
    expect(getInstitutionById("lab")?.timetablePlatform).toBe("timeedit");
    expect(getInstitutionById("metropolia")?.timetablePlatform).toBe("lukkarikone");
    expect(getInstitutionById("nonexistent")).toBeUndefined();

    // Hostname detection (exact + subdomain)
    expect(detectInstitutionByHostname("lukkarit.uef.fi")?.id).toBe("uef");
    expect(detectInstitutionByHostname("sisu.aalto.fi")?.id).toBe("aalto");
    expect(detectInstitutionByHostname("mycourses.aalto.fi")?.id).toBe("aalto");
    expect(detectInstitutionByHostname("studies.helsinki.fi")?.id).toBe("helsinki");
    expect(detectInstitutionByHostname("lukkarit.metropolia.fi")?.id).toBe("metropolia");
    expect(detectInstitutionByHostname("calendar.sub.tuni.fi")?.id).toBe("tuni");
    expect(detectInstitutionByHostname("unknown.example.com")).toBeUndefined();

    // Search with optional sector filter
    expect(searchInstitutions("Helsinki", "university").some((i) => i.id === "helsinki")).toBe(
      true,
    );
    expect(searchInstitutions("Helsinki", "uas").some((i) => i.id === "metropolia")).toBe(true);
    expect(searchInstitutions("Otaniemi").some((i) => i.id === "aalto")).toBe(true);
  });

  it("computes Finnish building, metro, intra-city cross-campus, and inter-city travel times", () => {
    // Online or same building -> 0
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", building: "Exactum", isOnline: false },
        { campus: "oulu", building: "Linnanmaa", isOnline: true },
      ),
    ).toBe(0);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "otaniemi", building: "CS Building", isOnline: false },
        { campus: "otaniemi", building: "CS Building", isOnline: false },
      ),
    ).toBe(0);

    // Same campus, different building -> 15
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "otaniemi", building: "CS Building", isOnline: false },
        { campus: "otaniemi", building: "Dipoli", isOnline: false },
      ),
    ).toBe(15);

    // Capital Region metro (Helsinki <-> Espoo / Vantaa) -> 40
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", building: "Porthania", isOnline: false },
        { campus: "espoo", building: "CS Building", isOnline: false },
      ),
    ).toBe(40);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "Kumpula", building: "Exactum", isOnline: false },
        { campus: "Otaniemi", building: "T-talo", isOnline: false },
      ),
    ).toBe(40);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", building: "Pasila", isOnline: false },
        { campus: "vantaa", building: "Myyrmäki", isOnline: false },
      ),
    ).toBe(40);

    // Intra-city cross-campus (25-30 min)
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "Hervanta", isOnline: false },
        { campus: "Kauppi", isOnline: false },
      ),
    ).toBe(30);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "Linnanmaa", isOnline: false },
        { campus: "Kontinkangas", isOnline: false },
      ),
    ).toBe(30);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "Seminaarinmäki", isOnline: false },
        { campus: "Ylistönrinne", isOnline: false },
      ),
    ).toBe(25);

    // Major inter-city Finnish pairs
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "joensuu", isOnline: false },
        { campus: "kuopio", isOnline: false },
      ),
    ).toBe(150);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", isOnline: false },
        { campus: "tampere", isOnline: false },
      ),
    ).toBe(120);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", isOnline: false },
        { campus: "turku", isOnline: false },
      ),
    ).toBe(135);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", isOnline: false },
        { campus: "lappeenranta", isOnline: false },
      ),
    ).toBe(150);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", isOnline: false },
        { campus: "jyvaskyla", isOnline: false },
      ),
    ).toBe(210);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "helsinki", isOnline: false },
        { campus: "oulu", isOnline: false },
      ),
    ).toBe(360);
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "tampere", isOnline: false },
        { campus: "turku", isOnline: false },
      ),
    ).toBe(110);

    // Fallback for unlisted city pair -> 150
    expect(
      getFinnishTravelTimeMinutes(
        { campus: "kajaani", isOnline: false },
        { campus: "rauma", isOnline: false },
      ),
    ).toBe(150);
  });

  it("supports Finland-wide providers, campuses, and optional institutionId on core schemas", () => {
    for (const provider of [
      "uef_lukkarikone",
      "uef_moodle",
      "peppi_lukkarikone",
      "sisu_calendar",
      "timeedit",
      "moodle",
      "generic_ics",
    ] as const) {
      expect(CalendarFeedProviderSchema.parse(provider)).toBe(provider);
    }

    expect(HomeCampusSchema.parse("otaniemi")).toBe("otaniemi");
    expect(SessionCampusSchema.parse("hervanta")).toBe("hervanta");

    const profile = UserProfileSchema.parse({
      id: "u1",
      email: "student@aalto.fi",
      displayName: "Aalto Student",
      homeInstitutionId: "aalto",
      homeCampus: "otaniemi",
    });
    expect(profile.homeInstitutionId).toBe("aalto");

    const semester = SemesterSchema.parse({
      id: "sem1",
      name: "Autumn 2026",
      academicYear: "2026-2027",
      term: "autumn",
      institutionId: "aalto",
    });
    expect(semester.institutionId).toBe("aalto");

    const feed = CalendarFeedSchema.parse({
      id: "f1",
      semesterId: "sem1",
      institutionId: "helsinki",
      provider: "sisu_calendar",
      label: "HY Sisu Cross-Study",
      maskedUrl: "https://sisu.helsinki.fi/••••1234",
      createdAt: "2026-09-01T08:00:00.000Z",
    });
    expect(feed.institutionId).toBe("helsinki");
  });
});
