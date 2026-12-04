"use client";

import React from "react";
import Link from "next/link";
import { Lock, Mail, ShieldCheck } from "lucide-react";
import { LegalLayout, type LegalTocItem } from "@/components/LegalLayout";

const TOC: LegalTocItem[] = [
  { id: "controller", label: "1. Data Controller & Scope" },
  { id: "data-inventory", label: "2. Personal Data We Process" },
  { id: "legal-bases", label: "3. Legal Bases (GDPR Art. 6)" },
  { id: "eu-residency", label: "4. EU Data Residency & Sub-processors" },
  { id: "security", label: "5. Security & Encryption" },
  { id: "retention", label: "6. Data Retention" },
  { id: "your-rights", label: "7. Your GDPR Rights (Art. 15–22)" },
  { id: "supervisory", label: "8. Finnish Supervisory Authority" },
];

export default function PrivacyPolicyPage() {
  return (
    <LegalLayout
      title="Privacy Policy"
      subtitle="How Opinto Planner collects, encrypts, stores, and protects your personal data under the EU General Data Protection Regulation (2016/679) and the Finnish Data Protection Act (1050/2018)."
      lastUpdated="April 2026"
      badge="EU GDPR & Finnish Data Protection Act"
      toc={TOC}
    >
      <section id="controller" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          1. Data Controller &amp; Scope
        </h2>
        <p className="text-text-secondary">
          This Privacy Policy applies to the <strong>Opinto Planner</strong> web application, REST
          API, and background calendar synchronisation service operated as an independent academic
          scheduling tool for students at Finnish Universities and Universities of Applied Sciences
          (AMK).
        </p>
        <div className="rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
          <div className="font-bold text-text-primary">Data Controller Contact</div>
          <p className="mt-1 text-text-secondary">
            Opinto Planner Operations (Finland) · Privacy &amp; Data Protection enquiries:{" "}
            <a
              href="mailto:privacy@opinto.fi"
              className="font-semibold text-major-accent underline underline-offset-2"
            >
              privacy@opinto.fi
            </a>
          </p>
          <p className="mt-1 text-text-secondary">
            Opinto Planner is an independent student utility and is not affiliated with, endorsed
            by, or operated on behalf of any Finnish higher education institution, CSC – IT Center
            for Science, Funidata Oy, or the Ministry of Education and Culture.
          </p>
        </div>
      </section>

      <section id="data-inventory" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          2. Personal Data We Process
        </h2>
        <p className="text-text-secondary">
          We follow GDPR Art. 5(1)(c) data minimisation and collect only the information needed to
          evaluate timetable overlaps, travel buffers, and workload across Finnish campuses. We{" "}
          <strong>never</strong> ask for or store your Haka, Sisu, Peppi, or institutional SSO
          credentials.
        </p>
        <div className="overflow-x-auto rounded-[14px] border border-border-default">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border-default bg-subtle/60 text-text-secondary">
              <tr>
                <th className="px-4 py-3 font-semibold">Category</th>
                <th className="px-4 py-3 font-semibold">Data Fields</th>
                <th className="px-4 py-3 font-semibold">Protection / Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-default text-text-primary">
              <tr>
                <td className="px-4 py-3 font-semibold">Account Identity</td>
                <td className="px-4 py-3 text-text-secondary">
                  Email address, display name, home institution, home campus, optional major/minor
                  programme names, email verification timestamp.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Passwords hashed with <strong>Argon2id</strong>; raw passwords are never stored.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Timetable &amp; Scenarios</td>
                <td className="px-4 py-3 text-text-secondary">
                  Semesters, courses, ECTS, teaching groups, session times (UTC / Europe/Helsinki),
                  building/room tags, user-entered attendance/recording flags, and scheduling
                  scenarios.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Scoped strictly to your authenticated account ID; deterministic engine only (no
                  external LLM processing).
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Connected Calendar Feeds</td>
                <td className="px-4 py-3 text-text-secondary">
                  Private `.ics` subscription URLs (Peppi Lukkarikone, Sisu, TimeEdit, Moodle), feed
                  label, sync timestamps, and sync run status.
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Encrypted at rest with <strong>AES-256-GCM</strong>; masked in all API responses
                  and UI views.
                </td>
              </tr>
              <tr>
                <td className="px-4 py-3 font-semibold">Session, Consent &amp; Security Logs</td>
                <td className="px-4 py-3 text-text-secondary">
                  HTTP-only session token hash, session expiry, user-agent string, GDPR cookie
                  consent record version &amp; timestamp, and security audit events (password reset,
                  login, role changes).
                </td>
                <td className="px-4 py-3 text-text-secondary">
                  Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` in production.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section id="legal-bases" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          3. Legal Bases for Processing (GDPR Art. 6)
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-text-secondary">
          <li>
            <strong className="text-text-primary">
              Performance of a Contract (Art. 6(1)(b)):
            </strong>{" "}
            Creating your planner account, authenticating sessions, importing `.ics` feeds,
            evaluating timetable conflicts, and saving your scheduling scenarios.
          </li>
          <li>
            <strong className="text-text-primary">Consent (Art. 6(1)(a)):</strong> Optional
            preference cookies and privacy-respecting diagnostic analytics, both disabled by default
            until you actively opt in via the Cookie Preferences centre.
          </li>
          <li>
            <strong className="text-text-primary">Legitimate Interests (Art. 6(1)(f)):</strong>{" "}
            Preventing abuse, enforcing rate limits and SSRF protections on outbound calendar
            fetches, and maintaining immutable security audit logs.
          </li>
          <li>
            <strong className="text-text-primary">Legal Obligation (Art. 6(1)(c)):</strong>{" "}
            Maintaining proof of consent (GDPR Art. 7(1)) and fulfilling verifiable data subject
            access or erasure requests.
          </li>
        </ul>
      </section>

      <section id="eu-residency" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          4. EU Data Residency &amp; Sub-processors
        </h2>
        <p className="text-text-secondary">
          All application compute, PostgreSQL storage, and Redis background queues are provisioned
          exclusively inside the European Economic Area (EEA) with no transfer of personal data to
          third-party advertising networks or external AI APIs:
        </p>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
            <div className="font-bold text-text-primary">Microsoft Azure</div>
            <div className="font-metric mt-0.5 text-[11px] font-semibold text-major-accent">
              Region: swedencentral (EU)
            </div>
            <p className="mt-1.5 text-text-secondary">
              Container Apps hosting for the Next.js frontend, Fastify REST API, and BullMQ worker.
            </p>
          </div>
          <div className="rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
            <div className="font-bold text-text-primary">Neon PostgreSQL</div>
            <div className="font-metric mt-0.5 text-[11px] font-semibold text-major-accent">
              Region: EU (Frankfurt / Europe)
            </div>
            <p className="mt-1.5 text-text-secondary">
              Managed PostgreSQL database storing accounts, schedules, and AES-256-GCM encrypted
              calendar feeds.
            </p>
          </div>
          <div className="rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
            <div className="font-bold text-text-primary">Upstash Redis</div>
            <div className="font-metric mt-0.5 text-[11px] font-semibold text-major-accent">
              Region: EU (Ireland / Frankfurt)
            </div>
            <p className="mt-1.5 text-text-secondary">
              TLS-encrypted job queue for scheduled `.ics` feed polling and diff notifications.
            </p>
          </div>
        </div>
      </section>

      <section id="security" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          5. Security &amp; Encryption Measures
        </h2>
        <div className="rounded-[14px] border border-major-accent/20 bg-major-bg/40 p-4 text-xs text-text-secondary">
          <div className="flex items-center gap-2 font-bold text-major-accent">
            <Lock className="h-4 w-4" />
            Technical Safeguards (GDPR Art. 32)
          </div>
          <ul className="mt-2 list-disc space-y-1.5 pl-5">
            <li>
              <strong>Password Hashing:</strong> Argon2id with unique per-user cryptographic salts.
            </li>
            <li>
              <strong>Feed URL Confidentiality:</strong> Private calendar feed URLs are encrypted
              using authenticated AES-256-GCM before being written to PostgreSQL.
            </li>
            <li>
              <strong>Outbound SSRF &amp; TLS Enforcement:</strong> Calendar polling enforces HTTPS
              only and blocks private, loopback, and link-local IP ranges.
            </li>
            <li>
              <strong>Strict Tenant Isolation:</strong> Every database read and write is scoped to
              the authenticated user&apos;s ID.
            </li>
          </ul>
        </div>
      </section>

      <section id="retention" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          6. Data Retention
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-text-secondary">
          <li>
            <strong className="text-text-primary">Active Account &amp; Timetable Data:</strong>{" "}
            Retained for as long as your account remains active, or until you delete your account in{" "}
            <Link href="/settings" className="font-semibold text-major-accent underline">
              Settings
            </Link>
            . Account deletion cascades immediately across semesters, courses, feeds, notifications,
            and active sessions.
          </li>
          <li>
            <strong className="text-text-primary">Sessions &amp; Verification Tokens:</strong>{" "}
            Authentication sessions expire automatically after 7 days; email verification and
            password reset tokens expire within 24 hours and 60 minutes respectively.
          </li>
          <li>
            <strong className="text-text-primary">Security Audit Logs &amp; Consent Proof:</strong>{" "}
            Retained for up to 12 months to demonstrate GDPR Art. 7 compliance and investigate
            security incidents, with actor references dissociated on account erasure.
          </li>
        </ul>
      </section>

      <section id="your-rights" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          7. Your Rights Under GDPR (Articles 15–22)
        </h2>
        <p className="text-text-secondary">
          You have the right to access (Art. 15), rectify (Art. 16), erase (Art. 17), restrict
          processing (Art. 18), receive your data in a portable machine-readable format (Art. 20),
          and object to processing or withdraw consent at any time (Art. 21 &amp; Art. 7(3)).
        </p>
        <div className="flex flex-wrap items-center gap-3 rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs">
          <ShieldCheck className="h-5 w-5 shrink-0 text-resolved" />
          <div className="min-w-0 flex-1 text-text-secondary">
            You can exercise your rights directly in self-service — download a full JSON export of
            your data, manage active sessions, update cookie consent, or permanently erase your
            account from your account settings.
          </div>
          <Link href="/settings" className="btn-primary px-3.5 py-2 text-xs">
            Open Account &amp; GDPR Settings
          </Link>
        </div>
      </section>

      <section id="supervisory" className="scroll-mt-8 space-y-3">
        <h2 className="font-display text-xl font-semibold text-text-primary">
          8. Finnish Supervisory Authority
        </h2>
        <p className="text-text-secondary">
          If you believe your personal data has been processed in violation of the GDPR or the
          Finnish Data Protection Act, you have the right to lodge a complaint with the Office of
          the Data Protection Ombudsman (Tietosuojavaltuutetun toimisto):
        </p>
        <div className="rounded-[14px] border border-border-default bg-subtle/40 p-4 text-xs text-text-secondary">
          <div className="font-bold text-text-primary">
            Office of the Data Protection Ombudsman (Tietosuojavaltuutetun toimisto)
          </div>
          <div className="mt-1">Lintulahdenkuja 4, 00530 Helsinki · P.O. Box 800, 00531 Helsinki</div>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <a
              href="https://tietosuoja.fi/en/home"
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-major-accent underline underline-offset-2"
            >
              https://tietosuoja.fi
            </a>
            <span>·</span>
            <span className="inline-flex items-center gap-1">
              <Mail className="h-3.5 w-3.5" /> tietosuoja@om.fi
            </span>
          </div>
        </div>
      </section>
    </LegalLayout>
  );
}
