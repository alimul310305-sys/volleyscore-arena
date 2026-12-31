"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowDown, ArrowUp, Settings2, Trophy } from "lucide-react";
import { toast } from "sonner";
import {
  type PointSystemPreset,
  type TieBreakerKey,
} from "@/types/volleyball";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Label,
  SectionHeader,
  SelectField,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { calculateAllPoolStandings } from "@/lib/engines/standings";

const TIE_BREAKER_LABELS: Record<TieBreakerKey, string> = {
  wins: "Matches Won",
  match_points: "Match Points",
  set_ratio: "Set Ratio",
  set_diff: "Set Difference",
  point_ratio: "Point Ratio",
  point_diff: "Point Difference",
  head_to_head: "Head-to-Head",
};

export default function StandingsPage() {
  const params = useParams<{ id: string }>();
  const { state, hydrated, updateTournament, isAdminUnlocked } = useVolleyStore();
  const [showConfig, setShowConfig] = useState(false);

  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load pool standings."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const standingsByPool = calculateAllPoolStandings(tournament, state.matches);

  const moveTieBreaker = (idx: number, dir: -1 | 1) => {
    const next = [...tournament.rankingRules.tieBreakers];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    updateTournament(tournament.id, {
      rankingRules: { ...tournament.rankingRules, tieBreakers: next },
    });
    toast.success("Tie-breaker priority updated");
  };

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow="Live Rankings"
        number="04"
        title="Pool"
        highlight="Standings"
        description="Auto-calculated immediately from completed matches with configurable FIVB points and tie-breaker priorities."
        actions={
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowConfig((v) => !v)}
          >
            <Settings2 className="h-4 w-4" />
            Ranking Rules
          </Button>
        }
      />

      {/* Configurable Ranking & Tie-Breaker Rules */}
      {showConfig && (
        <Card className="p-5 space-y-4 border-volt/40">
          <h3 className="font-display text-xl font-extrabold uppercase">
            Ranking &amp; Tie-Breaker Configuration
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label>Point System</Label>
              <SelectField
                disabled={!isAdminUnlocked}
                value={tournament.rankingRules.preset}
                onChange={(e) => {
                  updateTournament(tournament.id, {
                    rankingRules: {
                      ...tournament.rankingRules,
                      preset: e.target.value as PointSystemPreset,
                    },
                  });
                  toast.success("Point system updated");
                }}
              >
                <option value="fivb_3_2_1_0">FIVB (3-2-1-0)</option>
                <option value="simple_2_1">Simple (2 Win / 1 Loss)</option>
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label>Qualifiers Per Pool</Label>
              <Input
                type="number"
                min={1}
                max={4}
                disabled={!isAdminUnlocked}
                value={tournament.rankingRules.qualifiersPerPool}
                onChange={(e) =>
                  updateTournament(tournament.id, {
                    rankingRules: {
                      ...tournament.rankingRules,
                      qualifiersPerPool: Math.max(1, Math.min(4, Number(e.target.value) || 1)),
                    },
                  })
                }
              />
            </div>
            <div className="space-y-1.5">
              <Label>Auto-Sync Bracket</Label>
              <p className="text-xs text-slate-400 pt-2">
                {tournament.bracketAutoSync ? "Enabled — winners update knockouts automatically." : "Manual mode"}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Tie-Breaker Order (Top = Highest Priority)</Label>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {tournament.rankingRules.tieBreakers.map((key, idx) => (
                <div
                  key={key}
                  className="flex items-center justify-between rounded-xl border border-arena-700 bg-arena-900/80 px-3 py-2 text-xs"
                >
                  <span className="font-semibold">
                    <span className="text-volt font-mono mr-1.5">{idx + 1}.</span>
                    {TIE_BREAKER_LABELS[key]}
                  </span>
                  {isAdminUnlocked && (
                    <span className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveTieBreaker(idx, -1)}
                        className="p-1 text-slate-400 hover:text-volt disabled:opacity-25"
                        aria-label={`Move ${TIE_BREAKER_LABELS[key]} up`}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === tournament.rankingRules.tieBreakers.length - 1}
                        onClick={() => moveTieBreaker(idx, 1)}
                        className="p-1 text-slate-400 hover:text-volt disabled:opacity-25"
                        aria-label={`Move ${TIE_BREAKER_LABELS[key]} down`}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}

      {/* Pool Standings Tables */}
      <div className="grid grid-cols-1 gap-6">
        {tournament.pools.map((pool) => {
          const rows = standingsByPool[pool.id] ?? [];
          return (
            <Card key={pool.id} className="overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-arena-700/80 bg-arena-800/50">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                    {pool.name}
                  </h2>
                  <Badge variant="default">
                    Top {tournament.rankingRules.qualifiersPerPool} Qualify
                  </Badge>
                </div>
                <Link
                  href={`/tournaments/${tournament.id}/fixtures`}
                  className="text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-volt"
                >
                  Fixtures →
                </Link>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-arena-900/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-arena-700/80">
                    <tr>
                      <th className="px-4 py-3 w-12">#</th>
                      <th className="px-4 py-3 min-w-[170px]">Team</th>
                      <th className="px-3 py-3 text-center">P</th>
                      <th className="px-3 py-3 text-center">W</th>
                      <th className="px-3 py-3 text-center">L</th>
                      <th className="px-3 py-3 text-center">SW–SL</th>
                      <th className="px-3 py-3 text-center">Set Diff</th>
                      <th className="px-3 py-3 text-center hidden sm:table-cell">PF–PA</th>
                      <th className="px-3 py-3 text-center hidden md:table-cell">Form</th>
                      <th className="px-4 py-3 text-right text-volt">Pts</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-arena-800/90">
                    {rows.length === 0 ? (
                      <tr>
                        <td colSpan={10} className="px-4 py-8 text-center text-slate-500">
                          No teams assigned to {pool.name}.
                        </td>
                      </tr>
                    ) : (
                      rows.map((row) => (
                        <tr
                          key={row.teamId}
                          className={
                            row.qualified
                              ? "bg-volt/[0.04] hover:bg-volt/[0.08] transition-colors"
                              : "hover:bg-arena-800/40 transition-colors"
                          }
                        >
                          <td className="px-4 py-3 font-mono font-bold">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                                row.qualified
                                  ? "bg-volt text-arena-950 font-black"
                                  : "bg-arena-800 text-slate-300"
                              }`}
                            >
                              {row.rank}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <span
                                className="h-2.5 w-2.5 rounded-full shrink-0"
                                style={{ backgroundColor: row.accentColor }}
                              />
                              <span className="font-bold text-chalk">{row.teamName}</span>
                              {row.qualified && (
                                <span className="rounded-full bg-volt/20 border border-volt/40 px-1.5 py-0.5 text-[9px] font-black uppercase text-volt">
                                  Q
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-slate-300">
                            {row.played}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-bold text-emerald-400">
                            {row.wins}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-slate-400">
                            {row.losses}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-slate-300">
                            {row.setsWon}–{row.setsLost}
                          </td>
                          <td
                            className={`px-3 py-3 text-center font-mono font-bold ${
                              row.setDiff > 0
                                ? "text-emerald-400"
                                : row.setDiff < 0
                                  ? "text-red-400"
                                  : "text-slate-400"
                            }`}
                          >
                            {row.setDiff > 0 ? `+${row.setDiff}` : row.setDiff}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-xs text-slate-400 hidden sm:table-cell">
                            {row.pointsFor}–{row.pointsAgainst}
                          </td>
                          <td className="px-3 py-3 hidden md:table-cell">
                            <div className="flex items-center justify-center gap-1">
                              {row.form.slice(-5).map((f, i) => (
                                <span
                                  key={i}
                                  className={`h-5 w-5 rounded-md text-[10px] font-black flex items-center justify-center ${
                                    f === "W"
                                      ? "bg-emerald-500/20 text-emerald-300"
                                      : "bg-red-500/20 text-red-300"
                                  }`}
                                >
                                  {f}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right font-display text-2xl font-extrabold tabular-nums text-volt">
                            {row.matchPoints}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
