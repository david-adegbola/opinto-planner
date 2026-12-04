import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  ReleaseHistoryFileSchema,
  compareSemverDesc,
  filterPublicReleases,
  type ReleaseEntry,
} from "../releases.js";

describe("packages/domain — Release History & SemVer Policy", () => {
  it("validates root releases.json with unique descending SemVer versions", () => {
    const filePath = path.resolve(process.cwd(), "../../releases.json");
    const raw = JSON.parse(fs.readFileSync(filePath, "utf8")) as unknown;
    const parsed = ReleaseHistoryFileSchema.parse(raw);

    const versions = parsed.releases.map((r) => r.version);
    expect(new Set(versions).size).toBe(versions.length);

    const sorted = versions.slice().sort(compareSemverDesc);
    expect(versions).toEqual(sorted);

    const publicReleases = filterPublicReleases(parsed.releases);
    expect(publicReleases.length).toBeGreaterThanOrEqual(3);
    expect(publicReleases[0]?.version).toBe("1.2.0");
  });

  it("never exposes draft or internal development entries in public release lists", () => {
    const mixed: ReleaseEntry[] = [
      {
        version: "1.3.0",
        releaseDate: "2026-12-10",
        status: "draft",
        visibility: "public",
        title: "Upcoming Unreleased Feature",
        summary: "Still in development.",
        features: ["Unfinished work"],
        improvements: [],
        bugFixes: [],
        breakingChanges: [],
      },
      {
        version: "1.2.1",
        releaseDate: "2026-12-05",
        status: "released",
        visibility: "internal",
        title: "Internal Infra Refactor",
        summary: "Internal pipeline tweak.",
        features: [],
        improvements: ["Internal CI cache tuning"],
        bugFixes: [],
        breakingChanges: [],
      },
      {
        version: "1.2.0",
        releaseDate: "2026-12-04",
        status: "released",
        visibility: "public",
        title: "Public Release",
        summary: "User-facing release.",
        features: ["Public feature"],
        improvements: [],
        bugFixes: [],
        breakingChanges: [],
      },
    ];

    const pub = filterPublicReleases(mixed);
    expect(pub).toHaveLength(1);
    expect(pub[0]?.version).toBe("1.2.0");
    expect("status" in (pub[0] as Record<string, unknown>)).toBe(false);
    expect("visibility" in (pub[0] as Record<string, unknown>)).toBe(false);
  });
});
