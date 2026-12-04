"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  Database,
  Megaphone,
  Plus,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserCog,
  UserX,
  Users,
} from "lucide-react";
import { getInstitutionById } from "@uef-planner/domain";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import {
  api,
  type AdminActivityDto,
  type AdminOverviewDto,
  type AdminUserRowDto,
  type AnnouncementSeverity,
  type PlatformAnnouncementDto,
} from "@/lib/api";
import { formatRelativeTime } from "@/lib/format";

type AdminTab = "overview" | "users" | "content" | "monitoring";

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export default function AdminPage() {
  return (
    <AuthGate>
      <AdminGuard />
    </AuthGate>
  );
}

function AdminGuard() {
  const { user } = usePlanner();

  if (user?.role !== "admin") {
    return (
      <div className="mx-auto max-w-xl py-10">
        <div
          role="alert"
          data-testid="admin-access-restricted"
          className="bento-card-xl border-critical/30 bg-surface p-8 text-center sm:p-10"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-[14px] bg-critical-bg text-critical">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="font-metric mt-4 text-xs font-bold uppercase tracking-wider text-critical">
            403 · Access Restricted
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold text-text-primary">
            Administrator Access Required
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-text-secondary">
            This control centre is restricted to authorised Opinto Planner platform administrators.
            Your student account does not have permission to view administrative metrics or user
            records.
          </p>
          <div className="mt-6 flex justify-center">
            <Link href="/" className="btn-primary">
              <ArrowLeft className="h-4 w-4" />
              Return to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return <AdminDashboardContent />;
}

function AdminDashboardContent() {
  const { user, pushToast } = usePlanner();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");

  // Overview state
  const [overview, setOverview] = useState<AdminOverviewDto | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Users state
  const [users, setUsers] = useState<AdminUserRowDto[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"" | "student" | "admin">("");
  const [statusFilter, setStatusFilter] = useState<"" | "active" | "suspended">("");
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  // Announcements state
  const [announcements, setAnnouncements] = useState<PlatformAnnouncementDto[]>([]);
  const [loadingAnnouncements, setLoadingAnnouncements] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newSeverity, setNewSeverity] = useState<AnnouncementSeverity>("info");
  const [creatingAnnouncement, setCreatingAnnouncement] = useState(false);
  const [busyAnnouncementId, setBusyAnnouncementId] = useState<string | null>(null);

  // Monitoring & Audit state
  const [activity, setActivity] = useState<AdminActivityDto | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const loadOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const data = await api.adminOverview();
      setOverview(data);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to load admin overview.");
    } finally {
      setLoadingOverview(false);
    }
  }, [pushToast]);

  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    try {
      const data = await api.adminUsers({
        q: userQuery.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
      });
      setUsers(data.users);
      setUsersTotal(data.total);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to load users.");
    } finally {
      setLoadingUsers(false);
    }
  }, [userQuery, roleFilter, statusFilter, pushToast]);

  const loadAnnouncements = useCallback(async () => {
    setLoadingAnnouncements(true);
    try {
      const list = await api.adminListAnnouncements();
      setAnnouncements(list);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to load announcements.");
    } finally {
      setLoadingAnnouncements(false);
    }
  }, [pushToast]);

  const loadActivity = useCallback(async () => {
    setLoadingActivity(true);
    try {
      const data = await api.adminActivity();
      setActivity(data);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to load platform activity.");
    } finally {
      setLoadingActivity(false);
    }
  }, [pushToast]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  useEffect(() => {
    if (activeTab === "users") {
      void loadUsers();
    } else if (activeTab === "content") {
      void loadAnnouncements();
    } else if (activeTab === "monitoring") {
      void loadActivity();
    }
  }, [activeTab, loadUsers, loadAnnouncements, loadActivity]);

  async function handleUpdateUser(
    targetUser: AdminUserRowDto,
    patch: { role?: "student" | "admin"; accountStatus?: "active" | "suspended" },
  ) {
    setUpdatingUserId(targetUser.id);
    try {
      await api.adminUpdateUser(targetUser.id, patch);
      pushToast("success", `Updated ${targetUser.email}.`);
      await Promise.all([loadUsers(), loadOverview()]);
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Failed to update user.");
    } finally {
      setUpdatingUserId(null);
    }
  }

  async function handleCreateAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    setCreatingAnnouncement(true);
    try {
      await api.adminCreateAnnouncement({
        title: newTitle.trim(),
        body: newBody.trim(),
        severity: newSeverity,
        isActive: true,
      });
      setNewTitle("");
      setNewBody("");
      setNewSeverity("info");
      pushToast("success", "Announcement published.");
      await loadAnnouncements();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not publish announcement.");
    } finally {
      setCreatingAnnouncement(false);
    }
  }

  async function handleToggleAnnouncement(item: PlatformAnnouncementDto) {
    setBusyAnnouncementId(item.id);
    try {
      await api.adminUpdateAnnouncement(item.id, { isActive: !item.isActive });
      pushToast("info", item.isActive ? "Announcement hidden." : "Announcement activated.");
      await loadAnnouncements();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not update announcement.");
    } finally {
      setBusyAnnouncementId(null);
    }
  }

  async function handleDeleteAnnouncement(id: string) {
    setBusyAnnouncementId(id);
    try {
      await api.adminDeleteAnnouncement(id);
      pushToast("info", "Announcement deleted.");
      await loadAnnouncements();
    } catch (err) {
      pushToast("error", err instanceof Error ? err.message : "Could not delete announcement.");
    } finally {
      setBusyAnnouncementId(null);
    }
  }

  const maxDailyRegistrations = useMemo(() => {
    const counts = overview?.registrationsByDay.map((d) => d.count) ?? [];
    return Math.max(1, ...counts);
  }, [overview]);

  const feedSuccessRate = useMemo(() => {
    if (!overview || overview.feedSyncStats.total === 0) return 100;
    return Math.round((overview.feedSyncStats.success / overview.feedSyncStats.total) * 100);
  }, [overview]);

  const TABS: Array<{
    id: AdminTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: "overview", label: "Overview & Analytics", icon: BarChart3 },
    { id: "users", label: "Users & Registrations", icon: Users },
    { id: "content", label: "Content Management", icon: Megaphone },
    { id: "monitoring", label: "Platform Monitoring", icon: Activity },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-major-accent/25 bg-major-bg px-3 py-1 text-[11px] font-bold text-major-accent">
            <ShieldCheck className="h-3.5 w-3.5" />
            Platform Administration · RBAC Verified
          </div>
          <h1 className="mt-2 font-display text-2xl font-semibold text-text-primary lg:text-[30px]">
            Admin Control Centre
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Live analytics, user role governance, platform announcements, feed sync monitoring, and
            security audit logs.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            void loadOverview();
            if (activeTab === "users") void loadUsers();
            if (activeTab === "content") void loadAnnouncements();
            if (activeTab === "monitoring") void loadActivity();
          }}
          className="btn-secondary text-xs"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Data
        </button>
      </div>

      {/* 4-Tab Bar */}
      <div
        role="tablist"
        aria-label="Admin dashboard sections"
        className="flex flex-wrap gap-2 border-b border-border-default pb-3"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 rounded-[12px] border px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "border-sidebar bg-sidebar text-text-on-dark"
                  : "border-border-default bg-surface text-text-secondary hover:bg-subtle hover:text-text-primary"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW & ANALYTICS */}
      {activeTab === "overview" && (
        <div className="space-y-5">
          {loadingOverview && !overview ? (
            <div className="bento-card p-8 text-center text-sm text-text-secondary">
              Loading platform analytics…
            </div>
          ) : overview ? (
            <>
              {/* KPI Grid */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">Total Users</div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-text-primary">
                    {overview.totalUsers}
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    {overview.suspendedUsers} suspended
                  </div>
                </div>
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">Verified Users</div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-resolved">
                    {overview.verifiedUsers}
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    {overview.totalUsers > 0
                      ? `${Math.round((overview.verifiedUsers / overview.totalUsers) * 100)}% verification rate`
                      : "0%"}
                  </div>
                </div>
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">Active (7 Days)</div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-text-primary">
                    {overview.activeUsers7d}
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    Recent authenticated logins
                  </div>
                </div>
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">Active Sessions</div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-text-primary">
                    {overview.activeSessions}
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    HTTP-only sessions live now
                  </div>
                </div>
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">
                    Courses / Sessions
                  </div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-text-primary">
                    {overview.totalCourses}{" "}
                    <span className="font-metric text-base font-semibold text-text-secondary">
                      / {overview.totalSessions}
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    Across {overview.totalSemesters} semesters
                  </div>
                </div>
                <div className="bento-card p-5">
                  <div className="text-xs font-semibold text-text-secondary">Feed Sync Health</div>
                  <div className="font-display mt-1 text-3xl font-semibold tabular-nums text-major-accent">
                    {feedSuccessRate}%
                  </div>
                  <div className="mt-1 text-[11px] text-text-secondary">
                    {overview.totalFeeds} feeds · {overview.feedSyncStats.success} ok /{" "}
                    {overview.feedSyncStats.error} errors
                  </div>
                </div>
              </div>

              <div className="grid gap-5 lg:grid-cols-12">
                {/* 14-day Registrations Bar Chart */}
                <section className="bento-card-xl p-6 lg:col-span-7">
                  <h2 className="text-base font-bold text-text-primary">
                    14-Day User Registrations
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    Daily new student accounts created across Finnish HEIs
                  </p>

                  <div className="mt-6 flex h-44 items-end gap-1.5">
                    {overview.registrationsByDay.map((day) => {
                      const heightPct = Math.max(
                        6,
                        Math.round((day.count / maxDailyRegistrations) * 100),
                      );
                      return (
                        <div
                          key={day.date}
                          className="flex flex-1 flex-col items-center justify-end gap-1.5"
                          title={`${day.date}: ${day.count} registrations`}
                        >
                          <span className="font-metric text-[10px] font-semibold text-text-secondary">
                            {day.count > 0 ? day.count : ""}
                          </span>
                          <div
                            style={{ height: `${heightPct}%` }}
                            className={`w-full rounded-t-[6px] transition-all ${
                              day.count > 0 ? "bg-major-accent" : "bg-subtle"
                            }`}
                          />
                          <span className="font-metric text-[9px] text-text-secondary">
                            {day.date.slice(5)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>

                {/* Top Finnish Institutions Breakdown */}
                <section className="bento-card-xl p-6 lg:col-span-5">
                  <h2 className="text-base font-bold text-text-primary">
                    Top Finnish Institutions
                  </h2>
                  <p className="mt-0.5 text-xs text-text-secondary">
                    User distribution by home university or UAS
                  </p>

                  {overview.institutionBreakdown.length === 0 ? (
                    <p className="mt-4 text-xs text-text-secondary">No institution records yet.</p>
                  ) : (
                    <div className="mt-4 space-y-3">
                      {overview.institutionBreakdown.slice(0, 8).map((item) => {
                        const inst = getInstitutionById(item.institutionId);
                        const pct =
                          overview.totalUsers > 0
                            ? Math.round((item.count / overview.totalUsers) * 100)
                            : 0;
                        return (
                          <div key={item.institutionId} className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="truncate font-semibold text-text-primary">
                                {inst ? `${inst.shortName} · ${inst.nameEn}` : item.institutionId}
                              </span>
                              <span className="font-metric ml-2 shrink-0 font-bold text-text-secondary">
                                {item.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-subtle">
                              <div
                                style={{ width: `${Math.max(4, pct)}%` }}
                                className="h-full rounded-full bg-major-accent"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              </div>
            </>
          ) : null}
        </div>
      )}

      {/* TAB 2: USERS & REGISTRATIONS */}
      {activeTab === "users" && (
        <section className="bento-card-xl space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-text-primary">
                Users &amp; Registrations ({usersTotal})
              </h2>
              <p className="text-xs text-text-secondary">
                Search accounts, review verification status, promote/demote roles, or suspend
                abusive accounts.
              </p>
            </div>
          </div>

          {/* Filters */}
          <div className="grid gap-2.5 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
              <input
                type="search"
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                placeholder="Search by name or email…"
                aria-label="Search users"
                className="input-field pl-9"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value as "" | "student" | "admin")}
              aria-label="Filter by role"
              className="input-field"
            >
              <option value="">All Roles</option>
              <option value="student">Student</option>
              <option value="admin">Admin</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "" | "active" | "suspended")}
              aria-label="Filter by status"
              className="input-field"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="suspended">Suspended</option>
            </select>
          </div>

          {loadingUsers ? (
            <div className="py-6 text-center text-xs text-text-secondary">Loading users…</div>
          ) : users.length === 0 ? (
            <div className="py-6 text-center text-xs text-text-secondary">
              No users match the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-[14px] border border-border-default">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-default bg-subtle/60 text-text-secondary">
                  <tr>
                    <th className="px-3.5 py-3 font-semibold">User</th>
                    <th className="px-3.5 py-3 font-semibold">Institution</th>
                    <th className="px-3.5 py-3 font-semibold">Verified</th>
                    <th className="px-3.5 py-3 font-semibold">Role</th>
                    <th className="px-3.5 py-3 font-semibold">Status</th>
                    <th className="px-3.5 py-3 font-semibold">Courses / Feeds</th>
                    <th className="px-3.5 py-3 font-semibold">Last Login</th>
                    <th className="px-3.5 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-default">
                  {users.map((row) => {
                    const isSelf = row.id === user?.id;
                    const inst = getInstitutionById(row.homeInstitutionId);
                    const busy = updatingUserId === row.id;
                    return (
                      <tr key={row.id} className="hover:bg-subtle/30">
                        <td className="px-3.5 py-3">
                          <div className="font-semibold text-text-primary">
                            {row.displayName}
                            {isSelf && (
                              <span className="ml-1.5 rounded-full bg-major-bg px-1.5 py-0.5 text-[10px] font-bold text-major-accent">
                                You
                              </span>
                            )}
                          </div>
                          <div className="font-metric text-[11px] text-text-secondary">
                            {row.email}
                          </div>
                        </td>
                        <td className="px-3.5 py-3 text-text-secondary">
                          {inst?.shortName ?? row.homeInstitutionId}
                        </td>
                        <td className="px-3.5 py-3">
                          {row.emailVerifiedAt ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-resolved-bg px-2 py-0.5 text-[10px] font-bold text-resolved">
                              <CheckCircle2 className="h-3 w-3" />
                              Verified
                            </span>
                          ) : (
                            <span className="rounded-full bg-subtle px-2 py-0.5 text-[10px] font-semibold text-text-secondary">
                              Unverified
                            </span>
                          )}
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              row.role === "admin"
                                ? "bg-major-bg text-major-accent"
                                : "bg-subtle text-text-secondary"
                            }`}
                          >
                            {row.role}
                          </span>
                        </td>
                        <td className="px-3.5 py-3">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              row.accountStatus === "active"
                                ? "bg-resolved-bg text-resolved"
                                : "bg-critical-bg text-critical"
                            }`}
                          >
                            {row.accountStatus}
                          </span>
                        </td>
                        <td className="font-metric px-3.5 py-3 text-text-secondary">
                          {row.coursesCount} / {row.feedsCount}
                        </td>
                        <td className="px-3.5 py-3 text-text-secondary">
                          {row.lastLoginAt ? formatRelativeTime(row.lastLoginAt) : "Never"}
                        </td>
                        <td className="px-3.5 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isSelf || busy}
                              onClick={() =>
                                void handleUpdateUser(row, {
                                  role: row.role === "admin" ? "student" : "admin",
                                })
                              }
                              className="btn-secondary px-2.5 py-1 text-[11px] disabled:opacity-40"
                              title={
                                row.role === "admin" ? "Demote to student" : "Promote to admin"
                              }
                            >
                              <UserCog className="h-3 w-3" />
                              {row.role === "admin" ? "Demote" : "Promote"}
                            </button>
                            <button
                              type="button"
                              disabled={isSelf || busy}
                              onClick={() =>
                                void handleUpdateUser(row, {
                                  accountStatus:
                                    row.accountStatus === "active" ? "suspended" : "active",
                                })
                              }
                              className="btn-secondary px-2.5 py-1 text-[11px] disabled:opacity-40"
                            >
                              {row.accountStatus === "active" ? (
                                <>
                                  <UserX className="h-3 w-3 text-critical" />
                                  Suspend
                                </>
                              ) : (
                                <>
                                  <UserCheck className="h-3 w-3 text-resolved" />
                                  Reactivate
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: CONTENT MANAGEMENT (ANNOUNCEMENTS) */}
      {activeTab === "content" && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Create Announcement Form */}
          <form
            onSubmit={handleCreateAnnouncement}
            className="bento-card-xl space-y-4 p-6 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-text-primary">
              <Plus className="h-4 w-4 text-major-accent" />
              Publish Platform Announcement
            </h2>
            <p className="text-xs text-text-secondary">
              Active announcements appear as a dismissible banner at the top of every student&apos;s
              Dashboard.
            </p>

            <div>
              <label
                htmlFor="ann-title"
                className="mb-1 block text-xs font-semibold text-text-primary"
              >
                Title
              </label>
              <input
                id="ann-title"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Autumn 2026 Lukkarikone Sync Maintenance"
                className="input-field"
              />
            </div>

            <div>
              <label
                htmlFor="ann-severity"
                className="mb-1 block text-xs font-semibold text-text-primary"
              >
                Severity
              </label>
              <select
                id="ann-severity"
                value={newSeverity}
                onChange={(e) => setNewSeverity(e.target.value as AnnouncementSeverity)}
                className="input-field"
              >
                <option value="info">Info (Forest Green)</option>
                <option value="warning">Warning (Amber)</option>
                <option value="maintenance">Maintenance (Critical Red)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="ann-body"
                className="mb-1 block text-xs font-semibold text-text-primary"
              >
                Message Body
              </label>
              <textarea
                id="ann-body"
                required
                rows={4}
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Write a concise student-facing notice…"
                className="input-field"
              />
            </div>

            <button
              type="submit"
              disabled={creatingAnnouncement}
              className="btn-primary w-full text-xs"
            >
              <Megaphone className="h-3.5 w-3.5" />
              {creatingAnnouncement ? "Publishing…" : "Publish Announcement"}
            </button>
          </form>

          {/* Announcements List */}
          <section className="bento-card-xl space-y-4 p-6 lg:col-span-7">
            <h2 className="text-base font-bold text-text-primary">
              All Announcements ({announcements.length})
            </h2>

            {loadingAnnouncements ? (
              <div className="py-6 text-center text-xs text-text-secondary">
                Loading announcements…
              </div>
            ) : announcements.length === 0 ? (
              <div className="rounded-[14px] border border-border-default bg-subtle/40 p-6 text-center text-xs text-text-secondary">
                No announcements published yet.
              </div>
            ) : (
              <div className="space-y-3">
                {announcements.map((item) => {
                  const busy = busyAnnouncementId === item.id;
                  return (
                    <div
                      key={item.id}
                      className="rounded-[14px] border border-border-default bg-subtle/30 p-4 text-xs"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-text-primary">{item.title}</span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                item.severity === "maintenance"
                                  ? "bg-critical-bg text-critical"
                                  : item.severity === "warning"
                                    ? "bg-warning-bg text-warning"
                                    : "bg-major-bg text-major-accent"
                              }`}
                            >
                              {item.severity}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                item.isActive
                                  ? "bg-resolved-bg text-resolved"
                                  : "bg-subtle text-text-secondary"
                              }`}
                            >
                              {item.isActive ? "Active" : "Hidden"}
                            </span>
                          </div>
                          <p className="text-text-secondary">{item.body}</p>
                          <div className="text-[11px] text-text-secondary">
                            Updated {formatRelativeTime(item.updatedAt)}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleToggleAnnouncement(item)}
                            className="btn-secondary px-2.5 py-1 text-[11px]"
                          >
                            {item.isActive ? "Hide" : "Activate"}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteAnnouncement(item.id)}
                            aria-label="Delete announcement"
                            className="rounded-[10px] border border-critical/25 bg-critical-bg p-1.5 text-critical hover:opacity-85"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: PLATFORM MONITORING & AUDIT LOG */}
      {activeTab === "monitoring" && (
        <div className="space-y-5">
          {/* System Health Row */}
          {overview && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                  <Database className="h-4 w-4 text-resolved" />
                  PostgreSQL Health
                </div>
                <div className="font-metric mt-1.5 text-lg font-bold uppercase text-resolved">
                  {overview.systemHealth.db}
                </div>
              </div>
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                  <Server className="h-4 w-4 text-major-accent" />
                  API Uptime
                </div>
                <div className="font-metric mt-1.5 text-lg font-bold text-text-primary">
                  {formatUptime(overview.systemHealth.uptimeSeconds)}
                </div>
              </div>
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                  <Activity className="h-4 w-4 text-major-accent" />
                  Node.js Runtime
                </div>
                <div className="font-metric mt-1.5 text-lg font-bold text-text-primary">
                  {overview.systemHealth.nodeVersion}
                </div>
              </div>
              <div className="bento-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-text-secondary">
                  <AlertTriangle className="h-4 w-4 text-warning" />
                  Feed Sync Totals
                </div>
                <div className="font-metric mt-1.5 text-lg font-bold text-text-primary">
                  {overview.feedSyncStats.success} ok · {overview.feedSyncStats.error} err
                </div>
              </div>
            </div>
          )}

          {loadingActivity && !activity ? (
            <div className="bento-card p-8 text-center text-xs text-text-secondary">
              Loading sync runs and audit logs…
            </div>
          ) : activity ? (
            <div className="grid gap-5 lg:grid-cols-12">
              {/* Recent Feed Sync Runs */}
              <section className="bento-card-xl space-y-3 p-6 lg:col-span-6">
                <h2 className="text-base font-bold text-text-primary">
                  Recent Calendar Feed Sync Runs
                </h2>
                {activity.feedSyncRuns.length === 0 ? (
                  <p className="text-xs text-text-secondary">No feed sync runs recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto rounded-[12px] border border-border-default">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-border-default bg-subtle/60 text-text-secondary">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">Feed</th>
                          <th className="px-3 py-2.5 font-semibold">Status</th>
                          <th className="px-3 py-2.5 font-semibold">Delta (+/~/−)</th>
                          <th className="px-3 py-2.5 font-semibold">Started</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border-default">
                        {activity.feedSyncRuns.slice(0, 15).map((run) => (
                          <tr key={run.id}>
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-text-primary">
                                {run.feedLabel ?? run.feedId.slice(0, 8)}
                              </div>
                              <div className="text-[10px] text-text-secondary">
                                {run.feedProvider ?? "ics"}
                              </div>
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  run.status === "success"
                                    ? "bg-resolved-bg text-resolved"
                                    : run.status === "error"
                                      ? "bg-critical-bg text-critical"
                                      : "bg-subtle text-text-secondary"
                                }`}
                              >
                                {run.status}
                              </span>
                            </td>
                            <td className="font-metric px-3 py-2.5 text-text-secondary">
                              +{run.eventsAdded} / ~{run.eventsUpdated} / −{run.eventsCancelled}
                            </td>
                            <td className="px-3 py-2.5 text-text-secondary">
                              {formatRelativeTime(run.startedAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Security Audit Log Timeline */}
              <section className="bento-card-xl space-y-3 p-6 lg:col-span-6">
                <h2 className="text-base font-bold text-text-primary">
                  Security &amp; Admin Audit Log
                </h2>
                {activity.auditLogs.length === 0 ? (
                  <p className="text-xs text-text-secondary">No audit events recorded yet.</p>
                ) : (
                  <div className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1">
                    {activity.auditLogs.slice(0, 30).map((log) => (
                      <div
                        key={log.id}
                        className="rounded-[12px] border border-border-default bg-subtle/30 p-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-metric font-bold text-major-accent">
                            {log.action}
                          </span>
                          <span className="text-[11px] text-text-secondary">
                            {formatRelativeTime(log.createdAt)}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-text-secondary">
                          Actor:{" "}
                          <span className="font-semibold text-text-primary">
                            {log.actorEmail ?? "System / Anonymous"}
                          </span>
                          {log.targetType && (
                            <>
                              {" "}
                              · Target:{" "}
                              <span className="font-metric">
                                {log.targetType}
                                {log.targetId ? `:${log.targetId.slice(0, 8)}` : ""}
                              </span>
                            </>
                          )}
                          {log.ipAddress && <> · IP: {log.ipAddress}</>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
