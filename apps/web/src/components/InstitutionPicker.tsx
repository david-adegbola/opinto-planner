"use client";

import React, { useMemo, useState } from "react";
import {
  FINNISH_INSTITUTIONS,
  searchInstitutions,
  type FinnishInstitution,
  type InstitutionSector,
} from "@uef-planner/domain";
import { Building2, Check, Search } from "lucide-react";

type SectorFilter = "all" | InstitutionSector;

export interface InstitutionPickerProps {
  value: string;
  onChange: (institution: FinnishInstitution) => void;
  label?: string;
  maxHeightClass?: string;
  compact?: boolean;
}

export function getPlatformBadgeLabel(inst: FinnishInstitution): "TimeEdit" | "Sisu" | "Peppi" {
  if (inst.timetablePlatform === "timeedit") return "TimeEdit";
  if (inst.sisPlatform === "sisu") return "Sisu";
  return "Peppi";
}

export function InstitutionPicker({
  value,
  onChange,
  label = "Home Institution",
  maxHeightClass = "max-h-56",
  compact = false,
}: InstitutionPickerProps) {
  const [sector, setSector] = useState<SectorFilter>("all");
  const [query, setQuery] = useState("");

  const totalCount = FINNISH_INSTITUTIONS.length;
  const uniCount = useMemo(
    () => FINNISH_INSTITUTIONS.filter((i) => i.sector === "university").length,
    [],
  );
  const uasCount = useMemo(() => FINNISH_INSTITUTIONS.filter((i) => i.sector === "uas").length, []);

  const filtered = useMemo(() => {
    return searchInstitutions(query, sector === "all" ? undefined : sector);
  }, [query, sector]);

  const selectedInst = useMemo(
    () => FINNISH_INSTITUTIONS.find((i) => i.id === value) ?? null,
    [value],
  );

  return (
    <div className="space-y-2.5" data-testid="institution-picker">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-text-primary">{label}</span>
        {selectedInst && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-major-accent/25 bg-major-bg px-2.5 py-0.5 text-[11px] font-semibold text-major-accent">
            <Building2 className="h-3 w-3 shrink-0" />
            <span>{selectedInst.shortName}</span>
            <span className="opacity-60">·</span>
            <span>{getPlatformBadgeLabel(selectedInst)}</span>
          </span>
        )}
      </div>

      {/* Sector Filter Pills */}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label="Institution sector filter"
      >
        {(
          [
            ["all", `All (${totalCount})`],
            ["university", `Universities (${uniCount})`],
            ["uas", `UAS / AMK (${uasCount})`],
          ] as const
        ).map(([key, pillLabel]) => {
          const active = sector === key;
          return (
            <button
              key={key}
              type="button"
              aria-pressed={active}
              onClick={() => setSector(key)}
              className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold transition ${
                active
                  ? "bg-sidebar text-white"
                  : "border border-border-default bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary"
              }`}
            >
              {pillLabel}
            </button>
          );
        })}
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
        />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search 35 Finnish universities & UAS (e.g. Aalto, UEF, Metropolia)…"
          aria-label="Search Finnish institutions"
          className="input-field pl-9 text-xs"
        />
      </div>

      <div className="sr-only" aria-live="polite">
        {filtered.length} {filtered.length === 1 ? "institution" : "institutions"} available
      </div>

      {/* Institution List */}
      <div
        role="group"
        aria-label="Finnish higher education institutions"
        className={`${maxHeightClass} divide-y divide-border-default overflow-y-auto rounded-[14px] border border-border-default bg-canvas/60`}
      >
        {filtered.length === 0 ? (
          <div className="p-4 text-center text-xs text-text-secondary">
            No matching Finnish institution found. Try clearing the sector filter or search term.
          </div>
        ) : (
          filtered.map((inst) => {
            const isSelected = inst.id === value;
            const platform = getPlatformBadgeLabel(inst);

            return (
              <button
                key={inst.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onChange(inst)}
                className={`flex w-full items-center justify-between gap-2 text-left transition ${
                  compact ? "px-3 py-2" : "px-3.5 py-2.5"
                } ${
                  isSelected
                    ? "bg-major-bg/70 text-text-primary"
                    : "hover:bg-subtle/70 text-text-primary"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-semibold text-text-primary">
                      {inst.nameEn}
                    </span>
                    <span className="font-metric shrink-0 rounded-tag bg-subtle px-1.5 py-0.5 text-[10px] font-bold text-text-secondary">
                      {inst.shortName}
                    </span>
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-text-secondary">
                    {inst.cities.join(", ")}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span
                    className={`whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      platform === "Sisu"
                        ? "bg-minor-bg text-minor-accent"
                        : platform === "TimeEdit"
                          ? "bg-warning-bg text-warning"
                          : "bg-major-bg text-major-accent"
                    }`}
                  >
                    {platform}
                  </span>
                  {isSelected && (
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sidebar text-white">
                      <Check className="h-3 w-3" />
                    </span>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}
