"use client";

import React from "react";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";

const TOC: LegalTocItem[] = [
  { id: "what-we-store", label: "1. What We Store" },
  { id: "how-we-protect", label: "2. How We Protect It" },
  { id: "your-control", label: "3. Your Data & Control" },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="A plain-English summary of what Opinto Planner stores and how you stay in control of your data."
      lastUpdated="December 2026"
      badge="Simple Privacy Summary"
      toc={TOC}
    >
      <section id="what-we-store" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. What We Store
        </h2>
        <p className="text-text-secondary">
          Opinto Planner only stores what is needed to run your timetable and conflict planner:
        </p>
        <ul className="list-disc space-y-2 pl-5 text-text-secondary">
          <li>
            <strong className="text-text-primary">Your account basics:</strong> display name,
            login email, selected Finnish institution, campus, and optional major/minor names.
          </li>
          <li>
            <strong className="text-text-primary">Your schedule data:</strong> courses, teaching
            groups, session times, and what-if scenarios you add or import.
          </li>
          <li>
            <strong className="text-text-primary">Optional calendar feed links:</strong> if you
            connect a Lukkarikone, Sisu, TimeEdit, or Moodle <code>.ics</code> URL, we store it to
            sync schedule updates for you.
          </li>
        </ul>
        <p className="text-text-secondary">
          We <strong>never</strong> ask for your university Haka/SSO password, we do not sell your
          data, and we do not run third-party ad trackers.
        </p>
      </section>

      <section id="how-we-protect" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. How We Protect It
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-text-secondary">
          <li>Passwords are hashed with Argon2id — plain passwords are never stored.</li>
          <li>
            Saved <code>.ics</code> feed URLs are encrypted in the database (AES-256-GCM) and
            masked in the app.
          </li>
          <li>Your schedules are strictly scoped to your own account.</li>
        </ul>
      </section>

      <section id="your-control" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          3. Your Data &amp; Control
        </h2>
        <p className="text-text-secondary">
          You can download a copy of your data, manage active sessions, update your cookie
          preferences, or permanently delete your account at any time in{" "}
          <Link href="/settings" className="font-semibold text-major-accent underline">
            Settings
          </Link>
          . Deleting your account removes your semesters, courses, feeds, and sessions immediately.
        </p>
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
          <ShieldCheck className="h-5 w-5 shrink-0 text-resolved" />
          <div className="min-w-0 flex-1 text-text-secondary">
            Export your data or delete your account directly from your settings page.
          </div>
          <Link href="/settings" className="btn-primary px-3.5 py-2 text-xs">
            Open Account Settings
          </Link>
        </div>
      </section>
    </LegalLayout>
  );
}
