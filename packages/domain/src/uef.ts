import type { Campus } from "./enums.js";

export interface UefBuildingInfo {
  readonly code: string;
  readonly name: string;
  readonly campus: Exclude<Campus, "online" | "hybrid">;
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
 * consecutive in-person UEF sessions.
 */
export function getRequiredTravelTime(
  from: SessionLocation,
  to: SessionLocation,
  options?: {
    crossCampusMinMinutes?: number;
    sameCampusBuildingMinMinutes?: number;
  },
): TravelRequirement {
  if (from.isOnline || to.isOnline || from.campus === "online" || to.campus === "online") {
    return { requiredMinutes: 0, kind: "none" };
  }

  const fromCampus =
    from.campus === "hybrid" ? inferCampusFromBuilding(from.building) : from.campus;
  const toCampus = to.campus === "hybrid" ? inferCampusFromBuilding(to.building) : to.campus;

  if (
    fromCampus &&
    toCampus &&
    (fromCampus === "joensuu" || fromCampus === "kuopio") &&
    (toCampus === "joensuu" || toCampus === "kuopio") &&
    fromCampus !== toCampus
  ) {
    return {
      requiredMinutes: options?.crossCampusMinMinutes ?? CROSS_CAMPUS_MIN_TRANSITION_MINUTES,
      kind: "cross_campus",
    };
  }

  const fromBuilding = normalizeBuildingName(from.building);
  const toBuilding = normalizeBuildingName(to.building);

  if (fromBuilding && toBuilding && fromBuilding.toLowerCase() !== toBuilding.toLowerCase()) {
    return {
      requiredMinutes:
        options?.sameCampusBuildingMinMinutes ?? SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
      kind: "same_campus_building",
    };
  }

  return { requiredMinutes: 0, kind: "none" };
}
