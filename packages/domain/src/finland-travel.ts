import type { SessionLocation, TravelRequirement } from "./campus.js";
import {
  CROSS_CAMPUS_MIN_TRANSITION_MINUTES,
  SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
  inferCampusFromBuilding,
  normalizeBuildingName,
} from "./campus.js";

/**
 * Normalizes Finnish diacritics and punctuation to a canonical lowercase slug
 * (e.g. "Jyväskylä" -> "jyvaskyla", "Sörnäinen" -> "sornainen").
 */
export function normalizeFinnishLocationKey(raw?: string | null): string {
  if (!raw) return "";
  return raw
    .trim()
    .toLowerCase()
    .replace(/ä/g, "a")
    .replace(/ö/g, "o")
    .replace(/å/g, "a")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const CAPITAL_REGION_CITIES = new Set(["helsinki", "espoo", "vantaa"]);

/**
 * Maps known Finnish campus / district names to their parent city slug.
 */
const CAMPUS_TO_CITY: Readonly<Record<string, string>> = {
  // Capital Region (Helsinki / Espoo / Vantaa)
  helsinki: "helsinki",
  "city centre": "helsinki",
  keskusta: "helsinki",
  kumpula: "helsinki",
  meilahti: "helsinki",
  viikki: "helsinki",
  toolo: "helsinki",
  sornainen: "helsinki",
  myllypuro: "helsinki",
  arabia: "helsinki",
  arabianranta: "helsinki",
  pasila: "helsinki",
  haaga: "helsinki",
  malmi: "helsinki",
  kalasatama: "helsinki",
  espoo: "espoo",
  otaniemi: "espoo",
  karamalmi: "espoo",
  leppavaara: "espoo",
  vantaa: "vantaa",
  myyrmaki: "vantaa",
  tikkurila: "vantaa",
  // Tampere
  tampere: "tampere",
  hervanta: "tampere",
  kauppi: "tampere",
  kuntokatu: "tampere",
  mediapolis: "tampere",
  // Turku
  turku: "turku",
  kupittaa: "turku",
  linnankatu: "turku",
  // Oulu
  oulu: "oulu",
  linnanmaa: "oulu",
  kontinkangas: "oulu",
  // Jyväskylä
  jyvaskyla: "jyvaskyla",
  seminaarimaki: "jyvaskyla",
  seminaarinmaki: "jyvaskyla",
  mattilanniemi: "jyvaskyla",
  ylistonrinne: "jyvaskyla",
  dynamo: "jyvaskyla",
  lutakko: "jyvaskyla",
  // Joensuu & Kuopio
  joensuu: "joensuu",
  tikkarinne: "joensuu",
  wartsila: "joensuu",
  kuopio: "kuopio",
  microkatu: "kuopio",
  savilahti: "kuopio",
  // Lappeenranta & Lahti
  lappeenranta: "lappeenranta",
  skinnarila: "lappeenranta",
  lahti: "lahti",
  niemi: "lahti",
  // Other Finnish HEI cities
  vaasa: "vaasa",
  palosaari: "vaasa",
  rovaniemi: "rovaniemi",
  pori: "pori",
  rauma: "rauma",
  mikkeli: "mikkeli",
  kouvola: "kouvola",
  kotka: "kotka",
  savonlinna: "savonlinna",
  hameenlinna: "hameenlinna",
  riihimaki: "riihimaki",
  valkeakoski: "valkeakoski",
  forssa: "forssa",
  mustiala: "mustiala",
  seinajoki: "seinajoki",
  frami: "seinajoki",
  kokkola: "kokkola",
  ylivieska: "ylivieska",
  pietarsaari: "pietarsaari",
  kemi: "kemi",
  tornio: "tornio",
  porvoo: "porvoo",
  vierumaki: "vierumaki",
  hyvinkaa: "hyvinkaa",
  lohja: "lohja",
  salo: "salo",
  iisalmi: "iisalmi",
  varkaus: "varkaus",
  pieksamaki: "pieksamaki",
  raasepori: "raasepori",
  kajaani: "kajaani",
  kankaanpaa: "kankaanpaa",
  huittinen: "huittinen",
  saarijarvi: "saarijarvi",
};

/**
 * Cross-campus transit time (minutes) between two distinct campuses in the same
 * Finnish city (outside the Helsinki/Espoo/Vantaa metro which uses 40 min).
 */
const INTRA_CITY_CROSS_CAMPUS_MINUTES: Readonly<Record<string, number>> = {
  helsinki: 35,
  espoo: 30,
  vantaa: 30,
  tampere: 30,
  turku: 25,
  oulu: 30,
  jyvaskyla: 25,
  joensuu: 25,
  kuopio: 25,
};

/**
 * Symmetric inter-city transit matrix (minutes) for major Finnish HEI city pairs.
 * Keys are alphabetically sorted `"cityA::cityB"`.
 */
const INTER_CITY_TRAVEL_MINUTES: Readonly<Record<string, number>> = {
  "espoo::tampere": 120,
  "espoo::turku": 135,
  "espoo::jyvaskyla": 210,
  "espoo::lappeenranta": 150,
  "espoo::oulu": 360,
  "hameenlinna::helsinki": 75,
  "hameenlinna::tampere": 60,
  "helsinki::joensuu": 285,
  "helsinki::jyvaskyla": 210,
  "helsinki::kuopio": 270,
  "helsinki::lahti": 75,
  "helsinki::lappeenranta": 150,
  "helsinki::mikkeli": 180,
  "helsinki::oulu": 360,
  "helsinki::porvoo": 60,
  "helsinki::tampere": 120,
  "helsinki::turku": 135,
  "helsinki::vaasa": 270,
  "joensuu::kuopio": 150,
  "jyvaskyla::kuopio": 120,
  "jyvaskyla::tampere": 120,
  "kajaani::oulu": 150,
  "kemi::rovaniemi": 105,
  "kokkola::oulu": 150,
  "lahti::lappeenranta": 105,
  "oulu::rovaniemi": 150,
  "oulu::tampere": 270,
  "pori::rauma": 55,
  "pori::tampere": 105,
  "pori::turku": 120,
  "rauma::turku": 90,
  "salo::turku": 55,
  "seinajoki::vaasa": 70,
  "tampere::turku": 110,
  "tampere::vaasa": 180,
  "tampere::vantaa": 120,
  "turku::vantaa": 135,
};

function pairKey(cityA: string, cityB: string): string {
  return cityA < cityB ? `${cityA}::${cityB}` : `${cityB}::${cityA}`;
}

function isOnlineLocation(loc: SessionLocation): boolean {
  if (loc.isOnline) return true;
  const key = normalizeFinnishLocationKey(loc.campus);
  return key === "online" || key === "remote" || key === "eta";
}

interface ResolvedPlace {
  city: string | null;
  campusKey: string | null;
  building: string | null;
}

function resolvePlace(loc: SessionLocation): ResolvedPlace {
  const building = normalizeBuildingName(loc.building);
  const rawCampusKey = normalizeFinnishLocationKey(loc.campus);

  if (rawCampusKey === "hybrid" || rawCampusKey === "other" || !rawCampusKey) {
    const inferred = inferCampusFromBuilding(building);
    return {
      city: inferred,
      campusKey: inferred,
      building,
    };
  }

  // Try exact match in CAMPUS_TO_CITY, or first token match (e.g. "helsinki kumpula" -> kumpula/helsinki)
  const directCity = CAMPUS_TO_CITY[rawCampusKey];
  if (directCity) {
    return {
      city: directCity,
      campusKey: rawCampusKey,
      building,
    };
  }

  const tokens = rawCampusKey.split(" ");
  let matchedCity: string | null = null;
  let matchedDistrict: string | null = null;
  for (const token of tokens) {
    const city = CAMPUS_TO_CITY[token];
    if (city) {
      matchedCity = city;
      if (token !== city) {
        matchedDistrict = token;
      }
    }
  }

  return {
    city: matchedCity ?? rawCampusKey,
    campusKey: matchedDistrict ?? rawCampusKey,
    building,
  };
}

/**
 * Computes the deterministic travel requirement between two in-person sessions
 * anywhere in Finland (building transitions, intra-city / metro cross-campus,
 * and inter-city rail/bus transit).
 */
export function getFinnishTravelRequirement(
  from: SessionLocation,
  to: SessionLocation,
  options?: {
    crossCampusMinMinutes?: number;
    sameCampusBuildingMinMinutes?: number;
  },
): TravelRequirement {
  if (isOnlineLocation(from) || isOnlineLocation(to)) {
    return { requiredMinutes: 0, kind: "none" };
  }

  const a = resolvePlace(from);
  const b = resolvePlace(to);

  // 1. Different cities
  if (a.city && b.city && a.city !== b.city) {
    // Capital Region metro (Helsinki <-> Espoo <-> Vantaa): 40 min HSL transit
    if (CAPITAL_REGION_CITIES.has(a.city) && CAPITAL_REGION_CITIES.has(b.city)) {
      return {
        requiredMinutes: options?.crossCampusMinMinutes ?? 40,
        kind: "cross_campus",
      };
    }

    const matrixMinutes = INTER_CITY_TRAVEL_MINUTES[pairKey(a.city, b.city)];
    const defaultMinutes = matrixMinutes ?? CROSS_CAMPUS_MIN_TRANSITION_MINUTES;
    return {
      requiredMinutes: options?.crossCampusMinMinutes ?? defaultMinutes,
      kind: "cross_campus",
    };
  }

  // 2. Same city, distinct campuses/districts (e.g., Kumpula <-> Viikki, Hervanta <-> Kauppi, Linnanmaa <-> Kontinkangas)
  if (
    a.city &&
    b.city &&
    a.city === b.city &&
    a.campusKey &&
    b.campusKey &&
    a.campusKey !== b.campusKey &&
    a.campusKey !== a.city &&
    b.campusKey !== b.city
  ) {
    const intraMinutes = INTRA_CITY_CROSS_CAMPUS_MINUTES[a.city] ?? 30;
    return {
      requiredMinutes: options?.crossCampusMinMinutes ?? intraMinutes,
      kind: "cross_campus",
    };
  }

  // 3. Same campus, different buildings
  if (a.building && b.building && a.building.toLowerCase() !== b.building.toLowerCase()) {
    return {
      requiredMinutes:
        options?.sameCampusBuildingMinMinutes ?? SAME_CAMPUS_BUILDING_MIN_TRANSITION_MINUTES,
      kind: "same_campus_building",
    };
  }

  return { requiredMinutes: 0, kind: "none" };
}

/**
 * Returns the deterministic travel time in minutes between two sessions anywhere
 * in Finland (0 for online or same building, 15 for same-campus different building,
 * 25-40 for intra-city / metro cross-campus, and inter-city matrix for different cities).
 */
export function getFinnishTravelTimeMinutes(
  from: SessionLocation,
  to: SessionLocation,
): number {
  return getFinnishTravelRequirement(from, to).requiredMinutes;
}
