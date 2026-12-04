"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  FINNISH_INSTITUTIONS,
  getInstitutionById,
  normalizeFinnishLocationKey,
  type AttendancePolicy,
  type AvailabilityFlag,
  type Campus,
  type Course,
  type CourseRole,
  type AcademicPeriodId,
} from "@uef-planner/domain";
import {
  AlertTriangle,
  BookOpen,
  Building2,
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
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";

type CourseFilter = "all" | "major" | "minor" | "conflicts";

export default function CoursesPage() {
  return (
    <AuthGate>
      <CoursesContent />
    </AuthGate>
  );
}

function CoursesContent() {
  const { user, activeSemester, overview, isDemoActive, refreshAll, pushToast } = usePlanner();
  const homeInstitutionId = activeSemester?.institutionId ?? user?.homeInstitutionId ?? "uef";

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
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search courses by code or title"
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
            Try clearing your filter or add a new course.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredCourses.map((course) => {
            const cConflicts = conflictsByCourse.get(course.id) ?? 0;
            const cGroups = groupsByCourse.get(course.id) ?? [];
            const cSessions = sessionCountByCourse.get(course.id) ?? 0;
            const hostInstitution = course.institutionId
              ? getInstitutionById(course.institutionId)
              : undefined;
            const isCrossStudy = Boolean(
              hostInstitution && hostInstitution.id !== homeInstitutionId,
            );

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
                    {isCrossStudy && hostInstitution && (
                      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-minor-accent/30 bg-minor-bg px-2.5 py-0.5 text-[11px] font-semibold text-minor-accent">
                        <Building2 className="h-3 w-3 shrink-0" />
                        Cross-Study · {hostInstitution.shortName}
                      </span>
                    )}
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
          homeInstitutionId={homeInstitutionId}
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
          homeInstitutionId={homeInstitutionId}
          defaultCampus={user?.homeCampus ?? "joensuu"}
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

function buildCampusOptionsForInstitution(institutionId: string, currentCampus?: string) {
  const inst = getInstitutionById(institutionId);
  const seen = new Set<string>();
  const options: Array<{ value: string; label: string }> = [];

  for (const label of inst?.campuses ?? ["Joensuu", "Kuopio"]) {
    const value = normalizeFinnishLocationKey(label) || label.toLowerCase();
    if (!seen.has(value)) {
      seen.add(value);
      options.push({ value, label });
    }
  }
  for (const extra of [
    { value: "online", label: "Online" },
    { value: "hybrid", label: "Hybrid" },
  ]) {
    if (!seen.has(extra.value)) {
      seen.add(extra.value);
      options.push(extra);
    }
  }
  if (currentCampus && !seen.has(currentCampus)) {
    options.unshift({
      value: currentCampus,
      label: currentCampus.charAt(0).toUpperCase() + currentCampus.slice(1),
    });
  }
  return options;
}

const UNIVERSITIES = FINNISH_INSTITUTIONS.filter((i) => i.sector === "university");
const UAS_INSTITUTIONS = FINNISH_INSTITUTIONS.filter((i) => i.sector === "uas");

function CourseEditorDrawer({
  course,
  homeInstitutionId,
  onClose,
  onSaved,
  onDeleted,
}: {
  course: Course;
  homeInstitutionId: string;
  onClose: () => void;
  onSaved: () => Promise<void>;
  onDeleted: () => Promise<void>;
}) {
  const [title, setTitle] = useState(course.title);
  const [ects, setEcts] = useState(String(course.ects));
  const [role, setRole] = useState<CourseRole>(course.role);
  const [institutionId, setInstitutionId] = useState<string>(course.institutionId ?? "");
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
  const drawerRef = useAccessibleDialog(true, onClose);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.updateCourse(course.id, {
        title: title.trim(),
        ects: Number(ects) || course.ects,
        role,
        institutionId: institutionId || null,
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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={drawerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-course-drawer-title"
        className="flex h-full w-full max-w-md flex-col justify-between overflow-y-auto bg-surface p-6 shadow-2xl focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="font-metric text-xs font-bold text-text-secondary">
                {course.code}
              </span>
              <h2
                id="edit-course-drawer-title"
                className="font-display text-xl font-semibold text-text-primary"
              >
                Edit Course &amp; Verified Policies
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close drawer"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
            >
              <X aria-hidden="true" className="h-5 w-5" />
            </button>
          </div>

          {error && (
            <div
              role="alert"
              className="mt-4 rounded-[12px] border border-critical/30 bg-critical-bg p-3 text-xs font-medium text-critical"
            >
              {error}
            </div>
          )}

          <form id="edit-course-form" onSubmit={handleSave} className="mt-5 space-y-4">
            <div>
              <label htmlFor="edit-course-title" className="mb-1 block text-xs font-semibold">
                Course Title
              </label>
              <input
                id="edit-course-title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="input-field"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="edit-course-ects" className="mb-1 block text-xs font-semibold">
                  ECTS
                </label>
                <input
                  id="edit-course-ects"
                  type="number"
                  step="0.5"
                  min="0"
                  value={ects}
                  onChange={(e) => setEcts(e.target.value)}
                  className="input-field font-metric"
                />
              </div>
              <div>
                <label htmlFor="edit-course-role" className="mb-1 block text-xs font-semibold">
                  Role
                </label>
                <select
                  id="edit-course-role"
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
                <label htmlFor="edit-course-campus" className="mb-1 block text-xs font-semibold">
                  Campus
                </label>
                <select
                  id="edit-course-campus"
                  value={campus}
                  onChange={(e) => setCampus(e.target.value as Campus)}
                  className="input-field"
                >
                  {buildCampusOptionsForInstitution(institutionId || homeInstitutionId, campus).map(
                    (opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="edit-course-host-institution"
                className="mb-1 block text-xs font-semibold"
              >
                Host Institution (RIPA / Cross-Study)
              </label>
              <select
                id="edit-course-host-institution"
                value={institutionId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setInstitutionId(nextId);
                  if (nextId) {
                    const inst = getInstitutionById(nextId);
                    if (inst?.campuses[0]) {
                      setCampus(normalizeFinnishLocationKey(inst.campuses[0]) || inst.campuses[0].toLowerCase());
                    }
                  }
                }}
                className="input-field"
              >
                <option value="">
                  Home Institution ({getInstitutionById(homeInstitutionId)?.shortName ?? "Default"})
                </option>
                <optgroup label="Finnish Universities (13)">
                  {UNIVERSITIES.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.nameEn} ({inst.shortName})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Universities of Applied Sciences / AMK (22)">
                  {UAS_INSTITUTIONS.map((inst) => (
                    <option key={inst.id} value={inst.id}>
                      {inst.nameEn} ({inst.shortName})
                    </option>
                  ))}
                </optgroup>
              </select>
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
                  <label
                    htmlFor="edit-course-attendance"
                    className="mb-1 block text-xs font-semibold"
                  >
                    Attendance Policy
                  </label>
                  <select
                    id="edit-course-attendance"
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
                    <label
                      htmlFor="edit-course-recordings"
                      className="mb-1 block text-xs font-semibold"
                    >
                      Recordings
                    </label>
                    <select
                      id="edit-course-recordings"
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
                    <label
                      htmlFor="edit-course-remote"
                      className="mb-1 block text-xs font-semibold"
                    >
                      Remote / Zoom
                    </label>
                    <select
                      id="edit-course-remote"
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
              <label
                htmlFor="edit-course-coordinator"
                className="mb-1 block text-xs font-semibold"
              >
                Coordinator Email (optional)
              </label>
              <input
                id="edit-course-coordinator"
                type="email"
                value={coordinatorEmail}
                onChange={(e) => setCoordinatorEmail(e.target.value)}
                placeholder="coordinator@university.fi"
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
  homeInstitutionId,
  defaultCampus,
  onClose,
  onCreated,
}: {
  semesterId: string;
  homeInstitutionId: string;
  defaultCampus: Campus;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [code, setCode] = useState("");
  const [title, setTitle] = useState("");
  const [ects, setEcts] = useState("5");
  const [role, setRole] = useState<CourseRole>("minor");
  const [institutionId, setInstitutionId] = useState<string>("");
  const [campus, setCampus] = useState<Campus>(defaultCampus);
  const [period, setPeriod] = useState<AcademicPeriodId>("P1");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const modalRef = useAccessibleDialog(true, onClose);

  const campusOptions = useMemo(
    () => buildCampusOptionsForInstitution(institutionId || homeInstitutionId, campus),
    [institutionId, homeInstitutionId, campus],
  );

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
        institutionId: institutionId || null,
        programmeName:
          role === "major"
            ? "Major"
            : role === "minor"
              ? "Minor"
              : null,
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-course-modal-title"
        className="bento-card-xl w-full max-w-lg p-6 focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h2
            id="add-course-modal-title"
            className="font-display text-xl font-semibold text-text-primary"
          >
            Add Course
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-text-secondary hover:bg-subtle"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 rounded-[12px] border border-critical/30 bg-critical-bg p-3 text-xs font-medium text-critical"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="add-course-code" className="mb-1 block text-xs font-semibold">
                Course Code
              </label>
              <input
                id="add-course-code"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="3621520"
                className="input-field font-metric"
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="add-course-title" className="mb-1 block text-xs font-semibold">
                Course Title
              </label>
              <input
                id="add-course-title"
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
              <label htmlFor="add-course-ects" className="mb-1 block text-xs font-semibold">
                ECTS
              </label>
              <input
                id="add-course-ects"
                type="number"
                step="0.5"
                min="0"
                value={ects}
                onChange={(e) => setEcts(e.target.value)}
                className="input-field font-metric"
              />
            </div>
            <div>
              <label htmlFor="add-course-role" className="mb-1 block text-xs font-semibold">
                Role
              </label>
              <select
                id="add-course-role"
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
              <label htmlFor="add-course-period" className="mb-1 block text-xs font-semibold">
                Period
              </label>
              <select
                id="add-course-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value as AcademicPeriodId)}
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
              <label htmlFor="add-course-campus" className="mb-1 block text-xs font-semibold">
                Campus
              </label>
              <select
                id="add-course-campus"
                value={campus}
                onChange={(e) => setCampus(e.target.value as Campus)}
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
              htmlFor="add-course-host-institution"
              className="mb-1 block text-xs font-semibold"
            >
              Host Institution (RIPA / Cross-Study, optional)
            </label>
            <select
              id="add-course-host-institution"
              value={institutionId}
              onChange={(e) => {
                const nextId = e.target.value;
                setInstitutionId(nextId);
                if (nextId) {
                  const inst = getInstitutionById(nextId);
                  if (inst?.campuses[0]) {
                    setCampus(normalizeFinnishLocationKey(inst.campuses[0]) || inst.campuses[0].toLowerCase());
                  }
                }
              }}
              className="input-field"
            >
              <option value="">
                Home Institution ({getInstitutionById(homeInstitutionId)?.shortName ?? "Default"})
              </option>
              <optgroup label="Finnish Universities (13)">
                {UNIVERSITIES.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.nameEn} ({inst.shortName})
                  </option>
                ))}
              </optgroup>
              <optgroup label="Universities of Applied Sciences / AMK (22)">
                {UAS_INSTITUTIONS.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.nameEn} ({inst.shortName})
                  </option>
                ))}
              </optgroup>
            </select>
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
