import crypto from "node:crypto";
import {
  CAMPUS_BUILDINGS,
  inferCampusFromBuilding,
  normalizeBuildingName,
  type ActivityType,
  type CalendarFeedProvider,
  type Campus,
} from "@uef-planner/domain";

export interface ParsedLocation {
  campus: Campus;
  building: string | null;
  room: string | null;
  isOnline: boolean;
}

const ONLINE_KEYWORDS = [
  "zoom",
  "teams",
  "online",
  "virtual",
  "mooc",
  "etä",
  "remote",
  "verkkototeutus",
  "verkko",
  "moodle",
  "elearn",
  "meet.google",
];

// Room prefix heuristics for known Finnish campus buildings
const ROOM_PREFIX_TO_BUILDING: ReadonlyArray<{ pattern: RegExp; building: string }> = [
  { pattern: /\bBOR\d+[A-Z0-9-]*/i, building: "Borealis" },
  { pattern: /\bB\d{3}[A-Z0-9-]*/i, building: "Borealis" },
  { pattern: /\bMET\d+[A-Z0-9-]*/i, building: "Metria" },
  { pattern: /\bM\d{3}[A-Z0-9-]*/i, building: "Metria" },
  { pattern: /\bCAR\d+[A-Z0-9-]*/i, building: "Carelia" },
  { pattern: /\bC[1-9][0-9A-Z-]*/i, building: "Carelia" },
  { pattern: /\bAU\d+[A-Z0-9-]*/i, building: "Aurora" },
  { pattern: /\bF\d{3}[A-Z0-9-]*/i, building: "Futura" },
  { pattern: /\bN\d{3}[A-Z0-9-]*/i, building: "Natura" },
  { pattern: /\bNAT\d+[A-Z0-9-]*/i, building: "Natura" },
  { pattern: /\bE\d{3}[A-Z0-9-]*/i, building: "Educa" },
  { pattern: /\bAT\d+[A-Z0-9-]*/i, building: "Agora" },
  { pattern: /\bAG\d+[A-Z0-9-]*/i, building: "Agora" },
  { pattern: /\bSN\d+[A-Z0-9-]*/i, building: "Snellmania" },
  { pattern: /\bCA\d+[A-Z0-9-]*/i, building: "Canthia" },
  { pattern: /\bMS\d+[A-Z0-9-]*/i, building: "Medistudia" },
  { pattern: /\bML\d+[A-Z0-9-]*/i, building: "Melania" },
  { pattern: /\bTT\d+[A-Z0-9-]*/i, building: "Tietoteknia" },
];

/**
 * Extracts a Peppi/Lukkarikone course code from SUMMARY or DESCRIPTION.
 * Supports standard 6-8 digit numeric codes (e.g., 3513108, 3621310)
 * as well as alphanumeric codes (e.g., AY3513108, LS00DK45).
 */
export function extractCourseCode(summary: string, description?: string | null): string | null {
  const combined = `${summary}\n${description ?? ""}`;

  // 1. Standard 7-digit numeric course code (optionally prefixed with AY/AV/etc.)
  const sevenDigit = combined.match(/\b((?:AY|AV)?\d{7})\b/i);
  if (sevenDigit?.[1]) {
    return sevenDigit[1].toUpperCase();
  }

  // 2. 6-8 digit numeric code
  const numericCode = combined.match(/\b(\d{6,8})\b/);
  if (numericCode?.[1]) {
    return numericCode[1];
  }

  // 3. Alphanumeric Peppi code (2 letters + 2 digits + 2 letters + 2 digits, e.g. LS00DK45)
  const alphaNum = combined.match(/\b([A-Z]{2}\d{2}[A-Z]{2}\d{2})\b/);
  if (alphaNum?.[1]) {
    return alphaNum[1];
  }

  return null;
}

/**
 * Infers the academic activity type from Finnish and English keywords in SUMMARY/DESCRIPTION.
 */
export function inferActivityType(
  summary: string,
  description?: string | null,
  provider?: CalendarFeedProvider,
): ActivityType {
  const text = `${summary} ${description ?? ""}`.toLowerCase();

  if (/\b(tentti|exam|kuulustelu|koe|quiz)/i.test(text)) {
    return "exam";
  }
  if (/\b(deadline|due|palautus|submission|assignment)/i.test(text) || /\bdl\b/i.test(text)) {
    return "deadline";
  }
  if (/\b(labra|lab|laboratorio|practical)/i.test(text)) {
    return "lab";
  }
  if (/\b(kenttä|field|maasto|excursion)/i.test(text)) {
    return "field";
  }
  if (/\b(seminaari|seminar)/i.test(text)) {
    return "seminar";
  }
  if (/\b(harjoitu|harj\.?|exercise|workshop|paja|demo|ryhmä|group)/i.test(text)) {
    return "workshop";
  }
  if (/\b(luento|luennot|lecture|lec)/i.test(text)) {
    return "lecture";
  }

  return provider === "uef_moodle" || provider === "moodle" ? "deadline" : "lecture";
}

/**
 * Parses a calendar LOCATION string into structured campus, building,
 * room, and online flags using the campus building registry.
 */
export function parseCampusLocation(
  location?: string | null,
  summary?: string | null,
): ParsedLocation {
  const rawLocation = (location ?? "").trim();
  const combinedLower = `${rawLocation} ${summary ?? ""}`.toLowerCase();

  const isOnline =
    ONLINE_KEYWORDS.some((kw) => combinedLower.includes(kw)) &&
    !CAMPUS_BUILDINGS.some((b) => rawLocation.toLowerCase().includes(b.name.toLowerCase()));

  if (isOnline) {
    return {
      campus: "online",
      building: null,
      room: rawLocation || "Online",
      isOnline: true,
    };
  }

  let matchedBuilding: string | null = null;
  let matchedRoom: string | null = null;

  // 1. Direct building name match from CAMPUS_BUILDINGS
  for (const b of CAMPUS_BUILDINGS) {
    const nameRegex = new RegExp(`\\b${b.name.replace(/\s+/g, "\\s+")}\\b`, "i");
    if (nameRegex.test(rawLocation)) {
      matchedBuilding = b.name;
      // Extract room token following or near the building name
      const afterBuilding = rawLocation.replace(nameRegex, " ").trim();
      const roomMatch = afterBuilding.match(/\b([A-Z]{1,4}\d{1,4}[A-Z0-9-]*|\d{3,4}[A-Z]?)\b/i);
      if (roomMatch?.[1]) {
        matchedRoom = roomMatch[1].toUpperCase();
      }
      break;
    }
  }

  // 2. Room-code prefix fallback (e.g. "BOR150", "SN200", "M101", "C2")
  if (!matchedBuilding && rawLocation) {
    for (const rule of ROOM_PREFIX_TO_BUILDING) {
      const match = rawLocation.match(rule.pattern);
      if (match?.[0]) {
        matchedBuilding = normalizeBuildingName(rule.building);
        matchedRoom = match[0].toUpperCase();
        break;
      }
    }
  }

  // 3. Determine campus from building or explicit text
  let campus: Campus = "joensuu";
  const inferredCampus = inferCampusFromBuilding(matchedBuilding);
  if (inferredCampus) {
    campus = inferredCampus;
  } else if (/\bkuopio\b/i.test(combinedLower)) {
    campus = "kuopio";
  } else if (/\bjoensuu\b/i.test(combinedLower)) {
    campus = "joensuu";
  } else if (!rawLocation) {
    campus = "online";
  }

  return {
    campus,
    building: matchedBuilding,
    room: matchedRoom ?? (rawLocation || null),
    isOnline: campus === "online",
  };
}

export function computeSessionContentHash(input: {
  title: string;
  startAt: string;
  endAt: string;
  campus: Campus;
  building: string | null;
  room: string | null;
  isOnline: boolean;
  isCancelled: boolean;
}): string {
  const payload = JSON.stringify([
    input.title,
    input.startAt,
    input.endAt,
    input.campus,
    input.building ?? "",
    input.room ?? "",
    input.isOnline,
    input.isCancelled,
  ]);
  return crypto.createHash("sha256").update(payload).digest("hex").slice(0, 32);
}
