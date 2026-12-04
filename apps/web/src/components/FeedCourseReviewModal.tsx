"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Calendar, CheckSquare, Search, Square, X } from "lucide-react";
import type { FeedPreviewCourse } from "@/lib/api";
import { useAccessibleDialog } from "@/lib/useAccessibleDialog";

const LARGE_FEED_THRESHOLD = 8;

export interface FeedCourseReviewModalProps {
  open: boolean;
  feedLabel: string;
  courses: FeedPreviewCourse[];
  totalSessionsCount: number;
  warnings?: string[];
  submitting?: boolean;
  onCancel: () => void;
  onConfirm: (selectedCourseCodes: string[]) => void;
}

export function FeedCourseReviewModal({
  open,
  feedLabel,
  courses,
  totalSessionsCount,
  warnings = [],
  submitting = false,
  onCancel,
  onConfirm,
}: FeedCourseReviewModalProps) {
  const dialogRef = useAccessibleDialog(open, onCancel);
  const [query, setQuery] = useState("");
  const [selectedCodes, setSelectedCodes] = useState<Set<string>>(new Set());

  const isLargeFeed = courses.length > LARGE_FEED_THRESHOLD;

  // Initialize selection whenever the modal opens with a new course list:
  // - Small personal basket (<= 8 courses): pre-select all so user can uncheck extras
  // - Large programme feed (> 8 courses, e.g. 300 ECTS): start empty so user picks only their courses
  useEffect(() => {
    if (!open) return;
    setQuery("");
    if (courses.length > LARGE_FEED_THRESHOLD) {
      setSelectedCodes(new Set());
    } else {
      setSelectedCodes(new Set(courses.map((c) => c.code)));
    }
  }, [open, courses]);

  const filteredCourses = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.campus.toLowerCase().includes(q),
    );
  }, [courses, query]);

  const selectedStats = useMemo(() => {
    let sessions = 0;
    let ects = 0;
    for (const c of courses) {
      if (selectedCodes.has(c.code)) {
        sessions += c.sessionsCount;
        ects += c.estimatedEcts;
      }
    }
    return {
      count: selectedCodes.size,
      sessions,
      ects,
    };
  }, [courses, selectedCodes]);

  const totalEstimatedEcts = useMemo(
    () => courses.reduce((sum, c) => sum + c.estimatedEcts, 0),
    [courses],
  );

  if (!open) return null;

  function toggleCourse(code: string) {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  }

  function selectVisible() {
    setSelectedCodes((prev) => {
      const next = new Set(prev);
      for (const c of filteredCourses) next.add(c.code);
      return next;
    });
  }

  function clearAll() {
    setSelectedCodes(new Set());
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feed-course-review-title"
        className="bento-card-xl flex max-h-[90dvh] w-full max-w-2xl flex-col bg-surface shadow-floating-nav focus:outline-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border-default p-5 sm:p-6">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-major-accent/25 bg-major-bg px-2.5 py-0.5 text-[11px] font-bold text-major-accent">
              <Calendar aria-hidden="true" className="h-3 w-3" />
              Feed Review · {courses.length} courses · {totalSessionsCount} sessions
            </div>
            <h2
              id="feed-course-review-title"
              className="mt-2 font-display text-xl font-semibold text-text-primary"
            >
              Choose Courses to Import
            </h2>
            <p className="mt-0.5 text-xs text-text-secondary">
              Reviewing <span className="font-semibold text-text-primary">{feedLabel}</span>. Only
              selected courses will be added to your timetable and kept in sync.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close course review"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-text-secondary transition hover:bg-subtle hover:text-text-primary"
          >
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-3.5 overflow-y-auto p-5 sm:p-6">
          {isLargeFeed && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-[14px] border border-warning/35 bg-warning-bg p-3.5 text-xs text-warning"
            >
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <span className="font-bold">
                  Large timetable detected ({courses.length} courses · ~{totalEstimatedEcts} ECTS).
                </span>{" "}
                Nothing is selected yet so your calendar stays clean. Search and tick only the
                courses you are taking this semester.
              </div>
            </div>
          )}

          {warnings.length > 0 && (
            <div className="rounded-[12px] border border-border-default bg-subtle/50 px-3.5 py-2.5 text-[11px] text-text-secondary">
              {warnings[0]}
            </div>
          )}

          {/* Search & Bulk Actions */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-secondary"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Filter courses found in feed"
                placeholder="Search by course code, title, or campus…"
                className="input-field pl-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectVisible}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <CheckSquare aria-hidden="true" className="h-3.5 w-3.5" />
                Select {query.trim() ? "Filtered" : "All"}
              </button>
              <button
                type="button"
                onClick={clearAll}
                className="btn-secondary px-3 py-1.5 text-xs"
              >
                <Square aria-hidden="true" className="h-3.5 w-3.5" />
                Clear
              </button>
            </div>
          </div>

          {/* Course Checklist */}
          <div className="divide-y divide-border-default overflow-hidden rounded-[14px] border border-border-default bg-canvas/50">
            {filteredCourses.length === 0 ? (
              <div className="p-6 text-center text-xs text-text-secondary">
                No courses match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filteredCourses.map((course) => {
                const checked = selectedCodes.has(course.code);
                const inputId = `feed-course-${course.code}`;
                return (
                  <label
                    key={course.code}
                    htmlFor={inputId}
                    className={`flex cursor-pointer items-start justify-between gap-3 px-4 py-3 transition ${
                      checked ? "bg-major-bg/65" : "hover:bg-subtle/60"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-3">
                      <input
                        id={inputId}
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCourse(course.code)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#1E3F31]"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-metric rounded-tag bg-subtle px-1.5 py-0.5 text-[11px] font-bold text-text-primary">
                            {course.code}
                          </span>
                          <span className="truncate text-xs font-semibold text-text-primary">
                            {course.title}
                          </span>
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-text-secondary">
                          <span className="capitalize">{course.campus}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-metric">
                            {course.sessionsCount}{" "}
                            {course.sessionsCount === 1 ? "session" : "sessions"}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-metric">~{course.estimatedEcts} ECTS</span>
                        </div>
                      </div>
                    </div>
                  </label>
                );
              })
            )}
          </div>
        </div>

        {/* Sticky Footer */}
        <div className="flex flex-col justify-between gap-3 border-t border-border-default bg-surface p-5 sm:flex-row sm:items-center sm:p-6">
          <div className="text-xs text-text-secondary" aria-live="polite">
            <span className="font-metric font-bold text-text-primary">
              {selectedStats.count} / {courses.length}
            </span>{" "}
            courses selected ·{" "}
            <span className="font-metric font-semibold text-text-primary">
              {selectedStats.sessions}
            </span>{" "}
            sessions ·{" "}
            <span className="font-metric font-semibold text-major-accent">
              ~{selectedStats.ects} ECTS
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={submitting || selectedStats.count === 0}
              onClick={() => onConfirm(Array.from(selectedCodes))}
              className="btn-primary text-xs"
            >
              {submitting
                ? "Importing…"
                : `Import ${selectedStats.count} ${selectedStats.count === 1 ? "Course" : "Courses"}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
