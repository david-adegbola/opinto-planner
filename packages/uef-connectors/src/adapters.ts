import {
  detectInstitutionByHostname,
  getInstitutionById,
  type CalendarFeedProvider,
  type Campus,
  type FinnishInstitution,
  type SourceType,
} from "@uef-planner/domain";
import { parseIcsContent, type NormalizedFeedResult, type ParseIcsOptions } from "./ics-parser.js";
import { fetchIcsSafely, type FetchIcsOptions } from "./security.js";
import { extractCourseCode, parseCampusLocation, type ParsedLocation } from "./location-parser.js";

export interface InstitutionAdapterParseInput {
  url?: string;
  icsContent?: string;
  institutionId?: string;
  provider?: CalendarFeedProvider;
  sourceType?: SourceType;
  sourceRef?: string;
  parseOptions?: Omit<
    ParseIcsOptions,
    "provider" | "sourceType" | "sourceRef" | "extractCourseCode" | "parseLocation" | "cleanTitle"
  >;
  fetchOptions?: FetchIcsOptions;
}

export interface InstitutionDataAdapter {
  readonly adapterId: CalendarFeedProvider;
  readonly displayName: string;
  readonly institutionId?: string;
  extractCourseCode(summary: string, description?: string | null): string | null;
  parseLocation(
    location?: string | null,
    summary?: string | null,
    description?: string | null,
  ): ParsedLocation;
  cleanCourseTitle(summary: string, courseCode: string | null): string;
  parseIcs(
    icsContent: string,
    options?: Omit<InstitutionAdapterParseInput, "icsContent" | "url" | "fetchOptions">,
  ): NormalizedFeedResult;
  fetchAndParse(input: InstitutionAdapterParseInput): Promise<NormalizedFeedResult>;
}

const ONLINE_KEYWORDS = [
  "zoom",
  "teams",
  "online",
  "etä",
  "remote",
  "verkkototeutus",
  "verkko",
  "moodle",
  "elearn",
  "mycourses",
  "canvas",
  "itslearning",
  "meet.google",
];

interface CampusBuildingPattern {
  readonly pattern: RegExp;
  readonly campus: Campus;
  readonly building: string;
}

const FINNISH_BUILDING_PATTERNS: readonly CampusBuildingPattern[] = [
  // Aalto University (Otaniemi)
  {
    pattern: /\b(cs\s*building|tietotekniikantalo|t-talo|konemiehentie\s*2)\b/i,
    campus: "otaniemi",
    building: "CS Building",
  },
  {
    pattern: /\b(undergraduate\s*centre|kandidaattikeskus|otakaari\s*1)\b/i,
    campus: "otaniemi",
    building: "Undergraduate Centre",
  },
  { pattern: /\b(dipoli|otakaari\s*24)\b/i, campus: "otaniemi", building: "Dipoli" },
  { pattern: /\b(tuas|maarintie\s*8)\b/i, campus: "otaniemi", building: "TUAS Building" },
  { pattern: /\b(väre|otaniementie\s*14)\b/i, campus: "otaniemi", building: "Väre" },
  { pattern: /\botaniemi\b/i, campus: "otaniemi", building: "Otaniemi" },
  // University of Helsinki
  { pattern: /\bexactum\b/i, campus: "kumpula", building: "Exactum" },
  { pattern: /\bphysicum\b/i, campus: "kumpula", building: "Physicum" },
  { pattern: /\bchemicum\b/i, campus: "kumpula", building: "Chemicum" },
  { pattern: /\bkumpula\b/i, campus: "kumpula", building: "Kumpula" },
  { pattern: /\bporthania\b/i, campus: "helsinki", building: "Porthania" },
  { pattern: /\bmetsätalo\b/i, campus: "helsinki", building: "Metsätalo" },
  { pattern: /\bbiomedicum\b/i, campus: "meilahti", building: "Biomedicum" },
  { pattern: /\bmeilahti\b/i, campus: "meilahti", building: "Meilahti" },
  { pattern: /\bviikki\b/i, campus: "viikki", building: "Viikki" },
  // Tampere University / TAMK
  {
    pattern: /\b(tietotalo|sähkötalo|konetalo|festia|kampusareena|rakennustalo)\b/i,
    campus: "hervanta",
    building: "Hervanta",
  },
  { pattern: /\bhervanta\b/i, campus: "hervanta", building: "Hervanta" },
  { pattern: /\b(kauppi|arvo)\b/i, campus: "kauppi", building: "Kauppi" },
  { pattern: /\b(pinni|linna|päätalo)\b/i, campus: "tampere", building: "City Centre" },
  { pattern: /\bkuntokatu\b/i, campus: "tampere", building: "Kuntokatu" },
  { pattern: /\bmediapolis\b/i, campus: "tampere", building: "Mediapolis" },
  // JYU / Jamk
  { pattern: /\bmattilanniemi\b/i, campus: "mattilanniemi", building: "Mattilanniemi" },
  { pattern: /\bseminaarinmäki\b/i, campus: "seminaarinmaki", building: "Seminaarinmäki" },
  { pattern: /\bylistönrinne\b/i, campus: "ylistonrinne", building: "Ylistönrinne" },
  { pattern: /\bdynamo\b/i, campus: "jyvaskyla", building: "Dynamo" },
  { pattern: /\blutakko\b/i, campus: "jyvaskyla", building: "Lutakko" },
  // Oulu / Oamk
  { pattern: /\blinnanmaa\b/i, campus: "linnanmaa", building: "Linnanmaa" },
  { pattern: /\bkontinkangas\b/i, campus: "kontinkangas", building: "Kontinkangas" },
  // Turku / UTU / TurkuAMK
  {
    pattern: /\b(kupittaa|educity|ict-city|lemminkäisenkatu)\b/i,
    campus: "kupittaa",
    building: "Kupittaa",
  },
  { pattern: /\blinnankatu\b/i, campus: "turku", building: "Linnankatu" },
  // LUT / LAB
  { pattern: /\bskinnarila\b/i, campus: "skinnarila", building: "Skinnarila" },
  { pattern: /\blappeenranta\b/i, campus: "lappeenranta", building: "Skinnarila" },
  { pattern: /\b(niemi|mukkulankatu)\b/i, campus: "niemi", building: "Niemi" },
  { pattern: /\blahti\b/i, campus: "lahti", building: "Niemi" },
  // Capital Region UAS (Metropolia, Haaga-Helia, Laurea, Arcada, Diak)
  { pattern: /\bmyllypuro\b/i, campus: "myllypuro", building: "Myllypuro" },
  { pattern: /\bmyyrmäki\b/i, campus: "myyrmaki", building: "Myyrmäki" },
  { pattern: /\bkaramalmi\b/i, campus: "karamalmi", building: "Karamalmi" },
  { pattern: /\barabianranta\b/i, campus: "arabianranta", building: "Arabianranta" },
  { pattern: /\barabia\b/i, campus: "arabia", building: "Arabia" },
  { pattern: /\bpasila\b/i, campus: "pasila", building: "Pasila" },
  { pattern: /\btikkurila\b/i, campus: "tikkurila", building: "Tikkurila" },
  { pattern: /\bleppävaara\b/i, campus: "leppavaara", building: "Leppävaara" },
  { pattern: /\bkalasatama\b/i, campus: "kalasatama", building: "Kalasatama" },
  // Other regional campuses
  { pattern: /\bmicrokatu\b/i, campus: "kuopio", building: "Microkatu" },
  { pattern: /\btikkarinne\b/i, campus: "joensuu", building: "Tikkarinne" },
  { pattern: /\bwärtsilä\b/i, campus: "joensuu", building: "Wärtsilä" },
  { pattern: /\bpalosaari\b/i, campus: "vaasa", building: "Palosaari" },
  { pattern: /\bframi\b/i, campus: "seinajoki", building: "Frami" },
];

const FINNISH_CITY_KEYWORDS: readonly { pattern: RegExp; campus: Campus }[] = [
  { pattern: /\bhelsinki\b/i, campus: "helsinki" },
  { pattern: /\bespoo\b/i, campus: "espoo" },
  { pattern: /\bvantaa\b/i, campus: "vantaa" },
  { pattern: /\btampere\b/i, campus: "tampere" },
  { pattern: /\bturku\b/i, campus: "turku" },
  { pattern: /\boulu\b/i, campus: "oulu" },
  { pattern: /\bjyväskylä\b/i, campus: "jyvaskyla" },
  { pattern: /\bjoensuu\b/i, campus: "joensuu" },
  { pattern: /\bkuopio\b/i, campus: "kuopio" },
  { pattern: /\blappeenranta\b/i, campus: "lappeenranta" },
  { pattern: /\blahti\b/i, campus: "lahti" },
  { pattern: /\bvaasa\b/i, campus: "vaasa" },
  { pattern: /\brovaniemi\b/i, campus: "rovaniemi" },
  { pattern: /\bpori\b/i, campus: "pori" },
  { pattern: /\brauma\b/i, campus: "rauma" },
  { pattern: /\bmikkeli\b/i, campus: "mikkeli" },
  { pattern: /\bseinäjoki\b/i, campus: "seinajoki" },
  { pattern: /\bkajaani\b/i, campus: "kajaani" },
  { pattern: /\bhämeenlinna\b/i, campus: "hameenlinna" },
  { pattern: /\bkokkola\b/i, campus: "kokkola" },
  { pattern: /\bkouvola\b/i, campus: "kouvola" },
  { pattern: /\bkotka\b/i, campus: "kotka" },
  { pattern: /\bporvoo\b/i, campus: "porvoo" },
];

function isOnlineText(location: string, summary?: string | null): boolean {
  const combined = `${location} ${summary ?? ""}`.toLowerCase();
  const hasOnlineKw = ONLINE_KEYWORDS.some((kw) => combined.includes(kw));
  if (!hasOnlineKw) return false;
  // If a concrete physical building is also explicitly named in location, treat as in-person/hybrid
  const hasPhysicalBuilding = FINNISH_BUILDING_PATTERNS.some((b) => b.pattern.test(location));
  return !hasPhysicalBuilding;
}

function extractRoomCode(location: string): string | null {
  const roomLabeled = location.match(
    /\b(?:room|sali|auditorio|luokka|tila)\s+([A-Z0-9][A-Z0-9._-]{0,12})\b/i,
  );
  if (roomLabeled?.[1]) {
    return roomLabeled[1];
  }
  const codeMatch = location.match(/\b([A-Z]{1,4}[-_]?\d{1,4}[A-Z0-9-]*|\d{3,4}[A-Z]?)\b/);
  if (codeMatch?.[1]) {
    return codeMatch[1];
  }
  return null;
}

function defaultCampusForInstitution(institutionId?: string): Campus {
  if (!institutionId) return "other";
  const inst = getInstitutionById(institutionId);
  const firstCity = inst?.cities[0];
  if (!firstCity) return "other";
  return firstCity.toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/å/g, "a");
}

function parseFinnishLocation(
  location?: string | null,
  summary?: string | null,
  institutionId?: string,
): ParsedLocation {
  const rawLocation = (location ?? "").trim();
  if (!rawLocation) {
    if (isOnlineText("", summary)) {
      return { campus: "online", building: null, room: "Online", isOnline: true };
    }
    return { campus: "online", building: null, room: null, isOnline: true };
  }

  if (isOnlineText(rawLocation, summary)) {
    return {
      campus: "online",
      building: null,
      room: rawLocation,
      isOnline: true,
    };
  }

  // If UEF or a UEF building matches cleanly, reuse UEF parser
  if (institutionId === "uef") {
    return parseCampusLocation(rawLocation, summary);
  }

  // Check known Finnish HEI building / campus patterns
  for (const rule of FINNISH_BUILDING_PATTERNS) {
    if (rule.pattern.test(rawLocation)) {
      const afterBuilding = rawLocation.replace(rule.pattern, " ").trim();
      const room = extractRoomCode(afterBuilding) ?? extractRoomCode(rawLocation);
      return {
        campus: rule.campus,
        building: rule.building,
        room: room ?? rawLocation,
        isOnline: false,
      };
    }
  }

  // Check if a UEF building is referenced even without institutionId === "uef"
  const campusFallback = parseCampusLocation(rawLocation, summary);
  if (campusFallback.building) {
    return campusFallback;
  }

  // Check explicit Finnish city mention
  const combined = `${rawLocation} ${summary ?? ""}`;
  for (const cityRule of FINNISH_CITY_KEYWORDS) {
    if (cityRule.pattern.test(combined)) {
      const room = extractRoomCode(rawLocation);
      const buildingPart = rawLocation.split(",")[0]?.trim() || null;
      return {
        campus: cityRule.campus,
        building: buildingPart && buildingPart !== room ? buildingPart : null,
        room: room ?? rawLocation,
        isOnline: false,
      };
    }
  }

  // Fallback to institution's primary city
  const fallbackCampus = defaultCampusForInstitution(institutionId);
  const room = extractRoomCode(rawLocation);
  return {
    campus: fallbackCampus,
    building: rawLocation.includes(",") ? rawLocation.split(",")[0]?.trim() || null : null,
    room: room ?? rawLocation,
    isOnline: false,
  };
}

function defaultCleanCourseTitle(summary: string, courseCode: string | null): string {
  let cleaned = summary.trim();
  if (courseCode) {
    const escaped = courseCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`^${escaped}\\s*[-–:|,]?\\s*`, "i"), "").trim();
  }
  return cleaned || summary.trim() || "Untitled Course";
}

abstract class BaseIcsAdapter implements InstitutionDataAdapter {
  abstract readonly adapterId: CalendarFeedProvider;
  abstract readonly displayName: string;
  readonly institutionId?: string;

  constructor(institutionId?: string) {
    this.institutionId = institutionId;
  }

  abstract extractCourseCode(summary: string, description?: string | null): string | null;

  parseLocation(
    location?: string | null,
    summary?: string | null,
    _description?: string | null,
  ): ParsedLocation {
    return parseFinnishLocation(location, summary, this.institutionId);
  }

  cleanCourseTitle(summary: string, courseCode: string | null): string {
    return defaultCleanCourseTitle(summary, courseCode);
  }

  parseIcs(
    icsContent: string,
    options?: Omit<InstitutionAdapterParseInput, "icsContent" | "url" | "fetchOptions">,
  ): NormalizedFeedResult {
    const provider = options?.provider ?? this.adapterId;
    const effectiveInstitutionId = options?.institutionId ?? this.institutionId;
    return parseIcsContent(icsContent, {
      ...options?.parseOptions,
      provider,
      institutionId: effectiveInstitutionId,
      sourceType: options?.sourceType ?? "ics_import",
      sourceRef:
        options?.sourceRef ??
        (effectiveInstitutionId ? `ics:${effectiveInstitutionId}:${provider}` : `ics:${provider}`),
      extractCourseCode: (summary, description) => this.extractCourseCode(summary, description),
      parseLocation: (loc, summary, desc) => this.parseLocation(loc, summary, desc),
      cleanTitle: (summary, code) => this.cleanCourseTitle(summary, code),
    });
  }

  async fetchAndParse(input: InstitutionAdapterParseInput): Promise<NormalizedFeedResult> {
    let rawIcs = input.icsContent;
    if (!rawIcs) {
      if (!input.url) {
        throw new Error(`${this.displayName} requires either \`url\` or \`icsContent\`.`);
      }
      rawIcs = await fetchIcsSafely(input.url, input.fetchOptions);
    }
    return this.parseIcs(rawIcs, input);
  }
}

/**
 * Adapter for all Peppi + Lukkarikone Finnish Universities and UAS
 * (UEF, UTU, Oulu, UWASA, ULapland, Uniarts, Metropolia, Haaga-Helia, Laurea,
 * TAMK, TurkuAMK, Oamk, Jamk, Savonia, Karelia, Xamk, HAMK, SAMK, SeAMK, etc.).
 */
export class PeppiLukkarikoneAdapter extends BaseIcsAdapter {
  readonly adapterId: CalendarFeedProvider;
  readonly displayName: string;

  constructor(institutionId?: string) {
    super(institutionId);
    this.adapterId = institutionId === "uef" ? "uef_lukkarikone" : "peppi_lukkarikone";
    const inst = institutionId ? getInstitutionById(institutionId) : undefined;
    this.displayName = inst
      ? `${inst.shortName} Peppi / Lukkarikone Adapter`
      : "Peppi / Lukkarikone Adapter";
  }

  extractCourseCode(summary: string, description?: string | null): string | null {
    const combined = `${summary}\n${description ?? ""}`;

    // Peppi UAS implementation codes with implementation suffix (e.g. TX00EY24-3001, ICT4TN021-3005)
    const peppiImplWithSuffix = combined.match(/\b([A-Z]{2,5}\d{1,2}[A-Z]{1,3}\d{2,4}-\d{3,4})\b/);
    if (peppiImplWithSuffix?.[1]) return peppiImplWithSuffix[1];

    const courseCode = extractCourseCode(summary, description);
    if (courseCode) return courseCode;

    // Haaga-Helia / UTU / Oulu / Metropolia codes without suffix (e.g. ICT4TN021, DTEK0068, 521141P)
    const alphaCode = combined.match(
      /\b([A-Z]{2,5}\d{1,2}[A-Z]{1,3}\d{2,4}|[A-Z]{3,5}\d{4}|\d{6}[A-Z])\b/,
    );
    if (alphaCode?.[1]) return alphaCode[1];

    return null;
  }
}

/**
 * Adapter for Funidata Sisu Study Calendar & MyCourses `.ics` feeds
 * (Aalto, University of Helsinki, Tampere University, JYU, Hanken, Arcada).
 */
export class SisuCalendarAdapter extends BaseIcsAdapter {
  readonly adapterId: CalendarFeedProvider = "sisu_calendar";
  readonly displayName: string;

  constructor(institutionId?: string) {
    super(institutionId);
    const inst = institutionId ? getInstitutionById(institutionId) : undefined;
    this.displayName = inst ? `${inst.shortName} Sisu Calendar Adapter` : "Sisu Calendar Adapter";
  }

  extractCourseCode(summary: string, description?: string | null): string | null {
    const combined = `${summary}\n${description ?? ""}`;

    // 1. Tampere University (TUNI) dot-separated codes: COMP.CS.100, DATA.ML.100
    const tuniCode = combined.match(/\b([A-Z]{2,6}\.[A-Z]{2,6}\.\d{3,4}[A-Z0-9]*)\b/);
    if (tuniCode?.[1]) return tuniCode[1];

    // 2. Aalto University hyphenated codes: CS-A1110, CS-E4650, ELEC-C7250, MS-A0101
    const aaltoCode = combined.match(/\b([A-Z]{2,5}-[A-Z]\d{3,4}[A-Z0-9]*)\b/);
    if (aaltoCode?.[1]) return aaltoCode[1];

    // 3. University of Helsinki (HY) codes: CSM14101, DATA11001, BSCS1001
    const hyCode = combined.match(/\b([A-Z]{2,6}\d{4,6}[A-Z]?)\b/);
    if (hyCode?.[1]) return hyCode[1];

    // 4. JYU / Hanken / Arcada codes: TIEA211, ITKP102, MATP211, IT-1-001
    const jyuCode = combined.match(/\b([A-Z]{3,5}\d{3,4}[A-Z]?|[A-Z]{2,4}-\d-\d{3})\b/);
    if (jyuCode?.[1]) return jyuCode[1];

    return extractCourseCode(summary, description);
  }
}

/**
 * Adapter for TimeEdit `.ics` subscription feeds (LUT University & LAB UAS).
 * Handles multi-field comma-separated summaries and room/campus locations.
 */
export class TimeEditAdapter extends BaseIcsAdapter {
  readonly adapterId: CalendarFeedProvider = "timeedit";
  readonly displayName: string;

  constructor(institutionId?: string) {
    super(institutionId);
    const inst = institutionId ? getInstitutionById(institutionId) : undefined;
    this.displayName = inst ? `${inst.shortName} TimeEdit Adapter` : "TimeEdit Adapter";
  }

  extractCourseCode(summary: string, description?: string | null): string | null {
    const combined = `${summary}\n${description ?? ""}`;

    // 1. LUT University codes: CT60A0203, BM20A1501, A300A0500
    const lutCode = combined.match(/\b([A-Z]{1,3}\d{2,3}[A-Z]\d{4})\b/);
    if (lutCode?.[1]) return lutCode[1];

    // 2. LAB UAS / Peppi-style codes: AT00BT12, LAB00123, K0001234
    const labCode = combined.match(
      /\b([A-Z]{2,4}\d{2}[A-Z]{2}\d{2}(?:-\d{3,4})?|[A-Z]{2,4}\d{4,6})\b/,
    );
    if (labCode?.[1]) return labCode[1];

    return extractCourseCode(summary, description);
  }

  override cleanCourseTitle(summary: string, courseCode: string | null): string {
    // TimeEdit summaries often look like: "CT60A0203, Introduction to Programming, Lecture, Group 1"
    const parts = summary
      .split(",")
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length >= 2) {
      const first = parts[0] ?? "";
      const second = parts[1] ?? "";
      if (courseCode && first.toUpperCase().includes(courseCode.toUpperCase())) {
        const restOfFirst = defaultCleanCourseTitle(first, courseCode);
        if (restOfFirst && restOfFirst.toUpperCase() !== first.toUpperCase()) {
          return restOfFirst;
        }
        return second;
      }
      return defaultCleanCourseTitle(first, courseCode);
    }

    return defaultCleanCourseTitle(summary, courseCode);
  }

  override parseLocation(
    location?: string | null,
    summary?: string | null,
    _description?: string | null,
  ): ParsedLocation {
    const rawLocation = (location ?? "").trim();
    if (!rawLocation) {
      return parseFinnishLocation(rawLocation, summary, this.institutionId);
    }

    if (isOnlineText(rawLocation, summary)) {
      return { campus: "online", building: null, room: rawLocation, isOnline: true };
    }

    // TimeEdit location often looks like: "1318, Skinnarila, Lappeenranta" or "M19_A204, Niemi, Lahti"
    const parsed = parseFinnishLocation(rawLocation, summary, this.institutionId);
    if (!parsed.room) {
      const firstField = rawLocation.split(",")[0]?.trim() ?? null;
      return { ...parsed, room: firstField };
    }
    return parsed;
  }
}

/**
 * Adapter for Moodle / eLearn / MyCourses / Learn `.ics` deadline feeds.
 */
export class MoodleIcsAdapter extends BaseIcsAdapter {
  readonly adapterId: CalendarFeedProvider;
  readonly displayName: string;

  constructor(institutionId?: string) {
    super(institutionId);
    this.adapterId = institutionId === "uef" ? "uef_moodle" : "moodle";
    const inst = institutionId ? getInstitutionById(institutionId) : undefined;
    this.displayName = inst ? `${inst.shortName} Moodle ICS Adapter` : "Moodle ICS Adapter";
  }

  extractCourseCode(summary: string, description?: string | null): string | null {
    const sisu = new SisuCalendarAdapter(this.institutionId).extractCourseCode(
      summary,
      description,
    );
    if (sisu) return sisu;
    return new PeppiLukkarikoneAdapter(this.institutionId).extractCourseCode(summary, description);
  }
}

/**
 * Fallback adapter for arbitrary generic `.ics` feeds across Finland.
 */
export class GenericIcsAdapter extends BaseIcsAdapter {
  readonly adapterId: CalendarFeedProvider = "generic_ics";
  readonly displayName = "Generic ICS Adapter";

  extractCourseCode(summary: string, description?: string | null): string | null {
    const timeEdit = new TimeEditAdapter(this.institutionId).extractCourseCode(
      summary,
      description,
    );
    if (timeEdit) return timeEdit;
    const sisu = new SisuCalendarAdapter(this.institutionId).extractCourseCode(
      summary,
      description,
    );
    if (sisu) return sisu;
    return new PeppiLukkarikoneAdapter(this.institutionId).extractCourseCode(summary, description);
  }
}

/**
 * Detects which Finnish Higher Education Institution owns a calendar feed URL
 * (supporting both institutional domains and shared TimeEdit paths like `/lut` or `/lab`).
 */
export function detectInstitutionFromUrl(url: string): FinnishInstitution | undefined {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return undefined;
  }

  const host = parsed.hostname.toLowerCase();

  // Handle shared TimeEdit host paths (e.g. https://cloud.timeedit.net/lut/web/...)
  if (host === "timeedit.net" || host.endsWith(".timeedit.net")) {
    const segments = parsed.pathname.toLowerCase().split("/").filter(Boolean);
    for (const seg of segments) {
      const cleaned = seg.replace(/[^a-z0-9-]/g, "");
      if (cleaned === "lut" || cleaned.startsWith("lut_")) {
        return getInstitutionById("lut");
      }
      if (cleaned === "lab" || cleaned.startsWith("lab_")) {
        return getInstitutionById("lab");
      }
      const match = getInstitutionById(cleaned);
      if (match) return match;
    }
    return undefined;
  }

  return detectInstitutionByHostname(host);
}

/**
 * Resolves the appropriate modular `InstitutionDataAdapter` from an optional
 * `institutionId`, `provider`, and/or feed `url`.
 */
export function resolveAdapter(options?: {
  institutionId?: string | null;
  provider?: CalendarFeedProvider | null;
  url?: string | null;
}): InstitutionDataAdapter {
  const detectedInst = options?.url ? detectInstitutionFromUrl(options.url) : undefined;
  const institutionId = options?.institutionId ?? detectedInst?.id;

  const provider = options?.provider;
  if (provider) {
    switch (provider) {
      case "sisu_calendar":
        return new SisuCalendarAdapter(institutionId);
      case "timeedit":
        return new TimeEditAdapter(institutionId);
      case "uef_lukkarikone":
      case "peppi_lukkarikone":
        return new PeppiLukkarikoneAdapter(institutionId);
      case "uef_moodle":
      case "moodle":
        return new MoodleIcsAdapter(institutionId);
      case "generic_ics":
        return new GenericIcsAdapter(institutionId);
    }
  }

  // URL-based platform heuristics when provider is omitted
  if (options?.url) {
    try {
      const host = new URL(options.url.trim()).hostname.toLowerCase();
      if (host === "timeedit.net" || host.endsWith(".timeedit.net")) {
        return new TimeEditAdapter(institutionId);
      }
      if (
        host.startsWith("moodle.") ||
        host.startsWith("elearn.") ||
        host.startsWith("mycourses.") ||
        host.startsWith("learn.") ||
        host.startsWith("diakle.") ||
        host.startsWith("hoodle.")
      ) {
        return new MoodleIcsAdapter(institutionId);
      }
      if (host.startsWith("sisu.")) {
        return new SisuCalendarAdapter(institutionId);
      }
      if (
        host.startsWith("lukkarit.") ||
        host.startsWith("lukkarikone.") ||
        host.startsWith("peppi.")
      ) {
        return new PeppiLukkarikoneAdapter(institutionId);
      }
    } catch {
      // ignore invalid URL and fall through
    }
  }

  // Institution default platform fallback
  const inst = institutionId ? getInstitutionById(institutionId) : undefined;
  if (inst) {
    return resolveAdapter({ institutionId: inst.id, provider: inst.defaultFeedProvider });
  }

  return new GenericIcsAdapter(institutionId);
}
