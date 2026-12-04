"use client";

import React from "react";
import type { ConflictSeverity, CourseRole, SourceType } from "@uef-planner/domain";
import { AlertCircle, AlertTriangle, CheckCircle2, HelpCircle, Info, Sparkles } from "lucide-react";
import { roleLabel, severityLabel, sourceLabel } from "@/lib/format";

export function RoleBadge({
  role,
  programmeName,
  className = "",
}: {
  role: CourseRole;
  programmeName?: string | null;
  className?: string;
}) {
  const styles =
    role === "major"
      ? "bg-major-bg text-major-accent border-major-accent/20"
      : role === "minor"
        ? "bg-minor-bg text-minor-accent border-minor-accent/20"
        : "bg-subtle text-text-secondary border-border-default";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-tight ${styles} ${className}`}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{
          backgroundColor:
            role === "major"
              ? "var(--color-major-accent)"
              : role === "minor"
                ? "var(--color-minor-accent)"
                : "var(--color-text-secondary)",
        }}
      />
      {roleLabel(role, programmeName)}
    </span>
  );
}

export function SeverityBadge({
  severity,
  labelOverride,
  className = "",
}: {
  severity: ConflictSeverity;
  labelOverride?: string;
  className?: string;
}) {
  if (severity === "CRITICAL") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-critical/25 bg-critical-bg px-2.5 py-0.5 text-xs font-semibold text-critical ${className}`}
      >
        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
        {labelOverride ?? severityLabel(severity)}
      </span>
    );
  }
  if (severity === "HIGH" || severity === "MODERATE") {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-full border border-warning/25 bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning ${className}`}
      >
        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        {labelOverride ?? severityLabel(severity)}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-border-default bg-subtle px-2.5 py-0.5 text-xs font-semibold text-text-secondary ${className}`}
    >
      <Info className="h-3.5 w-3.5 shrink-0" />
      {labelOverride ?? severityLabel(severity)}
    </span>
  );
}

export function ProvenanceBadge({
  sourceType,
  className = "",
}: {
  sourceType: SourceType;
  className?: string;
}) {
  if (sourceType === "demo_data") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-tag border border-warning/25 bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning ${className}`}
      >
        <Sparkles className="h-3 w-3 shrink-0" />
        Demo Data
      </span>
    );
  }
  if (sourceType === "unverified_assumption") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-tag border border-warning/25 bg-warning-bg px-2 py-0.5 text-[11px] font-semibold text-warning ${className}`}
      >
        <HelpCircle className="h-3 w-3 shrink-0" />
        Unverified
      </span>
    );
  }
  if (sourceType === "uef_verified" || sourceType === "ics_import") {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-tag border border-resolved/25 bg-resolved-bg px-2 py-0.5 text-[11px] font-semibold text-resolved ${className}`}
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        {sourceLabel(sourceType)}
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-tag border border-border-default bg-subtle px-2 py-0.5 text-[11px] font-semibold text-text-secondary ${className}`}
    >
      {sourceLabel(sourceType)}
    </span>
  );
}

export function DemoDataBadge({
  compact = false,
  className = "",
}: {
  compact?: boolean;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border border-warning/30 bg-warning-bg px-3 py-1 text-xs font-semibold text-warning ${className}`}
    >
      <Sparkles className="h-3.5 w-3.5 shrink-0" />
      {compact ? "Demo Data · Joensuu" : "Demo Data · UEF Joensuu"}
    </span>
  );
}

export function ResolvedBadge({ label = "0 Conflicts" }: { label?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-resolved/25 bg-resolved-bg px-2.5 py-0.5 text-xs font-semibold text-resolved">
      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
      {label}
    </span>
  );
}
