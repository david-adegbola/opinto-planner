import type {
  ActivityType,
  ConflictSeverity,
  ConflictType,
  CourseRole,
  SourceType,
} from "@uef-planner/domain";

const TZ = "Europe/Helsinki";

const timeFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "short",
  day: "numeric",
  month: "short",
});

const longDateFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
});

const isoDateFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const weekdayShortFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  weekday: "short",
});

const hourMinutePartsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatTime(iso: string): string {
  return timeFmt.format(new Date(iso));
}

export function formatTimeRange(startIso: string, endIso: string): string {
  return `${formatTime(startIso)}–${formatTime(endIso)}`;
}

export function formatShortDate(iso: string): string {
  return dateFmt.format(new Date(iso));
}

export function formatLongDate(iso: string): string {
  return longDateFmt.format(new Date(iso));
}

export function toHelsinkiDateKey(iso: string): string {
  return isoDateFmt.format(new Date(iso));
}

export function formatWeekdayShort(iso: string): string {
  return weekdayShortFmt.format(new Date(iso));
}

export function getHelsinkiMinutesOfDay(iso: string): number {
  const parts = hourMinutePartsFmt.formatToParts(new Date(iso));
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}

export function formatRelativeTime(iso: string | null | undefined): string {
  if (!iso) return "Never synced";
  const diffMs = Date.now() - Date.parse(iso);
  if (Number.isNaN(diffMs)) return "Unknown";
  const mins = Math.round(diffMs / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function sourceLabel(source: SourceType): string {
  switch (source) {
    case "uef_verified":
      return "Institution Verified";
    case "ics_import":
      return "Calendar Feed (.ics)";
    case "manual":
      return "Manual Entry";
    case "demo_data":
      return "Demo Data";
    case "unverified_assumption":
      return "? Unverified";
    case "ai_suggestion":
      return "Suggestion";
  }
}

export function roleLabel(role: CourseRole, programmeName?: string | null): string {
  if (role === "major") {
    return programmeName ? `Major · ${shortProgramme(programmeName)}` : "Major · SuFoBe";
  }
  if (role === "minor") {
    return programmeName ? `Minor · ${shortProgramme(programmeName)}` : "Minor · Data Science";
  }
  if (role === "elective") return "Elective";
  return "General Studies";
}

function shortProgramme(name: string): string {
  if (name.toLowerCase().includes("forest")) return "SuFoBe";
  if (name.toLowerCase().includes("data science")) return "Data Science";
  return name.length > 18 ? `${name.slice(0, 17)}…` : name;
}

export function activityLabel(activity: ActivityType): string {
  switch (activity) {
    case "lecture":
      return "Lecture";
    case "seminar":
      return "Seminar";
    case "workshop":
      return "Exercise";
    case "lab":
      return "GIS / Lab";
    case "field":
      return "Field Trip";
    case "exam":
      return "Exam";
    case "deadline":
      return "Deadline";
    case "other":
      return "Session";
  }
}

export function conflictTypeLabel(type: ConflictType): string {
  switch (type) {
    case "complete_overlap":
      return "Complete Overlap";
    case "partial_overlap":
      return "Partial Overlap";
    case "multi_way_collision":
      return "3+ Way Collision";
    case "exam_conflict":
      return "Exam Conflict";
    case "cross_campus_travel":
      return "Cross-Campus Travel";
    case "tight_building_transition":
      return "Tight Building Transfer";
  }
}

export function severityLabel(severity: ConflictSeverity): string {
  switch (severity) {
    case "CRITICAL":
      return "Critical";
    case "HIGH":
      return "High";
    case "MODERATE":
      return "Moderate";
    case "LOW":
      return "Low";
  }
}

export function getMondayOfIsoDate(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
  const day = dt.getUTCDay(); // 0=Sun..6=Sat
  const diff = day === 0 ? -6 : 1 - day;
  dt.setUTCDate(dt.getUTCDate() + diff);
  return dt;
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y ?? 2026, (m ?? 1) - 1, d ?? 1, 12, 0, 0));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}
