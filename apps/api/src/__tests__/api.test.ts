import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createDb, createDbPool, runMigrations, users } from "@uef-planner/db";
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
    expect(cookieA).toContain("uef_session=");
    expect(regA.json().user.email).toBe(emailA);

    // 2. GET /api/auth/me authenticated
    const meA = await app.inject({
      method: "GET",
      url: "/api/auth/me",
      headers: { cookie: cookieA },
    });
    expect(meA.statusCode).toBe(200);
    expect(meA.json().user.email).toBe(emailA);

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
});
