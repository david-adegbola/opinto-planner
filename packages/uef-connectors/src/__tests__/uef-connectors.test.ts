import crypto from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FeedSecurityError,
  GenericIcsAdapter,
  IcsFeedProvider,
  MoodleIcsAdapter,
  PeppiLukkarikoneAdapter,
  SisuCalendarAdapter,
  TimeEditAdapter,
  decryptFeedUrl,
  detectInstitutionFromUrl,
  encryptFeedUrl,
  extractCourseCode,
  fetchIcsSafely,
  inferActivityType,
  isPrivateOrReservedIp,
  maskFeedUrl,
  parseIcsContent,
  parseCampusLocation,
  resolveAdapter,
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

  it("uses the validated DNS address for the HTTPS connection", async () => {
    const requestTargets: Array<{ hostname: string; address: string; family: number }> = [];
    const ics = await fetchIcsSafely("https://feeds.example/calendar.ics", {
      lookup: async () => [{ address: "193.167.189.20", family: 4 }],
      requestImpl: async (url, address, family) => {
        requestTargets.push({ hostname: url.hostname, address, family });
        return new Response("BEGIN:VCALENDAR", { status: 200 });
      },
    });

    expect(ics).toBe("BEGIN:VCALENDAR");
    expect(requestTargets).toEqual([
      { hostname: "feeds.example", address: "193.167.189.20", family: 4 },
    ]);
  });
});

describe("packages/uef-connectors — UEF Metadata Extraction", () => {
  it("extracts UEF course codes, activity types, and Joensuu/Kuopio buildings & rooms", () => {
    expect(extractCourseCode("3513108 Sustainable Forest Bioeconomy Lecture")).toBe("3513108");
    expect(extractCourseCode("Data Science", "Course code: 3621310")).toBe("3621310");
    expect(extractCourseCode("AY3513142 Open University Forestry")).toBe("AY3513142");

    expect(inferActivityType("3513108 Luento")).toBe("lecture");
    expect(inferActivityType("3513245 GIS Labra Group A")).toBe("lab");
    expect(inferActivityType("3621310 Harjoitusryhmä 2")).toBe("workshop");
    expect(inferActivityType("3513108 Final Exam / Tentti")).toBe("exam");
    expect(inferActivityType("Assignment 1 submission", null, "uef_moodle")).toBe("deadline");

    expect(parseCampusLocation("Borealis B100")).toEqual({
      campus: "joensuu",
      building: "Borealis",
      room: "B100",
      isOnline: false,
    });
    expect(parseCampusLocation("Snellmania SN200")).toEqual({
      campus: "kuopio",
      building: "Snellmania",
      room: "SN200",
      isOnline: false,
    });
    expect(parseCampusLocation("BOR150")).toEqual({
      campus: "joensuu",
      building: "Borealis",
      room: "BOR150",
      isOnline: false,
    });
    expect(parseCampusLocation("Zoom / Online")).toEqual({
      campus: "online",
      building: null,
      room: "Zoom / Online",
      isOnline: true,
    });

    expect(parseCampusLocation("VIRTUAL", "Suomi 1A (MOOC), syksy KK00EQ35-3009")).toEqual({
      campus: "online",
      building: null,
      room: "VIRTUAL",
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

describe("packages/uef-connectors — Finland-Wide Modular Institution Adapters", () => {
  it("parses Sisu Study Calendar ICS feeds for Aalto, HY, TUNI, and JYU", () => {
    const sisuAdapter = new SisuCalendarAdapter("aalto");

    expect(sisuAdapter.extractCourseCode("CS-A1110 Programming 1 Lecture")).toBe("CS-A1110");
    expect(sisuAdapter.extractCourseCode("CSM14101 Machine Learning")).toBe("CSM14101");
    expect(sisuAdapter.extractCourseCode("COMP.CS.100 Programming 1")).toBe("COMP.CS.100");
    expect(sisuAdapter.extractCourseCode("TIEA211 Algorithms")).toBe("TIEA211");

    const sisuIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:aalto-cs-a1110-1@sisu.aalto.fi",
      "SUMMARY:CS-A1110 Programming 1 Lecture",
      "LOCATION:CS Building T2, Otaniemi",
      "DTSTART;TZID=Europe/Helsinki:20260908T101500",
      "DTEND;TZID=Europe/Helsinki:20260908T120000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:hy-csm14101-1@sisu.helsinki.fi",
      "SUMMARY:CSM14101 Distributed Systems Seminar",
      "LOCATION:Exactum CK112, Kumpula",
      "DTSTART;TZID=Europe/Helsinki:20260908T141500",
      "DTEND;TZID=Europe/Helsinki:20260908T160000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const result = sisuAdapter.parseIcs(sisuIcs, {
      parseOptions: {
        windowStartIso: "2026-09-01T00:00:00Z",
        windowEndIso: "2026-12-31T23:59:59Z",
      },
    });

    expect(result.courses).toHaveLength(2);
    expect(result.courses[0]?.code).toBe("CS-A1110");
    expect(result.courses[0]?.institutionId).toBe("aalto");
    expect(result.sessions[0]?.campus).toBe("otaniemi");
    expect(result.sessions[0]?.building).toBe("CS Building");
    expect(result.sessions[0]?.room).toBe("T2");

    expect(result.courses[1]?.code).toBe("CSM14101");
    expect(result.sessions[1]?.campus).toBe("kumpula");
    expect(result.sessions[1]?.building).toBe("Exactum");
    expect(result.sessions[1]?.room).toBe("CK112");
    expect(result.sessions[1]?.activityType).toBe("seminar");
  });

  it("parses LUT and LAB TimeEdit multi-field ICS feeds accurately", () => {
    const lutAdapter = new TimeEditAdapter("lut");
    const timeEditIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:lut-te-1@timeedit.net",
      "SUMMARY:CT60A0203, Introduction to Programming, Lecture, Group 1",
      "LOCATION:Room 1318, Skinnarila, Lappeenranta",
      "DTSTART;TZID=Europe/Helsinki:20260910T100000",
      "DTEND;TZID=Europe/Helsinki:20260910T120000",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:lab-te-1@timeedit.net",
      "SUMMARY:AT00BT12, Service Design, Workshop",
      "LOCATION:M19_A204, Niemi, Lahti",
      "DTSTART;TZID=Europe/Helsinki:20260910T140000",
      "DTEND;TZID=Europe/Helsinki:20260910T160000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const result = lutAdapter.parseIcs(timeEditIcs, {
      parseOptions: {
        windowStartIso: "2026-09-01T00:00:00Z",
        windowEndIso: "2026-12-31T23:59:59Z",
      },
    });

    expect(result.courses).toHaveLength(2);
    expect(result.courses[0]?.code).toBe("CT60A0203");
    expect(result.courses[0]?.title).toBe("Introduction to Programming");
    expect(result.sessions[0]?.campus).toBe("skinnarila");
    expect(result.sessions[0]?.building).toBe("Skinnarila");
    expect(result.sessions[0]?.room).toBe("1318");

    expect(result.courses[1]?.code).toBe("AT00BT12");
    expect(result.courses[1]?.title).toBe("Service Design");
    expect(result.sessions[1]?.campus).toBe("niemi");
    expect(result.sessions[1]?.building).toBe("Niemi");
    expect(result.sessions[1]?.activityType).toBe("workshop");
  });

  it("parses Peppi / Lukkarikone ICS feeds for Metropolia UAS and UEF", () => {
    const metropoliaAdapter = new PeppiLukkarikoneAdapter("metropolia");
    const metropoliaIcs = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VEVENT",
      "UID:metro-1@lukkarit.metropolia.fi",
      "SUMMARY:TX00EY24-3001 Web Development Lab",
      "LOCATION:Myllypuro MPA1012",
      "DTSTART;TZID=Europe/Helsinki:20260911T090000",
      "DTEND;TZID=Europe/Helsinki:20260911T113000",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");

    const metroResult = metropoliaAdapter.parseIcs(metropoliaIcs, {
      parseOptions: {
        windowStartIso: "2026-09-01T00:00:00Z",
        windowEndIso: "2026-12-31T23:59:59Z",
      },
    });
    expect(metroResult.courses[0]?.code).toBe("TX00EY24-3001");
    expect(metroResult.courses[0]?.institutionId).toBe("metropolia");
    expect(metroResult.sessions[0]?.campus).toBe("myllypuro");
    expect(metroResult.sessions[0]?.building).toBe("Myllypuro");
    expect(metroResult.sessions[0]?.room).toBe("MPA1012");
    expect(metroResult.sessions[0]?.activityType).toBe("lab");

    const uefAdapter = new PeppiLukkarikoneAdapter("uef");
    expect(uefAdapter.adapterId).toBe("uef_lukkarikone");
    expect(uefAdapter.parseLocation("Borealis BOR150")).toEqual({
      campus: "joensuu",
      building: "Borealis",
      room: "BOR150",
      isOnline: false,
    });
  });

  it("auto-detects Finnish institutions from feed URLs and resolves the right adapter", () => {
    expect(detectInstitutionFromUrl("https://lukkarit.uef.fi/ical/abc")?.id).toBe("uef");
    expect(detectInstitutionFromUrl("https://sisu.aalto.fi/student/api/ical/xyz")?.id).toBe(
      "aalto",
    );
    expect(detectInstitutionFromUrl("https://studies.helsinki.fi/ical/123")?.id).toBe("helsinki");
    expect(detectInstitutionFromUrl("https://lukkarit.metropolia.fi/ical/999")?.id).toBe(
      "metropolia",
    );
    expect(detectInstitutionFromUrl("https://cloud.timeedit.net/lut/web/public/ri.ics")?.id).toBe(
      "lut",
    );
    expect(detectInstitutionFromUrl("https://cloud.timeedit.net/lab/web/public/ri.ics")?.id).toBe(
      "lab",
    );
    expect(detectInstitutionFromUrl("not-a-valid-url")).toBeUndefined();

    expect(resolveAdapter({ url: "https://sisu.aalto.fi/ical/1" })).toBeInstanceOf(
      SisuCalendarAdapter,
    );
    expect(
      resolveAdapter({ url: "https://cloud.timeedit.net/lut/web/public/ri.ics" }),
    ).toBeInstanceOf(TimeEditAdapter);
    expect(resolveAdapter({ url: "https://lukkarit.metropolia.fi/ical/1" })).toBeInstanceOf(
      PeppiLukkarikoneAdapter,
    );
    expect(resolveAdapter({ url: "https://elearn.uef.fi/calendar/export.php" })).toBeInstanceOf(
      MoodleIcsAdapter,
    );
    expect(resolveAdapter({ institutionId: "jyu" })).toBeInstanceOf(SisuCalendarAdapter);
    expect(resolveAdapter({ institutionId: "lab" })).toBeInstanceOf(TimeEditAdapter);
    expect(resolveAdapter({ provider: "generic_ics" })).toBeInstanceOf(GenericIcsAdapter);
  });
});
