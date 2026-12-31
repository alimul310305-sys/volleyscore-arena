"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  CircleDot,
  Clock,
  Coins,
  Copy,
  Edit3,
  ExternalLink,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Timer,
  Undo2,
  Unlock,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import {
  type CourtSide,
  type TeamSide,
} from "@/types/volleyball";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { RotationCourt } from "@/components/volleyball/rotation-court";
import { TossSetupPanel } from "@/components/volleyball/toss-setup-panel";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  Switch,
} from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import {
  addPoint,
  callTimeout,
  correctSetRecord,
  getCurrentSetRecord,
  getLeadingTeam,
  getSetsWon,
  isMatchPoint,
  isSetPoint,
  oppositeTeam,
  recordTossAndStart,
  renameMatchTeams,
  reopenMatch,
  resetMatch,
  resetSetRotation,
  rotateTeam,
  startNextSet,
  subtractPoint,
  switchCourtSides,
  switchServer,
  togglePauseMatch,
  undoLastAction,
  updateTeamRotation,
} from "@/lib/engines/scoring";
import { cn, formatTime } from "@/lib/utils";

export default function LiveScoringConsolePage() {
  const params = useParams<{ matchId: string }>();
  const { state, hydrated, upsertMatch, settings, isAdminUnlocked } = useVolleyStore();

  const match = state.matches.find((m) => m.id === params.matchId);
  const tournament = match?.tournamentId
    ? state.tournaments.find((t) => t.id === match.tournamentId)
    : undefined;

  // Local UI modal states
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [corrSetNum, setCorrSetNum] = useState(1);
  const [corrA, setCorrA] = useState(0);
  const [corrB, setCorrB] = useState(0);
  const [corrToA, setCorrToA] = useState(0);
  const [corrToB, setCorrToB] = useState(0);
  const [corrTarget, setCorrTarget] = useState(25);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [nextSetOpen, setNextSetOpen] = useState(false);
  const [nextSetServer, setNextSetServer] = useState<TeamSide>("A");
  const [nextSetCopyRot, setNextSetCopyRot] = useState(true);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameA, setRenameA] = useState("");
  const [renameB, setRenameB] = useState("");
  const [popTeam, setPopTeam] = useState<TeamSide | null>(null);

  // Timeout countdown timer
  const [timeoutTimer, setTimeoutTimer] = useState<number>(0);
  const [timeoutTeamLabel, setTimeoutTeamLabel] = useState<string>("");

  useEffect(() => {
    if (timeoutTimer <= 0) return;
    const id = setInterval(() => {
      setTimeoutTimer((t) => (t <= 1 ? 0 : t - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [timeoutTimer]);

  const applyScorePop = useCallback((side: TeamSide) => {
    setPopTeam(side);
    setTimeout(() => setPopTeam((prev) => (prev === side ? null : prev)), 260);
  }, []);

  const handleAddPoint = useCallback(
    (side: TeamSide) => {
      if (!match || !isAdminUnlocked) return;
      if (match.isPaused) {
        toast.warning("Match is paused — resume first to score.");
        return;
      }
      const next = addPoint(match, side);
      if (next !== match) {
        upsertMatch(next);
        applyScorePop(side);
        if (next.status === "between_sets") {
          toast.success(
            `Set ${match.currentSet} complete! Confirm to start Set ${match.currentSet + 1}.`
          );
        } else if (next.status === "completed") {
          const wName = next.winner === "A" ? next.teamAName : next.teamBName;
          toast.success(`Match complete! ${wName} wins!`);
        }
      }
    },
    [match, isAdminUnlocked, upsertMatch, applyScorePop]
  );

  const handleSubtractPoint = useCallback(
    (side: TeamSide) => {
      if (!match || !isAdminUnlocked) return;
      const next = subtractPoint(match, side);
      if (next !== match) {
        upsertMatch(next);
        toast.info(`Point removed from ${side === "A" ? match.teamAName : match.teamBName}`);
      }
    },
    [match, isAdminUnlocked, upsertMatch]
  );

  const handleUndo = useCallback(() => {
    if (!match || !isAdminUnlocked || match.undoStack.length === 0) return;
    const next = undoLastAction(match);
    upsertMatch(next);
    toast.info("Last action undone");
  }, [match, isAdminUnlocked, upsertMatch]);

  // Fast courtside keyboard shortcuts
  useEffect(() => {
    if (!match || match.status !== "live" || !isAdminUnlocked) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (correctionOpen || resetConfirmOpen || nextSetOpen || renameOpen) return;

      const k = e.key.toLowerCase();
      if (k === "a") handleAddPoint("A");
      else if (k === "q") handleSubtractPoint("A");
      else if (k === "l") handleAddPoint("B");
      else if (k === "p") handleSubtractPoint("B");
      else if (k === "z") handleUndo();
      else if (k === "s") upsertMatch(switchServer(match));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    match,
    isAdminUnlocked,
    correctionOpen,
    resetConfirmOpen,
    nextSetOpen,
    renameOpen,
    handleAddPoint,
    handleSubtractPoint,
    handleUndo,
    upsertMatch,
  ]);

  if (!hydrated) return <div className="h-96 rounded-3xl bg-arena-850/60 animate-pulse" />;

  if (!match) {
    return (
      <EmptyState
        icon={<Radio className="h-6 w-6" />}
        title="Match Not Found"
        description="This match may have been deleted or the URL is invalid."
        action={
          <Link href="/scoring">
            <Button>Back to Scoring Hub</Button>
          </Link>
        }
      />
    );
  }

  // Show Toss & Match Setup screen when match hasn't started
  if (match.status === "scheduled") {
    return (
      <div className="space-y-5">
        <AdminLockBanner />
        <Link
          href={match.tournamentId ? `/tournaments/${match.tournamentId}/fixtures` : "/scoring"}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-volt"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </Link>
        <TossSetupPanel
          match={match}
          disabled={!isAdminUnlocked}
          onRenameTeam={
            !match.tournamentId
              ? (side, name) =>
                  upsertMatch(
                    renameMatchTeams(
                      match,
                      side === "A" ? { teamAName: name } : { teamBName: name }
                    )
                  )
              : undefined
          }
          onStartMatch={(payload) => {
            const started = recordTossAndStart(match, payload);
            upsertMatch(started);
            toast.success("Toss recorded — Set 1 is now LIVE!");
          }}
        />
      </div>
    );
  }

  const currentSet = getCurrentSetRecord(match);
  const { setsA, setsB } = getSetsWon(match);
  const leading = getLeadingTeam(match);
  const setPtA = isSetPoint(match, "A");
  const setPtB = isSetPoint(match, "B");
  const matchPtA = isMatchPoint(match, "A");
  const matchPtB = isMatchPoint(match, "B");
  const maxTO = match.config.maxTimeoutsPerSet;

  const rosterA = tournament?.teams.find((t) => t.id === match.teamAId)?.roster ?? [];
  const rosterB = tournament?.teams.find((t) => t.id === match.teamBId)?.roster ?? [];

  const handleCallTimeout = (side: TeamSide) => {
    if (!isAdminUnlocked) return;
    const used = side === "A" ? currentSet.timeoutsA : currentSet.timeoutsB;
    if (used >= maxTO) {
      toast.error(`Maximum ${maxTO} timeouts already used in Set ${currentSet.setNumber}`);
      return;
    }
    const next = callTimeout(match, side);
    if (next !== match) {
      upsertMatch(next);
      setTimeoutTeamLabel(side === "A" ? match.teamAName : match.teamBName);
      setTimeoutTimer(settings.timeoutDurationSec || 30);
      toast.warning(
        `Timeout called by ${side === "A" ? match.teamAName : match.teamBName}`
      );
    }
  };

  const openCorrection = (setNum = match.currentSet) => {
    const s = match.sets.find((x) => x.setNumber === setNum) ?? currentSet;
    setCorrSetNum(s.setNumber);
    setCorrA(s.scoreA);
    setCorrB(s.scoreB);
    setCorrToA(s.timeoutsA);
    setCorrToB(s.timeoutsB);
    setCorrTarget(s.targetScore);
    setCorrectionOpen(true);
  };

  const saveCorrection = (e: React.FormEvent) => {
    e.preventDefault();
    const updated = correctSetRecord(match, corrSetNum, {
      scoreA: corrA,
      scoreB: corrB,
      timeoutsA: corrToA,
      timeoutsB: corrToB,
      targetScore: corrTarget,
    });
    upsertMatch(updated);
    setCorrectionOpen(false);
    toast.success(`Set ${corrSetNum} corrected`);
  };

  const openNextSetModal = () => {
    setNextSetServer(oppositeTeam(currentSet.firstServer));
    setNextSetCopyRot(true);
    setNextSetOpen(true);
  };

  const confirmStartNextSet = () => {
    const updated = startNextSet(match, {
      firstServer: nextSetServer,
      copyPreviousRotation: nextSetCopyRot,
    });
    upsertMatch(updated);
    setNextSetOpen(false);
    setTimeoutTimer(0);
    toast.success(`Set ${updated.currentSet} started! Timeouts reset to ${maxTO}/${maxTO}.`);
  };

  const copySpectatorLink = async () => {
    const origin =
      typeof window !== "undefined"
        ? process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
        : "";
    try {
      await navigator.clipboard.writeText(`${origin}/live/${match.id}`);
      toast.success("Public spectator link copied!");
    } catch {
      toast.error("Copy failed");
    }
  };

  // Determine which side appears on Left vs Right court
  const leftSide: TeamSide = match.teamACourtSide === "left" ? "A" : "B";
  const rightSide: TeamSide = leftSide === "A" ? "B" : "A";

  const renderTeamPanel = (side: TeamSide) => {
    const name = side === "A" ? match.teamAName : match.teamBName;
    const color = side === "A" ? match.teamAColor : match.teamBColor;
    const score = side === "A" ? currentSet.scoreA : currentSet.scoreB;
    const setsWon = side === "A" ? setsA : setsB;
    const toUsed = side === "A" ? currentSet.timeoutsA : currentSet.timeoutsB;
    const toLeft = Math.max(0, maxTO - toUsed);
    const isServing = match.servingTeam === side;
    const isLeading = leading === side;
    const hasMatchPt = side === "A" ? matchPtA : matchPtB;
    const hasSetPt = side === "A" ? setPtA : setPtB;
    const isWinner = match.winner === side;

    return (
      <div
        key={side}
        className={cn(
          "relative rounded-3xl border-2 p-5 sm:p-7 flex flex-col justify-between gap-5 transition-all bg-gradient-to-b",
          side === "A"
            ? "from-blue-950/60 via-arena-850 to-arena-900"
            : "from-orange-950/55 via-arena-850 to-arena-900",
          isLeading || isWinner
            ? side === "A"
              ? "border-teamA glow-team-a"
              : "border-court glow-team-b"
            : "border-arena-700/90"
        )}
      >
        {/* Top Row: Team Name, Serve Indicator, Sets Won */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="h-3.5 w-3.5 rounded-full shrink-0"
                style={{ backgroundColor: color }}
              />
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight truncate">
                {name}
              </h2>
              {isAdminUnlocked && (
                <button
                  type="button"
                  onClick={() => {
                    setRenameA(match.teamAName);
                    setRenameB(match.teamBName);
                    setRenameOpen(true);
                  }}
                  className="text-slate-500 hover:text-volt transition-colors"
                  title="Edit team names"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {isServing && match.status === "live" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-volt text-arena-950 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  <CircleDot className="h-3 w-3" />
                  Serving
                </span>
              )}
              {hasMatchPt && (
                <span className="rounded-full bg-red-500 text-white px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider animate-pulse-subtle">
                  Match Point
                </span>
              )}
              {!hasMatchPt && hasSetPt && (
                <span className="rounded-full bg-amber-400 text-arena-950 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  Set Point
                </span>
              )}
              {isWinner && (
                <span className="rounded-full bg-amber-400 text-arena-950 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider">
                  Match Winner
                </span>
              )}
            </div>
          </div>

          {/* Sets Won Pill */}
          <div className="rounded-2xl bg-arena-950/90 border border-arena-700 px-3.5 py-2 text-center shrink-0">
            <div className="text-[9px] font-bold uppercase tracking-widest text-slate-400">
              Sets
            </div>
            <div className="font-display text-3xl font-extrabold tabular-nums leading-none text-chalk">
              {setsWon}
            </div>
          </div>
        </div>

        {/* Giant Score Display */}
        <button
          type="button"
          disabled={!isAdminUnlocked || match.status !== "live" || Boolean(match.isPaused)}
          onClick={() => handleAddPoint(side)}
          className="group w-full rounded-3xl bg-arena-950/60 border border-arena-700/60 py-6 sm:py-8 text-center transition-all hover:border-volt/50 active:scale-[0.985] disabled:hover:border-arena-700/60 cursor-pointer disabled:cursor-default"
          title="Click to add +1 point"
        >
          <div
            className={cn(
              "font-display text-[92px] sm:text-[128px] lg:text-[148px] font-extrabold tabular-nums leading-[0.86] select-none transition-colors",
              isLeading ? "text-chalk" : "text-slate-200",
              popTeam === side && "animate-score-pop text-volt"
            )}
          >
            {score}
          </div>
          {match.status === "live" && isAdminUnlocked && !match.isPaused && (
            <div className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-500 group-hover:text-volt transition-colors">
              Tap score for +1
            </div>
          )}
        </button>

        {/* Big Touch Controls: +1 / -1 & Timeout */}
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_auto] gap-2.5">
            <Button
              type="button"
              size="xl"
              variant={side === "A" ? "blue" : "orange"}
              disabled={!isAdminUnlocked || match.status !== "live" || Boolean(match.isPaused)}
              onClick={() => handleAddPoint(side)}
              className="rounded-2xl text-lg font-extrabold tracking-wide shadow-md"
            >
              <Plus className="h-6 w-6" />
              Point {side === "A" ? match.teamAShortCode : match.teamBShortCode}
              <span className="hidden sm:inline text-xs font-mono opacity-75 ml-1">
                ({side === "A" ? "A" : "L"})
              </span>
            </Button>

            <Button
              type="button"
              size="xl"
              variant="secondary"
              disabled={!isAdminUnlocked || score <= 0}
              onClick={() => handleSubtractPoint(side)}
              className="rounded-2xl px-5"
              title={`Subtract 1 point (${side === "A" ? "Q" : "P"})`}
              aria-label={`Subtract point from ${name}`}
            >
              <Minus className="h-5 w-5" />
            </Button>
          </div>

          {/* Timeout Tracking Bar */}
          <div className="rounded-2xl bg-arena-950/75 border border-arena-800 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Timer className="h-4 w-4 text-slate-400" />
              <div className="flex items-center gap-1.5">
                {Array.from({ length: maxTO }).map((_, i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-3 w-3 rounded-full border transition-all",
                      i < toLeft
                        ? "bg-volt border-volt"
                        : "bg-transparent border-slate-600"
                    )}
                    title={i < toLeft ? "Timeout available" : "Timeout used"}
                  />
                ))}
              </div>
              <span className="text-xs font-mono text-slate-300">
                TO {toLeft}/{maxTO}
              </span>
            </div>

            <Button
              type="button"
              size="sm"
              variant={toLeft === 0 ? "outline" : "secondary"}
              disabled={
                !isAdminUnlocked ||
                match.status !== "live" ||
                Boolean(match.isPaused) ||
                toLeft <= 0
              }
              onClick={() => handleCallTimeout(side)}
            >
              <Clock className="h-3.5 w-3.5" />
              {toLeft <= 0 ? "Max Used" : "Timeout"}
            </Button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      <AdminLockBanner />

      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href={match.tournamentId ? `/tournaments/${match.tournamentId}/fixtures` : "/scoring"}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-arena-700 bg-arena-850 text-slate-300 hover:text-volt shrink-0"
            aria-label="Back"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={
                  match.status === "completed"
                    ? "emerald"
                    : match.isPaused
                      ? "orange"
                      : match.status === "between_sets"
                        ? "default"
                        : "live"
                }
              >
                {match.status === "completed"
                  ? "Final"
                  : match.isPaused
                    ? "Paused"
                    : match.status === "between_sets"
                      ? `Set ${match.currentSet} Done`
                      : `Live · Set ${match.currentSet}`}
              </Badge>
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400 truncate">
                {match.tournamentName ? `${match.tournamentName} · ` : ""}
                {match.roundLabel}
              </span>
            </div>
            <div className="text-[11px] font-mono text-slate-500 mt-0.5">
              Target {currentSet.targetScore} pts ({match.config.winByTwo ? "win by 2, cap 60" : "first to target"})
              {match.toss && (
                <>
                  {" "}
                  · Toss: {match.toss.winner === "A" ? match.teamAShortCode : match.teamBShortCode} chose{" "}
                  {match.toss.winnerChoice}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Share & Spectator Links */}
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={copySpectatorLink}>
            <Copy className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Copy Link</span>
          </Button>
          <Link href={`/live/${match.id}`} target="_blank">
            <Button variant="secondary" size="sm">
              <Radio className="h-3.5 w-3.5 text-red-400" />
              Spectator Board
              <ExternalLink className="h-3 w-3 opacity-70" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Active Timeout Countdown Banner */}
      {timeoutTimer > 0 && (
        <div className="rounded-2xl border border-amber-400/60 bg-amber-500/15 px-5 py-3 flex items-center justify-between gap-4 animate-pulse-subtle">
          <div className="flex items-center gap-3">
            <Timer className="h-5 w-5 text-amber-300" />
            <span className="font-display text-xl font-extrabold uppercase text-amber-200">
              Timeout — {timeoutTeamLabel}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-3xl font-black text-amber-300 tabular-nums">
              00:{String(timeoutTimer).padStart(2, "0")}
            </span>
            <Button size="sm" variant="ghost" onClick={() => setTimeoutTimer(0)}>
              Dismiss
            </Button>
          </div>
        </div>
      )}

      {/* Set Completed Confirmation Banner (NEVER auto-starts next set!) */}
      {match.status === "between_sets" && (
        <div className="rounded-3xl bg-volt text-arena-950 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
          <div className="space-y-1">
            <div className="text-[11px] font-black uppercase tracking-[0.2em]">
              Set {currentSet.setNumber} Official Final
            </div>
            <h3 className="font-display text-3xl font-extrabold uppercase tracking-tight leading-none">
              {currentSet.winner === "A" ? match.teamAName : match.teamBName} wins Set{" "}
              {currentSet.setNumber} ({currentSet.scoreA}–{currentSet.scoreB})
            </h3>
            <p className="text-xs font-semibold text-arena-900/80">
              Series score: {match.teamAName} {setsA} – {setsB} {match.teamBName}. Confirm when ready to begin Set {currentSet.setNumber + 1}.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="chalk"
              size="lg"
              disabled={!isAdminUnlocked}
              onClick={openNextSetModal}
              className="bg-arena-950 text-volt hover:bg-arena-900 rounded-full px-6"
            >
              <Play className="h-4 w-4 fill-current" />
              Confirm &amp; Start Set {currentSet.setNumber + 1}
            </Button>
          </div>
        </div>
      )}

      {/* Match Completed Banner */}
      {match.status === "completed" && (
        <div className="rounded-3xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-arena-950 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
          <div className="flex items-center gap-4">
            <Award className="h-10 w-10 shrink-0" />
            <div>
              <div className="text-[11px] font-black uppercase tracking-[0.2em]">
                Match Complete
              </div>
              <h3 className="font-display text-3xl sm:text-4xl font-extrabold uppercase leading-none">
                {match.winner === "A" ? match.teamAName : match.teamBName} Wins ({setsA}–{setsB})
              </h3>
              <p className="text-xs font-bold mt-1 opacity-80">
                Normal scoring is locked. Standings &amp; bracket have been updated.
              </p>
            </div>
          </div>
          {isAdminUnlocked && (
            <Button
              variant="secondary"
              size="sm"
              className="bg-arena-950 text-chalk border-arena-900 hover:bg-arena-900"
              onClick={() => {
                upsertMatch(reopenMatch(match));
                toast.info("Match reopened for authorized correction");
              }}
            >
              <Unlock className="h-3.5 w-3.5" />
              Reopen Match
            </Button>
          )}
        </div>
      )}

      {/* Main Dual Scoreboard (oriented by Left/Right Court Side!) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5">
        {renderTeamPanel(leftSide)}
        {renderTeamPanel(rightSide)}
      </div>

      {/* Quick Control Utility Strip */}
      <Card className="p-3 sm:p-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!isAdminUnlocked || match.undoStack.length === 0}
            onClick={handleUndo}
          >
            <Undo2 className="h-4 w-4" />
            Undo ({match.undoStack.length})
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!isAdminUnlocked || match.status !== "live"}
            onClick={() => upsertMatch(switchServer(match))}
          >
            <CircleDot className="h-4 w-4 text-volt" />
            Switch Serve
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!isAdminUnlocked}
            onClick={() => upsertMatch(switchCourtSides(match))}
          >
            <ArrowLeftRight className="h-4 w-4" />
            Swap Sides
          </Button>
          {match.status === "live" && (
            <Button
              type="button"
              variant={match.isPaused ? "default" : "secondary"}
              size="sm"
              disabled={!isAdminUnlocked}
              onClick={() => upsertMatch(togglePauseMatch(match))}
            >
              {match.isPaused ? (
                <>
                  <Play className="h-4 w-4 fill-current" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="h-4 w-4" />
                  Pause
                </>
              )}
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!isAdminUnlocked}
            onClick={() => openCorrection(match.currentSet)}
          >
            <Wrench className="h-4 w-4" />
            Correct Score
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={!isAdminUnlocked}
          className="text-red-400 hover:text-red-300"
          onClick={() => setResetConfirmOpen(true)}
        >
          <RotateCcw className="h-4 w-4" />
          Reset Match
        </Button>
      </Card>

      {/* Completed & Current Set Scores Ribbon */}
      <Card className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-extrabold uppercase tracking-wider text-slate-300">
            Set-by-Set Scoreline
          </h3>
          {match.toss && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-400">
              <Coins className="h-3.5 w-3.5 text-court" />
              Toss won by {match.toss.winner === "A" ? match.teamAName : match.teamBName} (
              {match.toss.winnerChoice})
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2.5">
          {match.sets.map((s) => (
            <button
              key={s.setNumber}
              type="button"
              onClick={() => isAdminUnlocked && openCorrection(s.setNumber)}
              className={cn(
                "rounded-2xl border px-4 py-2.5 min-w-[116px] text-left transition-all",
                s.setNumber === match.currentSet
                  ? "border-volt bg-volt/10"
                  : "border-arena-700 bg-arena-900/70 hover:border-arena-600"
              )}
              title="Click to correct this set"
            >
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <span>Set {s.setNumber}</span>
                {s.winner && (
                  <span className="text-volt">
                    {s.winner === "A" ? match.teamAShortCode : match.teamBShortCode}
                  </span>
                )}
              </div>
              <div className="font-display text-2xl font-extrabold tabular-nums mt-0.5">
                <span className={s.winner === "A" ? "text-teamA" : "text-chalk"}>
                  {s.scoreA}
                </span>
                <span className="text-slate-600 mx-1.5">–</span>
                <span className={s.winner === "B" ? "text-court" : "text-chalk"}>
                  {s.scoreB}
                </span>
              </div>
            </button>
          ))}
        </div>
      </Card>

      {/* Interactive 6-Position FIVB Rotation Courts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <RotationCourt
          teamName={match.teamAName}
          teamColor={match.teamAColor}
          rotation={currentSet.rotationA}
          isServing={match.servingTeam === "A"}
          roster={rosterA}
          readOnly={!isAdminUnlocked}
          onChangePosition={(k, val) => {
            const nextRot = { ...currentSet.rotationA, [k]: val };
            upsertMatch(updateTeamRotation(match, "A", nextRot, currentSet.rotationA.rotationCount === 0));
          }}
          onRotateCW={() => upsertMatch(rotateTeam(match, "A", "cw"))}
          onRotateCCW={() => upsertMatch(rotateTeam(match, "A", "ccw"))}
          onReset={() => upsertMatch(resetSetRotation(match, "A"))}
        />
        <RotationCourt
          teamName={match.teamBName}
          teamColor={match.teamBColor}
          rotation={currentSet.rotationB}
          isServing={match.servingTeam === "B"}
          roster={rosterB}
          readOnly={!isAdminUnlocked}
          onChangePosition={(k, val) => {
            const nextRot = { ...currentSet.rotationB, [k]: val };
            upsertMatch(updateTeamRotation(match, "B", nextRot, currentSet.rotationB.rotationCount === 0));
          }}
          onRotateCW={() => upsertMatch(rotateTeam(match, "B", "cw"))}
          onRotateCCW={() => upsertMatch(rotateTeam(match, "B", "ccw"))}
          onReset={() => upsertMatch(resetSetRotation(match, "B"))}
        />
      </div>

      {/* Live Event Audit Log */}
      <Card className="p-5 space-y-3">
        <h3 className="font-display text-xl font-extrabold uppercase tracking-tight">
          Match Event Log
        </h3>
        <div className="max-h-56 overflow-y-auto divide-y divide-arena-800/80">
          {match.events.length === 0 ? (
            <p className="text-xs text-slate-500 py-4">No events logged yet.</p>
          ) : (
            match.events.slice(0, 30).map((evt) => (
              <div
                key={evt.id}
                className="py-2 flex items-center justify-between gap-3 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="rounded-md bg-arena-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400 shrink-0">
                    S{evt.setNumber}
                  </span>
                  <span className="text-slate-200 truncate">{evt.description}</span>
                </div>
                <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] text-slate-500">
                  <span className="text-chalk font-bold">
                    {evt.scoreA}–{evt.scoreB}
                  </span>
                  <span className="hidden sm:inline">{formatTime(evt.timestamp)}</span>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Score Correction Modal */}
      <Dialog open={correctionOpen} onOpenChange={setCorrectionOpen}>
        <DialogContent
          title={`Correct Set ${corrSetNum}`}
          description="Manually adjust points (0–60), timeouts (0–2), or target score."
        >
          <form onSubmit={saveCorrection} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>{match.teamAName} Score</Label>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  value={corrA}
                  onChange={(e) => setCorrA(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{match.teamBName} Score</Label>
                <Input
                  type="number"
                  min={0}
                  max={60}
                  value={corrB}
                  onChange={(e) => setCorrB(Math.max(0, Math.min(60, Number(e.target.value) || 0)))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{match.teamAShortCode} Timeouts Used</Label>
                <Input
                  type="number"
                  min={0}
                  max={maxTO}
                  value={corrToA}
                  onChange={(e) =>
                    setCorrToA(Math.max(0, Math.min(maxTO, Number(e.target.value) || 0)))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label>{match.teamBShortCode} Timeouts Used</Label>
                <Input
                  type="number"
                  min={0}
                  max={maxTO}
                  value={corrToB}
                  onChange={(e) =>
                    setCorrToB(Math.max(0, Math.min(maxTO, Number(e.target.value) || 0)))
                  }
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Set Target Score (1–60)</Label>
              <Input
                type="number"
                min={1}
                max={60}
                value={corrTarget}
                onChange={(e) =>
                  setCorrTarget(Math.max(1, Math.min(60, Number(e.target.value) || 25)))
                }
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setCorrectionOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Apply Correction</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Start Next Set Confirmation Modal */}
      <Dialog open={nextSetOpen} onOpenChange={setNextSetOpen}>
        <DialogContent
          title={`Start Set ${currentSet.setNumber + 1}`}
          description="Timeouts automatically reset to full availability (2 per team). Court sides switch if enabled."
        >
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>First Server for Set {currentSet.setNumber + 1}</Label>
              <div className="grid grid-cols-2 gap-2.5">
                {(["A", "B"] as TeamSide[]).map((side) => (
                  <button
                    key={side}
                    type="button"
                    onClick={() => setNextSetServer(side)}
                    className={cn(
                      "rounded-xl border py-2.5 text-sm font-bold transition-colors",
                      nextSetServer === side
                        ? "border-volt bg-volt/15 text-volt"
                        : "border-arena-700 bg-arena-900 text-slate-300"
                    )}
                  >
                    {side === "A" ? match.teamAName : match.teamBName}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-arena-700 bg-arena-900/60 p-3">
              <div>
                <div className="text-sm font-semibold">Reset Rotation to Starting Lineup</div>
                <div className="text-xs text-slate-400">
                  Off = clear all 6 jersey slots to blank for new set
                </div>
              </div>
              <Switch
                checked={nextSetCopyRot}
                onCheckedChange={setNextSetCopyRot}
                label="Copy previous starting lineup"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="ghost" onClick={() => setNextSetOpen(false)}>
                Not Yet
              </Button>
              <Button onClick={confirmStartNextSet}>
                Start Set {currentSet.setNumber + 1}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Team Names Modal */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent title="Edit Team Names">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              upsertMatch(
                renameMatchTeams(match, {
                  teamAName: renameA.trim() || match.teamAName,
                  teamBName: renameB.trim() || match.teamBName,
                })
              );
              setRenameOpen(false);
              toast.success("Team names updated");
            }}
            className="space-y-4"
          >
            <div className="space-y-1.5">
              <Label>Team A</Label>
              <Input value={renameA} onChange={(e) => setRenameA(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Team B</Label>
              <Input value={renameB} onChange={(e) => setRenameB(e.target.value)} required />
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setRenameOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Save Names</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Reset Confirmation Modal */}
      <Dialog open={resetConfirmOpen} onOpenChange={setResetConfirmOpen}>
        <DialogContent
          title="Reset Entire Match?"
          description="This clears all sets, scores, toss records, timeouts, and rotation state back to scheduled status."
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setResetConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                upsertMatch(resetMatch(match));
                setResetConfirmOpen(false);
                toast.info("Match reset to pre-toss setup");
              }}
            >
              Yes, Reset Match
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
