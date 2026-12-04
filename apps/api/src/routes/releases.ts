import fs from "node:fs";
import path from "node:path";
import type { FastifyInstance } from "fastify";
import {
  ReleaseHistoryFileSchema,
  filterPublicReleases,
  type PublicReleaseEntry,
  type ReleaseEntry,
} from "@uef-planner/domain";

function findReleasesJsonPath(): string {
  const candidates = [
    path.resolve(process.cwd(), "releases.json"),
    path.resolve(process.cwd(), "../../releases.json"),
    path.resolve(import.meta.dirname, "../../../../releases.json"),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("Centralised releases.json file not found.");
}

let cachedAllReleases: ReleaseEntry[] | null = null;

function loadAllReleases(): ReleaseEntry[] {
  if (cachedAllReleases) return cachedAllReleases;
  const raw = JSON.parse(fs.readFileSync(findReleasesJsonPath(), "utf8")) as unknown;
  const parsed = ReleaseHistoryFileSchema.parse(raw);
  cachedAllReleases = parsed.releases;
  return parsed.releases;
}

export function getPublicReleasePayload(): {
  latestVersion: string;
  releases: PublicReleaseEntry[];
} {
  const releases = filterPublicReleases(loadAllReleases());
  return {
    latestVersion: releases[0]?.version ?? "1.0.0",
    releases,
  };
}

export async function registerReleaseRoutes(app: FastifyInstance) {
  /**
   * Public Version History endpoint — strictly returns ONLY publicly released
   * versions (never internal commits, drafts, or unreleased work).
   */
  app.get("/api/releases", async (_request, reply) => {
    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=3600");
    return getPublicReleasePayload();
  });
}
