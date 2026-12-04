"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import type {
  AttendancePolicy,
  AvailabilityFlag,
  Campus,
  Course,
  CourseRole,
  UefPeriodId,
} from "@uef-planner/domain";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Edit3,
  HelpCircle,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { AuthGate } from "@/components/AuthGate";
import { usePlanner } from "@/components/PlannerProvider";
import { DemoDataBadge, ProvenanceBadge, RoleBadge, SeverityBadge } from "@/components/Badges";
import { api } from "@/lib/api";

type CourseFilter = "all" | "major" | "minor" | "conflicts";

export default function CoursesPage() {
  return (
    <AuthGate>
      <CoursesContent />
    </AuthGate>
  );
}

function CoursesContent() {
  const { activeSemester, overview, isDemoActive, refreshAll, pushToast } = usePlanner();

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<CourseFilter>("all");
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  const conflictsByCourse = useMemo(() => {
    const map = new Map<string, number>();
    for (const cg of overview?.evaluation.conflictGroups ?? []) {
      map.set(cg.courseAId, (map.get(cg.courseAId) ?? 0) + 1);
      map.set(cg.courseBId, (map.get(cg.courseBId) ?? 0) + 1);
    }
    return map;
  }, [overview]);

  const groupsByCourse = useMemo(() => {
    const map = new Map<string, typeof groups>();
    const groups = overview?.teachingGroups ?? [];
    for (const g of groups) {
      const list = map.get(g.courseId) ?? [];
      list.push(g);
      map.set(g.courseId, list);
    }
    return map;
  }, [overview]);

  const sessionCountByCourse = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of overview?.sessions ?? []) {
      map.set(s.courseId, (map.get(s.courseId) ?? 0) + 1);
    }
    return map;
  }, [overview]);

  const filteredCourses = useMemo(() => {
    const list = overview?.courses ?? [];
    return list.filter((c) => {
      if (filter === "major" && c.role !== "major") return false;
      if (filter === "minor" && c.role !== "minor") return false;
      if (filter === "conflicts" && !(conflictsByCourse.get(c.id) ?? 0)) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.code.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          (c.programmeName ?? "").toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conflictsByCourse, filter, overview, search]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
              {activeSemester?.name ?? "Autumn 2026"}
            </span>
            {isDemoActive && <DemoDataBadge compact />}
          </div>
          <h1 className="mt-1 font-display text-2xl font-semibold text-text-primary lg:text-[28px]">
            My Courses
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Manage your major, minor, and elective courses, teaching groups, and verified policies.
          </p>
        </div>

        <button type="button" onClick={() => setShowAddModal(true)} className="btn-primary">
          <Plus className="h-4 w-4" />
          Add Course
        </button>
      </div>

      {/* Search + Filter Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by code or title…"
            className="input-field pl-10"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All Courses"],
              ["major", "Major: SuFoBe"],
              ["minor", "Minor: Data Science"],
              ["conflicts", "Has Conflicts"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                filter === key
                  ? "bg-sidebar text-white"
                  : "border border-border-default bg-surface text-text-secondary hover:bg-subtle"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Course Cards Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bento-card p-10 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-text-secondary" />
          <p className="mt-3 font-semibold text-text-primary">No matching courses found</p>
          <p className="mt-1 text-xs text-text-secondary">
            Try clearing your filter or add a new UEF course.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredCourses.map((course) => {
            const cConflicts = conflictsByCourse.get(course.id) ?? 0;
            const cGroups = groupsByCourse.get(course.id) ?? [];
            const cSessions = sessionCountByCourse.get(course.id) ?? 0;

            return (
              <article
                key={course.id}
                className="bento-card flex flex-col justify-between p-5 transition hover:border-major-accent/35"
              >
                <div>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-metric rounded-tag bg-subtle px-2 py-0.5 text-xs font-bold text-text-primary">
                        {course.code}
                      </span>
                      <RoleBadge role={course.role} programmeName={course.programmeName} />
                    </div>
                    <span className="font-metric text-sm font-bold text-text-primary">
                      {course.ects} ECTS
                    </span>
                  </div>

                  <h2 className="mt-3 text-base font-bold text-text-primary">{course.title}</h2>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <ProvenanceBadge sourceType={course.sourceType} />
                    {course.periodTags.map((p) => (
                      <span
                        key={p}
                        className="font-metric rounded-tag border border-border-default bg-canvas px-2 py-0.5 text-[11px] font-semibold text-text-secondary"
                      >
                        {p}
                      </span>
                    ))}
                    <span className="rounded-tag border border-border-default bg-canvas px-2 py-0.5 text-[11px] font-medium capitalize text-text-secondary">
                      {course.campus}
                    </span>
                  </div>

                  {/* Conflict / Incomplete Warnings */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {cConflicts > 0 && (
                      <Link href="/conflicts">
                        <SeverityBadge
                          severity="HIGH"
                          labelOverride={`${cConflicts} active ${cConflicts === 1 ? "conflict" : "conflicts"}`}
                        />
                      </Link>
                    )}
                    {cSessions === 0 && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-warning/30 bg-warning-bg px-2.5 py-0.5 text-xs font-semibold text-warning">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Incomplete timetable (0 sessions)
                      </span>
                    )}
                  </div>

                  {/* Policy Provenance Strip */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-[12px] border border-border-default bg-subtle/45 p-2.5 text-[11px]">
                    <PolicyCell
                      label="Attendance"
                      value={course.attendancePolicy}
                      verified={course.attendancePolicy !== "unknown"}
                    />
                    <PolicyCell
                      label="Recordings"
                      value={course.recordingsAvailable}
                      verified={course.recordingsAvailable !== "unknown"}
                    />
                    <PolicyCell
                      label="Remote"
                      value={course.remoteAvailable}
                      verified={course.remoteAvailable !== "unknown"}
                    />
                  </div>

                  {/* Teaching Groups */}
                  {cGroups.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {cGroups.map((g) => (
                        <span
                          key={g.id}
                          className="rounded-tag bg-subtle px-2 py-0.5 text-[11px] font-medium text-text-secondary"
                        >
                          {g.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border-default pt-3">
                  <span className="font-metric text-xs text-text-secondary">
                    {cSessions} scheduled {cSessions === 1 ? "session" : "sessions"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingCourse(course)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-major-accent hover:underline"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit Policy &amp; Details
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Slide-over Course & Policy Editor */}
      {editingCourse && (
        <CourseEditorDrawer
          course={editingCourse}
          onClose={() => setEditingCourse(null)}
          onSaved={async () => {
            setEditingCourse(null);
            await refreshAll();
            pushToast("success", "Course details and policy provenance updated.");
          }}
          onDeleted={async () => {
            setEditingCourse(null);
            await refreshAll();
            pushToast("info", "Course removed from semester.");
          }}
        />
      )}

      {/* Add Course Modal */}
      {showAddModal && activeSemester && (
        <AddCourseModal
          semesterId={activeSemester.id}
          onClose={() => setShowAddModal(false)}
          onCreated={async () => {
            setShowAddModal(false);
            await refreshAll();
            pushToast("success", "Course added and evaluated for schedule conflicts.");
          }}
        />
      )}
    </div>
  );
}

function PolicyCell({
  label,
  value,
  verified,
}: {
  label: string;
  value: string;
  verified: boolean;
}) {
  return (
    <div>
      <div className="text-[10px] font-medium uppercase tracking-wide text-text-secondary">
        {label}
      </div>
      <div className="mt-0.5 flex items-center gap-1 font-semibold capitalize text-text-primary">
        {verified ? (
          <CheckCircle2 className="h-3 w-3 shrink-0 text-resolved" />
        ) : (
          <HelpCircle className="h-3 w-3 shrink-0 text-warning" />
        )}
        <span>{value === "unknown" ? "Unverified" : value}</span>
      </div>
    </div>
  );
}

function CourseEditorDrawer({
  course,
  onClose,
  onSaved,
  onDeleted,
}: {
  course: Course;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [title, setTitle] = useState(course.title);
  const [ects, setEcts] = useState(String(course.ects));
  const [role, setRole] = useState<CourseRole>(course.role);
  const [campus, setCampus] = useState<Campus>(course.campus);
  const [attendancePolicy, setAttendancePolicy] = useState<AttendancePolicy>(
    course.attendancePolicy,
  );
  const [recordingsAvailable, setRecordingsAvailable] = useState<AvailabilityFlag>(
    course.recordingsAvailable,
  );
  const [remoteAvailable, setRemoteAvailable] = useState<AvailabilityFlag>(course.remoteAvailable);
  const [coordinatorEmail, setCoordinatorEmail] = useState(course.coordinatorEmail ?? "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.updateCourse(course.id, {
        title: title.trim(),
        ects: Number(ects) || course.ects,
        role,
        campus,
        coordinatorEmail: coordinatorEmail.trim() || null,
        attendancePolicy,
        attendancePolicySource: attendancePolicy === "unknown" ? "unverified_assumption" : "manual",
        recordingsAvailable,
        recordingsSource: recordingsAvailable === "unknown" ? "unverified_assumption" : "manual",
        remoteAvailable,
        remoteSource: remoteAvailable === "unknown" ? "unverified_assumption" : "manual",
      });
      await onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save course");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await api.deleteCourse(course.id);
      await onDeleted();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to delete course");
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-surface p-6 shadow-2xl">
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-metric text-xs font-bold text-text-secondary">
                {course.code}
              </span>
              <h2 className="font-display text-xl font-semibold text-text-primary">
                Edit Course &amp; Verified Policies
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-[12px] border border-critical/30 bg-critical-bg p-3 text-xs font-medium text-critical">
              {error}
            </div>
          )}

          <form id="edit-course-form" onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">Course Title</label>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">ECTS</label>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  value={ects}
                  onChange={(e) => setEcts(e.target.value)}
                  className="input-field font-metric"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as CourseRole)}
                  className="input-field"
                >
                  <option value="major">Major</option>
                  <option value="minor">Minor</option>
                  <option value="elective">Elective</option>
                  <option value="general">General</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Campus</label>
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value as Campus)}
                  className="input-field"
                >
                  <option value="joensuu">Joensuu</option>
                  <option value="kuopio">Kuopio</option>
                  <option value="online">Online</option>
                  <option value="hybrid">Hybrid</option>
                </select>
              </div>
            </div>

            <div className="rounded-[14px] border border-border-default bg-subtle/50 p-4">
              <div className="text-xs font-bold text-text-primary">
                Verified Course Policies (used by Conflict Engine)
              </div>
              <p className="mt-1 text-[11px] text-text-secondary">
                Leave as Unknown if not explicitly stated in Peppi or Moodle. The engine never
                assumes recordings or flexible attendance.
              </p>

              <div className="mt-3 space-y-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Attendance Policy</label>
                  <select
                    value={attendancePolicy}
                    onChange={(e) => setAttendancePolicy(e.target.value as AttendancePolicy)}
                    className="input-field"
                  >
                    <option value="unknown">Unknown / Unverified</option>
                    <option value="compulsory">Compulsory (Verified)</option>
                    <option value="flexible">Flexible / Optional (Verified)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Recordings</label>
                    <select
                      value={recordingsAvailable}
                      onChange={(e) => setRecordingsAvailable(e.target.value as AvailabilityFlag)}
                      className="input-field"
                    >
                      <option value="unknown">Unknown</option>
                      <option value="yes">Yes (Verified)</option>
                      <option value="no">No (Verified)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Remote / Zoom</label>
                    <select
                      value={remoteAvailable}
                      onChange={(e) => setRemoteAvailable(e.target.value as AvailabilityFlag)}
                      className="input-field"
                    >
                      <option value="unknown">Unknown</option>
                      <option value="yes">Yes (Verified)</option>
                      <option value="no">No (Verified)</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold">
                Coordinator Email (optional)
              </label>
              <input
                type="email"
                value={coordinatorEmail}
                onChange={(e) => setCoordinatorEmail(e.target.value)}
                placeholder="coordinator@uef.fi"
                className="input-field"
              />
            </div>
          </form>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3 border-t border-border-default pt-4">
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleDelete()}
            className="inline-flex items-center gap-1.5 rounded-[12px] border border-critical/30 bg-critical-bg px-3 py-2 text-xs font-semibold text-critical hover:opacity-90 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            {deleting ? "Removing…" : "Delete"}
          </button>

          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              form="edit-course-form"
              disabled={saving}
              className="btn-primary"
            >
              {saving ? "Saving…" : "Save Changes"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function AddCourseModal({
  semesterId,
  onClose,
  onCreated,
}: {
  semesterId: string;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [ects, setEcts] = useState("5");
  const [role, setRole] = useState<CourseRole>("minor");
  const [campus, setCampus] = useState<Campus>("joensuu");
  const [period, setPeriod] = useState<UefPeriodId>("P1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim() || !title.trim()) {
      setError("Course code and title are required.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await api.createCourse(semesterId, {
        code: code.trim(),
        title: title.trim(),
        ects: Number(ects) || 5,
        role,
        programmeName: role === "major" ? "Sustainable Forest Bioeconomy" : role === "minor" ? "Data Science" : null,
        campus,
        periodTags: [period],
      });
      await onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create course.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]">
      <div className="bento-card-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-text-primary">Add UEF Course</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-text-secondary hover:bg-subtle"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-3 rounded-[12px] border border-critical/30 bg-critical-bg p-3 text-xs font-medium text-critical">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Course Code</label>
              <input
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="3621520"
                className="input-field font-metric"
              />
            </div>
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-semibold">Course Title</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Statistical Learning Methods"
                className="input-field"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-semibold">ECTS</label>
              <input
                type="number"
                step="0.5"
                min="0"
                value={ects}
                onChange={(e) => setEcts(e.target.value)}
                className="input-field font-metric"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Role</label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as CourseRole)}
                className="input-field"
              >
                <option value="major">Major</option>
                <option value="minor">Minor</option>
                <option value="elective">Elective</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Period</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as UefPeriodId)}
                className="input-field"
              >
                <option value="P1">P1</option>
                <option value="P2">P2</option>
                <option value="P3">P3</option>
                <option value="P4">P4</option>
                <option value="FULL_SEMESTER">Full Sem</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Campus</label>
              <select
                value={campus}
                onChange={(e) => setCampus(e.target.value as Campus)}
                className="input-field"
              >
                <option value="joensuu">Joensuu</option>
                <option value="kuopio">Kuopio</option>
                <option value="online">Online</option>
                <option value="hybrid">Hybrid</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? "Adding…" : "Add Course"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
