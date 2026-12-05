"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { api } from "@/lib/api";
import { usePlanner } from "@/components/PlannerProvider";
import { LegalFooterLinks } from "@/components/CookieConsent";

export default function LoginPage() {
  const router = useRouter();
  const { refreshAll, loadDemoMode } = usePlanner();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError("Please enter both your email address and password.");
      return;
    }
    setSubmitting(true);
    try {
      await api.login({ email: email.trim(), password });
      await refreshAll();
      router.push("/");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid email or password.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin() {
    setError(null);
    setDemoLoading(true);
    const ok = await loadDemoMode();
    setDemoLoading(false);
    if (ok) {
      router.push("/");
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-canvas px-4 py-8 lg:px-8">
      <div className="bento-card-xl grid w-full max-w-5xl overflow-hidden lg:grid-cols-12">
        {/* Left Editorial Deep Pine Panel */}
        <div className="flex flex-col justify-between bg-sidebar p-8 text-text-on-dark lg:col-span-5 lg:p-10">
          <div>
            <div className="inline-flex items-center gap-2.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-[#CBE0D2]">
              <OpintoMark className="h-4 w-4" />
              Opinto Planner · 35 Finnish HEIs
            </div>
            <h1 className="mt-6 font-display text-3xl font-semibold leading-tight text-white lg:text-[34px] lg:leading-[42px]">
              Plan your Finnish university studies without clashes.
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-white/75">
              Combine major, minor, and RIPA / Opin.fi cross-study timetables from Sisu, Peppi
              Lukkarikone, TimeEdit, and Moodle. Spot overlaps, travel risks, and compare test
              different exercise groups before you enrol.
            </p>
          </div>

          <div className="mt-8 space-y-3 rounded-[18px] border border-white/12 bg-white/6 p-4">
            <div className="flex items-start gap-2.5 text-xs text-white/85">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#CBE0D2]" />
              <span>
                <strong className="font-semibold text-white">Privacy-first:</strong> We never ask
                for your Haka / Sisu / Peppi password. Only standard `.ics` calendar feeds or manual
                entries are used.
              </span>
            </div>
            <div className="flex items-start gap-2.5 text-xs text-white/75">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#CBE0D2]" />
              <span>Every clash is checked against your real timetable, with no guesswork.</span>
            </div>
          </div>
        </div>

        {/* Right Warm Cream / White Form Panel */}
        <div className="flex flex-col justify-center bg-surface p-8 lg:col-span-7 lg:p-12">
          <div className="mx-auto w-full max-w-md">
            <h2 className="font-display text-2xl font-semibold text-text-primary">Welcome back</h2>
            <p className="mt-1.5 text-sm text-text-secondary">
              {process.env.NODE_ENV === "production"
                ? "Sign in to your planner account."
                : "Sign in to your planner account or explore immediately with the live demo."}
            </p>

            {process.env.NODE_ENV !== "production" && (
              <>
                <button
                  type="button"
                  disabled={demoLoading}
                  onClick={() => void handleDemoLogin()}
                  className="mt-6 flex w-full items-center justify-center gap-2 rounded-[14px] border border-warning/35 bg-warning-bg px-4 py-3 text-sm font-semibold text-warning transition hover:opacity-90 disabled:opacity-50"
                >
                  <Sparkles className="h-4 w-4" />
                  {demoLoading ? "Loading Demo…" : "Try Live Demo"}
                </button>

                <div className="my-6 flex items-center gap-3 text-xs text-text-secondary">
                  <div className="h-px flex-1 bg-border-default" />
                  <span>or sign in with email</span>
                  <div className="h-px flex-1 bg-border-default" />
                </div>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="mb-4 rounded-[12px] border border-critical/30 bg-critical-bg px-3.5 py-2.5 text-xs font-medium text-critical"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-text-primary"
                >
                  Email address
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.fi"
                  className="input-field"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-semibold text-text-primary"
                  >
                    Password
                  </label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-semibold text-major-accent underline-offset-4 hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field"
                />
              </div>

              <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                {submitting ? "Signing in…" : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <p className="mt-6 text-center text-sm text-text-secondary">
              New to Opinto Planner?{" "}
              <Link
                href="/register"
                className="font-semibold text-major-accent underline-offset-4 hover:underline"
              >
                Create an account
              </Link>
            </p>

            <div className="mt-6 border-t border-border-default pt-4">
              <LegalFooterLinks />
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
