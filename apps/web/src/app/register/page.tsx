"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getInstitutionById,
  normalizeFinnishLocationKey,
  type FinnishInstitution,
  type HomeCampus,
} from "@uef-planner/domain";
import { ArrowRight, CalendarCheck2, ShieldCheck, Sparkles } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";
import { InstitutionPicker, getPlatformBadgeLabel } from "@/components/InstitutionPicker";
import { LegalFooterLinks } from "@/components/CookieConsent";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAll, loadDemoMode } = usePlanner();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [homeInstitutionId, setHomeInstitutionId] = useState<string>("uef");
  const [homeCampus, setHomeCampus] = useState<HomeCampus>("joensuu");
  const [majorProgramme, setMajorProgramme] = useState("");
  const [minorProgramme, setMinorProgramme] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedInstitution = useMemo(
    () => getInstitutionById(homeInstitutionId) ?? getInstitutionById("uef")!,
    [homeInstitutionId],
  );

  const campusOptions = useMemo(() => {
    const opts = selectedInstitution.campuses.map((label) => ({
      value: normalizeFinnishLocationKey(label) || label.toLowerCase(),
      label,
    }));
    opts.push({ value: "online", label: "Online / Remote" });
    return opts;
  }, [selectedInstitution]);

  function handleSelectInstitution(inst: FinnishInstitution) {
    setHomeInstitutionId(inst.id);
    const firstCampus = inst.campuses[0];
    setHomeCampus(
      firstCampus
        ? normalizeFinnishLocationKey(firstCampus) || firstCampus.toLowerCase()
        : "online",
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Privacy Policy and Terms of Service to create an account.");
      return;
    }
    setSubmitting(true);
    try {
      await api.register({
        email: email.trim(),
        password,
        displayName: displayName.trim() || `${selectedInstitution.shortName} Student`,
        acceptedTerms: true,
        homeInstitutionId: selectedInstitution.id,
        homeCampus,
        majorProgramme: majorProgramme.trim() || undefined,
        minorProgramme: minorProgramme.trim() || undefined,
      });
      await refreshAll();
      router.push("/onboarding");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create account.");
    } finally {
      setSubmitting(false);
    }
  }

  const platformLabel = getPlatformBadgeLabel(selectedInstitution);

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 lg:px-8">
      <div className="bento-card-xl grid w-full max-w-5xl overflow-hidden lg:grid-cols-12">
        {/* Left Editorial Deep Pine Panel */}
        <div className="flex flex-col justify-between bg-sidebar p-8 text-text-on-dark lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#CBE0D2]">
              <OpintoMark className="h-4 w-4" />
              Opinto Planner · 35 Finnish HEIs
            </div>
            <h1 className="mt-6 font-display text-3xl font-semibold leading-tight text-white">
              Your semester, balanced from day one.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/75">
              Works with all 13 Finnish Research Universities and 22 Universities of Applied
              Sciences (AMK). Track ECTS targets, detect campus travel gaps, and combine RIPA /
              Opin.fi cross-study courses without clashes.
            </p>

            {/* Dynamic Selected Institution Platform Preview */}
            <div className="mt-6 rounded-[16px] border border-white/12 bg-white/6 p-4 text-xs text-white/85">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#CBE0D2]">
                  <CalendarCheck2 className="h-4 w-4 shrink-0" />
                  {selectedInstitution.shortName} Calendar Guide
                </span>
                <span className="whitespace-nowrap rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold text-white">
                  {platformLabel}
                </span>
              </div>
              <ol className="mt-2.5 list-decimal space-y-1 pl-4 text-[11px] leading-relaxed text-white/75">
                {selectedInstitution.icsGuideSteps.slice(0, 3).map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>
          </div>

          <div className="mt-8 space-y-3">
            <div className="rounded-[16px] border border-white/12 bg-white/6 p-4 text-xs text-white/85">
              <div className="flex items-center gap-2 font-semibold text-[#CBE0D2]">
                <ShieldCheck className="h-4 w-4" />
                No Haka / SSO Credentials Needed
              </div>
              <p className="mt-1.5 text-white/75">
                Create a separate planner password here. Connect Sisu, Lukkarikone, TimeEdit, or
                Moodle later via standard `.ics` calendar URLs.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                const ok = await loadDemoMode();
                if (ok) router.push("/");
              }}
              className="flex w-full items-center justify-center gap-2 rounded-[12px] bg-white/12 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#F7E0B0]" />
              Just want to look around? Launch Demo Mode
            </button>
          </div>
        </div>

        {/* Right Registration Form */}
        <div className="bg-surface p-8 lg:col-span-7 lg:p-10">
          <div className="mx-auto max-w-lg">
            <h2 className="font-display text-2xl font-semibold text-text-primary">
              Create your account
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Choose your Finnish university or UAS and home campus to personalise timetable parsing
              and travel-time analysis.
            </p>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {/* 35-Institution Finnish HEI Picker */}
              <InstitutionPicker
                value={homeInstitutionId}
                onChange={handleSelectInstitution}
                label="Home University or UAS (AMK)"
                maxHeightClass="max-h-48"
                compact
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-name"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Full name
                  </label>
                  <input
                    id="reg-name"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Aino Korhonen"
                    className="input-field"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-campus"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Home campus
                  </label>
                  <select
                    id="reg-campus"
                    value={homeCampus}
                    onChange={(e) => setHomeCampus(e.target.value as HomeCampus)}
                    className="input-field"
                  >
                    {campusOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1 block text-xs font-semibold text-text-primary"
                >
                  Email address
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={`aino.korhonen@${selectedInstitution.domainHosts[0] ?? "university.fi"}`}
                  className="input-field"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-password"
                  className="mb-1 block text-xs font-semibold text-text-primary"
                >
                  Password (min. 8 characters)
                </label>
                <input
                  id="reg-password"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a strong password"
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-major"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Major programme (optional)
                  </label>
                  <input
                    id="reg-major"
                    value={majorProgramme}
                    onChange={(e) => setMajorProgramme(e.target.value)}
                    placeholder="e.g. Computer Science"
                    className="input-field"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-minor"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Minor / Cross-Study (optional)
                  </label>
                  <input
                    id="reg-minor"
                    value={minorProgramme}
                    onChange={(e) => setMinorProgramme(e.target.value)}
                    placeholder="e.g. Data Science (RIPA)"
                    className="input-field"
                  />
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-[12px] border border-border-default bg-subtle/40 p-3 text-xs text-text-secondary">
                <input
                  id="reg-accept-terms"
                  type="checkbox"
                  required
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#1E3F31]"
                />
                <span>
                  I agree to the{" "}
                  <Link
                    href="/legal/terms"
                    target="_blank"
                    className="font-semibold text-major-accent underline underline-offset-2"
                  >
                    Terms of Service
                  </Link>{" "}
                  and acknowledge the{" "}
                  <Link
                    href="/legal/privacy"
                    target="_blank"
                    className="font-semibold text-major-accent underline underline-offset-2"
                  >
                    Privacy Policy
                  </Link>{" "}
                  (EU GDPR).
                </span>
              </label>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? "Creating account…" : "Continue to Setup"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-5 text-center text-sm text-text-secondary">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-semibold text-major-accent underline-offset-4 hover:underline"
              >
                Sign in
              </Link>
            </p>

            <div className="mt-5 border-t border-border-default pt-4">
              <LegalFooterLinks />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
