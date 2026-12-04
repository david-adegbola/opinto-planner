"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import type { PublicReleaseEntry } from "@uef-planner/domain";
import {
  AlertTriangle,
  ArrowLeft,
  Bug,
  ChevronDown,
  ChevronUp,
  History,
  Sparkles,
  Wrench,
} from "lucide-react";
import { api } from "@/lib/api";
import { OpintoMark } from "@/components/OpintoMark";
import { LegalFooterLinks } from "@/components/CookieConsent";

type CategoryFilter = "all" | "features" | "improvements" | "bugFixes" | "breakingChanges";

const FILTER_LABELS: Array<{ key: CategoryFilter; label: string }> = [
  { key: "all", label: "All Changes" },
  { key: "features", label: "New Features" },
  { key: "improvements", label: "Improvements" },
  { key: "bugFixes", label: "Bug Fixes" },
  { key: "breakingChanges", label: "Breaking Changes" },
];

export default function ChangelogPage() {
  const [releases, setReleases] = useState<PublicReleaseEntry[]>([]);
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CategoryFilter>("all");
  const [expandedVersions, setExpandedVersions] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    api
      .listReleases()
      .then((res) => {
        if (!active) return;
        setReleases(res.releases);
        setLatestVersion(res.latestVersion);
        if (res.releases[0]) {
          setExpandedVersions({ [res.releases[0].version]: true });
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load version history.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredReleases = useMemo(() => {
    if (filter === "all") return releases;
    return releases.filter((r) => r[filter].length > 0);
  }, [filter, releases]);

  const allExpanded =
    filteredReleases.length > 0 &&
    filteredReleases.every((r) => Boolean(expandedVersions[r.version]));

  function toggleVersion(version: string) {
    setExpandedVersions((prev) => ({ ...prev, [version]: !prev[version] }));
  }

  function toggleAll() {
    if (allExpanded) {
      setExpandedVersions({});
    } else {
      const next: Record<string, boolean> = {};
      for (const r of filteredReleases) {
        next[r.version] = true;
      }
      setExpandedVersions(next);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-text-primary">
      {/* Header */}
      <header className="border-b border-border-default bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-text-primary transition hover:opacity-85"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-sidebar text-[#CBE0D2]">
              <OpintoMark className="h-4 w-4" />
            </div>
            <div>
              <div className="font-display text-base font-semibold leading-tight">
                Opinto Planner
              </div>
              <div className="text-[11px] font-medium text-text-secondary">
                Version History &amp; Release Notes
              </div>
            </div>
          </Link>

          <Link href="/" className="btn-primary px-3.5 py-1.5 text-xs">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Planner
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6 lg:py-12">
        {/* Hero */}
        <div className="bento-card-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-major-accent/25 bg-major-bg px-3 py-1 text-[11px] font-bold text-major-accent">
              <History className="h-3.5 w-3.5" />
              Semantic Versioning (SemVer)
            </span>
            {latestVersion && (
              <span className="font-metric rounded-full bg-sidebar px-3 py-1 text-[11px] font-bold text-white">
                Current: v{latestVersion}
              </span>
            )}
          </div>

          <h1 className="mt-3 font-display text-3xl font-semibold text-text-primary sm:text-[34px] sm:leading-[42px]">
            Version History
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-secondary">
            Every publicly released version of Opinto Planner — including new features,
            improvements, bug fixes, and any breaking changes. Internal development commits and
            unreleased drafts are excluded.
          </p>

          {/* Filter Pills + Expand/Collapse Control */}
          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border-default pt-5">
            <div
              role="group"
              aria-label="Filter release notes by category"
              className="flex flex-wrap items-center gap-1.5"
            >
              {FILTER_LABELS.map((item) => {
                const active = filter === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setFilter(item.key)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-sidebar bg-sidebar text-text-on-dark"
                        : "border-border-default bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            {filteredReleases.length > 0 && (
              <button
                type="button"
                onClick={toggleAll}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                {allExpanded ? "Collapse All" : "Expand All"}
              </button>
            )}
          </div>
        </div>

        {/* Loading / Error / Empty */}
        {loading && (
          <div className="mt-8 space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="bento-card h-28 animate-pulse p-6" />
            ))}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-8 rounded-[16px] border border-critical/30 bg-critical-bg p-5 text-sm font-medium text-critical"
          >
            {error}
          </div>
        )}

        {!loading && !error && filteredReleases.length === 0 && (
          <div className="bento-card mt-8 p-8 text-center text-sm text-text-secondary">
            No public releases match this filter category.
          </div>
        )}

        {/* Chronological Timeline */}
        {!loading && !error && filteredReleases.length > 0 && (
          <ol aria-label="Release timeline" className="relative mt-8 space-y-5">
            {filteredReleases.map((release, index) => {
              const isExpanded = Boolean(expandedVersions[release.version]);
              const isLatest = release.version === latestVersion;
              const panelId = `release-notes-${release.version.replace(/\./g, "-")}`;
              const totalCount =
                release.features.length +
                release.improvements.length +
                release.bugFixes.length +
                release.breakingChanges.length;

              return (
                <li key={release.version} className="relative flex gap-4 sm:gap-6">
                  {/* Timeline Rail */}
                  <div className="hidden flex-col items-center pt-7 sm:flex" aria-hidden="true">
                    <span
                      className={`h-3.5 w-3.5 shrink-0 rounded-full border-2 ${
                        isLatest
                          ? "border-sidebar bg-sidebar ring-4 ring-major-bg"
                          : "border-major-accent bg-surface"
                      }`}
                    />
                    {index < filteredReleases.length - 1 && (
                      <span className="mt-2 w-px flex-1 bg-border-default" />
                    )}
                  </div>

                  {/* Release Card */}
                  <article className="bento-card-xl flex-1 overflow-hidden">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      aria-controls={panelId}
                      onClick={() => toggleVersion(release.version)}
                      className="flex w-full items-start justify-between gap-4 p-6 text-left transition hover:bg-subtle/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-major-accent"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-metric rounded-full bg-sidebar px-2.5 py-0.5 text-xs font-bold text-white">
                            v{release.version}
                          </span>
                          {isLatest && (
                            <span className="rounded-full bg-resolved-bg px-2.5 py-0.5 text-[11px] font-bold text-resolved">
                              Latest Release
                            </span>
                          )}
                          <time
                            dateTime={release.releaseDate}
                            className="font-metric text-xs font-medium text-text-secondary"
                          >
                            {release.releaseDate}
                          </time>
                          <span className="text-xs text-text-secondary">
                            · {totalCount} {totalCount === 1 ? "change" : "changes"}
                          </span>
                        </div>

                        <h2 className="mt-2 font-display text-xl font-semibold text-text-primary">
                          {release.title}
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-text-secondary">
                          {release.summary}
                        </p>
                      </div>

                      <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] border border-border-default bg-surface text-text-secondary">
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" />
                        ) : (
                          <ChevronDown className="h-4 w-4" />
                        )}
                      </span>
                    </button>

                    {isExpanded && (
                      <div
                        id={panelId}
                        className="space-y-5 border-t border-border-default bg-subtle/20 px-6 py-5"
                      >
                        {(filter === "all" || filter === "breakingChanges") &&
                          release.breakingChanges.length > 0 && (
                            <ChangeGroup
                              title="Breaking Changes"
                              icon={<AlertTriangle className="h-3.5 w-3.5" />}
                              badgeClass="bg-critical-bg text-critical border-critical/25"
                              items={release.breakingChanges}
                            />
                          )}

                        {(filter === "all" || filter === "features") &&
                          release.features.length > 0 && (
                            <ChangeGroup
                              title="New Features"
                              icon={<Sparkles className="h-3.5 w-3.5" />}
                              badgeClass="bg-major-bg text-major-accent border-major-accent/25"
                              items={release.features}
                            />
                          )}

                        {(filter === "all" || filter === "improvements") &&
                          release.improvements.length > 0 && (
                            <ChangeGroup
                              title="Improvements"
                              icon={<Wrench className="h-3.5 w-3.5" />}
                              badgeClass="bg-minor-bg text-minor-accent border-minor-accent/25"
                              items={release.improvements}
                            />
                          )}

                        {(filter === "all" || filter === "bugFixes") &&
                          release.bugFixes.length > 0 && (
                            <ChangeGroup
                              title="Bug Fixes"
                              icon={<Bug className="h-3.5 w-3.5" />}
                              badgeClass="bg-resolved-bg text-resolved border-resolved/25"
                              items={release.bugFixes}
                            />
                          )}
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        )}

        <footer className="mt-12 border-t border-border-default pt-6">
          <LegalFooterLinks />
        </footer>
      </main>
    </div>
  );
}

function ChangeGroup({
  title,
  icon,
  badgeClass,
  items,
}: {
  title: string;
  icon: React.ReactNode;
  badgeClass: string;
  items: string[];
}) {
  return (
    <div>
      <div
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${badgeClass}`}
      >
        {icon}
        {title}
      </div>
      <ul className="mt-2.5 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-text-secondary">
        {items.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
