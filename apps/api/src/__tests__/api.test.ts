import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  ADMIN_SEED_EMAIL,
  calendarFeeds,
  courses,
  createDb,
  createDbPool,
  platformAnnouncements,
  runMigrations,
  seedDemoData,
  seedLocalAdmin,
  teachingGroups,
  teachingSessions,
  users,
} from "@uef-planner/db";
import type { FastifyInstance } from "fastify";
import { buildApp } from "../app.js";

function extractCookieHeader(setCookie: string | string[] | undefined): string {
  if (!setCookie) return "";
  const list = Array.isArray(setCookie) ? setCookie : [setCookie];
  return list.map((c) => c.split(";")[0]!).join("; ");
}

describe("apps/api — Auth, Tenant Isolation, Masked Feeds & Deterministic Conflicts", () => {
  let app: FastifyInstance;
  const createdEmails: string[] = [];
  const enqueuedJobs: Array<{ feedId: string; userId: string; trigger: string }> = [];
  const { db, pool } = createDb(createDbPool());

  beforeAll(async () => {
    await runMigrations();
    app = await buildApp({
      db,
      config: {
        enableRateLimit: false,
        cookieSecure: false,
        feedEncryptionKeyHex: crypto.randomBytes(32).toString("hex"),
      },
      enqueueFeedSync: async (payload) => {
        enqueuedJobs.push(payload);
        return `test-job-${enqueuedJobs.length}`;
      },
      dnsLookup: async (hostname) => {
        if (
          hostname === "lukkarit.uef.fi" ||
          hostname === "sisu.aalto.fi" ||
          hostname === "sisu.helsinki.fi"
        ) {
          return [{ address: "193.167.189.20", family: 4 }];
        }
        return [{ address: "10.0.0.9", family: 4 }];
      },
    });
  });

  afterAll(async () => {
    for (const email of createdEmails) {
      await db.delete(users).where(eq(users.email, email));
    }
    await app.close();
    await pool.end();
  });

  it("returns ok on GET /health", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ status: "ok", service: "api" });
  });

  it("does not expose demo endpoints when demo mode is disabled", async () => {
    const productionApp = await buildApp({
      db,
      config: {
        enableDemoMode: false,
        enableRateLimit: false,
        cookieSecure: true,
        feedEncryptionKeyHex: crypto.randomBytes(32).toString("hex"),
      },
    });

    try {
      const login = await productionApp.inject({ method: "POST", url: "/api/demo/login" });
      const reset = await productionApp.inject({ method: "POST", url: "/api/demo/reset" });
      expect(login.statusCode).toBe(404);
      expect(reset.statusCode).toBe(404);
    } finally {
      await productionApp.close();
    }
  });

  it("returns only public released SemVer versions on GET /api/releases", async () => {
    const res = await app.inject({ method: "GET", url: "/api/releases" });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.latestVersion).toMatch(/^\d+\.\d+\.\d+$/);
    expect(Array.isArray(body.releases)).toBe(true);
    expect(body.releases.length).toBeGreaterThanOrEqual(3);
    for (const entry of body.releases) {
      expect(entry.status).toBeUndefined();
      expect(entry.visibility).toBeUndefined();
    }
  });

  it("handles register, /me, logout, login, and enforces strict tenant isolation", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const emailA = `alice.${suffix}@uef.example`;
    const emailB = `bob.${suffix}@uef.example`;
    createdEmails.push(emailA, emailB);

    // 1. Register User A
    const regA = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: emailA,
        password: "StrongPassword123!",
        displayName: "Alice Student",
        homeCampus: "joensuu",
        majorProgram: "SuFoBe",
        minorProgram: "Data Science",
      },
    });
    expect(regA.statusCode).toBe(201);
    const cookieA = extractCookieHeader(regA.headers["set-cookie"]);
    expect(cookieA).toContain("opinto_session=");
    expect(regA.json().user.email).toBe(emailA);

    // 2. GET /api/auth/me authenticated + default semester auto-bootstrapped on register
    const meA = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookieA },
    });
    expect(meA.statusCode).toBe(200);
    expect(meA.json().user.email).toBe(emailA);

    const initialSemsA = await app.inject({
      method: "GET",
      url: "/api/semesters",
      headers: { cookie: cookieA },
    });
    expect(initialSemsA.statusCode).toBe(200);
    expect(initialSemsA.json().semesters.length).toBeGreaterThanOrEqual(1);

    // 3. Create a semester as User A
    const semRes = await app.inject({
      method: "POST",
      url: "/api/semesters",
      headers: { cookie: cookieA },
      payload: {
        name: "Autumn 2026 Private",
        academicYear: "2026-2027",
        term: "autumn",
        targetEcts: 30,
      },
    });
    expect(semRes.statusCode).toBe(201);
    const semesterIdA = semRes.json().semester.id as string;

    // 4. Register User B and verify User B CANNOT access User A's semester
    const regB = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: emailB,
        password: "AnotherStrongPassword123!",
        displayName: "Bob Student",
      },
    });
    expect(regB.statusCode).toBe(201);
    const cookieB = extractCookieHeader(regB.headers["set-cookie"]);

    const crossTenantOverview = await app.inject({
      method: "GET",
      url: `/api/semesters/${semesterIdA}/overview`,
      headers: { cookie: cookieB },
    });
    expect(crossTenantOverview.statusCode).toBe(404);

    // 5. Logout User A and verify /me returns 401
    const logoutRes = await app.inject({
      method: "POST",
      url: "/api/auth/logout",
      headers: { cookie: cookieA },
    });
    expect(logoutRes.statusCode).toBe(200);

    const meAfterLogout = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookieA },
    });
    expect(meAfterLogout.statusCode).toBe(401);

    // 6. Login back in as User A
    const loginRes = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        email: emailA,
        password: "StrongPassword123!",
      },
    });
    expect(loginRes.statusCode).toBe(200);
    expect(loginRes.json().user.email).toBe(emailA);
  });

  it("blocks SSRF feed URLs and masks stored feed URLs in GET /api/feeds", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `feeds.${suffix}@uef.example`;
    createdEmails.push(email);

    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email,
        password: "FeedPassword123!",
        displayName: "Feed Tester",
      },
    });
    const cookie = extractCookieHeader(reg.headers["set-cookie"]);

    const semRes = await app.inject({
      method: "POST",
      url: "/api/semesters",
      headers: { cookie },
      payload: {
        name: "Autumn 2026 Feeds",
        academicYear: "2026-2027",
        term: "autumn",
      },
    });
    const semesterId = semRes.json().semester.id as string;

    // SSRF attempt must be rejected with 400
    const ssrfRes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie },
      payload: {
        semesterId,
        provider: "uef_lukkarikone",
        label: "Bad Feed",
        url: "https://127.0.0.1/secret.ics",
      },
    });
    expect(ssrfRes.statusCode).toBe(400);

    // Valid HTTPS feed URL is encrypted and returned masked ONLY
    const secretToken = "very-secret-bearer-token-9876";
    const createFeedRes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie },
      payload: {
        semesterId,
        provider: "uef_lukkarikone",
        label: "My UEF Lukkarikone",
        url: `https://lukkarit.uef.fi/ical/${secretToken}`,
      },
    });
    expect(createFeedRes.statusCode).toBe(201);
    const createdFeed = createFeedRes.json().feed;
    expect(createdFeed.maskedUrl).toBe("https://lukkarit.uef.fi/ical/••••9876");
    expect(JSON.stringify(createFeedRes.json())).not.toContain(secretToken);

    // GET /api/feeds must also never leak raw token
    const listFeedsRes = await app.inject({
      method: "GET",
      url: "/api/feeds",
      headers: { cookie },
    });
    expect(listFeedsRes.statusCode).toBe(200);
    expect(JSON.stringify(listFeedsRes.json())).not.toContain(secretToken);
    expect(listFeedsRes.json().feeds[0].maskedUrl).toBe("https://lukkarit.uef.fi/ical/••••9876");
  });

  it("evaluates deterministic conflicts on seeded demo account via /api/demo/login and overview", async () => {
    const demoLogin = await app.inject({
      method: "POST",
      url: "/api/demo/login",
    });
    expect(demoLogin.statusCode).toBe(200);
    const cookie = extractCookieHeader(demoLogin.headers["set-cookie"]);

    const semRes = await app.inject({
      method: "GET",
      url: "/api/semesters",
      headers: { cookie },
    });
    expect(semRes.statusCode).toBe(200);
    const demoSem = semRes.json().semesters[0];
    expect(demoSem).toBeDefined();

    const overviewRes = await app.inject({
      method: "GET",
      url: `/api/semesters/${demoSem.id}/overview`,
      headers: { cookie },
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json();

    expect(overview.courses.length).toBeGreaterThanOrEqual(6);
    expect(Array.isArray(overview.teachingGroups)).toBe(true);
    expect(overview.teachingGroups.length).toBeGreaterThanOrEqual(10);
    expect(overview.scenarios.length).toBeGreaterThanOrEqual(2);
    expect(overview.evaluation).toBeDefined();
    expect(overview.evaluation.kpis.totalEcts).toBe(30);
    // Baseline demo scenario has GIS Lab A vs Python Ex 1 overlap + tight Borealis->Carelia transition
    expect(overview.evaluation.conflictGroups.length).toBeGreaterThanOrEqual(2);

    // Compare Baseline vs Scenario B
    const [s1, s2] = overview.scenarios;
    const compareRes = await app.inject({
      method: "GET",
      url: `/api/semesters/${demoSem.id}/scenarios/compare?ids=${s1.id},${s2.id}`,
      headers: { cookie },
    });
    expect(compareRes.statusCode).toBe(200);
    expect(compareRes.json().comparison).toBeDefined();
    expect(Array.isArray(compareRes.json().comparisons)).toBe(true);
    expect(compareRes.json().comparisons.length).toBe(1);
    expect(compareRes.json().comparison.switchedGroups.length).toBeGreaterThanOrEqual(1);
  });

  it("lists all 35 Finnish institutions and supports sector and search filtering", async () => {
    const allRes = await app.inject({ method: "GET", url: "/api/institutions" });
    expect(allRes.statusCode).toBe(200);
    const allBody = allRes.json();
    expect(allBody.total).toBe(35);
    expect(allBody.institutions).toHaveLength(35);

    const uniRes = await app.inject({
      method: "GET",
      url: "/api/institutions?sector=university",
    });
    expect(uniRes.statusCode).toBe(200);
    expect(uniRes.json().total).toBe(13);

    const uasRes = await app.inject({
      method: "GET",
      url: "/api/institutions?sector=uas",
    });
    expect(uasRes.statusCode).toBe(200);
    expect(uasRes.json().total).toBe(22);

    const aaltoSearch = await app.inject({
      method: "GET",
      url: "/api/institutions?q=aalto",
    });
    expect(aaltoSearch.statusCode).toBe(200);
    expect(aaltoSearch.json().total).toBeGreaterThanOrEqual(1);
    expect(aaltoSearch.json().institutions[0].id).toBe("aalto");

    const aaltoById = await app.inject({
      method: "GET",
      url: "/api/institutions/aalto",
    });
    expect(aaltoById.statusCode).toBe(200);
    expect(aaltoById.json().institution.shortName).toBe("Aalto");

    const missing = await app.inject({
      method: "GET",
      url: "/api/institutions/does-not-exist",
    });
    expect(missing.statusCode).toBe(404);
  });

  it("supports Finnish institution registration, profile update, cross-study RIPA courses, and feed auto-detection", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `helsinki.${suffix}@helsinki.example`;
    createdEmails.push(email);

    // 1. Register a University of Helsinki student
    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email,
        password: "HelsinkiPassword123!",
        displayName: "Mikko Virtanen",
        homeInstitutionId: "helsinki",
        homeCampus: "kumpula",
        majorProgram: "Computer Science",
        minorProgram: "Machine Learning",
      },
    });
    expect(reg.statusCode).toBe(201);
    expect(reg.json().user.homeInstitutionId).toBe("helsinki");
    expect(reg.json().user.homeCampus).toBe("kumpula");
    const cookie = extractCookieHeader(reg.headers["set-cookie"]);

    // 2. Create semester (inherits user's homeInstitutionId = "helsinki")
    const semRes = await app.inject({
      method: "POST",
      url: "/api/semesters",
      headers: { cookie },
      payload: {
        name: "Autumn 2026 Helsinki",
        academicYear: "2026-2027",
        term: "autumn",
      },
    });
    expect(semRes.statusCode).toBe(201);
    const semester = semRes.json().semester;
    expect(semester.institutionId).toBe("helsinki");

    // 3. Create a cross-institutional RIPA/FITech course hosted at Aalto University
    const courseRes = await app.inject({
      method: "POST",
      url: `/api/semesters/${semester.id}/courses`,
      headers: { cookie },
      payload: {
        code: "CS-E4650",
        title: "Methods of Data Mining",
        ects: 5,
        role: "minor",
        institutionId: "aalto",
        campus: "otaniemi",
        periodTags: ["P1"],
      },
    });
    expect(courseRes.statusCode).toBe(201);
    expect(courseRes.json().course.institutionId).toBe("aalto");

    // 4. Connect a Sisu calendar feed and verify institutionId auto-detection from URL
    const feedRes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie },
      payload: {
        semesterId: semester.id,
        provider: "sisu_calendar",
        label: "Aalto Sisu Cross-Study Feed",
        url: "https://sisu.aalto.fi/ical/secret-token-1234",
      },
    });
    expect(feedRes.statusCode).toBe(201);
    expect(feedRes.json().feed.institutionId).toBe("aalto");
    expect(feedRes.json().feed.provider).toBe("sisu_calendar");

    // 5. Update profile homeInstitutionId via PATCH /api/auth/profile
    const patchProfile = await app.inject({
      method: "PATCH",
      url: "/api/auth/profile",
      headers: { cookie },
      payload: {
        homeInstitutionId: "aalto",
        homeCampus: "otaniemi",
      },
    });
    expect(patchProfile.statusCode).toBe(200);
    expect(patchProfile.json().user.homeInstitutionId).toBe("aalto");
    expect(patchProfile.json().user.homeCampus).toBe("otaniemi");
  });

  it("supports email verification request and confirmation flow", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `verify.${suffix}@uef.example`;
    createdEmails.push(email);

    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email,
        password: "VerifyPassword123!",
        displayName: "Verify Student",
      },
    });
    expect(reg.statusCode).toBe(201);
    expect(reg.json().user.emailVerifiedAt).toBeNull();
    expect(typeof reg.json().verificationPreviewToken).toBe("string");
    const cookie = extractCookieHeader(reg.headers["set-cookie"]);

    // Request a fresh verification token
    const reqRes = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email/request",
      headers: { cookie },
    });
    expect(reqRes.statusCode).toBe(200);
    const token = reqRes.json().verificationPreviewToken as string;
    expect(typeof token).toBe("string");

    // Confirm verification
    const confirmRes = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email/confirm",
      payload: { token },
    });
    expect(confirmRes.statusCode).toBe(200);
    expect(confirmRes.json().ok).toBe(true);
    expect(confirmRes.json().user.emailVerifiedAt).not.toBeNull();

    // Reusing the same token must fail with 400
    const reuseRes = await app.inject({
      method: "POST",
      url: "/api/auth/verify-email/confirm",
      payload: { token },
    });
    expect(reuseRes.statusCode).toBe(400);

    // /api/auth/me now reflects verified timestamp
    const meRes = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie },
    });
    expect(meRes.statusCode).toBe(200);
    expect(meRes.json().user.emailVerifiedAt).not.toBeNull();
  });

  it("handles non-enumerating password reset and revokes all existing sessions", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `reset.${suffix}@uef.example`;
    createdEmails.push(email);

    // Unknown email still returns 200 without leaking existence
    const unknownReset = await app.inject({
      method: "POST",
      url: "/api/auth/password-reset/request",
      payload: { email: `missing.${suffix}@uef.example` },
    });
    expect(unknownReset.statusCode).toBe(200);
    expect(unknownReset.json().ok).toBe(true);
    expect(unknownReset.json().resetPreviewToken).toBeUndefined();

    // Register user and capture active session cookie
    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email,
        password: "OldPassword123!",
        displayName: "Reset Student",
      },
    });
    expect(reg.statusCode).toBe(201);
    const oldCookie = extractCookieHeader(reg.headers["set-cookie"]);

    // Request reset for existing user
    const reqReset = await app.inject({
      method: "POST",
      url: "/api/auth/password-reset/request",
      payload: { email },
    });
    expect(reqReset.statusCode).toBe(200);
    expect(reqReset.json().ok).toBe(true);
    const resetToken = reqReset.json().resetPreviewToken as string;
    expect(typeof resetToken).toBe("string");

    // Confirm reset with new password
    const confirmReset = await app.inject({
      method: "POST",
      url: "/api/auth/password-reset/confirm",
      payload: {
        token: resetToken,
        newPassword: "NewStrongPassword456!",
      },
    });
    expect(confirmReset.statusCode).toBe(200);
    expect(confirmReset.json().ok).toBe(true);

    // Old session must be revoked
    const meOld = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: oldCookie },
    });
    expect(meOld.statusCode).toBe(401);

    // Old password no longer works
    const oldLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email, password: "OldPassword123!" },
    });
    expect(oldLogin.statusCode).toBe(401);

    // New password works
    const newLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email, password: "NewStrongPassword456!" },
    });
    expect(newLogin.statusCode).toBe(200);
    expect(newLogin.json().user.email).toBe(email);
  });

  it("supports change-password, session management, GDPR export (masked feeds), consent, and account deletion", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `gdpr.${suffix}@uef.example`;
    createdEmails.push(email);

    // Register & create a second session
    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      headers: { "user-agent": "Session-Browser-1" },
      payload: {
        email,
        password: "InitialPassword123!",
        displayName: "GDPR Student",
      },
    });
    expect(reg.statusCode).toBe(201);
    const cookie1 = extractCookieHeader(reg.headers["set-cookie"]);

    const login2 = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      headers: { "user-agent": "Session-Browser-2" },
      payload: { email, password: "InitialPassword123!" },
    });
    expect(login2.statusCode).toBe(200);
    const cookie2 = extractCookieHeader(login2.headers["set-cookie"]);

    // List active sessions
    const sessionsRes = await app.inject({
      method: "GET",
      url: "/api/auth/sessions",
      headers: { cookie: cookie2 },
    });
    expect(sessionsRes.statusCode).toBe(200);
    const sessionsList = sessionsRes.json().sessions as Array<{
      id: string;
      userAgent: string | null;
      isCurrent: boolean;
    }>;
    expect(sessionsList).toHaveLength(2);
    const otherSession = sessionsList.find((s) => !s.isCurrent);
    expect(otherSession).toBeDefined();

    // Revoke session 1 from session 2
    const revokeRes = await app.inject({
      method: "DELETE",
      url: `/api/auth/sessions/${otherSession!.id}`,
      headers: { cookie: cookie2 },
    });
    expect(revokeRes.statusCode).toBe(200);

    const me1AfterRevoke = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookie1 },
    });
    expect(me1AfterRevoke.statusCode).toBe(401);

    // Change password while authenticated on session 2
    const changePwRes = await app.inject({
      method: "POST",
      url: "/api/auth/change-password",
      headers: { cookie: cookie2 },
      payload: {
        currentPassword: "InitialPassword123!",
        newPassword: "ChangedPassword789!",
      },
    });
    expect(changePwRes.statusCode).toBe(200);

    // Record GDPR Art. 7 consent
    const consentRes = await app.inject({
      method: "POST",
      url: "/api/auth/consent",
      headers: { cookie: cookie2 },
      payload: {
        consentVersion: "2026-v1",
        preferences: true,
        analytics: false,
      },
    });
    expect(consentRes.statusCode).toBe(201);
    expect(consentRes.json().consent.necessary).toBe(true);
    expect(consentRes.json().consent.preferences).toBe(true);

    // Create a semester + calendar feed with a secret token
    const semRes = await app.inject({
      method: "POST",
      url: "/api/semesters",
      headers: { cookie: cookie2 },
      payload: {
        name: "Autumn 2026 GDPR",
        academicYear: "2026-2027",
        term: "autumn",
      },
    });
    const semesterId = semRes.json().semester.id as string;
    const secretToken = "gdpr-secret-feed-token-4321";

    const feedRes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie: cookie2 },
      payload: {
        semesterId,
        provider: "uef_lukkarikone",
        label: "GDPR Export Test Feed",
        url: `https://lukkarit.uef.fi/ical/${secretToken}`,
      },
    });
    expect(feedRes.statusCode).toBe(201);

    // GDPR Art. 15/20 data export — must include user data & masked feed, NEVER raw token
    const exportRes = await app.inject({
      method: "GET",
      url: "/api/auth/export",
      headers: { cookie: cookie2 },
    });
    expect(exportRes.statusCode).toBe(200);
    const exported = exportRes.json();
    expect(exported.user.email).toBe(email);
    expect(exported.semesters.length).toBeGreaterThanOrEqual(2);
    expect(exported.calendarFeeds).toHaveLength(1);
    expect(exported.calendarFeeds[0].maskedUrl).toBe("https://lukkarit.uef.fi/ical/••••4321");
    expect(exported.consentRecords).toHaveLength(1);
    expect(JSON.stringify(exported)).not.toContain(secretToken);
    expect(JSON.stringify(exported)).not.toContain("passwordHash");

    // GDPR Art. 17 account deletion with wrong password fails
    const badDelete = await app.inject({
      method: "DELETE",
      url: "/api/auth/account",
      headers: { cookie: cookie2 },
      payload: { password: "WrongPassword123!" },
    });
    expect(badDelete.statusCode).toBe(401);

    // Account deletion with correct password succeeds & cascades
    const deleteRes = await app.inject({
      method: "DELETE",
      url: "/api/auth/account",
      headers: { cookie: cookie2 },
      payload: { password: "ChangedPassword789!" },
    });
    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json().ok).toBe(true);

    const meAfterDelete = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookie2 },
    });
    expect(meAfterDelete.statusCode).toBe(401);
  });

  it("does not promote an account matching the local admin email during demo login or reset", async () => {
    const [existingAccount] = await db
      .select()
      .from(users)
      .where(eq(users.email, ADMIN_SEED_EMAIL))
      .limit(1);

    if (!existingAccount) {
      const registration = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          email: ADMIN_SEED_EMAIL,
          password: "StudentPassword123!",
          displayName: "Admin Email Student",
        },
      });
      expect(registration.statusCode).toBe(201);
    }

    const [account] = await db
      .select()
      .from(users)
      .where(eq(users.email, ADMIN_SEED_EMAIL))
      .limit(1);
    expect(account).toBeDefined();
    await db.update(users).set({ role: "student" }).where(eq(users.email, ADMIN_SEED_EMAIL));

    try {
      await seedDemoData();
      const login = await app.inject({ method: "POST", url: "/api/demo/login" });
      expect(login.statusCode).toBe(200);
      const demoCookie = extractCookieHeader(login.headers["set-cookie"]);

      const reset = await app.inject({
        method: "POST",
        url: "/api/demo/reset",
        headers: { cookie: demoCookie },
      });
      expect(reset.statusCode).toBe(200);

      const [afterDemoOperations] = await db
        .select()
        .from(users)
        .where(eq(users.email, ADMIN_SEED_EMAIL))
        .limit(1);
      expect(afterDemoOperations?.role).toBe("student");
    } finally {
      if (existingAccount) {
        await db
          .update(users)
          .set({ role: existingAccount.role })
          .where(eq(users.email, ADMIN_SEED_EMAIL));
      } else {
        await db.delete(users).where(eq(users.email, ADMIN_SEED_EMAIL));
      }
    }
  });

  it("enforces admin RBAC, overview metrics, user management, activity logs, and announcement CRUD", async () => {
    await seedDemoData();
    await seedLocalAdmin();

    const suffix = crypto.randomBytes(4).toString("hex");
    const studentEmail = `student.${suffix}@uef.example`;
    createdEmails.push(studentEmail);

    const regStudent = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        email: studentEmail,
        password: "StudentPassword123!",
        displayName: "Regular Student",
      },
    });
    expect(regStudent.statusCode).toBe(201);
    const studentId = regStudent.json().user.id as string;
    const studentCookie = extractCookieHeader(regStudent.headers["set-cookie"]);

    // Student MUST receive 403 on admin routes
    const studentOverview = await app.inject({
      method: "GET",
      url: "/api/admin/overview",
      headers: { cookie: studentCookie },
    });
    expect(studentOverview.statusCode).toBe(403);

    // Login as seeded admin
    const adminLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        email: ADMIN_SEED_EMAIL,
        password: process.env["ADMIN_SEED_PASSWORD"] ?? "OpintoAdmin2026!",
      },
    });
    expect(adminLogin.statusCode).toBe(200);
    expect(adminLogin.json().user.role).toBe("admin");
    const adminId = adminLogin.json().user.id as string;
    const adminCookie = extractCookieHeader(adminLogin.headers["set-cookie"]);

    // Admin GET /api/admin/overview
    const overviewRes = await app.inject({
      method: "GET",
      url: "/api/admin/overview",
      headers: { cookie: adminCookie },
    });
    expect(overviewRes.statusCode).toBe(200);
    const overview = overviewRes.json();
    expect(overview.totalUsers).toBeGreaterThanOrEqual(2);
    expect(overview.registrationsByDay).toHaveLength(14);
    expect(overview.systemHealth.db).toBe("ok");
    expect(Array.isArray(overview.institutionBreakdown)).toBe(true);

    // Admin GET /api/admin/users with search filter
    const usersRes = await app.inject({
      method: "GET",
      url: `/api/admin/users?q=${encodeURIComponent(studentEmail)}`,
      headers: { cookie: adminCookie },
    });
    expect(usersRes.statusCode).toBe(200);
    expect(usersRes.json().users).toHaveLength(1);
    expect(usersRes.json().users[0].email).toBe(studentEmail);
    expect(JSON.stringify(usersRes.json())).not.toContain("passwordHash");

    // Admin cannot demote or suspend themselves
    const selfSuspend = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${adminId}`,
      headers: { cookie: adminCookie },
      payload: { accountStatus: "suspended" },
    });
    expect(selfSuspend.statusCode).toBe(400);

    // Admin suspends student -> revokes sessions & blocks login with 403
    const suspendRes = await app.inject({
      method: "PATCH",
      url: `/api/admin/users/${studentId}`,
      headers: { cookie: adminCookie },
      payload: { accountStatus: "suspended" },
    });
    expect(suspendRes.statusCode).toBe(200);
    expect(suspendRes.json().user.accountStatus).toBe("suspended");

    const studentMeAfterSuspend = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: studentCookie },
    });
    expect(studentMeAfterSuspend.statusCode).toBe(401);

    const suspendedLogin = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: { email: studentEmail, password: "StudentPassword123!" },
    });
    expect(suspendedLogin.statusCode).toBe(403);

    // Admin GET /api/admin/activity
    const activityRes = await app.inject({
      method: "GET",
      url: "/api/admin/activity",
      headers: { cookie: adminCookie },
    });
    expect(activityRes.statusCode).toBe(200);
    expect(Array.isArray(activityRes.json().auditLogs)).toBe(true);
    expect(activityRes.json().auditLogs.length).toBeGreaterThanOrEqual(1);
    expect(Array.isArray(activityRes.json().feedSyncRuns)).toBe(true);

    // Public active announcements includes seeded welcome banner
    const activeAnnouncements = await app.inject({
      method: "GET",
      url: "/api/announcements/active",
    });
    expect(activeAnnouncements.statusCode).toBe(200);
    expect(activeAnnouncements.json().announcements.length).toBeGreaterThanOrEqual(1);

    // Admin Announcement CRUD
    const createAnn = await app.inject({
      method: "POST",
      url: "/api/admin/announcements",
      headers: { cookie: adminCookie },
      payload: {
        title: `Maintenance Notice ${suffix}`,
        body: "Scheduled database maintenance on Sunday 02:00 EET.",
        severity: "maintenance",
        isActive: true,
      },
    });
    expect(createAnn.statusCode).toBe(201);
    const annId = createAnn.json().announcement.id as string;

    const listAnn = await app.inject({
      method: "GET",
      url: "/api/admin/announcements",
      headers: { cookie: adminCookie },
    });
    expect(listAnn.statusCode).toBe(200);
    expect(listAnn.json().announcements.some((a: { id: string }) => a.id === annId)).toBe(true);

    const patchAnn = await app.inject({
      method: "PATCH",
      url: `/api/admin/announcements/${annId}`,
      headers: { cookie: adminCookie },
      payload: { isActive: false, title: `Updated Notice ${suffix}` },
    });
    expect(patchAnn.statusCode).toBe(200);
    expect(patchAnn.json().announcement.isActive).toBe(false);

    const deleteAnn = await app.inject({
      method: "DELETE",
      url: `/api/admin/announcements/${annId}`,
      headers: { cookie: adminCookie },
    });
    expect(deleteAnn.statusCode).toBe(200);
    expect(deleteAnn.json().ok).toBe(true);

    // Clean up any stray announcement just in case
    await db.delete(platformAnnouncements).where(eq(platformAnnouncements.id, annId));
  });

  it("disconnecting a feed deletes only its imported sessions & orphaned courses while preserving manual and other-feed events", async () => {
    const suffix = crypto.randomBytes(4).toString("hex");
    const email = `feed-del.${suffix}@uef.example`;
    createdEmails.push(email);

    const reg = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: { email, password: "Password123!", displayName: "Feed Delete Student" },
    });
    expect(reg.statusCode).toBe(201);
    const cookie = extractCookieHeader(reg.headers["set-cookie"]);
    const userId = reg.json().user.id as string;

    const semRes = await app.inject({
      method: "GET",
      url: "/api/semesters",
      headers: { cookie },
    });
    const semesterId = semRes.json().semesters[0].id as string;

    // Create Feed A and Feed B
    const feedARes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie },
      payload: {
        semesterId,
        provider: "uef_lukkarikone",
        label: "Feed A",
        url: "https://lukkarit.uef.fi/ical.php?hash=FEED_A_TEST",
      },
    });
    expect(feedARes.statusCode).toBe(201);
    const feedAId = feedARes.json().feed.id as string;

    const feedBRes = await app.inject({
      method: "POST",
      url: "/api/feeds",
      headers: { cookie },
      payload: {
        semesterId,
        provider: "uef_lukkarikone",
        label: "Feed B",
        url: "https://lukkarit.uef.fi/ical.php?hash=FEED_B_TEST",
      },
    });
    expect(feedBRes.statusCode).toBe(201);
    const feedBId = feedBRes.json().feed.id as string;

    // Insert Course A (owned by Feed A), Course B (owned by Feed B), and Manual Course
    const [courseA] = await db
      .insert(courses)
      .values({
        semesterId,
        userId,
        code: "FEEDA-101",
        title: "Feed A Course",
        ects: "5.0",
        role: "elective",
        campus: "joensuu",
        sourceType: "ics_import",
        sourceRef: `feed:${feedAId}`,
      })
      .returning();
    const [groupA] = await db
      .insert(teachingGroups)
      .values({
        courseId: courseA!.id,
        name: "Lectures",
        activityType: "lecture",
        componentSlot: "lecture",
        sourceType: "ics_import",
        sourceRef: `feed:${feedAId}`,
      })
      .returning();
    await db.insert(teachingSessions).values([
      {
        teachingGroupId: groupA!.id,
        courseId: courseA!.id,
        title: "Feed A Lecture 1",
        activityType: "lecture",
        startAt: new Date("2026-09-07T08:00:00Z"),
        endAt: new Date("2026-09-07T10:00:00Z"),
        campus: "joensuu",
        feedId: feedAId,
        sourceType: "ics_import",
      },
      {
        teachingGroupId: groupA!.id,
        courseId: courseA!.id,
        title: "Feed A Lecture 2",
        activityType: "lecture",
        startAt: new Date("2026-09-14T08:00:00Z"),
        endAt: new Date("2026-09-14T10:00:00Z"),
        campus: "joensuu",
        feedId: feedAId,
        sourceType: "ics_import",
      },
    ]);

    const [courseB] = await db
      .insert(courses)
      .values({
        semesterId,
        userId,
        code: "FEEDB-201",
        title: "Feed B Course",
        ects: "5.0",
        role: "elective",
        campus: "joensuu",
        sourceType: "ics_import",
        sourceRef: `feed:${feedBId}`,
      })
      .returning();
    const [groupB] = await db
      .insert(teachingGroups)
      .values({
        courseId: courseB!.id,
        name: "Lectures",
        activityType: "lecture",
        componentSlot: "lecture",
        sourceType: "ics_import",
        sourceRef: `feed:${feedBId}`,
      })
      .returning();
    await db.insert(teachingSessions).values({
      teachingGroupId: groupB!.id,
      courseId: courseB!.id,
      title: "Feed B Lecture 1",
      activityType: "lecture",
      startAt: new Date("2026-09-08T08:00:00Z"),
      endAt: new Date("2026-09-08T10:00:00Z"),
      campus: "joensuu",
      feedId: feedBId,
      sourceType: "ics_import",
    });

    const [manualCourse] = await db
      .insert(courses)
      .values({
        semesterId,
        userId,
        code: "MANUAL-301",
        title: "Manual Course",
        ects: "5.0",
        role: "major",
        campus: "joensuu",
        sourceType: "manual",
      })
      .returning();
    const [manualGroup] = await db
      .insert(teachingGroups)
      .values({
        courseId: manualCourse!.id,
        name: "Seminar",
        activityType: "seminar",
        componentSlot: "seminar",
        sourceType: "manual",
      })
      .returning();
    await db.insert(teachingSessions).values({
      teachingGroupId: manualGroup!.id,
      courseId: manualCourse!.id,
      title: "Manual Seminar 1",
      activityType: "seminar",
      startAt: new Date("2026-09-09T08:00:00Z"),
      endAt: new Date("2026-09-09T10:00:00Z"),
      campus: "joensuu",
      feedId: null,
      sourceType: "manual",
    });

    // Disconnect Feed A
    const delRes = await app.inject({
      method: "DELETE",
      url: `/api/feeds/${feedAId}`,
      headers: { cookie },
    });
    expect(delRes.statusCode).toBe(200);
    expect(delRes.json()).toMatchObject({
      ok: true,
      id: feedAId,
      deletedSessionsCount: 2,
      deletedGroupsCount: 1,
      deletedCoursesCount: 1,
    });

    // Verify Feed A's sessions & orphaned course are gone, while Feed B and Manual remain untouched
    const remainingCourses = await db
      .select()
      .from(courses)
      .where(eq(courses.semesterId, semesterId));
    const remainingCodes = remainingCourses.map((c) => c.code).sort();
    expect(remainingCodes).toEqual(["FEEDB-201", "MANUAL-301"]);

    const remainingSessions = await db
      .select()
      .from(teachingSessions)
      .where(eq(teachingSessions.courseId, courseB!.id));
    expect(remainingSessions).toHaveLength(1);

    const remainingManualSessions = await db
      .select()
      .from(teachingSessions)
      .where(eq(teachingSessions.courseId, manualCourse!.id));
    expect(remainingManualSessions).toHaveLength(1);

    const remainingFeeds = await db
      .select()
      .from(calendarFeeds)
      .where(eq(calendarFeeds.userId, userId));
    expect(remainingFeeds.map((f) => f.id)).toEqual([feedBId]);
  });
});
