"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  GanttChartSquare,
  GitCompareArrows,
  LayoutDashboard,
  LogOut,
  RotateCcw,
  Settings,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { OpintoMark } from "@/components/OpintoMark";
import { getInstitutionById, normalizeFinnishLocationKey } from "@uef-planner/domain";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge } from "@/components/Badges";
import { LegalFooterLinks } from "@/components/CookieConsent";

interface NavItem {
  href: string;
  label: string;
  mobileLabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  showConflictCount?: boolean;
}

const DESKTOP_NAV: NavItem[] = [
  { href: "/", label: "Dashboard", mobileLabel: "Today", icon: LayoutDashboard },
  { href: "/courses", label: "My Courses", icon: BookOpen },
  { href: "/timetable", label: "Timetable", mobileLabel: "Schedule", icon: Calendar },
  {
    href: "/conflicts",
    label: "Conflict Centre",
    mobileLabel: "Conflicts",
    icon: AlertTriangle,
    showConflictCount: true,
  },
  {
    href: "/scenarios",
    label: "Scenario Planner",
    mobileLabel: "Scenarios",
    icon: GitCompareArrows,
  },
  { href: "/semester", label: "Semester Planner", icon: GanttChartSquare },
  { href: "/settings", label: "Settings & Feeds", icon: Settings },
];

const MOBILE_NAV: NavItem[] = [DESKTOP_NAV[0]!, DESKTOP_NAV[2]!, DESKTOP_NAV[3]!, DESKTOP_NAV[4]!];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, overview, isDemoActive, resetDemoMode, logout, toasts, dismissToast } =
    usePlanner();

  const totalConflicts = overview?.evaluation.kpis.totalConflictsCount ?? 0;
  const isAdmin = user?.role === "admin";
  const desktopNavItems: NavItem[] = isAdmin
    ? [...DESKTOP_NAV, { href: "/admin", label: "Admin", icon: ShieldCheck }]
    : DESKTOP_NAV;

  const homeInstitution = user?.homeInstitutionId
    ? getInstitutionById(user.homeInstitutionId)
    : undefined;
  const campusLabel = (() => {
    if (!user?.homeCampus) return null;
    if (user.homeCampus === "online") return "Online";
    const key = normalizeFinnishLocationKey(user.homeCampus);
    const matched = homeInstitution?.campuses.find((c) => normalizeFinnishLocationKey(c) === key);
    if (matched) return matched;
    return user.homeCampus.charAt(0).toUpperCase() + user.homeCampus.slice(1);
  })();
  const brandSubtitle = homeInstitution
    ? campusLabel
      ? `${homeInstitution.shortName} · ${campusLabel}`
      : homeInstitution.shortName
    : "Finland Higher Ed";

  async function handleLogout() {
    await logout();
    router.push("/login");
  }

  return (
    <div className="min-h-screen bg-canvas text-text-primary lg:flex">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-[12px] focus:bg-sidebar focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-floating-nav"
      >
        Skip to main content
      </a>

      {/* Persistent Desktop Left Navigation Rail (248px) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[248px] lg:shrink-0 lg:flex-col lg:justify-between lg:bg-sidebar lg:px-4 lg:py-6 lg:text-text-on-dark">
        <div className="space-y-6">
          {/* Brand Mark */}
          <Link href="/" className="flex items-center gap-3 px-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-[12px] bg-white/12 text-[#CBE0D2]">
              <OpintoMark className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="font-display text-lg font-semibold leading-tight text-white">
                Opinto Planner
              </div>
              <div className="truncate text-[11px] font-medium text-white/80">{brandSubtitle}</div>
            </div>
          </Link>

          {/* Primary Navigation */}
          <nav aria-label="Main navigation" className="space-y-1">
            {desktopNavItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`group flex items-center justify-between rounded-[12px] px-3 py-2.5 text-sm font-medium transition-colors ${
                    isActive
                      ? "bg-white/14 text-white"
                      : "text-white/80 hover:bg-white/8 hover:text-white"
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon aria-hidden="true" className="h-4 w-4 shrink-0 opacity-90" />
                    <span>{item.label}</span>
                  </span>
                  {item.showConflictCount && totalConflicts > 0 && (
                    <span className="font-metric inline-flex min-w-[22px] items-center justify-center rounded-full bg-critical px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {totalConflicts}
                      <span className="sr-only">
                        {totalConflicts === 1 ? " conflict" : " conflicts"}
                      </span>
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Docked Area: Demo Card + User Controls */}
        <div className="space-y-3">
          {isDemoActive && (
            <div className="rounded-[16px] border border-[#F7E0B0]/25 bg-white/8 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#F7E0B0]">
                <Sparkles className="h-3.5 w-3.5" />
                Demo Mode Active
              </div>
              <p className="mt-1 text-xs leading-relaxed text-white/75">
                Exploring a sample major + minor semester.
              </p>
              {process.env.NODE_ENV !== "production" && (
                <button
                  type="button"
                  onClick={() => void resetDemoMode()}
                  className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-[10px] bg-white/12 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset Demo Data
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between gap-2 rounded-[14px] bg-black/15 px-3 py-2.5">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">
                {user?.displayName ?? "Student"}
              </div>
              <div className="truncate text-[11px] text-white/80">{user?.email ?? ""}</div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void handleLogout()}
                aria-label="Sign out"
                title="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 transition hover:bg-white/10 hover:text-white"
              >
                <LogOut aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
          </div>

          <LegalFooterLinks variant="dark" className="px-1 pt-0.5 text-[10px]" />
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Top Header (< 1024px) */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border-default bg-canvas/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link href="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-sidebar text-[#CBE0D2]">
              <OpintoMark className="h-4 w-4" />
            </div>
            <span className="truncate font-display text-base font-semibold text-text-primary">
              <span className="sm:hidden">Opinto</span>
              <span className="hidden sm:inline">Opinto Planner</span>
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5">
            <Link
              href="/courses"
              aria-label="My Courses"
              aria-current={pathname.startsWith("/courses") ? "page" : undefined}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary"
            >
              <BookOpen aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              href="/semester"
              aria-label="Semester Planner"
              aria-current={pathname.startsWith("/semester") ? "page" : undefined}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary"
            >
              <GanttChartSquare aria-hidden="true" className="h-4 w-4" />
            </Link>
            {isAdmin && (
              <Link
                href="/admin"
                aria-label="Admin Control Centre"
                aria-current={pathname.startsWith("/admin") ? "page" : undefined}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary"
              >
                <ShieldCheck aria-hidden="true" className="h-4 w-4" />
              </Link>
            )}
            <Link
              href="/settings"
              aria-label="Settings and Feeds"
              aria-current={pathname.startsWith("/settings") ? "page" : undefined}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary"
            >
              <Settings aria-hidden="true" className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={() => void handleLogout()}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-border-default bg-surface text-text-secondary"
            >
              <LogOut aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Mobile Demo Mode Ribbon (< 1024px) */}
        {isDemoActive && (
          <div className="flex items-center justify-between gap-2 border-b border-warning/25 bg-warning-bg/70 px-4 py-2 text-xs lg:hidden">
            <DemoDataBadge compact />
            {process.env.NODE_ENV !== "production" && (
              <button
                type="button"
                onClick={() => void resetDemoMode()}
                className="inline-flex items-center gap-1 rounded-lg border border-warning/35 bg-surface px-2.5 py-1 text-[11px] font-semibold text-warning"
              >
                <RotateCcw aria-hidden="true" className="h-3 w-3" />
                Reset Demo
              </button>
            )}
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1260px] flex-1 px-4 pb-28 pt-5 focus:outline-none sm:px-6 lg:px-9 lg:pb-10 lg:pt-8"
        >
          {children}

          {/* Mobile Footer (mirrors desktop sidebar legal/version & attribution links) */}
          <footer className="mt-10 border-t border-border-default pt-5 text-center lg:hidden">
            <LegalFooterLinks />
            <p className="mt-2 text-[11px] text-text-secondary">
              Developed by{" "}
              <a
                href="https://github.com/david-adegbola"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-text-primary underline decoration-border-default decoration-from-font underline-offset-4"
              >
                David Adegbola
              </a>
            </p>
          </footer>
        </main>
      </div>

      {/* Mobile Floating Deep Pine Pill Bottom Navigation (< 1024px) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-28px)] max-w-[400px] -translate-x-1/2 items-center justify-around rounded-full bg-sidebar px-2 py-2 text-text-on-dark shadow-floating-nav lg:hidden"
      >
        {MOBILE_NAV.map((item) => {
          const Icon = item.icon;
          const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-semibold transition ${
                isActive ? "bg-white/15 text-white" : "text-white/80"
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
              <span>{item.mobileLabel ?? item.label}</span>
              {item.showConflictCount && totalConflicts > 0 && (
                <span className="font-metric absolute right-3 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-critical px-1 text-[10px] font-bold text-white">
                  {totalConflicts}
                  <span className="sr-only">
                    {totalConflicts === 1 ? " conflict" : " conflicts"}
                  </span>
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Toast Notifications */}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="pointer-events-none fixed bottom-20 right-4 z-50 flex max-w-sm flex-col gap-2 lg:bottom-6 lg:right-6"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={`pointer-events-auto flex items-center justify-between gap-2 rounded-[14px] border px-4 py-2.5 text-sm font-medium shadow-bento ${
              toast.tone === "error"
                ? "border-critical/30 bg-critical-bg text-critical"
                : toast.tone === "warning"
                  ? "border-warning/30 bg-warning-bg text-warning"
                  : toast.tone === "success"
                    ? "border-resolved/30 bg-resolved-bg text-resolved"
                    : "border-border-default bg-surface text-text-primary"
            }`}
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg opacity-80 transition hover:bg-black/5 hover:opacity-100"
              aria-label="Dismiss notification"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
