"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, Scale } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";

const TOC: LegalTocItem[] = [
  { id: "scope", label: "1. Service Scope" },
  { id: "non-affiliation", label: "2. Non-Affiliation Notice" },
  { id: "academic-disclaimer", label: "3. Academic Verification Disclaimer" },
  { id: "accounts", label: "4. Accounts & Security" },
  { id: "acceptable-use", label: "5. Acceptable Use" },
  { id: "availability", label: "6. Service Availability & Liability" },
  { id: "termination", label: "7. Termination & Erasure" },
  { id: "governing-law", label: "8. Governing Law (Finland)" },
];

export default function TermsOfServicePage() {
  return (
    <LegalLayout
      title="Terms of Service"
      subtitle="Clear, student-friendly terms governing your use of Opinto Planner across Finnish Universities and Universities of Applied Sciences (AMK)."
      lastUpdated="April 2026"
      badge="Terms & Academic Disclaimer"
      toc={TOC}
    >
      <section id="scope" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. Service Scope
        </h2>
        <p className="text-text-secondary">
          Opinto Planner provides deterministic timetable conflict detection, campus travel-time
          estimation, ECTS workload visualisation, `.ics` calendar feed synchronisation, and
          side-by-side scenario comparison for students combining major, minor, and RIPA / Opin.fi
          cross-study courses in Finland.
        </p>
        <p className="text-text-secondary">
          By creating an account or using the planner, you agree to these Terms of Service and
          acknowledge our{" "}
          <Link href="/legal/privacy" className="font-semibold text-major-accent underline">
            Privacy Policy
          </Link>{" "}
          and{" "}
          <Link href="/legal/cookies" className="font-semibold text-major-accent underline">
            Cookie Policy
          </Link>
          .
        </p>
      </section>

      <section id="non-affiliation" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. Independent Tool — Non-Affiliation Notice
        </h2>
        <p className="text-text-secondary">
          Opinto Planner is an independent student decision-support application. It is{" "}
          <strong>not affiliated with, sponsored by, or endorsed by</strong> the University of
          Eastern Finland (UEF), Aalto University, the University of Helsinki, any other Finnish
          University or University of Applied Sciences (AMK), Funidata Oy (Sisu), Peppi Consortium /
          Lukkarikone, TimeEdit, or Moodle Pty Ltd. All institutional names and system names are
          referenced solely to help students identify compatible `.ics` calendar export formats.
        </p>
      </section>

      <section id="academic-disclaimer" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          3. Academic Verification Disclaimer
        </h2>
        <div className="rounded-[14px] border border-warning/35 bg-warning-bg/50 p-4 text-xs text-text-primary">
          <div className="flex items-center gap-2 font-bold text-warning">
            <AlertTriangle className="h-4 w-4" />
            Always Verify Official Registrations &amp; Attendance Rules
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-text-secondary">
            <li>
              Opinto Planner does <strong>not</strong> enrol you in courses, register you for exams,
              or modify your official teaching group in Peppi, Sisu, or Studyinfo.
            </li>
            <li>
              Timetable data comes from your `.ics` feeds or manual entries. Course attendance
              requirements, recording availability, and room changes can change at short notice —
              always confirm binding deadlines and mandatory sessions with your course coordinator
              and official institutional portal.
            </li>
            <li>
              Demo Mode schedules (e.g. Joensuu SuFoBe + Data Science) are illustrative sample data
              explicitly marked with a Demo Data badge.
            </li>
          </ul>
        </div>
      </section>

      <section id="accounts" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          4. Accounts &amp; Credential Hygiene
        </h2>
        <p className="text-text-secondary">
          You are responsible for maintaining the confidentiality of your Opinto Planner password
          and any private `.ics` feed URLs you connect. Use a unique password (minimum 8 characters)
          separate from your institutional Haka/SSO password. You may review and revoke active login
          sessions at any time in{" "}
          <Link href="/settings" className="font-semibold text-major-accent underline">
            Settings
          </Link>
          .
        </p>
      </section>

      <section id="acceptable-use" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          5. Acceptable Use
        </h2>
        <p className="text-text-secondary">You agree not to:</p>
        <ul className="list-disc space-y-1.5 pl-5 text-text-secondary">
          <li>
            Submit non-calendar URLs, internal network addresses, or malicious payloads to the
            `.ics` feed fetcher or file importer.
          </li>
          <li>
            Attempt to bypass authentication, rate limits, tenant isolation, or access accounts or
            administrative endpoints you are not authorised to use.
          </li>
          <li>
            Scrape, overload, or disrupt the availability of the service or upstream university
            calendar servers.
          </li>
        </ul>
      </section>

      <section id="availability" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          6. Service Availability &amp; Limitation of Liability
        </h2>
        <p className="text-text-secondary">
          Opinto Planner is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis.
          While we engineer the scheduling engine to be deterministic and thoroughly tested, we
          cannot guarantee uninterrupted uptime or that external `.ics` feeds remain reachable. To
          the maximum extent permitted by mandatory Finnish consumer protection law, Opinto Planner
          is not liable for missed lectures, failed course registrations, or indirect academic
          damages arising from reliance on unverified timetable feeds.
        </p>
      </section>

      <section id="termination" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          7. Suspension, Termination &amp; Account Erasure
        </h2>
        <p className="text-text-secondary">
          You may export your personal data and permanently delete your account at any time from{" "}
          <Link href="/settings" className="font-semibold text-major-accent underline">
            Settings → Account Security &amp; Privacy
          </Link>
          . We may suspend or terminate accounts that violate these Terms, abuse feed-polling
          infrastructure, or threaten platform security.
        </p>
      </section>

      <section id="governing-law" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          8. Governing Law &amp; Dispute Resolution
        </h2>
        <div className="flex items-start gap-3 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs text-text-secondary">
          <Scale className="mt-0.5 h-4 w-4 shrink-0 text-major-accent" />
          <div>
            These Terms of Service are governed by and construed in accordance with the laws of{" "}
            <strong className="text-text-primary">Finland</strong>, without regard to conflict-of-law
            principles, and without limiting mandatory consumer rights under EU and Finnish law.
            Disputes that cannot be resolved amicably shall be submitted to the competent District
            Court in Finland.
          </div>
        </div>
      </section>
    </LegalLayout>
  );
}
