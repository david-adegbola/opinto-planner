"use client";

import React from "react";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  Stage,
  Window,
  Bar,
  Roll,
  cellOf,
  type Act,
  type Point,
  type Rect,
} from "@/components/stageshow/kit";
import "./opinto-hero.css";

const COLS = 5;
const ROWS = 7;
const ROW_H = 42;
const SPAN = 2;
const GRIP = { x: 0.72, y: 0.34 };

type Cell = { col: number; row: number };

const MAJOR_CELL: Cell = { col: 1, row: 2 }; // Tue 12:00–14:00 (Forest Bioeconomy Lab)
const START_CELL: Cell = { col: 1, row: 2 }; // Tue 12:00–14:00 (Python G1 — overlaps Major!)
const END_CELL: Cell = { col: 2, row: 1 }; // Wed 10:00–12:00 (Python G2 — resolved!)

type SceneState = {
  cell: Cell;
  lifted: boolean;
  at: Point | null;
  target: Cell | null;
  resolved: boolean;
};

const DAYS = ["Mon 14", "Tue 15", "Wed 16", "Thu 17", "Fri 18"];
const HOURS = ["09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00"];

// Quiet filler sessions around the focal conflict
const FILLERS: ReadonlyArray<[number, number, number, number]> = [
  [0, 1, 2, 62],
  [0, 4, 1, 48],
  [2, 4, 2, 56],
  [3, 0, 2, 66],
  [3, 3, 2, 54],
  [4, 1, 2, 52],
];

function formatRange(row: number): string {
  const start = 9 + row;
  const end = start + SPAN;
  return `${String(start).padStart(2, "0")}:00–${String(end).padStart(2, "0")}:00`;
}

function getColW(compact: boolean): number {
  return compact ? 114 : 134;
}

function cellRect(
  grid: { x: number; y: number },
  c: Cell,
  colW: number,
  xOffset = 0,
  widthDelta = 0,
): Rect {
  return {
    x: grid.x + c.col * colW + 4 + xOffset,
    y: grid.y + c.row * ROW_H + 3,
    width: colW - 8 - widthDelta,
    height: SPAN * ROW_H - 6,
  };
}

function shift(c: Cell, colOffset: number): Cell {
  return { ...c, col: c.col - colOffset };
}

async function dragSession(a: Act<SceneState>, from: Cell, to: Cell, colOffset: number) {
  const compact = a.layout === "compact";
  const colW = getColW(compact);
  const grid = a.rect("grid", { layout: true });

  // When overlapping Major in Tue 12:00, Python G1 sits offset to the right half
  const startOverlap = from.col === MAJOR_CELL.col && from.row === MAJOR_CELL.row;
  const card = cellRect(grid, shift(from, colOffset), colW, startOverlap ? 26 : 0, startOverlap ? 26 : 0);
  const grab = { x: card.x + card.width * GRIP.x, y: card.y + card.height * GRIP.y };

  await a.move(grab);
  await a.wait(160);

  const dest = cellRect(grid, shift(to, colOffset), colW);
  let prev: Cell = from;

  await a.drag(
    { x: dest.x + (grab.x - card.x), y: dest.y + (grab.y - card.y) },
    (p) => {
      const at = { x: p.x - (grab.x - card.x), y: p.y - (grab.y - card.y) };
      const col = cellOf(at.x + card.width / 2 - grid.x, colW, prev.col - colOffset) + colOffset;
      const row = cellOf(at.y + ROW_H / 2 - grid.y, ROW_H, prev.row);
      prev = {
        col: Math.max(colOffset, Math.min(COLS - 1, col)),
        row: Math.max(0, Math.min(ROWS - SPAN, row)),
      };
      a.put({
        lifted: true,
        at: { x: at.x - grid.x, y: at.y - grid.y },
        target: prev,
      });
    },
    { duration: 1250 },
  );

  const isResolved = prev.col !== MAJOR_CELL.col || prev.row !== MAJOR_CELL.row;
  await a.set({ lifted: false, at: null, target: null, cell: prev, resolved: isResolved });
}

const script = async (a: Act<SceneState>) => {
  await a.wait(900);
  a.mark("drag");
  const colOffset = a.layout === "compact" ? 1 : 0;
  await dragSession(a, START_CELL, END_CELL, colOffset);

  // Move pointer aside so the resolved Wednesday card and toolbar badge are clear
  await a.move("aside");
  await a.wait(2500);

  // Caused reset via Cmd+Z
  a.mark("undo");
  await a.key("cmd+z");
  await a.set({ cell: START_CELL, resolved: false });
  await a.wait(850);
  await a.move("rest");
  await a.wait(500);
};

export function OpintoHeroDemo() {
  return (
    <div className="mx-auto mt-10 w-full max-w-[760px]">
      <Stage<SceneState>
        width={760}
        height={380}
        initial={{ cell: START_CELL, lifted: false, at: null, target: null, resolved: false }}
        poster={{ cell: END_CELL, lifted: false, at: null, target: null, resolved: true }}
        script={script}
        cursor={{ at: "rest" }}
        compact={{ below: 640, width: 358, height: 360 }}
        keys="bottom-right"
        className="opinto-ss"
      >
        {(s, _rect, layout) => {
          const compact = layout === "compact";
          const colOffset = compact ? 1 : 0;
          const colW = getColW(compact);
          const origin = { x: 0, y: 0 };

          const isConflicting =
            !s.resolved && s.cell.col === MAJOR_CELL.col && s.cell.row === MAJOR_CELL.row && !s.lifted;

          const majorRect = cellRect(
            origin,
            shift(MAJOR_CELL, colOffset),
            colW,
            0,
            isConflicting ? 22 : 0,
          );
          const homeRect = cellRect(
            origin,
            shift(s.cell, colOffset),
            colW,
            isConflicting ? 26 : 0,
            isConflicting ? 26 : 0,
          );
          const cardRect = s.at ? { ...homeRect, x: s.at.x, y: s.at.y, width: colW - 8 } : homeRect;
          const shownCell = s.target ?? s.cell;
          const showSlot =
            Boolean(s.target) &&
            (s.target!.col !== s.cell.col || s.target!.row !== s.cell.row);
          const slotRect = cellRect(origin, shift(showSlot ? s.target! : s.cell, colOffset), colW);
          const isGroup2 = shownCell.col === END_CELL.col && shownCell.row === END_CELL.row;

          return (
            <Window
              className="opinto-ss__window"
              data-layout={layout}
              title="Opinto Planner · Autumn 2026"
              toolbar={
                <span className="opinto-ss__tools">
                  {!compact && <span className="opinto-ss__tz">EET</span>}
                  <span className="opinto-ss__status" data-resolved={s.resolved}>
                    {s.resolved ? (
                      <CheckCircle2 aria-hidden="true" className="h-3 w-3 shrink-0" />
                    ) : (
                      <AlertTriangle aria-hidden="true" className="h-3 w-3 shrink-0" />
                    )}
                    <Roll variant="fade">{s.resolved ? "0 Clashes · 30 ECTS" : "1 Clash · 30 ECTS"}</Roll>
                  </span>
                </span>
              }
            >
              <div className="opinto-ss__head">
                {DAYS.slice(colOffset, colOffset + (compact ? 4 : 5)).map((day, idx) => (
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
                  {FILLERS.filter(([c]) => c >= colOffset && c < colOffset + (compact ? 4 : 5)).map(
                    ([c, r, span, barW], idx) => (
                      <span
                        key={idx}
                        className="opinto-ss__filler"
                        style={{
                          left: (c - colOffset) * colW + 4,
                          top: r * ROW_H + 3,
                          width: colW - 8,
                          height: span * ROW_H - 6,
                        }}
                      >
                        <Bar w={barW} h={5} tone={3} />
                      </span>
                    ),
                  )}

                  {/* Drop Target Slot */}
                  <div
                    className="opinto-ss__slot"
                    data-show={showSlot || undefined}
                    style={{
                      transform: `translate(${slotRect.x}px, ${slotRect.y}px)`,
                      width: slotRect.width,
                      height: slotRect.height,
                    }}
                  />

                  {/* Major Course (Fixed Compulsory Lab) */}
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
                    <span className="opinto-ss__event-time">12:00–14:00</span>
                    <span className="opinto-ss__event-title">Forest Bioeconomy</span>
                    <span className="opinto-ss__event-room">Borealis BOR100</span>
                  </div>

                  {/* Minor Course (Draggable Exercise Group G1 -> G2) */}
                  <div
                    className="opinto-ss__event"
                    data-kind="minor"
                    data-conflict={isConflicting || undefined}
                    data-target="event"
                    data-cursor="open"
                    data-lifted={s.lifted || undefined}
                    data-dragging={s.at ? true : undefined}
                    style={{
                      translate: `${cardRect.x}px ${cardRect.y}px`,
                      transformOrigin: `${GRIP.x * 100}% ${GRIP.y * 100}%`,
                      width: cardRect.width,
                      height: cardRect.height,
                    }}
                  >
                    <span className="opinto-ss__event-time">
                      <Roll variant="fade">{formatRange(shownCell.row)}</Roll>
                    </span>
                    <span className="opinto-ss__event-title">
                      <Roll variant="fade">{isGroup2 ? "Python DS · G2" : "Python DS · G1"}</Roll>
                    </span>
                    <span className="opinto-ss__event-room">Metria M101</span>
                  </div>
                </div>
              </div>

              <span
                data-target="rest"
                style={{
                  position: "absolute",
                  left: compact ? 290 : 620,
                  top: compact ? 290 : 300,
                }}
              />
              <span
                data-target="aside"
                style={{
                  position: "absolute",
                  left: compact ? 280 : 570,
                  top: compact ? 210 : 195,
                }}
              />
            </Window>
          );
        }}
      </Stage>
    </div>
  );
}
