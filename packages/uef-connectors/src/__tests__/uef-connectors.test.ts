import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FeedSecurityError,
  IcsFeedProvider,
  decryptFeedUrl,
  encryptFeedUrl,
  extractUefCourseCode,
  inferActivityType,
  isPrivateOrReservedIp,
  maskFeedUrl,
  parseIcsContent,
  parseUefLocation,
  validateFeedUrl,
} from "../index.js";

describe("packages/uef-connectors — Security (SSRF, AES-256-GCM, Masking)", () => {
  const testKeyHex = crypto.randomBytes(32).toString("hex");

  it("encrypts and decrypts feed URLs with AES-256-GCM and detects tampering", () => {
    const original = "https://lukkarit.uef.fi/ical/super-secret-token-a9f2";
    const encrypted = encryptFeedUrl(original, testKeyHex);

    expect(encrypted).toMatch(/^v1:[0-9a-f]{24}:[0-9a-f]{32}:[0-9a-f]+$/);
    expect(encrypted).not.toContain("super-secret-token");
    expect(decryptFeedUrl(encrypted, testKeyHex)).toBe(original);

    // Tampered ciphertext must throw
    const tampered = `${encrypted.slice(0, -2)}00`;
    expect(() => decryptFeedUrl(tampered, testKeyHex)).toThrow();
  });

  it("masks feed URLs so bearer tokens are never leaked", () => {
    const maskedLukkarit = maskFeedUrl("https://lukkarit.uef.fi/ical/secret-bearer-token-a9f2");
    expect(maskedLukkarit).toBe("https://lukkarit.uef.fi/ical/••••a9f2");
    expect(maskedLukkarit).not.toContain("secret-bearer-token");

    const maskedMoodle = maskFeedUrl(
      "https://elearn.uef.fi/calendar/export_execute.php?userid=123&authtoken=deadbeef9876",
    );
    expect(maskedMoodle).toContain("https://elearn.uef.fi/calendar/••••9876");
    expect(maskedMoodle).not.toContain("deadbeef");
  });

  it("blocks non-HTTPS schemes and private/loopback/metadata IP ranges (SSRF guard)", async () => {
    await expect(validateFeedUrl("http://lukkarit.uef.fi/ical/abc")).rejects.toThrow(
      FeedSecurityError,
    );
    await expect(validateFeedUrl("file:///etc/passwd")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://localhost/ical/abc")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://127.0.0.1/ical/abc")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://10.0.0.5/ical/abc")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://172.16.10.2/ical/abc")).rejects.toThrow(
      FeedSecurityError,
    );
    await expect(validateFeedUrl("https://192.168.1.10/ical/abc")).rejects.toThrow(
      FeedSecurityError,
    );
    await expect(validateFeedUrl("https://169.254.169.254/latest/meta-data/")).rejects.toThrow(
      FeedSecurityError,
    );
    await expect(validateFeedUrl("https://[::1]/ical/abc")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://[fc00::1]/ical/abc")).rejects.toThrow(FeedSecurityError);
    await expect(validateFeedUrl("https://[fe80::1]/ical/abc")).rejects.toThrow(FeedSecurityError);

    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("193.167.189.20")).toBe(false);

    // DNS rebinding / hostname resolving to private IP must be blocked
    await expect(
      validateFeedUrl("https://evil.example/feed.ics", {
        lookup: async () => [{ address: "10.1.2.3", family: 4 }],
      }),
    ).rejects.toThrow(FeedSecurityError);

    // Public HTTPS hostname resolving to public IP succeeds
    const valid = await validateFeedUrl("https://lukkarit.uef.fi/ical/token1234", {
      lookup: async () => [{ address: "193.167.189.20", family: 4 }],
    });
    expect(valid.hostname).toBe("lukkarit.uef.fi");
  });
});

describe("packages/uef-connectors — UEF Metadata Extraction", () => {
  it("extracts UEF course codes, activity types, and Joensuu/Kuopio buildings & rooms", () => {
    expect(extractUefCourseCode("3513108 Sustainable Forest Bioeconomy Lecture")).toBe("3513108");
    expect(extractUefCourseCode("Data Science", "Course code: 3621310")).toBe("3621310");
    expect(extractUefCourseCode("AY3513142 Open University Forestry")).toBe("AY3513142");

    expect(inferActivityType("3513108 Luento")).toBe("lecture");
    expect(inferActivityType("3513245 GIS Labra Group A")).toBe("lab");
    expect(inferActivityType("3621310 Harjoitusryhmä 2")).toBe("workshop");
    expect(inferActivityType("3513108 Final Exam / Tentti")).toBe("exam");
    expect(inferActivityType("Assignment 1 submission", null, "uef_moodle")).toBe("deadline");

    expect(parseUefLocation("Borealis B100")).toEqual({
      campus: "joensuu",
      building: "Borealis",
      room: "B100",
      isOnline: false,
    });
    expect(parseUefLocation("Snellmania SN200")).toEqual({
      campus: "kuopio",
      building: "Snellmania",
      room: "SN200",
      isOnline: false,
    });
    expect(parseUefLocation("BOR150")).toEqual({
      campus: "joensuu",
      building: "Borealis",
      room: "BOR150",
      isOnline: false,
    });
    expect(parseUefLocation("Zoom / Online")).toEqual({
      campus: "online",
      building: null,
      room: "Zoom / Online",
      isOnline: true,
    });
  });
});

describe("packages/uef-connectors — ICS Parsing, RRULE/EXDATE & Europe/Helsinki DST", () => {
  it("expands weekly RRULE across Oct 25 2026 EEST->EET DST transition and honours EXDATE", () => {
    // 2026-10-12 (EEST +03:00), 2026-10-19 (EXDATE skipped), 2026-10-26 (EET +02:00), 2026-11-02 (EET +02:00)
    const sampleIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//UEF//Lukkarikone//EN",
      "BEGIN:VEVENT",
      "UID:uef-3513108-lec-1@lukkarit.uef.fi",
      "SUMMARY:3513108 Forest Ecology Lecture",
      "LOCATION:Borealis BOR150",
      "DTSTART;TZID=Europe/Helsinki:20261012T101500",
      "DTEND;TZID=Europe/Helsinki:20261012T120000",
      "RRULE:FREQ=WEEKLY;COUNT=4",
      "EXDATE;TZID=Europe/Helsinki:20261019T101500",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const result = parseIcsContent(sampleIcs, {
      provider: "uef_lukkarikone",
      windowStartIso: "2026-09-01T00:00:00Z",
      windowEndIso: "2026-12-31T23:59:59Z",
    });

    expect(result.courses).toHaveLength(1);
    expect(result.courses[0]?.code).toBe("3513108");
    expect(result.sessions).toHaveLength(3);

    // Oct 12 10:15 EEST (+03:00) => 07:15Z
    expect(result.sessions[0]?.startAt).toBe("2026-10-12T07:15:00.000Z");
    expect(result.sessions[0]?.endAt).toBe("2026-10-12T09:00:00.000Z");
    expect(result.sessions[0]?.building).toBe("Borealis");
    expect(result.sessions[0]?.room).toBe("BOR150");
    expect(result.sessions[0]?.campus).toBe("joensuu");

    // Oct 19 excluded by EXDATE!
    // Oct 26 10:15 EET (+02:00) => 08:15Z (DST shift handled accurately!)
    expect(result.sessions[1]?.startAt).toBe("2026-10-26T08:15:00.000Z");
    expect(result.sessions[1]?.endAt).toBe("2026-10-26T10:00:00.000Z");

    // Nov 02 10:15 EET (+02:00) => 08:15Z
    expect(result.sessions[2]?.startAt).toBe("2026-11-02T08:15:00.000Z");
  });

  it("deduplicates duplicate VEVENTs by externalUid + start timestamp via IcsFeedProvider", async () => {
    const dupIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:dup-event-1",
      "SUMMARY:3621310 Python Exercise Group 1",
      "LOCATION:Natura N100",
      "DTSTART;TZID=Europe/Helsinki:20260909T121500",
      "DTEND;TZID=Europe/Helsinki:20260909T140000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:dup-event-1",
      "SUMMARY:3621310 Python Exercise Group 1",
      "LOCATION:Natura N100",
      "DTSTART;TZID=Europe/Helsinki:20260909T121500",
      "DTEND;TZID=Europe/Helsinki:20260909T140000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const provider = new IcsFeedProvider("uef_lukkarikone");
    const result = await provider.fetchAndParse({
      icsContent: dupIcs,
      parseOptions: {
        windowStartIso: "2026-09-01T00:00:00Z",
        windowEndIso: "2026-12-31T23:59:59Z",
      },
    });

    expect(result.sessions).toHaveLength(1);
    expect(result.sessions[0]?.courseCode).toBe("3621310");
    expect(result.sessions[0]?.activityType).toBe("workshop");
    expect(result.sessions[0]?.building).toBe("Natura");
  });
});
