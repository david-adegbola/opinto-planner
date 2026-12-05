import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eq } from "drizzle-orm";
import { DEMO_SOURCE_TYPE } from "@uef-planner/domain";
import { createDb, createDbPool } from "./client.js";
import {
  courses,
  notifications,
  platformAnnouncements,
  scenarios,
  scenarioSelections,
  semesters,
  teachingGroups,
  teachingSessions,
  users,
} from "./schema/index.js";

const __filename = fileURLToPath(import.meta.url);

export const DEMO_USER_EMAIL = "demo.student@uef.example";
export const ADMIN_SEED_EMAIL = "admin@opinto.fi";
const DEFAULT_ADMIN_SEED_PASSWORD = "OpintoAdmin2026!";
const DEFAULT_ADMIN_PASSWORD_HASH =
  "$argon2id$v=19$m=19456,t=2,p=1$ktzjrQm393eaAYxZgggVcQ$In3x2yWnKS1OQ/5kcJatjX/7yAc5OHLm4CXtrfm5ofY";
const DEMO_SOURCE_REF = "demo:uef-sufobe-ds-autumn-2026";
const WELCOME_ANNOUNCEMENT_TITLE = "Welcome to Opinto — Finnish Academic Schedule Planner";

async function hashSeedPassword(plain: string): Promise<string> {
  try {
    const req = createRequire(
      path.resolve(path.dirname(__filename), "../../../apps/api/package.json"),
    );
    const argon2 = req("@node-rs/argon2") as {
      hash: (password: string, options?: Record<string, unknown>) => Promise<string>;
    };
    return await argon2.hash(plain, {
      algorithm: 2,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
  } catch {
    if (plain === DEFAULT_ADMIN_SEED_PASSWORD) {
      return DEFAULT_ADMIN_PASSWORD_HASH;
    }
    throw new Error(
      "Unable to load @node-rs/argon2 to hash custom ADMIN_SEED_PASSWORD during seed.",
    );
  }
}

function helsinkiIso(dateStr: string, timeStr: string, offset: "+03:00" | "+02:00"): Date {
  return new Date(`${dateStr}T${timeStr}:00${offset}`);
}

/**
 * Generates weekly recurring dates (YYYY-MM-DD) starting from startDate for `count` weeks.
 */
function weeklyDates(startDate: string, count: number): string[] {
  const result: string[] = [];
  const base = new Date(`${startDate}T12:00:00Z`);
  for (let i = 0; i < count; i++) {
    const d = new Date(base.getTime() + i * 7 * 24 * 60 * 60 * 1000);
    result.push(d.toISOString().slice(0, 10));
  }
  return result;
}

/**
 * Returns the Europe/Helsinki UTC offset for a given 2026 autumn date.
 * In 2026, EEST (+03:00) ends on Sunday 2026-10-25 at 04:00 EEST.
 */
function autumn2026Offset(dateStr: string): "+03:00" | "+02:00" {
  return dateStr < "2026-10-25" ? "+03:00" : "+02:00";
}

export async function seedDemoData(connectionString?: string): Promise<void> {
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("Demo data seeding is disabled in production.");
  }

  const { db, pool } = createDb(connectionString ? createDbPool(connectionString) : undefined);

  try {
    console.log("[@uef-planner/db] Seeding realistic UEF SuFoBe + Data Science demo data...");

    // Idempotent: remove existing demo user (cascades all demo semesters/courses/scenarios)
    await db.delete(users).where(eq(users.email, DEMO_USER_EMAIL));

    const [demoUser] = await db
      .insert(users)
      .values({
        email: DEMO_USER_EMAIL,
        // Placeholder non-loginable hash for demo account; Phase 3 auth replaces/uses Argon2id
        passwordHash: "$argon2id$demo-account-not-for-production-login",
        displayName: "Aino Korhonen (Demo)",
        role: "student",
        accountStatus: "active",
        emailVerifiedAt: new Date(),
        homeCampus: "joensuu",
        majorProgramme: "Bachelor's Degree Programme in Sustainable Forest Bioeconomy (SuFoBe)",
        minorProgramme: "Data Science, Basic Studies (25 ECTS)",
      })
      .returning();

    if (!demoUser) {
      throw new Error("Failed to insert demo user");
    }

    const [semester] = await db
      .insert(semesters)
      .values({
        userId: demoUser.id,
        name: "Autumn 2026 (Demo)",
        academicYear: "2026-2027",
        term: "autumn",
        targetEcts: "30.0",
        periodsJson: [
          { id: "P1", label: "Period 1", startDate: "2026-09-07", endDate: "2026-10-23" },
          { id: "P2", label: "Period 2", startDate: "2026-10-26", endDate: "2026-12-18" },
        ],
        isActive: true,
        isDemo: true,
      })
      .returning();

    if (!semester) {
      throw new Error("Failed to insert demo semester");
    }

    const syncedAt = new Date("2026-08-25T09:00:00Z");

    // 6 realistic Joensuu courses (30 ECTS total: 20 Major SuFoBe + 10 Minor Data Science)
    const insertedCourses = await db
      .insert(courses)
      .values([
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3513142",
          title: "Introduction to Sustainable Forest Bioeconomy",
          ects: "5.0",
          role: "major",
          programmeName: "Sustainable Forest Bioeconomy (SuFoBe)",
          periodTags: ["P1"],
          campus: "joensuu",
          colourToken: "forest",
          description:
            "Foundations of boreal forest bioeconomy, wood value chains, and ecosystem services.",
          assessmentInfo: "Written exam (60%) + seminar report (40%).",
          coordinatorName: "Prof. Mikko Laine",
          coordinatorEmail: "mikko.laine@uef.example",
          attendancePolicy: "flexible",
          attendancePolicySource: DEMO_SOURCE_TYPE,
          recordingsAvailable: "yes",
          recordingsSource: DEMO_SOURCE_TYPE,
          remoteAvailable: "no",
          remoteSource: DEMO_SOURCE_TYPE,
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3513210",
          title: "Forest Ecology and Silviculture",
          ects: "5.0",
          role: "major",
          programmeName: "Sustainable Forest Bioeconomy (SuFoBe)",
          periodTags: ["P1", "P2"],
          campus: "joensuu",
          colourToken: "moss",
          description:
            "Boreal forest dynamics, regeneration, and silvicultural management systems.",
          assessmentInfo: "Field lab report (50%) + final exam (50%).",
          coordinatorName: "Dr. Sanna Nieminen",
          coordinatorEmail: "sanna.nieminen@uef.example",
          attendancePolicy: "compulsory",
          attendancePolicySource: DEMO_SOURCE_TYPE,
          recordingsAvailable: "no",
          recordingsSource: DEMO_SOURCE_TYPE,
          remoteAvailable: "no",
          remoteSource: DEMO_SOURCE_TYPE,
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3513245",
          title: "GIS and Remote Sensing in Forestry",
          ects: "5.0",
          role: "major",
          programmeName: "Sustainable Forest Bioeconomy (SuFoBe)",
          periodTags: ["P1"],
          campus: "joensuu",
          colourToken: "pine",
          description: "Spatial analysis, LiDAR forest inventory, and QGIS practical labs.",
          assessmentInfo: "Compulsory GIS lab exercises (70%) + project (30%).",
          coordinatorName: "Dr. Pekka Heikkinen",
          coordinatorEmail: "pekka.heikkinen@uef.example",
          attendancePolicy: "compulsory",
          attendancePolicySource: DEMO_SOURCE_TYPE,
          recordingsAvailable: "no",
          recordingsSource: DEMO_SOURCE_TYPE,
          remoteAvailable: "no",
          remoteSource: DEMO_SOURCE_TYPE,
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3513315",
          title: "Forest Economics and Bioeconomy Policy",
          ects: "5.0",
          role: "major",
          programmeName: "Sustainable Forest Bioeconomy (SuFoBe)",
          periodTags: ["P2"],
          campus: "joensuu",
          colourToken: "amber",
          description: "Timber markets, EU LULUCF policy, and bioeconomy investment valuation.",
          assessmentInfo: "Policy brief (40%) + exam (60%).",
          coordinatorName: "Dr. Katriina Virtanen",
          coordinatorEmail: "katriina.virtanen@uef.example",
          attendancePolicy: "unknown",
          attendancePolicySource: "unverified_assumption",
          recordingsAvailable: "unknown",
          recordingsSource: "unverified_assumption",
          remoteAvailable: "unknown",
          remoteSource: "unverified_assumption",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3621310",
          title: "Introduction to Data Science & Python",
          ects: "5.0",
          role: "minor",
          programmeName: "Data Science, Basic Studies",
          periodTags: ["P1"],
          campus: "joensuu",
          colourToken: "indigo",
          description: "Python data analysis with pandas, NumPy, and exploratory visualization.",
          assessmentInfo: "Weekly coding exercises (50%) + exam (50%).",
          coordinatorName: "Dr. Ville Mäkinen",
          coordinatorEmail: "ville.makinen@uef.example",
          attendancePolicy: "flexible",
          attendancePolicySource: DEMO_SOURCE_TYPE,
          recordingsAvailable: "yes",
          recordingsSource: DEMO_SOURCE_TYPE,
          remoteAvailable: "yes",
          remoteSource: DEMO_SOURCE_TYPE,
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          code: "3621420",
          title: "Statistical Inference for Data Science",
          ects: "5.0",
          role: "minor",
          programmeName: "Data Science, Basic Studies",
          periodTags: ["P2"],
          campus: "joensuu",
          colourToken: "sky",
          description:
            "Probability distributions, hypothesis testing, regression, and R/Python labs.",
          assessmentInfo: "Workshops (30%) + final exam (70%).",
          coordinatorName: "Dr. Laura Koskinen",
          coordinatorEmail: "laura.koskinen@uef.example",
          attendancePolicy: "flexible",
          attendancePolicySource: DEMO_SOURCE_TYPE,
          recordingsAvailable: "yes",
          recordingsSource: DEMO_SOURCE_TYPE,
          remoteAvailable: "no",
          remoteSource: DEMO_SOURCE_TYPE,
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
          lastSyncedAt: syncedAt,
          isDemo: true,
        },
      ])
      .returning();

    const byCode = new Map(insertedCourses.map((c) => [c.code, c]));
    const sufobeIntro = byCode.get("3513142")!;
    const forestEco = byCode.get("3513210")!;
    const gisCourse = byCode.get("3513245")!;
    const forestEcon = byCode.get("3513315")!;
    const dsPython = byCode.get("3621310")!;
    const dsStats = byCode.get("3621420")!;

    // Teaching groups (including multiple alternative exercise/lab groups!)
    const insertedGroups = await db
      .insert(teachingGroups)
      .values([
        {
          courseId: sufobeIntro.id,
          name: "Lectures",
          groupCode: "LEC",
          activityType: "lecture",
          isRequiredComponent: true,
          componentSlot: "lecture",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: forestEco.id,
          name: "Lectures",
          groupCode: "LEC",
          activityType: "lecture",
          isRequiredComponent: true,
          componentSlot: "lecture",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: gisCourse.id,
          name: "GIS Lab Group A",
          groupCode: "LAB-A",
          activityType: "lab",
          isRequiredComponent: true,
          componentSlot: "lab",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: gisCourse.id,
          name: "GIS Lab Group B",
          groupCode: "LAB-B",
          activityType: "lab",
          isRequiredComponent: true,
          componentSlot: "lab",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: forestEcon.id,
          name: "Lectures",
          groupCode: "LEC",
          activityType: "lecture",
          isRequiredComponent: true,
          componentSlot: "lecture",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: dsPython.id,
          name: "Lectures",
          groupCode: "LEC",
          activityType: "lecture",
          isRequiredComponent: true,
          componentSlot: "lecture",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: dsPython.id,
          name: "Python Exercise Group 1",
          groupCode: "EX-1",
          activityType: "workshop",
          isRequiredComponent: true,
          componentSlot: "exercise",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: dsPython.id,
          name: "Python Exercise Group 2",
          groupCode: "EX-2",
          activityType: "workshop",
          isRequiredComponent: true,
          componentSlot: "exercise",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: dsPython.id,
          name: "Python Exercise Group 3",
          groupCode: "EX-3",
          activityType: "workshop",
          isRequiredComponent: true,
          componentSlot: "exercise",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
        {
          courseId: dsStats.id,
          name: "Lectures",
          groupCode: "LEC",
          activityType: "lecture",
          isRequiredComponent: true,
          componentSlot: "lecture",
          sourceType: DEMO_SOURCE_TYPE,
          sourceRef: DEMO_SOURCE_REF,
        },
      ])
      .returning();

    const findGroup = (courseId: string, groupCode: string) => {
      const g = insertedGroups.find((x) => x.courseId === courseId && x.groupCode === groupCode);
      if (!g) throw new Error(`Missing group ${groupCode}`);
      return g;
    };

    const gSufobeLec = findGroup(sufobeIntro.id, "LEC");
    const gForestEcoLec = findGroup(forestEco.id, "LEC");
    const gGisLabA = findGroup(gisCourse.id, "LAB-A");
    const gGisLabB = findGroup(gisCourse.id, "LAB-B");
    const gForestEconLec = findGroup(forestEcon.id, "LEC");
    const gDsPythonLec = findGroup(dsPython.id, "LEC");
    const gDsPythonEx1 = findGroup(dsPython.id, "EX-1");
    const gDsPythonEx2 = findGroup(dsPython.id, "EX-2");
    const gDsPythonEx3 = findGroup(dsPython.id, "EX-3");
    const gDsStatsLec = findGroup(dsStats.id, "LEC");

    const sessionsToInsert: (typeof teachingSessions.$inferInsert)[] = [];

    // Period 1 (6 weeks: Mon 2026-09-07 to Fri 2026-10-16)
    const p1Mondays = weeklyDates("2026-09-07", 6);
    const p1Tuesdays = weeklyDates("2026-09-08", 6);
    const p1Wednesdays = weeklyDates("2026-09-09", 6);
    const p1Thursdays = weeklyDates("2026-09-10", 6);

    for (const date of p1Mondays) {
      const off = autumn2026Offset(date);
      // Forest Ecology 08:15-10:00 in Borealis BOR150
      sessionsToInsert.push({
        teachingGroupId: gForestEcoLec.id,
        courseId: forestEco.id,
        title: "Forest Ecology Lecture",
        activityType: "lecture",
        startAt: helsinkiIso(date, "08:15", off),
        endAt: helsinkiIso(date, "10:00", off),
        campus: "joensuu",
        building: "Borealis",
        room: "BOR150",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
      // Data Science Lecture 10:10-12:00 in Carelia C2 (tight 10-min switch from Borealis!)
      sessionsToInsert.push({
        teachingGroupId: gDsPythonLec.id,
        courseId: dsPython.id,
        title: "Data Science & Python Lecture",
        activityType: "lecture",
        startAt: helsinkiIso(date, "10:10", off),
        endAt: helsinkiIso(date, "12:00", off),
        campus: "joensuu",
        building: "Carelia",
        room: "C2",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    for (const date of p1Tuesdays) {
      const off = autumn2026Offset(date);
      sessionsToInsert.push({
        teachingGroupId: gSufobeLec.id,
        courseId: sufobeIntro.id,
        title: "Sustainable Forest Bioeconomy Lecture",
        activityType: "lecture",
        startAt: helsinkiIso(date, "10:15", off),
        endAt: helsinkiIso(date, "12:00", off),
        campus: "joensuu",
        building: "Borealis",
        room: "BOR101",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    for (const date of p1Wednesdays) {
      const off = autumn2026Offset(date);
      // GIS Lab Group A: Wed 12:15-14:00 (Metria M102)
      sessionsToInsert.push({
        teachingGroupId: gGisLabA.id,
        courseId: gisCourse.id,
        title: "GIS & Remote Sensing Lab (Group A)",
        activityType: "lab",
        startAt: helsinkiIso(date, "12:15", off),
        endAt: helsinkiIso(date, "14:00", off),
        campus: "joensuu",
        building: "Metria",
        room: "M102",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
      // Python Exercise Group 1: Wed 12:15-14:00 (Natura N100) — COMPLETE OVERLAP with GIS Lab A!
      sessionsToInsert.push({
        teachingGroupId: gDsPythonEx1.id,
        courseId: dsPython.id,
        title: "Python Exercise Group 1",
        activityType: "workshop",
        startAt: helsinkiIso(date, "12:15", off),
        endAt: helsinkiIso(date, "14:00", off),
        campus: "joensuu",
        building: "Natura",
        room: "N100",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
      // Python Exercise Group 3: Wed 13:30-15:00 — partial overlap with GIS Lab A
      sessionsToInsert.push({
        teachingGroupId: gDsPythonEx3.id,
        courseId: dsPython.id,
        title: "Python Exercise Group 3",
        activityType: "workshop",
        startAt: helsinkiIso(date, "13:30", off),
        endAt: helsinkiIso(date, "15:00", off),
        campus: "joensuu",
        building: "Natura",
        room: "N100",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    for (const date of p1Thursdays) {
      const off = autumn2026Offset(date);
      // Python Exercise Group 2: Thu 14:15-16:00 — CONFLICT-FREE alternative!
      sessionsToInsert.push({
        teachingGroupId: gDsPythonEx2.id,
        courseId: dsPython.id,
        title: "Python Exercise Group 2",
        activityType: "workshop",
        startAt: helsinkiIso(date, "14:15", off),
        endAt: helsinkiIso(date, "16:00", off),
        campus: "joensuu",
        building: "Natura",
        room: "N100",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
      // GIS Lab Group B: Thu 10:15-12:00 — CONFLICT-FREE alternative!
      sessionsToInsert.push({
        teachingGroupId: gGisLabB.id,
        courseId: gisCourse.id,
        title: "GIS & Remote Sensing Lab (Group B)",
        activityType: "lab",
        startAt: helsinkiIso(date, "10:15", off),
        endAt: helsinkiIso(date, "12:00", off),
        campus: "joensuu",
        building: "Metria",
        room: "M102",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    // Period 2 (6 weeks: Mon 2026-10-26 to Fri 2026-12-04 — EET +02:00 after DST switch)
    const p2Tuesdays = weeklyDates("2026-10-27", 6);
    const p2Thursdays = weeklyDates("2026-10-29", 6);

    for (const date of p2Tuesdays) {
      const off = autumn2026Offset(date);
      sessionsToInsert.push({
        teachingGroupId: gForestEconLec.id,
        courseId: forestEcon.id,
        title: "Forest Economics & Policy Lecture",
        activityType: "lecture",
        startAt: helsinkiIso(date, "10:15", off),
        endAt: helsinkiIso(date, "12:00", off),
        campus: "joensuu",
        building: "Borealis",
        room: "BOR101",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    for (const date of p2Thursdays) {
      const off = autumn2026Offset(date);
      sessionsToInsert.push({
        teachingGroupId: gDsStatsLec.id,
        courseId: dsStats.id,
        title: "Statistical Inference Lecture",
        activityType: "lecture",
        startAt: helsinkiIso(date, "12:15", off),
        endAt: helsinkiIso(date, "14:00", off),
        campus: "joensuu",
        building: "Natura",
        room: "N100",
        isOnline: false,
        isCancelled: false,
        sourceType: DEMO_SOURCE_TYPE,
        lastSyncedAt: syncedAt,
      });
    }

    await db.insert(teachingSessions).values(sessionsToInsert);

    // Scenarios: Baseline (has GIS Lab A vs Python Ex 1 conflict) + Scenario B (switches to Python Ex 2)
    const [baselineScenario, resolvedScenario] = await db
      .insert(scenarios)
      .values([
        {
          semesterId: semester.id,
          userId: demoUser.id,
          name: "Current Plan (Baseline)",
          description:
            "Default Autumn 2026 SuFoBe Major + Data Science Minor selection (contains GIS Lab A vs Python Ex 1 conflict).",
          isActive: true,
          isBaseline: true,
        },
        {
          semesterId: semester.id,
          userId: demoUser.id,
          name: "Scenario B: Switch to Python Group 2",
          description:
            "Resolves the Wednesday GIS Lab clash by switching Data Science Exercise to Group 2 on Thursdays.",
          isActive: false,
          isBaseline: false,
        },
      ])
      .returning();

    if (!baselineScenario || !resolvedScenario) {
      throw new Error("Failed to insert demo scenarios");
    }

    const commonGroups = [
      gSufobeLec,
      gForestEcoLec,
      gGisLabA,
      gForestEconLec,
      gDsPythonLec,
      gDsStatsLec,
    ];

    await db.insert(scenarioSelections).values([
      ...commonGroups.map((g) => ({
        scenarioId: baselineScenario.id,
        courseId: g.courseId,
        teachingGroupId: g.id,
        isIncluded: true,
      })),
      {
        scenarioId: baselineScenario.id,
        courseId: gDsPythonEx1.courseId,
        teachingGroupId: gDsPythonEx1.id,
        isIncluded: true,
      },
      ...commonGroups.map((g) => ({
        scenarioId: resolvedScenario.id,
        courseId: g.courseId,
        teachingGroupId: g.id,
        isIncluded: true,
      })),
      {
        scenarioId: resolvedScenario.id,
        courseId: gDsPythonEx2.courseId,
        teachingGroupId: gDsPythonEx2.id,
        isIncluded: true,
      },
    ]);

    await db.insert(notifications).values({
      userId: demoUser.id,
      semesterId: semester.id,
      type: "new_conflict",
      severity: "warning",
      title: "Demo Data Loaded: 1 Recurring Lab/Exercise Conflict Detected",
      body: "GIS Lab Group A (3513245) overlaps with Python Exercise Group 1 (3621310) on 6 Wednesdays. Alternative conflict-free groups are available.",
      metadataJson: { isDemo: true, sourceRef: DEMO_SOURCE_REF },
      isRead: false,
    });

    // Idempotently seed 1 active welcome announcement
    const existingAnnouncements = await db
      .select({ id: platformAnnouncements.id })
      .from(platformAnnouncements)
      .where(eq(platformAnnouncements.title, WELCOME_ANNOUNCEMENT_TITLE))
      .limit(1);

    if (existingAnnouncements.length === 0) {
      await db.insert(platformAnnouncements).values({
        title: WELCOME_ANNOUNCEMENT_TITLE,
        body: "Connect your Peppi/Lukkarikone, Sisu, TimeEdit, or Moodle calendar feeds to detect timetable overlaps and compare conflict-free scenarios across all 35 Finnish higher education institutions.",
        severity: "info",
        isActive: true,
        createdByUserId: null,
      });
    }

    console.log(
      `[@uef-planner/db] Seeded demo user (${DEMO_USER_EMAIL}), 6 courses (30 ECTS), ${sessionsToInsert.length} sessions, 2 scenarios, and welcome announcement.`,
    );
  } finally {
    await pool.end();
  }
}

export async function seedLocalAdmin(connectionString?: string): Promise<void> {
  if (process.env["NODE_ENV"] === "production") {
    throw new Error("Local administrator seeding is disabled in production.");
  }

  const { db, pool } = createDb(connectionString ? createDbPool(connectionString) : undefined);

  try {
    const existingAdmin = await db
      .select()
      .from(users)
      .where(eq(users.email, ADMIN_SEED_EMAIL))
      .limit(1);

    if (existingAdmin[0]) {
      if (
        existingAdmin[0].role !== "admin" ||
        existingAdmin[0].accountStatus !== "active" ||
        !existingAdmin[0].emailVerifiedAt
      ) {
        throw new Error(
          `Refusing to promote existing account "${ADMIN_SEED_EMAIL}" to administrator.`,
        );
      }
      return;
    }

    const adminPassword = process.env["ADMIN_SEED_PASSWORD"] ?? DEFAULT_ADMIN_SEED_PASSWORD;
    const passwordHash = await hashSeedPassword(adminPassword);
    await db.insert(users).values({
      email: ADMIN_SEED_EMAIL,
      passwordHash,
      displayName: "Opinto Platform Admin",
      role: "admin",
      accountStatus: "active",
      emailVerifiedAt: new Date(),
      homeInstitutionId: "uef",
      homeCampus: "joensuu",
    });
  } finally {
    await pool.end();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  seedDemoData()
    .then(() => seedLocalAdmin())
    .catch((err) => {
      console.error("[@uef-planner/db] Seed failed:", err);
      process.exit(1);
    });
}
