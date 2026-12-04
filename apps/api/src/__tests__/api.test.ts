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
        if (hostname === "lukkarit.uef.fi") {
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
});
