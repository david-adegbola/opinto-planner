import { expect, test, type Page } from "@playwright/test";

async function launchDemoAndWaitForDashboard(page: Page) {
  await page.goto("/");
  const launchBtn = page.getByRole("button", { name: /Try Live Demo/i });
  await expect(launchBtn).toBeVisible();
  await launchBtn.click();
  await expect(page.getByRole("heading", { name: /Conflict Spotlight/i })).toBeVisible();
}

test.describe("Opinto Planner E2E", () => {
  test("1. AuthGate renders cleanly without button wrapping and launches Joensuu Demo", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/");

    const htmlLang = await page.locator("html").getAttribute("lang");
    expect(htmlLang).toBe("en");
    await expect(page.locator("main")).toBeVisible();

    const demoButton = page.getByRole("button", { name: /Try Live Demo/i });
    const signInLink = page.getByRole("link", { name: /^Sign In$/i });
    await expect(demoButton).toBeVisible();
    await expect(signInLink).toBeVisible();

    // Verify neither CTA wraps onto multiple lines
    const demoBox = await demoButton.boundingBox();
    const signInBox = await signInLink.boundingBox();
    expect(demoBox).not.toBeNull();
    expect(signInBox).not.toBeNull();
    expect(demoBox!.height).toBeLessThanOrEqual(52);
    expect(signInBox!.height).toBeLessThanOrEqual(52);

    await demoButton.click();

    await expect(page.getByText(/Demo Data/i).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: /Conflict Spotlight/i })).toBeVisible();
    await expect(page.locator("main")).toBeVisible();
    expect(pageErrors).toHaveLength(0);
  });

  test("2. All 7 core pages load with zero pageerror exceptions and proper landmarks", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const pageErrors: Error[] = [];
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await launchDemoAndWaitForDashboard(page);

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    const routes: Array<{ path: string; heading: RegExp }> = [
      { path: "/", heading: /Conflict Spotlight/i },
      { path: "/courses", heading: /My Courses/i },
      { path: "/timetable", heading: /Timetable/i },
      { path: "/conflicts", heading: /Conflict Centre/i },
      { path: "/scenarios", heading: /Scenario Planner/i },
      { path: "/semester", heading: /Semester Planner/i },
      { path: "/settings", heading: /Settings/i },
    ];

    for (const route of routes) {
      await page.goto(route.path);
      await expect(page.locator("main")).toBeVisible();
      await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
    }

    expect(pageErrors).toHaveLength(0);
    expect(consoleErrors).toHaveLength(0);
  });

  test("3. Scenario Planner compares Baseline vs Conflict-Free and creates a cloned scenario", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await launchDemoAndWaitForDashboard(page);

    // Ensure clean seeded demo state before scenario creation
    const resetRes = await page.request.post("/api/demo/reset");
    expect(resetRes.ok()).toBeTruthy();

    await page.goto("/scenarios");
    await expect(page.getByRole("heading", { name: /Scenario Planner/i })).toBeVisible();

    // Baseline and comparison cards
    await expect(page.getByText("Baseline", { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/Changes vs\. Baseline/i).first()).toBeVisible();
    await expect(page.getByText(/Recommended · 0 Critical/i).first()).toBeVisible();

    // Create a new cloned scenario
    const uniqueName = `E2E Clone ${Date.now().toString().slice(-4)}`;
    await page.getByRole("button", { name: /New Scenario/i }).click();
    await expect(page.getByRole("heading", { name: /Create New Scenario/i })).toBeVisible();

    await page.getByPlaceholder(/Scenario B/i).fill(uniqueName);
    await page.getByPlaceholder(/Resolves Tuesday GIS Lab overlap/i).fill("Automated E2E verification");
    await page.getByRole("button", { name: /^Create Scenario$/i }).click();

    await expect(page.getByRole("heading", { name: uniqueName })).toBeVisible();

    // Reset demo data so repeated runs stay clean
    await page.request.post("/api/demo/reset");
    expect(pageErrors).toHaveLength(0);
  });

  test("4. Conflict Centre displays deterministic analysis, Evidence & Provenance box, and ranked compromises", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await launchDemoAndWaitForDashboard(page);
    await page.goto("/conflicts");

    await expect(page.getByRole("heading", { name: /Conflict Centre/i })).toBeVisible();
    await expect(page.getByText(/Based on your timetable/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /Ways to fix this clash/i })).toBeVisible();
    await expect(page.getByText("Option #1", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: /Preview in Scenario Planner/i }).first()).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });

  test("5. Mobile viewport (390x844) renders floating bottom pill navigation with no horizontal overflow", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.setViewportSize({ width: 390, height: 844 });
    await launchDemoAndWaitForDashboard(page);

    const mobileNav = page.getByRole("navigation", { name: /Mobile navigation/i });
    await expect(mobileNav).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: /Today/i })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: /Schedule/i })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: /Conflicts/i })).toBeVisible();
    await expect(mobileNav.getByRole("link", { name: /Scenarios/i })).toBeVisible();

    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);

    expect(pageErrors).toHaveLength(0);
  });

  test("6. 35-institution Finnish HEI picker on /register filters UAS, searches Aalto, and auto-selects Sisu + Otaniemi", async ({
    page,
  }) => {
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    await page.goto("/register");
    await expect(page.getByRole("heading", { name: /Create your account/i })).toBeVisible();

    const picker = page.getByTestId("institution-picker");
    await expect(picker).toBeVisible();

    // Verify all 3 sector pills render with 35 / 13 / 22 counts
    await expect(picker.getByRole("button", { name: "All (35)" })).toBeVisible();
    await expect(picker.getByRole("button", { name: "Universities (13)" })).toBeVisible();
    const uasPill = picker.getByRole("button", { name: "UAS / AMK (22)" });
    await expect(uasPill).toBeVisible();

    // Filter to UAS / AMK (22) and verify 22 options are shown
    await uasPill.click();
    const institutionList = picker.getByRole("group", {
      name: "Finnish higher education institutions",
    });
    await expect(institutionList.getByRole("button")).toHaveCount(22);

    // Switch back to All (35) and search for "Aalto"
    await picker.getByRole("button", { name: "All (35)" }).click();
    const searchInput = picker.getByRole("searchbox", { name: /Search Finnish institutions/i });
    await searchInput.fill("Aalto");

    const aaltoOption = picker.getByRole("button", { name: /Aalto University/i });
    await expect(aaltoOption).toBeVisible();
    await expect(aaltoOption).toContainText("Sisu");

    // Select Aalto University and verify Sisu badge + Otaniemi campus auto-selected
    await aaltoOption.click();
    await expect(page.getByText(/Aalto Calendar Guide/i)).toBeVisible();
    await expect(page.getByText(/sisu\.aalto\.fi/i)).toBeVisible();

    const campusSelect = page.locator("#reg-campus");
    await expect(campusSelect).toHaveValue("otaniemi");
    await expect(campusSelect.locator("option[value='otaniemi']")).toHaveText("Otaniemi");

    expect(pageErrors).toHaveLength(0);
  });

  test("7. GDPR cookie consent, legal pages, password reset, and RBAC Admin dashboard", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const pageErrors: Error[] = [];
    page.on("pageerror", (err) => pageErrors.push(err));

    // 7a. Cookie consent banner renders with equal-prominence controls & persists Reject Non-Essential
    await page.goto("/");
    const banner = page.getByTestId("cookie-consent-banner");
    await expect(banner).toBeVisible();
    await expect(banner.getByRole("button", { name: /^Accept All$/i })).toBeVisible();
    await expect(banner.getByRole("button", { name: /^Reject Non-Essential$/i })).toBeVisible();
    await expect(banner.getByRole("button", { name: /^Manage Preferences$/i })).toBeVisible();

    await banner.getByRole("button", { name: /^Reject Non-Essential$/i }).click();
    await expect(banner).toBeHidden();

    const cookies = await page.context().cookies();
    const consentCookie = cookies.find((c) => c.name === "opinto_cookie_consent");
    expect(consentCookie).toBeDefined();

    // 7b. Legal pages render cleanly with 0 errors
    const legalRoutes: Array<{ path: string; heading: RegExp }> = [
      { path: "/legal/privacy", heading: /Privacy Policy/i },
      { path: "/legal/terms", heading: /Terms of Service/i },
      { path: "/legal/cookies", heading: /Cookie Policy/i },
    ];
    for (const route of legalRoutes) {
      await page.goto(route.path);
      await expect(page.getByRole("heading", { name: route.heading }).first()).toBeVisible();
    }

    // 7c. /forgot-password submits cleanly with non-enumerating confirmation
    await page.goto("/forgot-password");
    await expect(page.getByRole("heading", { name: /Reset your password/i })).toBeVisible();
    await page.getByLabel(/Email address/i).fill("student@uef.fi");
    await page.getByRole("button", { name: /Send Reset Link/i }).click();
    await expect(page.getByRole("status")).toBeVisible();

    // 7d. Demo student visiting /admin sees Access Restricted
    await launchDemoAndWaitForDashboard(page);
    await page.goto("/admin");
    await expect(page.getByTestId("admin-access-restricted")).toBeVisible();
    await expect(page.getByText(/Access Restricted/i)).toBeVisible();

    // 7e. Admin login accesses /admin and renders all 4 live tabs
    await page.request.post("/api/auth/logout");
    await page.goto("/login");
    await page.getByLabel(/Email address/i).fill("admin@opinto.fi");
    await page.getByLabel(/^Password$/i).fill("OpintoAdmin2026!");
    await page.getByRole("button", { name: /^Sign In$/i }).click();
    await expect(page.getByRole("heading", { name: /Conflict Spotlight|No courses/i })).toBeVisible();

    await page.goto("/admin");
    await expect(page.getByRole("heading", { name: /Admin Control Centre/i })).toBeVisible();

    // Overview tab (default)
    await expect(page.getByText(/Total Users/i)).toBeVisible();
    await expect(page.getByText(/14-Day User Registrations/i)).toBeVisible();

    // Users tab
    await page.getByRole("tab", { name: /Users & Registrations/i }).click();
    await expect(page.getByPlaceholder(/Search by name or email/i)).toBeVisible();
    await expect(page.getByRole("table").getByText("admin@opinto.fi")).toBeVisible();

    // Content Management tab
    await page.getByRole("tab", { name: /Content Management/i }).click();
    await expect(page.getByRole("heading", { name: /Publish Platform Announcement/i })).toBeVisible();

    // Platform Monitoring tab
    await page.getByRole("tab", { name: /Platform Monitoring/i }).click();
    await expect(page.getByText(/PostgreSQL Health/i)).toBeVisible();
    await expect(page.getByRole("heading", { name: /Security & Admin Audit Log/i })).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });
});
