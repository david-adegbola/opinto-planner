"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { HomeCampus } from "@uef-planner/domain";
import { ArrowRight, ShieldCheck, Sparkles, Trees } from "lucide-react";
import { api } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";

export default function RegisterPage() {
  const router = useRouter();
  const { refreshAll, loadDemoMode } = usePlanner();

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [homeCampus, setHomeCampus] = useState<HomeCampus>("joensuu");
  const [majorProgramme, setMajorProgramme] = useState("Sustainable Forest Bioeconomy (SuFoBe)");
  const [minorProgramme, setMinorProgramme] = useState("Data Science");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }
    setSubmitting(true);
    try {
      await api.register({
        email: email.trim(),
        password,
        displayName: displayName.trim() || "UEF Student",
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

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 lg:px-8">
      <div className="bento-card-xl grid w-full max-w-5xl overflow-hidden lg:grid-cols-12">
        {/* Left Editorial Deep Pine Panel */}
        <div className="flex flex-col justify-between bg-sidebar p-8 text-text-on-dark lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#CBE0D2]">
              <Trees className="h-4 w-4" />
              Academic Planner · UEF
            </div>
            <h1 className="mt-6 font-display text-3xl font-semibold leading-tight text-white">
              Your semester, balanced from day one.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/75">
              Track P1–P4 ECTS targets, detect campus travel gaps between Borealis, Metria, and
              Natura, and resolve exercise group clashes in seconds.
            </p>
          </div>

          <div className="mt-8 space-y-3">
            <div className="rounded-[16px] border border-white/12 bg-white/6 p-4 text-xs text-white/85">
              <div className="flex items-center gap-2 font-semibold text-[#CBE0D2]">
                <ShieldCheck className="h-4 w-4" />
                No UEF SSO Credentials Needed
              </div>
              <p className="mt-1.5 text-white/75">
                Create a separate planner password here. Connect Lukkarikone or Moodle later via
                standard `.ics` calendar URLs.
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
          <div className="mx-auto max-w-md">
            <h2 className="font-display text-2xl font-semibold text-text-primary">
              Create your account
            </h2>
            <p className="mt-1 text-sm text-text-secondary">
              Set your home campus and major/minor programmes to personalise conflict analysis.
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
                    <option value="joensuu">Joensuu</option>
                    <option value="kuopio">Kuopio</option>
                    <option value="online">Online / Remote</option>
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
                  placeholder="aino.korhonen@uef.fi"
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
                    Major programme
                  </label>
                  <input
                    id="reg-major"
                    value={majorProgramme}
                    onChange={(e) => setMajorProgramme(e.target.value)}
                    className="input-field"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-minor"
                    className="mb-1 block text-xs font-semibold text-text-primary"
                  >
                    Minor programme
                  </label>
                  <input
                    id="reg-minor"
                    value={minorProgramme}
                    onChange={(e) => setMinorProgramme(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>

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
          </div>
        </div>
      </div>
    </main>
  );
}
