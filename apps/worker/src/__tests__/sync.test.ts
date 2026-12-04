import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  calendarFeeds,
  createDb,
  createDbPool,
  feedSyncRuns,
  notifications,
  runMigrations,
  scenarios,
  semesters,
  users,
} from "@uef-planner/db";
import { encryptFeedUrl } from "@uef-planner/uef-connectors";
import { syncCalendarFeed } from "../sync.js";

describe("apps/worker — syncCalendarFeed & diffTimetableChange", () => {
  const { db, pool } = createDb(createDbPool());
  const keyHex = crypto.randomBytes(32).toString("hex");
  const testEmail = `worker.${crypto.randomBytes(4).toString("hex")}@uef.example`;

  beforeAll(async () => {
    await runMigrations();
  });

  afterAll(async () => {
    await db.delete(users).where(eq(users.email, testEmail));
    await pool.end();
  });

  it("syncs ICS feed, detects rescheduled session + new conflict, and persists notifications & run logs", async () => {
    const [user] = await db
      .insert(users)
      .values({
        email: testEmail,
        passwordHash: "$argon2id$test-hash",
        displayName: "Worker Test Student",
      })
      .returning();

    const [semester] = await db
      .insert(semesters)
      .values({
        userId: user!.id,
        name: "Autumn 2026 Worker Test",
        academicYear: "2026-2027",
        term: "autumn",
      })
      .returning();

    await db.insert(scenarios).values({
      semesterId: semester!.id,
      userId: user!.id,
      name: "Active Plan",
      isActive: true,
      isBaseline: true,
    });

    const [feed] = await db
      .insert(calendarFeeds)
      .values({
        userId: user!.id,
        semesterId: semester!.id,
        provider: "uef_lukkarikone",
        label: "Test Lukkarikone Feed",
        urlEncrypted: encryptFeedUrl("https://lukkarit.uef.fi/ical/test-token-1234", keyHex),
      })
      .returning();

    // Initial ICS: 2 non-overlapping courses on Monday
    const icsV1 = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:course-a-session-1",
      "SUMMARY:3513142 Forest Bioeconomy Lecture",
      "LOCATION:Borealis BOR101",
      "DTSTART;TZID=Europe/Helsinki:20260907T081500",
      "DTEND;TZID=Europe/Helsinki:20260907T100000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:course-b-session-1",
      "SUMMARY:3621310 Data Science Lecture",
      "LOCATION:Borealis BOR101",
      "DTSTART;TZID=Europe/Helsinki:20260907T121500",
      "DTEND;TZID=Europe/Helsinki:20260907T140000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const run1 = await syncCalendarFeed(db, feed!.id, {
      encryptionKeyHex: keyHex,
      icsContentOverride: icsV1,
    });
    expect(run1.eventsAdded).toBe(2);
    expect(run1.conflictsIntroduced).toBe(0);

    // Second ICS: Course B moves to 08:15-10:00, overlapping Course A!
    const icsV2 = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:course-a-session-1",
      "SUMMARY:3513142 Forest Bioeconomy Lecture",
      "LOCATION:Borealis BOR101",
      "DTSTART;TZID=Europe/Helsinki:20260907T081500",
      "DTEND;TZID=Europe/Helsinki:20260907T100000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:course-b-session-1",
      "SUMMARY:3621310 Data Science Lecture",
      "LOCATION:Borealis BOR101",
      "DTSTART;TZID=Europe/Helsinki:20260907T081500",
      "DTEND;TZID=Europe/Helsinki:20260907T100000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const run2 = await syncCalendarFeed(db, feed!.id, {
      encryptionKeyHex: keyHex,
      icsContentOverride: icsV2,
    });
    expect(run2.eventsUpdated).toBe(1);
    expect(run2.conflictsIntroduced).toBe(1);

    const runRows = await db
      .select()
      .from(feedSyncRuns)
      .where(eq(feedSyncRuns.feedId, feed!.id));
    expect(runRows).toHaveLength(2);
    expect(runRows.every((r) => r.status === "success")).toBe(true);

    const notifRows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user!.id));
    const types = notifRows.map((n) => n.type);
    expect(types).toContain("session_rescheduled");
    expect(types).toContain("new_conflict");
  });
});
