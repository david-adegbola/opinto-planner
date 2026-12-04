import type { Campus } from "./enums.js";
import { getFinnishTravelRequirement } from "./finland-travel.js";

export interface UefBuildingInfo {
  readonly code: string;
  readonly name: string;
  readonly campus: "joensuu" | "kuopio";
  readonly typicalWalkMinutes: number;
}

export const UEF_BUILDINGS: readonly UefBuildingInfo[] = [
  // Joensuu Campus
  { code: "BOR", name: "Borealis", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "MET", name: "Metria", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "CAR", name: "Carelia", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "AUR", name: "Aurora", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "FUT", name: "Futura", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "NAT", name: "Natura", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "EDU", name: "Educa", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "AGO", name: "Agora", campus: "joensuu", typicalWalkMinutes: 10 },
  { code: "SCI", name: "Science Park", campus: "joensuu", typicalWalkMinutes: 15 },
  { code: "LOU", name: "Louhela", campus: "joensuu", typicalWalkMinutes: 15 },
  // Kuopio Campus
  { code: "SNE", name: "Snellmania", campus: "kuopio", typicalWalkMinutes: 10 },
  { code: "CAN", name: "Canthia", campus: "kuopio", typicalWalkMinutes: 10 },
  { code: "MED", name: "Medistudia", campus: "kuopio", typicalWalkMinutes: 10 },
  { code: "MEL", name: "Melania", campus: "kuopio", typicalWalkMinutes: 10 },
  { code: "TIE", name: "Tietoteknia", campus: "kuopio", typicalWalkMinutes: 12 },
] as const;

export const CROSS_CAMPUS_MIN_TRANSITION_MINUTES = 150;
export const SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES = 15;

export interface SessionLocation {
  campus: Campus;
  building?: string | null;
  room?: string | null;
  isOnline: boolean;
}

export function normalizeBuildingName(building?: string | null): string | null {
  if (!building) return null;
  const trimmed = building.trim().toLowerCase();
  if (!trimmed) return null;
  const match = UEF_BUILDINGS.find(
    (b) => b.name.toLowerCase() === trimmed || b.code.toLowerCase() === trimmed,
  );
  return match ? match.name : building.trim();
}

export function inferCampusFromBuilding(building?: string | null): "joensuu" | "kuopio" | null {
  if (!building) return null;
  const trimmed = building.trim().toLowerCase();
  const match = UEF_BUILDINGS.find(
    (b) => b.name.toLowerCase() === trimmed || b.code.toLowerCase() === trimmed,
  );
  return match ? match.campus : null;
}

export interface TravelRequirement {
  requiredMinutes: number;
  kind: "none" | "same_campus_building" | "cross_campus";
}

/**
 * Computes the deterministic minimum transition time in minutes between two
 * consecutive in-person sessions (UEF Joensuu/Kuopio and any Finnish HEI city/campus).
 */
export function getRequiredTravelTime(
  from: SessionLocation,
  to: SessionLocation,
  options?: {
    crossCampusMinMinutes?: number;
    sameCampusBuildingMinMinutes?: number;
  },
): TravelRequirement {
  return getFinnishTravelRequirement(from, to, options);
}
