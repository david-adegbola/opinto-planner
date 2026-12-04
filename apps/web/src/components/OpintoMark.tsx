import React from "react";

/**
 * Opinto Planner geometric timetable/bento brand mark (university-agnostic).
 * Matches the app favicon (`src/app/icon.svg`).
 */
export function OpintoMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
    >
      <rect x="3" y="4" width="18" height="17" rx="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M8 2.75V5.5M16 2.75V5.5M3 9.25H21"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect x="6.5" y="12" width="5" height="3.25" rx="1.2" fill="currentColor" />
      <rect x="13" y="12" width="4.5" height="6" rx="1.2" fill="currentColor" fillOpacity="0.45" />
      <rect
        x="6.5"
        y="16.5"
        width="5"
        height="1.5"
        rx="0.75"
        fill="currentColor"
        fillOpacity="0.65"
      />
    </svg>
  );
}
