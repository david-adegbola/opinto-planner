"use client";

import React from "react";
import { AlertTriangle, ArrowRight, CheckCircle2 } from "lucide-react";
import { Stage, Window, Bar, Roll, type Act, type Rect } from "@/components/stageshow/kit";
import "./opinto-hero.css";

const COLS = 4;
const ROW_H = 44;
const SPAN = 2;

type Cell = { col: number; row: number };

const MAJOR_CELL: Cell = { col: 1, row: 1 }; // Tue 10:00–12:00 (Major: Forest Bioeconomy)
const CLASH_CELL: Cell = { col: 1, row: 2 }; // Tue 11:00–13:00 (Minor: Python DS · G1 — clashes!)
const RESOLVED_CELL: Cell = { col: 2, row: 1 }; // Wed 10:00–12:00 (Minor: Python DS · G2 — open!)

type SceneState = {
  popoverOpen: boolean;
  pressingApply: boolean;
  resolved: boolean;
  showToast: boolean;
};

const DAYS = ["Mon 14", "Tue 15", "Wed 16", "Thu 17"];
const HOURS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];

// Quiet filler blocks representing the rest of the student's week
const FILLERS: ReadonlyArray<[number, number, number, number]> = [
  [0, 1, 2, 74],
  [0, 4, 1, 56],
  [2, 4, 2, 68],
  [3, 0, 2, 78],
  [3, 3, 2, 64],
];

function formatRange(row: number): string {
  const start = 9 + row;
  const end = start + SPAN;
  return `${String(start).padStart(2, "0")}:00–${String(end).padStart(2, "0")}:00`;
}

function getColW(compact: boolean): number {
  return compact ? 142 : 168;
}

function cellRect(c: Cell, colW: number, xInset = 0): Rect {
  return {
    x: c.col * colW + 5 + xInset,
    y: c.row * ROW_H + 3,
    width: colW - 10 - xInset,
    height: SPAN * ROW_H - 6,
  };
}

function shift(c: Cell, colOffset: number): Cell {
  return { ...c, col: c.col - colOffset };
}

const script = async (a: Act<SceneState>) => {
  // Beat 1: Pause so the viewer sees the Major + Minor clash on Tuesday
  await a.wait(1000);

  // Beat 2: Cursor moves to the clashing Minor course and clicks to open the Clash Solver popover
  a.mark("inspect");
  await a.move("clash-card");
  await a.click();
  await a.set({ popoverOpen: true });
  await a.wait(1100);

  // Beat 3: Cursor moves to "Apply Group 2 swap" and clicks it
  a.mark("swap");
  await a.move("apply-btn");
  await a.set({ pressingApply: true });
  await a.click();
  await a.set({ pressingApply: false, popoverOpen: false, resolved: true });
  await a.wait(280);
  await a.set({ showToast: true });

  // Beat 4: Cursor moves aside and holds on the clean, resolved timetable
  await a.move("aside");
  await a.wait(2600);
  await a.set({ showToast: false });
  await a.wait(350);

  // Beat 5: Caused reset via Cmd+Z so the loop restarts cleanly
  a.mark("undo");
  await a.key("cmd+z");
  await a.set({ resolved: false, popoverOpen: false, showToast: false });
  await a.wait(800);
  await a.move("rest");
  await a.wait(500);
};

export function OpintoHeroDemo() {
  return (
    <div className="mx-auto mt-10 w-full max-w-[760px]">
      <Stage<SceneState>
        width={760}
        height={396}
        initial={{ popoverOpen: false, pressingApply: false, resolved: false, showToast: false }}
        poster={{ popoverOpen: false, pressingApply: false, resolved: true, showToast: false }}
        script={script}
        cursor={{ at: "rest" }}
        compact={{ below: 640, width: 358, height: 368 }}
        keys="bottom-right"
        className="opinto-ss"
      >
        {(s, _rect, layout) => {
          const compact = layout === "compact";
          const colOffset = compact ? 1 : 0;
          const visibleCols = compact ? 2 : COLS;
          const colW = getColW(compact);

          const isConflicting = !s.resolved;
          const minorCell = s.resolved ? RESOLVED_CELL : CLASH_CELL;

          const majorRect = cellRect(shift(MAJOR_CELL, colOffset), colW);
          const minorRect = cellRect(shift(minorCell, colOffset), colW, isConflicting ? 10 : 0);
          const ghostRect = cellRect(shift(RESOLVED_CELL, colOffset), colW);

          return (
            <Window
              className="opinto-ss__window"
              data-layout={layout}
              title={compact ? "Autumn 2026" : "Opinto Planner · Autumn 2026"}
              toolbar={
                <span className="opinto-ss__tools">
                  {!compact && (
                    <span className="opinto-ss__legend" aria-hidden="true">
                      <span className="opinto-ss__dot" data-kind="major">
                        Major
                      </span>
                      <span className="opinto-ss__dot" data-kind="minor">
                        Minor
                      </span>
                    </span>
                  )}
                  <span className="opinto-ss__status" data-resolved={s.resolved}>
                    <span className="opinto-ss__icon-swap" aria-hidden="true">
                      <span className="opinto-ss__icon-layer" data-visible={!s.resolved}>
                        <AlertTriangle className="h-3 w-3" strokeWidth={2} />
                      </span>
                      <span className="opinto-ss__icon-layer" data-visible={s.resolved}>
                        <CheckCircle2 className="h-3 w-3" strokeWidth={2} />
                      </span>
                    </span>
                    <Roll variant="fade">
                      {s.resolved ? "0 Clashes · 30 ECTS" : "1 Clash · 30 ECTS"}
                    </Roll>
                  </span>
                </span>
              }
            >
              <div className="opinto-ss__head">
                {DAYS.slice(colOffset, colOffset + visibleCols).map((day, idx) => (
                  <span key={day} data-active={idx + colOffset === 2 || undefined}>
                    {day}
                  </span>
                ))}
              </div>

              <div className="opinto-ss__body">
                <div className="opinto-ss__hours">
                  {HOURS.map((h) => (
                    <span key={h}>{h}</span>
                  ))}
                </div>

                <div className="opinto-ss__grid" data-target="grid">
                  {FILLERS.filter(([c]) => c >= colOffset && c < colOffset + visibleCols).map(
                    ([c, r, span, barW], idx) => (
                      <span
                        key={idx}
                        className="opinto-ss__filler"
                        style={{
                          left: (c - colOffset) * colW + 5,
                          top: r * ROW_H + 3,
                          width: colW - 10,
                          height: span * ROW_H - 6,
                        }}
                      >
                        <Bar w={barW} h={5} tone={3} />
                      </span>
                    ),
                  )}

                  {/* Preview of open Group 2 slot when popover opens */}
                  <div
                    className="opinto-ss__ghost"
                    data-show={s.popoverOpen && !s.resolved}
                    style={{
                      transform: `translate(${ghostRect.x}px, ${ghostRect.y}px)`,
                      width: ghostRect.width,
                      height: ghostRect.height,
                    }}
                  >
                    <span className="opinto-ss__ghost-label">10:00–12:00 · Open</span>
                    <span className="opinto-ss__ghost-sub">Group 2 slot</span>
                  </div>

                  {/* Major Course (Fixed Compulsory) */}
                  <div
                    className="opinto-ss__event"
                    data-kind="major"
                    data-conflict={isConflicting || undefined}
                    style={{
                      translate: `${majorRect.x}px ${majorRect.y}px`,
                      width: majorRect.width,
                      height: majorRect.height,
                    }}
                  >
                    <div className="opinto-ss__event-top">
                      <span className="opinto-ss__event-time">{formatRange(MAJOR_CELL.row)}</span>
                      <span className="opinto-ss__tag" data-kind="major">
                        Major
                      </span>
                    </div>
                    <span className="opinto-ss__event-title">Forest Bioeconomy</span>
                    <span className="opinto-ss__event-room">Borealis BOR100</span>
                  </div>

                  {/* Minor Course (Swaps from Tue G1 clash -> Wed G2 open slot) */}
                  <div
                    className="opinto-ss__event"
                    data-kind="minor"
                    data-conflict={isConflicting || undefined}
                    data-target="clash-card"
                    data-cursor="pointer"
                    style={{
                      translate: `${minorRect.x}px ${minorRect.y}px`,
                      width: minorRect.width,
                      height: minorRect.height,
                    }}
                  >
                    <div className="opinto-ss__event-top">
                      <span className="opinto-ss__event-time">
                        <Roll variant="fade">{formatRange(minorCell.row)}</Roll>
                      </span>
                      <span className="opinto-ss__tag" data-kind="minor">
                        Minor
                      </span>
                    </div>
                    <span className="opinto-ss__event-title">
                      <Roll variant="fade">{s.resolved ? "Python DS · G2" : "Python DS · G1"}</Roll>
                    </span>
                    <span className="opinto-ss__event-room">Metria M101</span>
                  </div>

                  {/* Clash Solver Popover */}
                  <div
                    className="opinto-ss__popover"
                    data-open={s.popoverOpen}
                    style={{
                      left: compact ? 22 : 344,
                      top: compact ? 128 : 112,
                    }}
                  >
                    <div className="opinto-ss__pop-head">
                      <AlertTriangle aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={2} />
                      <span>Minor clashes with Major</span>
                    </div>
                    <p className="opinto-ss__pop-desc">
                      <strong>Python DS · G1</strong> overlaps <strong>Forest Bioeconomy</strong> by
                      60 min on Tue.
                    </p>
                    <div className="opinto-ss__pop-fix">
                      <div className="opinto-ss__pop-fix-title">Switch minor to Group 2</div>
                      <div className="opinto-ss__pop-fix-meta">Wed 10:00–12:00 · Clears clash</div>
                    </div>
                    <div
                      className="opinto-ss__pop-btn"
                      data-target="apply-btn"
                      data-cursor="pointer"
                      data-pressed={s.pressingApply}
                    >
                      <span>Apply Group 2 swap</span>
                      <ArrowRight aria-hidden="true" className="h-3 w-3" strokeWidth={2} />
                    </div>
                  </div>
                </div>
              </div>

              {/* Confirmation Toast */}
              <div className="opinto-ss__toast" data-show={s.showToast}>
                <CheckCircle2
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-[#CBE0D2]"
                  strokeWidth={2}
                />
                <span>Swapped to Group 2 — clash cleared</span>
              </div>

              <span
                data-target="rest"
                style={{
                  position: "absolute",
                  left: compact ? 268 : 610,
                  top: compact ? 292 : 300,
                }}
              />
              <span
                data-target="aside"
                style={{
                  position: "absolute",
                  left: compact ? 268 : 600,
                  top: compact ? 250 : 240,
                }}
              />
            </Window>
          );
        }}
      </Stage>
    </div>
  );
}
