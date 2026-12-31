"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  CircleDot,
  Copy,
  QrCode,
  Timer,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { ArenaEmblem } from "@/components/brand/arena-mascot";
import { RotationCourt } from "@/components/volleyball/rotation-court";
import { Badge, Button, EmptyState } from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import {
  getCurrentSetRecord,
  getLeadingTeam,
  getSetsWon,
  isMatchPoint,
  isSetPoint,
} from "@/lib/engines/scoring";
import { cn } from "@/lib/utils";

function SpectatorBoardContent() {
  const params = useParams<{ matchId: string }>();
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";

  const { state, hydrated, syncMode } = useVolleyStore();
  const [qrOpen, setQrOpen] = useState(false);
  const [showRotations, setShowRotations] = useState(false);

  const match = state.matches.find((m) => m.id === params.matchId);
  const tournament = match?.tournamentId
    ? state.tournaments.find((t) => t.id === match.tournamentId)
    : undefined;

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-arena-950">
        <ArenaEmblem size={64} animate />
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-arena-950">
        <div className="max-w-md w-full">
          <EmptyState
            icon={<ArenaEmblem size={44} />}
            title="Scoreboard Not Found"
            description="This match link is invalid or the match has been removed."
            action={
              <Link href="/live">
                <Button>Browse Live Matches</Button>
              </Link>
            }
          />
        </div>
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

  const shareUrl =
    typeof window !== "undefined"
      ? `${process.env.NEXT_PUBLIC_SITE_URL || window.location.origin}/live/${match.id}`
      : "";

  const copyShare = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success("Spectator URL copied!");
    } catch {
      toast.error("Copy failed");
    }
  };

  const statusLabel =
    match.status === "completed"
      ? "FINAL"
      : match.isPaused
        ? "PAUSED"
        : match.status === "between_sets"
          ? `END OF SET ${match.currentSet}`
          : match.status === "scheduled"
            ? "UPCOMING"
            : `LIVE · SET ${match.currentSet}`;

  return (
    <div className="min-h-screen bg-arena-950 text-chalk flex flex-col justify-between p-4 sm:p-6 lg:p-8 arena-grid">
      {/* Top Broadcast Header */}
      <header className="mx-auto w-full max-w-6xl flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {!isEmbed && (
            <Link
              href="/live"
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-arena-700 bg-arena-900 text-slate-300 hover:text-volt shrink-0"
              aria-label="Back to Live Directory"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
          )}
          <ArenaEmblem size={32} />
          <div className="min-w-0">
            <div className="font-display text-lg sm:text-xl font-extrabold uppercase tracking-tight truncate">
              {match.tournamentName || "VolleyScore Arena"}
            </div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400 truncate">
              {match.roundLabel}
              {match.court ? ` · ${match.court}` : ""}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Badge
            variant={
              match.status === "completed"
                ? "emerald"
                : match.status === "live" && !match.isPaused
                  ? "live"
                  : match.isPaused
                    ? "orange"
                    : "default"
            }
          >
            {match.status === "live" && !match.isPaused && (
              <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-pulse-subtle" />
            )}
            {statusLabel}
          </Badge>

          <span className="hidden sm:inline-flex rounded-full border border-arena-700 bg-arena-900 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Read-Only
          </span>

          <Button
            size="sm"
            variant="secondary"
            onClick={() => setQrOpen(true)}
            title="Show spectator QR code"
          >
            <QrCode className="h-4 w-4" />
            <span className="hidden sm:inline">QR</span>
          </Button>
          <Button size="sm" variant="outline" onClick={copyShare} title="Copy link">
            <Copy className="h-4 w-4" />
          </Button>
        </div>
      </header>

      {/* Main Broadcast Scoreboard */}
      <main className="mx-auto w-full max-w-6xl my-6 sm:my-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-4 sm:gap-6 items-stretch">
          {(["A", "B"] as const).map((side, idx) => {
            const name = side === "A" ? match.teamAName : match.teamBName;
            const score = side === "A" ? currentSet.scoreA : currentSet.scoreB;
            const setsWon = side === "A" ? setsA : setsB;
            const toLeft = Math.max(
              0,
              maxTO - (side === "A" ? currentSet.timeoutsA : currentSet.timeoutsB)
            );
            const isServing = match.servingTeam === side && match.status === "live";
            const isLeading = leading === side;
            const hasMatchPt = side === "A" ? matchPtA : matchPtB;
            const hasSetPt = side === "A" ? setPtA : setPtB;
            const isWinner = match.winner === side;

            const panel = (
              <div
                key={side}
                className={cn(
                  "rounded-[28px] border-2 p-6 sm:p-8 flex flex-col items-center justify-between gap-4 text-center transition-all",
                  side === "A"
                    ? "bg-gradient-to-b from-blue-950/70 via-arena-900 to-arena-950"
                    : "bg-gradient-to-b from-orange-950/65 via-arena-900 to-arena-950",
                  isLeading || isWinner
                    ? side === "A"
                      ? "border-teamA glow-team-a"
                      : "border-court glow-team-b"
                    : "border-arena-700"
                )}
              >
                <div className="space-y-2 w-full">
                  <div className="flex items-center justify-center gap-2 min-h-[24px]">
                    {isServing && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-volt text-arena-950 px-3 py-0.5 text-[11px] font-black uppercase tracking-wider">
                        <CircleDot className="h-3.5 w-3.5" />
                        Serving
                      </span>
                    )}
                    {hasMatchPt && (
                      <span className="rounded-full bg-red-500 text-white px-3 py-0.5 text-[11px] font-black uppercase animate-pulse-subtle">
                        Match Point
                      </span>
                    )}
                    {!hasMatchPt && hasSetPt && (
                      <span className="rounded-full bg-amber-400 text-arena-950 px-3 py-0.5 text-[11px] font-black uppercase">
                        Set Point
                      </span>
                    )}
                    {isWinner && (
                      <span className="rounded-full bg-amber-400 text-arena-950 px-3 py-0.5 text-[11px] font-black uppercase">
                        Winner
                      </span>
                    )}
                  </div>

                  <h1 className="font-display text-3xl sm:text-5xl font-extrabold uppercase tracking-tight leading-none truncate">
                    {name}
                  </h1>
                </div>

                <div
                  className={cn(
                    "font-display text-[112px] sm:text-[156px] lg:text-[184px] font-extrabold tabular-nums leading-[0.82] select-none py-2",
                    isLeading || isWinner ? "text-chalk" : "text-slate-300"
                  )}
                >
                  {match.status === "scheduled" ? "0" : score}
                </div>

                <div className="w-full flex items-center justify-between pt-4 border-t border-arena-800/90 text-xs font-bold uppercase tracking-wider">
                  <span className="rounded-full bg-arena-900 border border-arena-700 px-3 py-1 font-mono text-slate-200">
                    Sets Won: <strong className="text-volt">{setsWon}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-slate-300">
                    <Timer className="h-3.5 w-3.5 text-slate-400" />
                    <span className="flex gap-1">
                      {Array.from({ length: maxTO }).map((_, i) => (
                        <span
                          key={i}
                          className={cn(
                            "h-2.5 w-2.5 rounded-full",
                            i < toLeft ? "bg-volt" : "bg-arena-700"
                          )}
                        />
                      ))}
                    </span>
                    <span className="font-mono text-[11px]">
                      TO {toLeft}/{maxTO}
                    </span>
                  </span>
                </div>
              </div>
            );

            if (idx === 0) {
              return (
                <React.Fragment key="pair-left">
                  {panel}
                  <div className="flex md:flex-col items-center justify-center gap-3 px-1">
                    <div className="rounded-2xl bg-volt text-arena-950 px-4 py-2 text-center shadow-lg">
                      <div className="text-[10px] font-black uppercase tracking-widest">
                        Set
                      </div>
                      <div className="font-display text-3xl sm:text-4xl font-extrabold leading-none">
                        {match.currentSet}
                      </div>
                    </div>
                    <div className="text-center">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500">
                        Target
                      </div>
                      <div className="font-mono text-sm font-bold text-slate-300">
                        {currentSet.targetScore}
                      </div>
                    </div>
                  </div>
                </React.Fragment>
              );
            }
            return panel;
          })}
        </div>

        {/* Completed & Active Set Scores Ribbon */}
        {match.sets.length > 0 && (
          <div className="flex flex-wrap items-center justify-center gap-3">
            {match.sets.map((s) => (
              <div
                key={s.setNumber}
                className={cn(
                  "rounded-2xl border px-5 py-2.5 text-center min-w-[116px]",
                  s.setNumber === match.currentSet && match.status !== "completed"
                    ? "border-volt bg-volt/10"
                    : "border-arena-800 bg-arena-900/80"
                )}
              >
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                  Set {s.setNumber}
                </div>
                <div className="font-display text-2xl font-extrabold tabular-nums">
                  <span className={s.winner === "A" ? "text-teamA" : "text-chalk"}>
                    {s.scoreA}
                  </span>
                  <span className="text-slate-600 mx-1.5">–</span>
                  <span className={s.winner === "B" ? "text-court" : "text-chalk"}>
                    {s.scoreB}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Collapsible Read-Only Rotations */}
        {match.sets.length > 0 && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowRotations((v) => !v)}
              >
                <Users className="h-4 w-4" />
                {showRotations ? "Hide Court Rotations" : "View Court Rotations"}
              </Button>
            </div>
            {showRotations && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <RotationCourt
                  teamName={match.teamAName}
                  teamColor={match.teamAColor}
                  rotation={currentSet.rotationA}
                  isServing={match.servingTeam === "A"}
                  roster={rosterA}
                  readOnly
                  compact
                />
                <RotationCourt
                  teamName={match.teamBName}
                  teamColor={match.teamBColor}
                  rotation={currentSet.rotationB}
                  isServing={match.servingTeam === "B"}
                  roster={rosterB}
                  readOnly
                  compact
                />
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer Sync Pill */}
      <footer className="mx-auto w-full max-w-6xl flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse-subtle" />
          Auto-syncing ({syncMode === "supabase" ? "Supabase Realtime" : "Local Multi-Tab"})
        </span>
        <span>VolleyScore Arena · Public Read-Only Scoreboard</span>
      </footer>

      {/* Spectator QR Code Dialog */}
      <Dialog open={qrOpen} onOpenChange={setQrOpen}>
        <DialogContent
          title="Scan For Live Scoreboard"
          description="Spectators can scan this QR code on their phone to follow every rally live — no login required."
        >
          <div className="flex flex-col items-center gap-4 py-2">
            <div className="rounded-3xl bg-white p-5 shadow-xl">
              <QRCodeSVG value={shareUrl || "https://volleyscore-arena.vercel.app"} size={210} />
            </div>
            <code className="w-full truncate rounded-xl bg-arena-950 border border-arena-700 px-3 py-2 text-xs font-mono text-slate-300 text-center">
              {shareUrl}
            </code>
            <Button onClick={copyShare} className="w-full">
              <Copy className="h-4 w-4" />
              Copy Shareable URL
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function PublicScoreboardPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-arena-950">
          <ArenaEmblem size={64} animate />
        </div>
      }
    >
      <SpectatorBoardContent />
    </Suspense>
  );
}
