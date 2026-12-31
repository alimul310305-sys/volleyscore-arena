"use client";

import React, { useState } from "react";
import { ArrowRight, CircleDot, Coins, Play, Settings2, Users } from "lucide-react";
import {
  type CourtSide,
  EMPTY_ROTATION,
  type Match,
  type MatchConfig,
  type RotationState,
  type TeamSide,
  type TossChoice,
} from "@/types/volleyball";
import { oppositeCourtSide, oppositeTeam } from "@/lib/engines/scoring";
import { Button, Card, EyebrowPill, Input, Label, Switch } from "@/components/ui/primitives";
import { RotationCourt } from "@/components/volleyball/rotation-court";
import { cn } from "@/lib/utils";

interface TossSetupPanelProps {
  match: Match;
  disabled?: boolean;
  onStartMatch: (payload: {
    winner: TeamSide;
    winnerChoice: TossChoice;
    firstServer: TeamSide;
    teamACourtSide: CourtSide;
    notes?: string;
    config: MatchConfig;
    rotationA: RotationState;
    rotationB: RotationState;
  }) => void;
  onRenameTeam?: (side: TeamSide, name: string) => void;
}

export function TossSetupPanel({
  match,
  disabled = false,
  onStartMatch,
  onRenameTeam,
}: TossSetupPanelProps) {
  const [winner, setWinner] = useState<TeamSide>(match.toss?.winner ?? "A");
  const [winnerChoice, setWinnerChoice] = useState<TossChoice>(
    match.toss?.winnerChoice ?? "serve"
  );
  const [firstServer, setFirstServer] = useState<TeamSide>(
    match.toss?.firstServer ?? "A"
  );
  const [teamACourtSide, setTeamACourtSide] = useState<CourtSide>(
    match.toss?.teamACourtSide ?? "left"
  );
  const [notes, setNotes] = useState(match.toss?.notes ?? "");
  const [config, setConfig] = useState<MatchConfig>({ ...match.config });
  const [rotationA, setRotationA] = useState<RotationState>(EMPTY_ROTATION());
  const [rotationB, setRotationB] = useState<RotationState>(EMPTY_ROTATION());
  const [showLineups, setShowLineups] = useState(false);

  const handleWinnerOrChoiceChange = (nextWinner: TeamSide, nextChoice: TossChoice) => {
    setWinner(nextWinner);
    setWinnerChoice(nextChoice);
    if (nextChoice === "serve") {
      setFirstServer(nextWinner);
    } else if (nextChoice === "receive") {
      setFirstServer(oppositeTeam(nextWinner));
    }
    // If "side", let scorer choose court side freely and keep server consistent with loser choice
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onStartMatch({
      winner,
      winnerChoice,
      firstServer,
      teamACourtSide,
      notes: notes.trim() || undefined,
      config,
      rotationA,
      rotationB,
    });
  };

  const leftTeamName = teamACourtSide === "left" ? match.teamAName : match.teamBName;
  const rightTeamName = teamACourtSide === "left" ? match.teamBName : match.teamAName;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Header Banner */}
      <Card className="p-6 sm:p-8 bg-gradient-to-br from-arena-850 via-arena-850 to-arena-800 border-arena-700 overflow-hidden relative">
        <div className="absolute -right-12 -top-12 h-48 w-48 rounded-full bg-volt/10 blur-3xl pointer-events-none" />
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 relative">
          <div className="space-y-2">
            <EyebrowPill tone="orange">Pre-Match Toss & Setup</EyebrowPill>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight">
              {match.teamAName} <span className="text-slate-500">vs</span>{" "}
              {match.teamBName}
            </h2>
            <p className="text-sm text-slate-400">
              {match.tournamentName ? `${match.tournamentName} · ` : ""}
              {match.roundLabel}
              {match.court ? ` · ${match.court}` : ""}
            </p>
          </div>
          <Button
            type="submit"
            size="lg"
            disabled={disabled}
            className="rounded-full pl-6 pr-2 gap-3"
          >
            <span>Start Match</span>
            <span className="h-8 w-8 rounded-full bg-arena-950 text-volt flex items-center justify-center">
              <Play className="h-4 w-4 fill-current" />
            </span>
          </Button>
        </div>

        {/* Optional inline team rename for standalone matches */}
        {onRenameTeam && (
          <div className="mt-5 pt-5 border-t border-arena-700/80 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="setup-team-a">Team A Name</Label>
              <Input
                id="setup-team-a"
                value={match.teamAName}
                disabled={disabled}
                onChange={(e) => onRenameTeam("A", e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="setup-team-b">Team B Name</Label>
              <Input
                id="setup-team-b"
                value={match.teamBName}
                disabled={disabled}
                onChange={(e) => onRenameTeam("B", e.target.value)}
              />
            </div>
          </div>
        )}
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Coin Toss Panel */}
        <Card className="lg:col-span-7 p-6 space-y-6">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-court/20 border border-court/40 text-court flex items-center justify-center">
              <Coins className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                01. Coin Toss Record
              </h3>
              <p className="text-xs text-slate-400">
                Record the toss winner, their decision, first server, and initial court sides.
              </p>
            </div>
          </div>

          {/* Toss Winner */}
          <div className="space-y-2">
            <Label>Who Won the Toss?</Label>
            <div className="grid grid-cols-2 gap-3">
              {(["A", "B"] as TeamSide[]).map((side) => {
                const selected = winner === side;
                const name = side === "A" ? match.teamAName : match.teamBName;
                const color = side === "A" ? match.teamAColor : match.teamBColor;
                return (
                  <button
                    key={side}
                    type="button"
                    disabled={disabled}
                    onClick={() => handleWinnerOrChoiceChange(side, winnerChoice)}
                    className={cn(
                      "rounded-2xl border p-4 text-left transition-all flex items-center justify-between gap-2",
                      selected
                        ? "border-volt bg-volt/10 text-chalk ring-2 ring-volt/30"
                        : "border-arena-700 bg-arena-900/60 text-slate-300 hover:border-arena-600"
                    )}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="h-3.5 w-3.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="font-display text-xl font-bold uppercase truncate">
                        {name}
                      </span>
                    </span>
                    {selected && (
                      <span className="rounded-full bg-volt text-arena-950 px-2 py-0.5 text-[10px] font-black uppercase">
                        Winner
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Winner Selection */}
          <div className="space-y-2">
            <Label>Winner Selected</Label>
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { id: "serve", label: "Serve First" },
                  { id: "receive", label: "Receive First" },
                  { id: "side", label: "Court Side" },
                ] as { id: TossChoice; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleWinnerOrChoiceChange(winner, opt.id)}
                  className={cn(
                    "rounded-xl border py-3 px-2 text-xs font-extrabold uppercase tracking-wider transition-all",
                    winnerChoice === opt.id
                      ? "bg-court border-court text-white"
                      : "bg-arena-900/60 border-arena-700 text-slate-300 hover:border-arena-600"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* First Server Confirmation */}
          <div className="space-y-2">
            <Label>First Serving Team (Set 1)</Label>
            <div className="grid grid-cols-2 gap-3">
              {(["A", "B"] as TeamSide[]).map((side) => {
                const selected = firstServer === side;
                return (
                  <button
                    key={side}
                    type="button"
                    disabled={disabled}
                    onClick={() => setFirstServer(side)}
                    className={cn(
                      "rounded-xl border py-2.5 px-3 flex items-center justify-center gap-2 text-sm font-bold transition-all",
                      selected
                        ? "border-volt bg-volt/15 text-volt"
                        : "border-arena-700 bg-arena-900/60 text-slate-300 hover:border-arena-600"
                    )}
                  >
                    <CircleDot className="h-4 w-4" />
                    {side === "A" ? match.teamAName : match.teamBName}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Court Sides Visualizer */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Starting Court Sides (from Scorer Table)</Label>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={disabled}
                onClick={() => setTeamACourtSide(oppositeCourtSide(teamACourtSide))}
              >
                Swap Sides
              </Button>
            </div>
            <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 rounded-2xl border border-arena-700 bg-arena-900/70 p-3">
              <div className="rounded-xl bg-arena-850 border border-arena-700 p-3 text-center">
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Left Court
                </div>
                <div className="font-display text-xl font-extrabold uppercase mt-0.5 truncate">
                  {leftTeamName}
                </div>
              </div>
              <div className="text-xs font-black uppercase text-court px-1">NET</div>
              <div className="rounded-xl bg-arena-850 border border-arena-700 p-3 text-center">
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Right Court
                </div>
                <div className="font-display text-xl font-extrabold uppercase mt-0.5 truncate">
                  {rightTeamName}
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="toss-notes">Referee / Toss Notes (Optional)</Label>
            <Input
              id="toss-notes"
              disabled={disabled}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Conducted by 1st Referee on Center Court"
            />
          </div>
        </Card>

        {/* Match Rules Config */}
        <Card className="lg:col-span-5 p-6 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-teamA/20 border border-teamA/40 text-teamA flex items-center justify-center">
              <Settings2 className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                02. Match Format
              </h3>
              <p className="text-xs text-slate-400">
                Customize target points (up to 60) and automation rules.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Series Format</Label>
            <div className="grid grid-cols-2 gap-2.5">
              {([5, 3] as const).map((bo) => (
                <button
                  key={bo}
                  type="button"
                  disabled={disabled}
                  onClick={() => setConfig((c) => ({ ...c, bestOf: bo }))}
                  className={cn(
                    "rounded-xl border py-2.5 text-sm font-extrabold uppercase tracking-wider transition-all",
                    config.bestOf === bo
                      ? "bg-teamA border-teamA text-white"
                      : "bg-arena-900/60 border-arena-700 text-slate-300"
                  )}
                >
                  Best of {bo} Sets
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="reg-target">Sets 1–{config.bestOf - 1} Target</Label>
              <Input
                id="reg-target"
                type="number"
                min={1}
                max={60}
                disabled={disabled}
                value={config.regularSetTarget}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    regularSetTarget: Math.max(1, Math.min(60, Number(e.target.value) || 25)),
                  }))
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="dec-target">Set {config.bestOf} Target</Label>
              <Input
                id="dec-target"
                type="number"
                min={1}
                max={60}
                disabled={disabled}
                value={config.decidingSetTarget}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    decidingSetTarget: Math.max(1, Math.min(60, Number(e.target.value) || 15)),
                  }))
                }
              />
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-arena-700/80">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Win by 2 Points</div>
                <div className="text-xs text-slate-400">Deuce continues up to hard cap 60</div>
              </div>
              <Switch
                checked={config.winByTwo}
                disabled={disabled}
                onCheckedChange={(v) => setConfig((c) => ({ ...c, winByTwo: v }))}
                label="Win by 2"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Auto-Rotate on Side-Out</div>
                <div className="text-xs text-slate-400">
                  Rotate receiving team clockwise when winning serve
                </div>
              </div>
              <Switch
                checked={config.autoRotateOnSideOut}
                disabled={disabled}
                onCheckedChange={(v) => setConfig((c) => ({ ...c, autoRotateOnSideOut: v }))}
                label="Auto-rotate"
              />
            </div>

            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold">Auto-Switch Sides Each Set</div>
                <div className="text-xs text-slate-400">
                  Swap Left/Right court orientation for new sets
                </div>
              </div>
              <Switch
                checked={config.autoSwitchSidesOnNewSet}
                disabled={disabled}
                onCheckedChange={(v) => setConfig((c) => ({ ...c, autoSwitchSidesOnNewSet: v }))}
                label="Auto-switch sides"
              />
            </div>
          </div>

          {/* Starting Lineups Toggle */}
          <button
            type="button"
            onClick={() => setShowLineups((v) => !v)}
            className="w-full rounded-2xl border border-arena-700 bg-arena-900/60 p-3.5 flex items-center justify-between text-left hover:border-volt/50 transition-colors"
          >
            <span className="flex items-center gap-2.5 text-sm font-bold">
              <Users className="h-4 w-4 text-volt" />
              Enter Starting 6-Player Rotations (Optional)
            </span>
            <ArrowRight
              className={cn(
                "h-4 w-4 text-slate-400 transition-transform",
                showLineups && "rotate-90"
              )}
            />
          </button>
        </Card>
      </div>

      {/* Optional Starting Rotations */}
      {showLineups && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <RotationCourt
            teamName={match.teamAName}
            teamColor={match.teamAColor}
            rotation={rotationA}
            isServing={firstServer === "A"}
            readOnly={disabled}
            onChangePosition={(k, val) => setRotationA((r) => ({ ...r, [k]: val }))}
            onRotateCW={() =>
              setRotationA((r) => ({
                ...r,
                pos1: r.pos2,
                pos2: r.pos3,
                pos3: r.pos4,
                pos4: r.pos5,
                pos5: r.pos6,
                pos6: r.pos1,
                rotationCount: r.rotationCount + 1,
              }))
            }
            onRotateCCW={() =>
              setRotationA((r) => ({
                ...r,
                pos1: r.pos6,
                pos2: r.pos1,
                pos3: r.pos2,
                pos4: r.pos3,
                pos5: r.pos4,
                pos6: r.pos5,
                rotationCount: Math.max(0, r.rotationCount - 1),
              }))
            }
            onReset={() => setRotationA(EMPTY_ROTATION())}
          />
          <RotationCourt
            teamName={match.teamBName}
            teamColor={match.teamBColor}
            rotation={rotationB}
            isServing={firstServer === "B"}
            readOnly={disabled}
            onChangePosition={(k, val) => setRotationB((r) => ({ ...r, [k]: val }))}
            onRotateCW={() =>
              setRotationB((r) => ({
                ...r,
                pos1: r.pos2,
                pos2: r.pos3,
                pos3: r.pos4,
                pos4: r.pos5,
                pos5: r.pos6,
                pos6: r.pos1,
                rotationCount: r.rotationCount + 1,
              }))
            }
            onRotateCCW={() =>
              setRotationB((r) => ({
                ...r,
                pos1: r.pos6,
                pos2: r.pos1,
                pos3: r.pos2,
                pos4: r.pos3,
                pos5: r.pos4,
                pos6: r.pos5,
                rotationCount: Math.max(0, r.rotationCount - 1),
              }))
            }
            onReset={() => setRotationB(EMPTY_ROTATION())}
          />
        </div>
      )}
    </form>
  );
}
