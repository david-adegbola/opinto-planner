"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";

const TOC: LegalTocItem[] = [
  { id: "about", label: "1. What This App Does" },
  { id: "verify", label: "2. Always Double-Check Official Portals" },
  { id: "fair-use", label: "3. Fair Use & Accounts" },
];

export default function TermsOfServicePage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="Simple, plain-English ground rules for using Opinto Planner."
      lastUpdated="December 2026"
      badge="Simple Terms"
      toc={TOC}
    >
      <section id="about" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. What This App Does
        </h2>
        <p className="text-text-secondary">
          Opinto Planner is an independent student scheduling tool for Finnish Universities and
          Universities of Applied Sciences (AMK). It is not officially affiliated with or operated
          by any Finnish university, Peppi, Sisu, TimeEdit, or Moodle.
        </p>
      </section>

      <section id="verify" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. Always Double-Check Official Portals
        </h2>
        <div className="rounded-[14px] border border-warning/35 bg-warning-bg/50 p-4 text-xs text-text-primary">
          <div className="flex items-center gap-2 font-bold text-warning">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            Planning Aid Only
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-text-secondary">
            <li>
              This app does not register you for courses or exams — always complete official
              registrations in Peppi, Sisu, or your institution&apos;s portal.
            </li>
            <li>
              Room changes, attendance rules, and exam dates can change on short notice. Always
              confirm important deadlines with your course page or teacher.
            </li>
            <li>
              Sample schedules marked <strong>Demo Data</strong> are for previewing the app only.
            </li>
          </ul>
        </div>
      </section>

      <section id="fair-use" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          3. Fair Use &amp; Accounts
        </h2>
        <p className="text-text-secondary">
          Please use a unique password (separate from your university login), only connect valid
          calendar feeds, and do not try to abuse or disrupt the service. The app is provided as-is,
          and you can export your data or delete your account anytime in{" "}
          <Link href="/settings" className="font-semibold text-major-accent underline">
            Settings
          </Link>
          .
        </p>
      </section>
    </LegalLayout>
  );
}
