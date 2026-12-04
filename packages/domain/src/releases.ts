import { z } from "zod";

export const SEMVER_REGEX = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/;

export const ReleaseStatusSchema = z.enum(["released", "draft"]);
export type ReleaseStatus = z.infer<typeof ReleaseStatusSchema>;

export const ReleaseVisibilitySchema = z.enum(["public", "internal"]);
export type ReleaseVisibility = z.infer<typeof ReleaseVisibilitySchema>;

export const ReleaseEntrySchema = z.object({
  version: z.string().regex(SEMVER_REGEX, "Version must follow SemVer (MAJOR.MINOR.PATCH)"),
  releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Release date must be YYYY-MM-DD"),
  status: ReleaseStatusSchema,
  visibility: ReleaseVisibilitySchema,
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(600),
  features: z.array(z.string().min(1)).default([]),
  improvements: z.array(z.string().min(1)).default([]),
  bugFixes: z.array(z.string().min(1)).default([]),
  breakingChanges: z.array(z.string().min(1)).default([]),
});
export type ReleaseEntry = z.infer<typeof ReleaseEntrySchema>;

export const PublicReleaseEntrySchema = ReleaseEntrySchema.omit({
  status: true,
  visibility: true,
});
export type PublicReleaseEntry = z.infer<typeof PublicReleaseEntrySchema>;

export const ReleaseHistoryFileSchema = z.object({
  schemaVersion: z.literal(1),
  releases: z.array(ReleaseEntrySchema).min(1),
});
export type ReleaseHistoryFile = z.infer<typeof ReleaseHistoryFileSchema>;

export function compareSemverDesc(a: string, b: string): number {
  const [aMaj = 0, aMin = 0, aPat = 0] = a.split(".").map(Number);
  const [bMaj = 0, bMin = 0, bPat = 0] = b.split(".").map(Number);
  if (aMaj !== bMaj) return bMaj - aMaj;
  if (aMin !== bMin) return bMin - aMin;
  return bPat - aPat;
}

/**
 * Strictly filters release entries to ONLY publicly released versions.
 * Internal development entries and unreleased drafts are never exposed.
 */
export function filterPublicReleases(entries: readonly ReleaseEntry[]): PublicReleaseEntry[] {
  return entries
    .filter((entry) => entry.status === "released" && entry.visibility === "public")
    .slice()
    .sort((a, b) => compareSemverDesc(a.version, b.version))
    .map(({ status: _s, visibility: _v, ...publicFields }) => {
      void _s;
      void _v;
      return publicFields;
    });
}
