"use client";

import React from "react";
import { RotateCcw, RotateCw, RefreshCw, CircleDot } from "lucide-react";
import {
  type PlayerRosterEntry,
  ROTATION_POSITION_META,
  type RotationState,
} from "@/types/volleyball";
import { Button } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";

interface RotationCourtProps {
  teamName: string;
  teamColor: string;
  rotation: RotationState;
  isServing: boolean;
  readOnly?: boolean;
  compact?: boolean;
  roster?: PlayerRosterEntry[];
  onChangePosition?: (
    key: "pos1" | "pos2" | "pos3" | "pos4" | "pos5" | "pos6",
    value: string
  ) => void;
  onRotateCW?: () => void;
  onRotateCCW?: () => void;
  onReset?: () => void;
}

export function RotationCourt({
  teamName,
  teamColor,
  rotation,
  isServing,
  readOnly = false,
  compact = false,
  roster = [],
  onChangePosition,
  onRotateCW,
  onRotateCCW,
  onReset,
}: RotationCourtProps) {
  const frontRow = ROTATION_POSITION_META.filter((p) => p.row === "front");
  const backRow = ROTATION_POSITION_META.filter((p) => p.row === "back");

  const getPlayerName = (jersey: string) => {
    if (!jersey || !roster.length) return null;
    const match = roster.find((p) => String(p.jerseyNumber) === jersey.trim());
    return match ? match.name.split(" ")[0] : null;
  };

  const renderSlot = (
    pos: (typeof ROTATION_POSITION_META)[number]
  ) => {
    const isServerPos = pos.number === 1;
    const value = rotation[pos.key] ?? "";
    const playerFirst = getPlayerName(value);
    const activeServe = isServerPos && isServing;

    return (
      <div
        key={pos.key}
        className={cn(
          "relative flex flex-col items-center justify-center rounded-2xl border transition-all",
          compact ? "p-2 min-h-[68px]" : "p-3 min-h-[92px]",
          activeServe
            ? "bg-volt/15 border-volt ring-2 ring-volt/40"
            : isServerPos
              ? "bg-arena-900/85 border-arena-600/90"
              : "bg-arena-900/65 border-arena-700/80"
        )}
      >
        {/* Position Number Corner Pill */}
        <span
          className={cn(
            "absolute top-1.5 left-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold",
            activeServe
              ? "bg-volt text-arena-950"
              : "bg-arena-800 text-slate-300 border border-arena-700"
          )}
        >
          {pos.number}
        </span>

        {/* Active Serve Indicator on Position 1 */}
        {activeServe && (
          <span className="absolute top-1.5 right-1.5 inline-flex items-center gap-0.5 rounded-full bg-volt px-1.5 py-0.5 text-[9px] font-black uppercase text-arena-950">
            <CircleDot className="h-2.5 w-2.5" />
            SRV
          </span>
        )}

        {/* Jersey Input / Display */}
        {readOnly ? (
          <div
            className={cn(
              "font-display font-extrabold tabular-nums leading-none mt-2",
              compact ? "text-2xl" : "text-3xl",
              value ? "text-chalk" : "text-slate-600"
            )}
          >
            {value ? `#${value}` : "—"}
          </div>
        ) : (
          <input
            type="text"
            inputMode="numeric"
            maxLength={3}
            value={value}
            onChange={(e) => {
              const cleaned = e.target.value.replace(/[^0-9]/g, "").slice(0, 2);
              onChangePosition?.(pos.key, cleaned);
            }}
            placeholder="##"
            aria-label={`${teamName} Position ${pos.number} (${pos.label}) jersey number`}
            className={cn(
              "mt-2 w-14 rounded-xl bg-arena-850/90 border border-arena-700 text-center font-display font-extrabold tabular-nums text-chalk placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-volt focus:border-volt transition-colors",
              compact ? "h-9 text-xl" : "h-11 text-2xl"
            )}
          />
        )}

        {/* Position label & optional roster first name */}
        <div className="mt-1 flex flex-col items-center leading-tight">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {pos.shortLabel}
          </span>
          {playerFirst && (
            <span className="text-[10px] text-slate-300 truncate max-w-[74px]">
              {playerFirst}
            </span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="rounded-3xl border border-arena-700/80 bg-arena-850/90 p-3.5 sm:p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="h-3 w-3 rounded-full shrink-0"
            style={{ backgroundColor: teamColor }}
          />
          <h4 className="font-display text-lg font-extrabold uppercase tracking-tight truncate">
            {teamName}
          </h4>
          {isServing && (
            <span className="rounded-full bg-volt/20 border border-volt/40 px-2 py-0.5 text-[10px] font-bold uppercase text-volt">
              Serving
            </span>
          )}
        </div>
        <span className="text-[11px] font-mono text-slate-400">
          Rot #{rotation.rotationCount}
        </span>
      </div>

      {/* Half-court visual diagram */}
      <div className="rounded-2xl border-2 border-arena-700/90 bg-gradient-to-b from-arena-800/80 to-arena-900/90 p-2.5 sm:p-3 space-y-2 relative overflow-hidden">
        {/* Net Bar */}
        <div className="flex items-center gap-2 pb-1">
          <div className="flex-1 h-1.5 rounded-full bg-gradient-to-r from-court via-chalk to-teamA opacity-85" />
          <span className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-300">
            NET
          </span>
          <div className="flex-1 h-1.5 rounded-full bg-gradient-to-r from-teamA via-chalk to-court opacity-85" />
        </div>

        {/* Front Row: 4 (LF) | 3 (MF) | 2 (RF) */}
        <div className="grid grid-cols-3 gap-2">{frontRow.map(renderSlot)}</div>

        {/* Attack Line (3m line) */}
        <div className="flex items-center gap-2 py-0.5">
          <div className="flex-1 border-t border-dashed border-slate-500/40" />
          <span className="text-[9px] font-bold uppercase tracking-[0.2em] text-slate-500">
            3m Attack Line
          </span>
          <div className="flex-1 border-t border-dashed border-slate-500/40" />
        </div>

        {/* Back Row: 5 (LB) | 6 (MB) | 1 (RB - Server) */}
        <div className="grid grid-cols-3 gap-2">{backRow.map(renderSlot)}</div>

        {/* Subtle clockwise guide caption */}
        <div className="flex items-center justify-between pt-0.5 px-1 text-[9px] font-bold uppercase tracking-wider text-slate-500">
          <span>Back Row</span>
          <span>Clockwise: 4 → 3 → 2 → 1 → 6 → 5</span>
        </div>
      </div>

      {/* Controls */}
      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="default"
            size="sm"
            onClick={onRotateCW}
            className="flex-1 min-w-[120px]"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Rotate CW
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={onRotateCCW}
            title="Undo one clockwise step (counter-clockwise correction)"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Back
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onReset}
            title="Reset to starting lineup"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}
    </div>
  );
}
