import { z } from "zod";
import type { CalendarFeedProvider } from "./enums.js";

export const InstitutionSectorSchema = z.enum(["university", "uas"]);
export type InstitutionSector = z.infer<typeof InstitutionSectorSchema>;

export const SisPlatformSchema = z.enum(["sisu", "peppi"]);
export type SisPlatform = z.infer<typeof SisPlatformSchema>;

export const TimetablePlatformSchema = z.enum([
  "lukkarikone",
  "sisu_calendar",
  "timeedit",
  "custom",
]);
export type TimetablePlatform = z.infer<typeof TimetablePlatformSchema>;

export interface FinnishInstitution {
  readonly id: string;
  readonly shortName: string;
  readonly nameEn: string;
  readonly nameFi: string;
  readonly sector: InstitutionSector;
  readonly sisPlatform: SisPlatform;
  readonly timetablePlatform: TimetablePlatform;
  readonly lmsPlatform: string;
  readonly cities: readonly string[];
  readonly campuses: readonly string[];
  readonly domainHosts: readonly string[];
  readonly defaultFeedProvider: CalendarFeedProvider;
  readonly icsGuideSteps: readonly string[];
  readonly supportsRipaCrossStudy: true;
}

const LUKKARIKONE_GUIDE = (host: string): readonly string[] => [
  `Open Lukkarikone (${host}) and sign in with your institutional Haka account.`,
  "Add your enrolled courses and teaching groups to your personal timetable basket.",
  "Open Calendar Administration (Kalenterin hallinta) -> Copy iCal (.ics) subscription link.",
  "Paste the HTTPS .ics URL here to keep your timetable automatically synced.",
];

const SISU_CALENDAR_GUIDE = (sisuHost: string, lmsName: string): readonly string[] => [
  `Open Sisu (${sisuHost}) and navigate to Study Calendar (Opintokalenteri).`,
  "Click Export / Subscribe to Calendar (Vie kalenteri) and copy the personal iCal (.ics) link.",
  `Optionally add your ${lmsName} calendar export URL as a second feed for assignment deadlines.`,
  "Paste the HTTPS .ics URL here to sync lectures, exercises, and exams automatically.",
];

const TIMEEDIT_GUIDE = (portalName: string): readonly string[] => [
  `Open TimeEdit via ${portalName} and select your enrolled courses and student groups.`,
  "Click Subscribe (Tilaa) in the top toolbar to generate your personal iCal (.ics) URL.",
  "Copy the generated HTTPS .ics link and paste it here for automatic schedule updates.",
];

const ABO_CUSTOM_GUIDE: readonly string[] = [
  "Open Studie.abo.fi (Peppi) and sign in with your Åbo Akademi credentials.",
  "Open your personal study calendar and copy the iCal (.ics) subscription URL.",
  "Paste the HTTPS .ics URL here to sync your Åbo Akademi schedule automatically.",
];

/**
 * Registry of all 35 core Finnish Higher Education Institutions:
 * 13 Research Universities (Yliopistot) + 22 Universities of Applied Sciences (Ammattikorkeakoulut).
 */
export const FINNISH_INSTITUTIONS: readonly FinnishInstitution[] = [
  // ─── 13 Research Universities (Yliopistot) ─────────────────────────────────
  {
    id: "helsinki",
    shortName: "HY",
    nameEn: "University of Helsinki",
    nameFi: "Helsingin yliopisto",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "Moodle",
    cities: ["Helsinki"],
    campuses: ["City Centre", "Kumpula", "Meilahti", "Viikki"],
    domainHosts: [
      "helsinki.fi",
      "sisu.helsinki.fi",
      "studies.helsinki.fi",
      "moodle.helsinki.fi",
    ],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.helsinki.fi", "Moodle"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "aalto",
    shortName: "Aalto",
    nameEn: "Aalto University",
    nameFi: "Aalto-yliopisto",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "MyCourses",
    cities: ["Espoo", "Mikkeli"],
    campuses: ["Otaniemi", "Mikkeli"],
    domainHosts: ["aalto.fi", "sisu.aalto.fi", "mycourses.aalto.fi"],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.aalto.fi", "MyCourses"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "tuni",
    shortName: "TAU",
    nameEn: "Tampere University",
    nameFi: "Tampereen yliopisto",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "Moodle",
    cities: ["Tampere", "Pori"],
    campuses: ["City Centre", "Hervanta", "Kauppi", "Pori"],
    domainHosts: ["tuni.fi", "sisu.tuni.fi", "lukkarikone.tuni.fi", "moodle.tuni.fi"],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.tuni.fi", "TUNI Moodle"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "utu",
    shortName: "UTU",
    nameEn: "University of Turku",
    nameFi: "Turun yliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Turku", "Rauma", "Pori"],
    campuses: ["Turku", "Rauma", "Pori"],
    domainHosts: ["utu.fi", "lukkarikone.utu.fi", "opas.peppi.utu.fi", "moodle.utu.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.utu.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "oulu",
    shortName: "Oulu",
    nameEn: "University of Oulu",
    nameFi: "Oulun yliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Oulu"],
    campuses: ["Linnanmaa", "Kontinkangas"],
    domainHosts: ["oulu.fi", "lukkarikone.oulu.fi", "peppi.oulu.fi", "moodle.oulu.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.oulu.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "jyu",
    shortName: "JYU",
    nameEn: "University of Jyväskylä",
    nameFi: "Jyväskylän yliopisto",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "Moodle",
    cities: ["Jyväskylä"],
    campuses: ["Seminaarinmäki", "Mattilanniemi", "Ylistönrinne"],
    domainHosts: ["jyu.fi", "sisu.jyu.fi", "moodle.jyu.fi"],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.jyu.fi", "Moodle"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "uef",
    shortName: "UEF",
    nameEn: "University of Eastern Finland",
    nameFi: "Itä-Suomen yliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "eLearn (Moodle)",
    cities: ["Joensuu", "Kuopio"],
    campuses: ["Joensuu", "Kuopio"],
    domainHosts: ["uef.fi", "lukkarit.uef.fi", "elearn.uef.fi", "peppi.uef.fi"],
    defaultFeedProvider: "uef_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.uef.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "lut",
    shortName: "LUT",
    nameEn: "LUT University",
    nameFi: "LUT-yliopisto",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "timeedit",
    lmsPlatform: "Moodle (eLUT)",
    cities: ["Lappeenranta", "Lahti"],
    campuses: ["Skinnarila", "Niemi"],
    domainHosts: ["lut.fi", "sisu.lut.fi", "moodle.lut.fi", "elut.lut.fi"],
    defaultFeedProvider: "timeedit",
    icsGuideSteps: TIMEEDIT_GUIDE("eLUT"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "abo",
    shortName: "ÅAU",
    nameEn: "Åbo Akademi University",
    nameFi: "Åbo Akademi",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "custom",
    lmsPlatform: "Moodle",
    cities: ["Turku", "Vaasa"],
    campuses: ["Turku", "Vaasa"],
    domainHosts: ["abo.fi", "studie.abo.fi", "peppi.abo.fi", "moodle.abo.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: ABO_CUSTOM_GUIDE,
    supportsRipaCrossStudy: true,
  },
  {
    id: "hanken",
    shortName: "Hanken",
    nameEn: "Hanken School of Economics",
    nameFi: "Svenska handelshögskolan",
    sector: "university",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "Moodle",
    cities: ["Helsinki", "Vaasa"],
    campuses: ["Helsinki", "Vaasa"],
    domainHosts: ["hanken.fi", "sisu.hanken.fi", "moodle.hanken.fi"],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.hanken.fi", "Moodle"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "uwasa",
    shortName: "UWASA",
    nameEn: "University of Vaasa",
    nameFi: "Vaasan yliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Vaasa"],
    campuses: ["Palosaari"],
    domainHosts: ["uwasa.fi", "lukkarit.uwasa.fi", "peppi.uwasa.fi", "moodle.uwasa.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.uwasa.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "ulapland",
    shortName: "ULapland",
    nameEn: "University of Lapland",
    nameFi: "Lapin yliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Rovaniemi"],
    campuses: ["Rovaniemi"],
    domainHosts: ["ulapland.fi", "lukkarikone.ulapland.fi", "peppi.ulapland.fi", "moodle.ulapland.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.ulapland.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "uniarts",
    shortName: "Uniarts",
    nameEn: "University of the Arts Helsinki",
    nameFi: "Taideyliopisto",
    sector: "university",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Helsinki", "Kuopio", "Seinäjoki"],
    campuses: ["Töölö", "Sörnäinen", "Kuopio", "Seinäjoki"],
    domainHosts: ["uniarts.fi", "lukkarit.uniarts.fi", "peppi.uniarts.fi", "moodle.uniarts.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.uniarts.fi"),
    supportsRipaCrossStudy: true,
  },

  // ─── 22 Universities of Applied Sciences (Ammattikorkeakoulut / UAS) ───────
  {
    id: "metropolia",
    shortName: "Metropolia",
    nameEn: "Metropolia University of Applied Sciences",
    nameFi: "Metropolia Ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "OMA / Moodle",
    cities: ["Helsinki", "Espoo", "Vantaa"],
    campuses: ["Myllypuro", "Arabia", "Karamalmi", "Myyrmäki"],
    domainHosts: ["metropolia.fi", "lukkarit.metropolia.fi", "oma.metropolia.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.metropolia.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "haaga-helia",
    shortName: "Haaga-Helia",
    nameEn: "Haaga-Helia University of Applied Sciences",
    nameFi: "Haaga-Helia ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Helsinki", "Porvoo", "Vierumäki"],
    campuses: ["Pasila", "Haaga", "Malmi", "Porvoo", "Vierumäki"],
    domainHosts: ["haaga-helia.fi", "lukkarit.haaga-helia.fi", "moodle.haaga-helia.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.haaga-helia.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "laurea",
    shortName: "Laurea",
    nameEn: "Laurea University of Applied Sciences",
    nameFi: "Laurea-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Canvas",
    cities: ["Vantaa", "Espoo", "Hyvinkää", "Lohja", "Porvoo"],
    campuses: ["Tikkurila", "Leppävaara", "Otaniemi", "Hyvinkää", "Lohja", "Porvoo"],
    domainHosts: ["laurea.fi", "lukkarit.laurea.fi", "pakki.laurea.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.laurea.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "tamk",
    shortName: "TAMK",
    nameEn: "Tampere University of Applied Sciences",
    nameFi: "Tampereen ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Tampere"],
    campuses: ["Kuntokatu", "Mediapolis"],
    domainHosts: ["tamk.fi", "lukkarikone.tamk.fi", "pakki.tamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.tamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "turkuamk",
    shortName: "Turku AMK",
    nameEn: "Turku University of Applied Sciences",
    nameFi: "Turun ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Itslearning",
    cities: ["Turku", "Salo"],
    campuses: ["Kupittaa", "Linnankatu", "Salo"],
    domainHosts: ["turkuamk.fi", "lukkarikone.turkuamk.fi", "peppi.turkuamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.turkuamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "oamk",
    shortName: "Oamk",
    nameEn: "Oulu University of Applied Sciences",
    nameFi: "Oulun ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Oulu"],
    campuses: ["Linnanmaa", "Kontinkangas"],
    domainHosts: ["oamk.fi", "lukkarikone.oamk.fi", "peppi.oamk.fi", "moodle.oamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.oamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "jamk",
    shortName: "Jamk",
    nameEn: "Jamk University of Applied Sciences",
    nameFi: "Jyväskylän ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Jyväskylä", "Saarijärvi"],
    campuses: ["Main Campus", "Dynamo", "Lutakko", "Saarijärvi"],
    domainHosts: ["jamk.fi", "lukkarit.jamk.fi", "peppi.jamk.fi", "moodle.jamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.jamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "lab",
    shortName: "LAB",
    nameEn: "LAB University of Applied Sciences",
    nameFi: "LAB-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "sisu",
    timetablePlatform: "timeedit",
    lmsPlatform: "Moodle (eLAB)",
    cities: ["Lahti", "Lappeenranta"],
    campuses: ["Niemi", "Skinnarila"],
    domainHosts: ["lab.fi", "sisu.lab.fi", "moodle.lab.fi", "elab.lab.fi"],
    defaultFeedProvider: "timeedit",
    icsGuideSteps: TIMEEDIT_GUIDE("eLAB"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "savonia",
    shortName: "Savonia",
    nameEn: "Savonia University of Applied Sciences",
    nameFi: "Savonia-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Kuopio", "Iisalmi", "Varkaus"],
    campuses: ["Microkatu", "Iisalmi", "Varkaus"],
    domainHosts: ["savonia.fi", "lukkarit.savonia.fi", "peppi.savonia.fi", "moodle.savonia.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.savonia.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "karelia",
    shortName: "Karelia",
    nameEn: "Karelia University of Applied Sciences",
    nameFi: "Karelia-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Joensuu"],
    campuses: ["Tikkarinne", "Wärtsilä"],
    domainHosts: ["karelia.fi", "lukkarit.karelia.fi", "peppi.karelia.fi", "moodle.karelia.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.karelia.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "xamk",
    shortName: "Xamk",
    nameEn: "South-Eastern Finland University of Applied Sciences",
    nameFi: "Kaakkois-Suomen ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Learn (Moodle)",
    cities: ["Kouvola", "Kotka", "Mikkeli", "Savonlinna"],
    campuses: ["Kouvola", "Kotka", "Mikkeli", "Savonlinna"],
    domainHosts: ["xamk.fi", "lukkarit.xamk.fi", "peppi.xamk.fi", "learn.xamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.xamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "hamk",
    shortName: "HAMK",
    nameEn: "Häme University of Applied Sciences",
    nameFi: "Hämeen ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Learn (Moodle)",
    cities: ["Hämeenlinna", "Riihimäki", "Valkeakoski", "Forssa", "Mustiala"],
    campuses: ["Hämeenlinna", "Riihimäki", "Valkeakoski", "Forssa", "Mustiala"],
    domainHosts: ["hamk.fi", "lukkarit.hamk.fi", "peppi.hamk.fi", "learn.hamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.hamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "samk",
    shortName: "SAMK",
    nameEn: "Satakunta University of Applied Sciences",
    nameFi: "Satakunnan ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Pori", "Rauma", "Kankaanpää", "Huittinen"],
    campuses: ["Pori", "Rauma", "Kankaanpää", "Huittinen"],
    domainHosts: ["samk.fi", "lukkarikone.samk.fi", "peppi.samk.fi", "moodle.samk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.samk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "seamk",
    shortName: "SeAMK",
    nameEn: "Seinäjoki University of Applied Sciences",
    nameFi: "Seinäjoen ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Seinäjoki"],
    campuses: ["Frami"],
    domainHosts: ["seamk.fi", "lukkarit.seamk.fi", "peppi.seamk.fi", "moodle.seamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.seamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "centria",
    shortName: "Centria",
    nameEn: "Centria University of Applied Sciences",
    nameFi: "Centria-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Itslearning",
    cities: ["Kokkola", "Ylivieska", "Pietarsaari"],
    campuses: ["Kokkola", "Ylivieska", "Pietarsaari"],
    domainHosts: ["centria.fi", "lukkarit.centria.fi", "peppi.centria.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.centria.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "lapinamk",
    shortName: "Lapland UAS",
    nameEn: "Lapland University of Applied Sciences",
    nameFi: "Lapin ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Rovaniemi", "Kemi", "Tornio"],
    campuses: ["Rovaniemi", "Kemi", "Tornio"],
    domainHosts: [
      "lapinamk.fi",
      "lukkarikone.lapinamk.fi",
      "peppi.lapinamk.fi",
      "moodle.lapinamk.fi",
    ],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarikone.lapinamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "diak",
    shortName: "Diak",
    nameEn: "Diaconia University of Applied Sciences",
    nameFi: "Diakonia-ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Diakle (Moodle)",
    cities: ["Helsinki", "Oulu", "Pori", "Pieksämäki"],
    campuses: ["Kalasatama", "Oulu", "Pori", "Pieksämäki"],
    domainHosts: ["diak.fi", "lukkarit.diak.fi", "peppi.diak.fi", "diakle.diak.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.diak.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "humak",
    shortName: "Humak",
    nameEn: "Humak University of Applied Sciences",
    nameFi: "Humanistinen ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Hoodle (Moodle)",
    cities: ["Helsinki", "Turku", "Jyväskylä", "Kuopio"],
    campuses: ["Helsinki", "Turku", "Jyväskylä", "Kuopio"],
    domainHosts: ["humak.fi", "lukkarit.humak.fi", "peppi.humak.fi", "hoodle.humak.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.humak.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "arcada",
    shortName: "Arcada",
    nameEn: "Arcada University of Applied Sciences",
    nameFi: "Yrkeshögskolan Arcada",
    sector: "uas",
    sisPlatform: "sisu",
    timetablePlatform: "sisu_calendar",
    lmsPlatform: "Itslearning",
    cities: ["Helsinki"],
    campuses: ["Arabianranta"],
    domainHosts: ["arcada.fi", "sisu.arcada.fi", "start.arcada.fi"],
    defaultFeedProvider: "sisu_calendar",
    icsGuideSteps: SISU_CALENDAR_GUIDE("sisu.arcada.fi", "Itslearning"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "novia",
    shortName: "Novia",
    nameEn: "Novia University of Applied Sciences",
    nameFi: "Yrkeshögskolan Novia",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Vaasa", "Turku", "Raasepori", "Pietarsaari"],
    campuses: ["Vaasa", "Turku", "Raasepori", "Pietarsaari"],
    domainHosts: ["novia.fi", "lukkarit.novia.fi", "peppi.novia.fi", "moodle.novia.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.novia.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "vamk",
    shortName: "VAMK",
    nameEn: "Vaasa University of Applied Sciences",
    nameFi: "Vaasan ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Vaasa"],
    campuses: ["Palosaari"],
    domainHosts: ["vamk.fi", "lukkarit.vamk.fi", "peppi.vamk.fi", "moodle.vamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.vamk.fi"),
    supportsRipaCrossStudy: true,
  },
  {
    id: "kamk",
    shortName: "KAMK",
    nameEn: "Kajaani University of Applied Sciences",
    nameFi: "Kajaanin ammattikorkeakoulu",
    sector: "uas",
    sisPlatform: "peppi",
    timetablePlatform: "lukkarikone",
    lmsPlatform: "Moodle",
    cities: ["Kajaani"],
    campuses: ["Kajaani"],
    domainHosts: ["kamk.fi", "lukkarit.kamk.fi", "peppi.kamk.fi", "moodle.kamk.fi"],
    defaultFeedProvider: "peppi_lukkarikone",
    icsGuideSteps: LUKKARIKONE_GUIDE("lukkarit.kamk.fi"),
    supportsRipaCrossStudy: true,
  },
] as const;

const INSTITUTION_BY_ID = new Map<string, FinnishInstitution>(
  FINNISH_INSTITUTIONS.map((inst) => [inst.id, inst]),
);

export function getInstitutionById(id: string): FinnishInstitution | undefined {
  const normalized = id.trim().toLowerCase();
  return INSTITUTION_BY_ID.get(normalized);
}

export function detectInstitutionByHostname(hostname: string): FinnishInstitution | undefined {
  const normalized = hostname.trim().toLowerCase().replace(/\.$/, "");
  if (!normalized) return undefined;

  // Prefer exact host match first, then longest suffix match (e.g. sisu.aalto.fi -> aalto.fi)
  for (const inst of FINNISH_INSTITUTIONS) {
    if (inst.domainHosts.some((h) => h.toLowerCase() === normalized)) {
      return inst;
    }
  }

  let bestMatch: FinnishInstitution | undefined;
  let bestHostLength = 0;

  for (const inst of FINNISH_INSTITUTIONS) {
    for (const host of inst.domainHosts) {
      const lowerHost = host.toLowerCase();
      if (normalized.endsWith(`.${lowerHost}`) && lowerHost.length > bestHostLength) {
        bestMatch = inst;
        bestHostLength = lowerHost.length;
      }
    }
  }

  return bestMatch;
}

export function searchInstitutions(
  query: string,
  sector?: InstitutionSector,
): readonly FinnishInstitution[] {
  const pool = sector
    ? FINNISH_INSTITUTIONS.filter((inst) => inst.sector === sector)
    : FINNISH_INSTITUTIONS;

  const q = query.trim().toLowerCase();
  if (!q) return pool;

  return pool.filter((inst) => {
    const haystack = [
      inst.id,
      inst.shortName,
      inst.nameEn,
      inst.nameFi,
      ...inst.cities,
      ...inst.campuses,
      ...inst.domainHosts,
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(q);
  });
}
