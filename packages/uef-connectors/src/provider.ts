import type { CalendarFeedProvider, SourceType } from "@uef-planner/domain";
import {
  parseIcsContent,
  type NormalizedFeedResult,
  type ParseIcsOptions,
} from "./ics-parser.js";
import { fetchIcsSafely, type FetchIcsOptions } from "./security.js";

export interface ProviderFetchInput {
  url?: string;
  icsContent?: string;
  provider?: CalendarFeedProvider;
  sourceType?: SourceType;
  sourceRef?: string;
  parseOptions?: Omit<ParseIcsOptions, "provider" | "sourceType" | "sourceRef">;
  fetchOptions?: FetchIcsOptions;
}

export interface UniversityDataProvider {
  readonly providerId: string;
  readonly displayName: string;
  fetchAndParse(input: ProviderFetchInput): Promise<NormalizedFeedResult>;
}

/**
 * Primary MVP UEF data provider for Lukkarikone, Moodle/eLearn, and generic `.ics`
 * subscription feeds or uploaded `.ics` snapshots.
 */
export class IcsFeedProvider implements UniversityDataProvider {
  readonly providerId: CalendarFeedProvider;
  readonly displayName: string;

  constructor(providerId: CalendarFeedProvider = "uef_lukkarikone") {
    this.providerId = providerId;
    const labels: Record<CalendarFeedProvider, string> = {
      uef_lukkarikone: "UEF Lukkarikone ICS Feed",
      uef_moodle: "UEF Moodle / eLearn ICS Feed",
      peppi_lukkarikone: "Peppi / Lukkarikone ICS Feed",
      sisu_calendar: "Sisu Study Calendar ICS Feed",
      timeedit: "TimeEdit ICS Feed",
      moodle: "Moodle / LMS ICS Feed",
      generic_ics: "Generic ICS Calendar Feed",
    };
    this.displayName = labels[providerId];
  }

  async fetchAndParse(input: ProviderFetchInput): Promise<NormalizedFeedResult> {
    const provider = input.provider ?? this.providerId;
    let rawIcs = input.icsContent;

    if (!rawIcs) {
      if (!input.url) {
        throw new Error("IcsFeedProvider requires either `url` or `icsContent`.");
      }
      rawIcs = await fetchIcsSafely(input.url, input.fetchOptions);
    }

    return parseIcsContent(rawIcs, {
      ...input.parseOptions,
      provider,
      sourceType: input.sourceType ?? "ics_import",
      sourceRef: input.sourceRef ?? `ics:${provider}`,
    });
  }
}

/**
 * Post-MVP stub for the official UEF Peppi Open Data REST API.
 * Requires institutional API credentials from UEF IT (peppituki@uef.fi).
 * Never scrapes authenticated Peppi web pages.
 */
export class UefPeppiApiProvider implements UniversityDataProvider {
  readonly providerId = "uef_peppi_opendata";
  readonly displayName = "UEF Peppi Open Data REST API (Stub)";

  async fetchAndParse(): Promise<NormalizedFeedResult> {
    throw new Error(
      "UEF Peppi Open Data REST API adapter requires institutional API credentials (peppituki@uef.fi) and is not enabled in MVP.",
    );
  }
}
