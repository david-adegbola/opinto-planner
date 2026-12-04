"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import type { PublicReleaseEntry } from "@uef-planner/domain";
import { ArrowRight, Calendar, History } from "lucide-react";
import { api } from "@/lib/api";
import { OpintoMark } from "@/components/OpintoMark";

function formatReleaseDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || !month || !day) return isoDate;
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function AboutVersionSection() {
  const [latestVersion, setLatestVersion] = useState<string | null>(null);
  const [latestRelease, setLatestRelease] = useState<PublicReleaseEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .listReleases()
      .then((res) => {
        if (!active) return;
        setLatestVersion(res.latestVersion);
        setLatestRelease(res.releases[0] ?? null);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      aria-labelledby="about-opinto-heading"
      className="bento-card flex flex-col justify-between gap-4 p-6 sm:flex-row sm:items-center"
    >
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sidebar text-white">
          <OpintoMark className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 id="about-opinto-heading" className="text-base font-bold text-text-primary">
              About Opinto Planner
            </h2>
            {loading ? (
              <span
                aria-label="Loading current version"
                className="inline-block h-5 w-24 animate-pulse rounded-full bg-surface-subtle"
              />
            ) : latestVersion ? (
              <span className="font-metric inline-flex items-center rounded-full border border-major-accent/25 bg-major-bg px-2.5 py-0.5 text-xs font-bold text-major-accent">
                Version {latestVersion}
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="mt-1.5 h-4 w-56 animate-pulse rounded bg-surface-subtle" />
          ) : failed || !latestRelease ? (
            <p className="mt-1 text-xs text-text-secondary">
              Course planner and timetable clash checker for Finnish universities and UAS.
            </p>
          ) : (
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-secondary">
              <span className="inline-flex items-center gap-1">
                <Calendar aria-hidden="true" className="h-3.5 w-3.5 text-text-muted" />
                Released{" "}
                <time
                  dateTime={latestRelease.releaseDate}
                  className="font-medium text-text-primary"
                >
                  {formatReleaseDate(latestRelease.releaseDate)}
                </time>
              </span>
              <span aria-hidden="true" className="text-border-default">
                •
              </span>
              <span className="truncate">{latestRelease.title}</span>
            </div>
          )}

          <p className="mt-1.5 text-[11px] text-text-secondary">
            Developed by{" "}
            <a
              href="https://github.com/david-adegbola"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-text-primary underline decoration-border-default underline-offset-2 transition hover:text-major-accent hover:decoration-major-accent"
            >
              David Adegbola
            </a>
          </p>
        </div>
      </div>

      <Link href="/changelog" className="btn-secondary shrink-0 self-start text-xs sm:self-center">
        <History className="h-3.5 w-3.5" />
        Version History
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </section>
  );
}
