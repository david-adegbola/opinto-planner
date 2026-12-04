import ICAL from "ical.js";
import { DateTime } from "luxon";
import {
  FINLAND_TIMEZONE,
  type ActivityType,
  type CalendarFeedProvider,
  type Campus,
  type SourceType,
} from "@uef-planner/domain";
import {
  computeSessionContentHash,
  extractCourseCode,
  inferActivityType,
  parseCampusLocation,
  type ParsedLocation,
} from "./location-parser.js";

export interface NormalizedCourseInput {
  code: string;
  title: string;
  campus: Campus;
  institutionId?: string;
  sourceType: SourceType;
  sourceRef: string;
}

export interface NormalizedSessionInput {
  externalUid: string;
  recurrenceKey: string;
  courseCode: string;
  courseTitle: string;
  groupName: string;
  componentSlot: string;
  title: string;
  activityType: ActivityType;
  startAt: string;
  endAt: string;
  campus: Campus;
  building: string | null;
  room: string | null;
  isOnline: boolean;
  isCancelled: boolean;
  contentHash: string;
  sourceType: SourceType;
}

export interface NormalizedFeedResult {
  courses: NormalizedCourseInput[];
  sessions: NormalizedSessionInput[];
  warnings: string[];
}

export interface ParseIcsOptions {
  provider?: CalendarFeedProvider;
  institutionId?: string;
  sourceType?: SourceType;
  sourceRef?: string;
  /** Optional expansion lower bound (ISO string). Defaults to 1 year before now. */
  windowStartIso?: string;
  /** Optional expansion upper bound (ISO string). Defaults to 2 years after now. */
  windowEndIso?: string;
  /** Hard safety cap per recurring event. Defaults to 250. */
  maxOccurrencesPerEvent?: number;
  /** Optional adapter-specific course code extractor */
  extractCourseCode?: (summary: string, description?: string | null) => string | null;
  /** Optional adapter-specific location parser */
  parseLocation?: (
    location?: string | null,
    summary?: string | null,
    description?: string | null,
  ) => ParsedLocation;
  /** Optional adapter-specific course title cleaner */
  cleanTitle?: (summary: string, courseCode: string | null) => string;
}

function getPropTzid(comp: ICAL.Component, propName: string): string | null {
  const prop = comp.getFirstProperty(propName);
  if (!prop) return null;
  const tzid = prop.getParameter("tzid");
  return typeof tzid === "string" && tzid.trim().length > 0 ? tzid.trim() : null;
}

/**
 * Converts an ICAL.Time value into a Luxon DateTime with accurate IANA timezone
 * (Europe/Helsinki by default for floating or Helsinki-scoped times), ensuring
 * EET (+02:00) / EEST (+03:00) DST transitions are always exact even when a feed
 * omits VTIMEZONE blocks.
 */
function icalTimeToDateTime(time: ICAL.Time, tzid: string | null): DateTime {
  if (time.isDate) {
    return DateTime.fromObject(
      { year: time.year, month: time.month, day: time.day, hour: 0, minute: 0, second: 0 },
      { zone: FINLAND_TIMEZONE },
    );
  }

  if (time.zone === ICAL.Timezone.utcTimezone) {
    return DateTime.fromObject(
      {
        year: time.year,
        month: time.month,
        day: time.day,
        hour: time.hour,
        minute: time.minute,
        second: time.second,
      },
      { zone: "utc" },
    );
  }

  const candidateZone = tzid ?? FINLAND_TIMEZONE;
  const dt = DateTime.fromObject(
    {
      year: time.year,
      month: time.month,
      day: time.day,
      hour: time.hour,
      minute: time.minute,
      second: time.second,
    },
    { zone: candidateZone },
  );

  if (dt.isValid) {
    return dt;
  }

  // Fallback to Europe/Helsinki if an unknown TZID string was provided
  return DateTime.fromObject(
    {
      year: time.year,
      month: time.month,
      day: time.day,
      hour: time.hour,
      minute: time.minute,
      second: time.second,
    },
    { zone: FINLAND_TIMEZONE },
  );
}

function collectExdateEpochs(comp: ICAL.Component, defaultTzid: string | null): Set<number> {
  const epochs = new Set<number>();
  const exdateProps = comp.getAllProperties("exdate");

  for (const prop of exdateProps) {
    const propTzid =
      typeof prop.getParameter("tzid") === "string"
        ? (prop.getParameter("tzid") as string)
        : defaultTzid;
    const values = prop.getValues();
    for (const val of values) {
      if (val instanceof ICAL.Time) {
        const dt = icalTimeToDateTime(val, propTzid);
        if (dt.isValid) {
          epochs.add(dt.toMillis());
        }
      }
    }
  }

  return epochs;
}

function cleanCourseTitle(summary: string, courseCode: string | null): string {
  let cleaned = summary.trim();
  if (courseCode) {
    const escaped = courseCode.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    cleaned = cleaned.replace(new RegExp(`^${escaped}\\s*[-–:|]?\\s*`, "i"), "").trim();
  }
  return cleaned || summary.trim() || "Untitled Course";
}

function inferGroupNameAndSlot(
  summary: string,
  activityType: ActivityType,
): { groupName: string; componentSlot: string } {
  const groupMatch = summary.match(/\b((?:group|ryhmä|lab\s*group|harj(?:oitus)?)\s*[A-Z0-9]+)\b/i);
  if (groupMatch?.[1]) {
    const slot =
      activityType === "lab"
        ? "lab"
        : activityType === "workshop"
          ? "exercise"
          : activityType;
    return {
      groupName: groupMatch[1].trim(),
      componentSlot: slot,
    };
  }

  const labelByType: Record<ActivityType, { groupName: string; componentSlot: string }> = {
    lecture: { groupName: "Lectures", componentSlot: "lecture" },
    lab: { groupName: "Lab Sessions", componentSlot: "lab" },
    workshop: { groupName: "Exercises", componentSlot: "exercise" },
    seminar: { groupName: "Seminars", componentSlot: "seminar" },
    field: { groupName: "Fieldwork", componentSlot: "field" },
    exam: { groupName: "Exams", componentSlot: "exam" },
    deadline: { groupName: "Deadlines", componentSlot: "deadline" },
    other: { groupName: "Sessions", componentSlot: "other" },
  };
  return labelByType[activityType];
}

/**
 * Parses an RFC 5545 `.ics` document (UEF Lukkarikone, Moodle, or generic) into
 * normalized courses and concrete UTC session instances, expanding RRULEs and
 * honoring EXDATE and RECURRENCE-ID overrides in `Europe/Helsinki`.
 */
export function parseIcsContent(
  icsContent: string,
  options?: ParseIcsOptions,
): NormalizedFeedResult {
  const provider = options?.provider ?? "uef_lukkarikone";
  const sourceType: SourceType = options?.sourceType ?? "ics_import";
  const sourceRef = options?.sourceRef ?? `ics:${provider}`;
  const maxOccurrences = options?.maxOccurrencesPerEvent ?? 250;

  const now = DateTime.utc();
  const windowStartMs = options?.windowStartIso
    ? Date.parse(options.windowStartIso)
    : now.minus({ years: 1 }).toMillis();
  const windowEndMs = options?.windowEndIso
    ? Date.parse(options.windowEndIso)
    : now.plus({ years: 2 }).toMillis();

  const warnings: string[] = [];

  let jcalData: unknown;
  try {
    jcalData = ICAL.parse(icsContent);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid ICS content: ${message}`);
  }

  const root = new ICAL.Component(jcalData as never);
  const vevents = root.getAllSubcomponents("vevent");

  // Index RECURRENCE-ID overrides by (uid -> Set<startMs>) so master expansion skips overridden slots
  const overrideEpochsByUid = new Map<string, Set<number>>();
  const overrideComps: ICAL.Component[] = [];
  const masterComps: ICAL.Component[] = [];

  for (const comp of vevents) {
    const recIdProp = comp.getFirstProperty("recurrence-id");
    if (recIdProp) {
      overrideComps.push(comp);
      const uid = String(comp.getFirstPropertyValue("uid") ?? "").trim();
      const recVal = recIdProp.getFirstValue();
      if (uid && recVal instanceof ICAL.Time) {
        const tzid =
          typeof recIdProp.getParameter("tzid") === "string"
            ? (recIdProp.getParameter("tzid") as string)
            : getPropTzid(comp, "dtstart");
        const dt = icalTimeToDateTime(recVal, tzid);
        if (dt.isValid) {
          const set = overrideEpochsByUid.get(uid) ?? new Set<number>();
          set.add(dt.toMillis());
          overrideEpochsByUid.set(uid, set);
        }
      }
    } else {
      masterComps.push(comp);
    }
  }

  const dedupedSessions = new Map<string, NormalizedSessionInput>();
  const coursesMap = new Map<string, NormalizedCourseInput>();

  const emitInstance = (
    comp: ICAL.Component,
    startDt: DateTime,
    endDt: DateTime,
    externalUid: string,
  ) => {
    const summary = String(comp.getFirstPropertyValue("summary") ?? "").trim() || "Untitled Session";
    const descriptionRaw = comp.getFirstPropertyValue("description");
    const description = typeof descriptionRaw === "string" ? descriptionRaw : null;
    const locationRaw = comp.getFirstPropertyValue("location");
    const locationStr = typeof locationRaw === "string" ? locationRaw : null;
    const statusRaw = String(comp.getFirstPropertyValue("status") ?? "").toUpperCase();
    const isCancelled = statusRaw === "CANCELLED";

    // Ensure strictly positive duration
    const safeEndDt =
      endDt.toMillis() > startDt.toMillis() ? endDt : startDt.plus({ minutes: 60 });

    const startIso = startDt.toUTC().toISO();
    const endIso = safeEndDt.toUTC().toISO();
    if (!startIso || !endIso) {
      warnings.push(`Skipped event "${summary}" due to invalid timestamp.`);
      return;
    }

    const extractCodeFn = options?.extractCourseCode ?? extractCourseCode;
    const parseLocationFn = options?.parseLocation ?? parseCampusLocation;
    const cleanTitleFn = options?.cleanTitle ?? cleanCourseTitle;

    const extractedCode = extractCodeFn(summary, description);
    const courseCode = extractedCode ?? `ICS-${externalUid.slice(0, 8).toUpperCase()}`;
    const courseTitle = cleanTitleFn(summary, extractedCode);
    const activityType = inferActivityType(summary, description, provider);
    const parsedLocation = parseLocationFn(locationStr, summary, description);
    const { groupName, componentSlot } = inferGroupNameAndSlot(summary, activityType);

    if (!coursesMap.has(courseCode)) {
      coursesMap.set(courseCode, {
        code: courseCode,
        title: courseTitle,
        campus: parsedLocation.campus,
        ...(options?.institutionId ? { institutionId: options.institutionId } : {}),
        sourceType,
        sourceRef,
      });
    }

    const recurrenceKey = `${externalUid}::${startIso}`;
    const contentHash = computeSessionContentHash({
      title: summary,
      startAt: startIso,
      endAt: endIso,
      campus: parsedLocation.campus,
      building: parsedLocation.building,
      room: parsedLocation.room,
      isOnline: parsedLocation.isOnline,
      isCancelled,
    });

    dedupedSessions.set(recurrenceKey, {
      externalUid,
      recurrenceKey,
      courseCode,
      courseTitle,
      groupName,
      componentSlot,
      title: summary,
      activityType,
      startAt: startIso,
      endAt: endIso,
      campus: parsedLocation.campus,
      building: parsedLocation.building,
      room: parsedLocation.room,
      isOnline: parsedLocation.isOnline,
      isCancelled,
      contentHash,
      sourceType,
    });
  };

  // 1. Expand master events (single or recurring)
  for (const comp of masterComps) {
    const dtStartProp = comp.getFirstProperty("dtstart");
    if (!dtStartProp) {
      warnings.push("Skipped VEVENT without DTSTART.");
      continue;
    }

    const dtStartVal = dtStartProp.getFirstValue();
    if (!(dtStartVal instanceof ICAL.Time)) {
      warnings.push("Skipped VEVENT with invalid DTSTART.");
      continue;
    }

    const uid =
      String(comp.getFirstPropertyValue("uid") ?? "").trim() ||
      `generated-${dtStartVal.toICALString()}`;
    const startTzid = getPropTzid(comp, "dtstart");
    const endTzid = getPropTzid(comp, "dtend") ?? startTzid;

    const firstStartDt = icalTimeToDateTime(dtStartVal, startTzid);
    if (!firstStartDt.isValid) {
      warnings.push(`Skipped VEVENT ${uid} with invalid start date.`);
      continue;
    }

    // Compute event duration in milliseconds
    let durationMs = 60 * 60 * 1000; // default 1h
    const dtEndVal = comp.getFirstPropertyValue("dtend");
    const durationVal = comp.getFirstPropertyValue("duration");
    if (dtEndVal instanceof ICAL.Time) {
      const firstEndDt = icalTimeToDateTime(dtEndVal, endTzid);
      if (firstEndDt.isValid && firstEndDt.toMillis() > firstStartDt.toMillis()) {
        durationMs = firstEndDt.toMillis() - firstStartDt.toMillis();
      }
    } else if (durationVal instanceof ICAL.Duration) {
      const durSec = durationVal.toSeconds();
      if (durSec > 0) {
        durationMs = durSec * 1000;
      }
    }

    const rruleVal = comp.getFirstPropertyValue("rrule");
    if (rruleVal instanceof ICAL.Recur) {
      const exdateEpochs = collectExdateEpochs(comp, startTzid);
      const overrideEpochs = overrideEpochsByUid.get(uid) ?? new Set<number>();

      const iter = rruleVal.iterator(dtStartVal);
      let count = 0;
      let nextTime = iter.next();

      while (nextTime && count < maxOccurrences) {
        const occStartDt = icalTimeToDateTime(nextTime, startTzid);
        const occMs = occStartDt.toMillis();

        if (occMs > windowEndMs) {
          break;
        }

        if (
          occMs >= windowStartMs &&
          !exdateEpochs.has(occMs) &&
          !overrideEpochs.has(occMs)
        ) {
          const occEndDt = occStartDt.plus({ milliseconds: durationMs });
          emitInstance(comp, occStartDt, occEndDt, uid);
        }

        count += 1;
        nextTime = iter.next();
      }
    } else {
      const firstEndDt = firstStartDt.plus({ milliseconds: durationMs });
      emitInstance(comp, firstStartDt, firstEndDt, uid);
    }
  }

  // 2. Apply RECURRENCE-ID overrides (including cancelled single occurrences)
  for (const comp of overrideComps) {
    const dtStartVal = comp.getFirstPropertyValue("dtstart");
    if (!(dtStartVal instanceof ICAL.Time)) continue;

    const uid = String(comp.getFirstPropertyValue("uid") ?? "").trim();
    if (!uid) continue;

    const startTzid = getPropTzid(comp, "dtstart");
    const endTzid = getPropTzid(comp, "dtend") ?? startTzid;
    const startDt = icalTimeToDateTime(dtStartVal, startTzid);
    if (!startDt.isValid) continue;

    let endDt = startDt.plus({ minutes: 60 });
    const dtEndVal = comp.getFirstPropertyValue("dtend");
    if (dtEndVal instanceof ICAL.Time) {
      const candidateEnd = icalTimeToDateTime(dtEndVal, endTzid);
      if (candidateEnd.isValid && candidateEnd.toMillis() > startDt.toMillis()) {
        endDt = candidateEnd;
      }
    }

    emitInstance(comp, startDt, endDt, uid);
  }

  const sessions = Array.from(dedupedSessions.values()).sort(
    (a, b) => a.startAt.localeCompare(b.startAt) || a.externalUid.localeCompare(b.externalUid),
  );

  return {
    courses: Array.from(coursesMap.values()),
    sessions,
    warnings,
  };
}
