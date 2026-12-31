"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Award, Download, Trophy } from "lucide-react";
import { toast } from "sonner";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeader,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { getTournamentPodium } from "@/lib/engines/bracket";
import { getSetsWon } from "@/lib/engines/scoring";
import { calculateAllPoolStandings } from "@/lib/engines/standings";
import { downloadFile, formatShortDate } from "@/lib/utils";

export default function TournamentResultsPage() {
  const params = useParams<{ id: string }>();
  const { state, hydrated } = useVolleyStore();

  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load results."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const podium = getTournamentPodium(tournament.id, state.matches);
  const completed = state.matches
    .filter((m) => m.tournamentId === tournament.id && m.status === "completed")
    .sort((a, b) => (b.completedAt ?? b.updatedAt).localeCompare(a.completedAt ?? a.updatedAt));
  const standingsByPool = calculateAllPoolStandings(tournament, state.matches);

  const exportCsv = () => {
    const header = "Round,Stage,Team A,Team B,Sets A,Sets B,Set Scores,Winner\n";
    const rows = completed
      .map((m) => {
        const { setsA, setsB } = getSetsWon(m);
        const setStr = m.sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(" ");
        const winnerName =
          m.winner === "A" ? m.teamAName : m.winner === "B" ? m.teamBName : "";
        return `"${m.roundLabel}","${m.stage}","${m.teamAName}","${m.teamBName}",${setsA},${setsB},"${setStr}","${winnerName}"`;
      })
      .join("\n");
    downloadFile(
      `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-results.csv`,
      header + rows,
      "text/csv"
    );
    toast.success("CSV results exported");
  };

  return (
    <div className="space-y-6">
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow={`${formatShortDate(tournament.date)} · Official Honours`}
        number="06"
        title="Tournament"
        highlight="Results"
        description="Final podium honours, pool winners, and complete official match scorelines."
        actions={
          <Button variant="secondary" size="sm" onClick={exportCsv}>
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
        }
      />

      {/* Podium */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-6 text-center bg-gradient-to-b from-amber-400/20 to-arena-850 border-amber-400/50 space-y-2">
          <Award className="h-8 w-8 text-amber-400 mx-auto" />
          <div className="text-xs font-black uppercase tracking-[0.2em] text-amber-300">
            Champion · 1st
          </div>
          <div className="font-display text-4xl font-extrabold uppercase">
            {podium.champion?.name ?? "To Be Decided"}
          </div>
        </Card>
        <Card className="p-6 text-center bg-gradient-to-b from-slate-300/15 to-arena-850 border-slate-400/40 space-y-2">
          <Award className="h-8 w-8 text-slate-300 mx-auto" />
          <div className="text-xs font-black uppercase tracking-[0.2em] text-slate-300">
            Runner-Up · 2nd
          </div>
          <div className="font-display text-4xl font-extrabold uppercase">
            {podium.runnerUp?.name ?? "To Be Decided"}
          </div>
        </Card>
        <Card className="p-6 text-center bg-gradient-to-b from-court/20 to-arena-850 border-court/45 space-y-2">
          <Award className="h-8 w-8 text-court mx-auto" />
          <div className="text-xs font-black uppercase tracking-[0.2em] text-orange-300">
            Third Place · 3rd
          </div>
          <div className="font-display text-4xl font-extrabold uppercase">
            {podium.thirdPlace?.name ?? "To Be Decided"}
          </div>
        </Card>
      </div>

      {/* Pool Winners Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {tournament.pools.map((pool) => {
          const top = standingsByPool[pool.id]?.[0];
          return (
            <Card key={pool.id} className="p-4 space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {pool.name} Winner
              </div>
              <div className="font-display text-2xl font-extrabold uppercase text-volt truncate">
                {top && top.played > 0 ? top.teamName : "Pending"}
              </div>
              {top && top.played > 0 && (
                <div className="text-xs font-mono text-slate-400">
                  {top.wins}W–{top.losses}L · {top.setsWon}–{top.setsLost} sets
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Completed Matches Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-arena-700/80 flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase">
            Completed Matches ({completed.length})
          </h2>
        </div>
        {completed.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No completed matches recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-arena-900/80 text-[11px] font-extrabold uppercase tracking-wider text-slate-400 border-b border-arena-700/80">
                <tr>
                  <th className="px-4 py-3">Round</th>
                  <th className="px-4 py-3">Matchup</th>
                  <th className="px-4 py-3 text-center">Sets</th>
                  <th className="px-4 py-3">Scores</th>
                  <th className="px-4 py-3 text-right">Winner</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-arena-800">
                {completed.map((m) => {
                  const { setsA, setsB } = getSetsWon(m);
                  const winnerName = m.winner === "A" ? m.teamAName : m.teamBName;
                  return (
                    <tr key={m.id} className="hover:bg-arena-800/40">
                      <td className="px-4 py-3 text-xs font-bold uppercase text-slate-400 whitespace-nowrap">
                        {m.roundLabel}
                      </td>
                      <td className="px-4 py-3 font-semibold whitespace-nowrap">
                        {m.teamAName} <span className="text-slate-500">vs</span> {m.teamBName}
                      </td>
                      <td className="px-4 py-3 text-center font-mono font-bold text-chalk">
                        {setsA}–{setsB}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-300">
                        {m.sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(" · ")}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <Badge variant="default">{winnerName}</Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
