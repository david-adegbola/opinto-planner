import { DateTime } from "luxon";
import { FINLAND_TIMEZONE } from "@uef-planner/domain";

export function toHelsinkiDateTime(isoUtc: string): DateTime {
  const dt = DateTime.fromISO(isoUtc, { zone: "utc" }).setZone(FINLAND_TIMEZONE);
  if (!dt.isValid) {
    throw new Error(`Invalid ISO timestamp: ${isoUtc}`);
  }
  return dt;
}

export function toHelsinkiDate(isoUtc: string): string {
  return toHelsinkiDateTime(isoUtc).toISODate()!;
}

export function toHelsinkiIsoWeek(isoUtc: string): string {
  const dt = toHelsinkiDateTime(isoUtc);
  const weekNum = String(dt.weekNumber).padStart(2, "0");
  return `${dt.weekYear}-W${weekNum}`;
}

/** Returns 1 (Monday) through 7 (Sunday) in Europe/Helsinki. */
export function getHelsinkiWeekday(isoUtc: string): number {
  return toHelsinkiDateTime(isoUtc).weekday;
}

export function durationMinutes(startIso: string, endIso: string): number {
  return Math.max(0, Math.round((Date.parse(endIso) - Date.parse(startIso)) / 60_000));
}
