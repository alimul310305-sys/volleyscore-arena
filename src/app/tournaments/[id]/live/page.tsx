"use client";

import React, { Suspense } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { ArrowLeft, Award, Radio } from "lucide-react";
import { ArenaEmblem } from "@/components/brand/arena-mascot";
import { Badge, Button, Card, EmptyState } from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { getTournamentPodium } from "@/lib/engines/bracket";
import { getCurrentSetRecord, getSetsWon } from "@/lib/engines/scoring";
import { calculateAllPoolStandings } from "@/lib/engines/standings";

function TournamentLiveContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const isEmbed = searchParams.get("embed") === "1";

  const { state, hydrated, syncMode } = useVolleyStore();
  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-arena-950">
        <ArenaEmblem size={64} animate />
      </div>
    );
  }

  if (!tournament) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-arena-950">
        <EmptyState
          icon={<ArenaEmblem size={44} />}
          title="Tournament Not Found"
          description="This tournament live feed could not be found."
          action={
            <Link href="/live">
              <Button>View Live Matches</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const tMatches = state.matches.filter((m) => m.tournamentId === tournament.id);
  const liveMatches = tMatches.filter(
    (m) => m.status === "live" || m.status === "between_sets"
  );
  const knockouts = tMatches.filter((m) => m.stage !== "pool" && m.stage !== "friendly");
  const standings = calculateAllPoolStandings(tournament, state.matches);
  const podium = getTournamentPodium(tournament.id, state.matches);

  return (
    <div className="min-h-screen bg-arena-950 text-chalk p-4 sm:p-6 lg:p-8 arena-grid">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <header className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-arena-800">
          <div className="flex items-center gap-3 min-w-0">
            {!isEmbed && (
              <Link
                href={`/tournaments/${tournament.id}`}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-arena-700 bg-arena-900 text-slate-300 hover:text-volt shrink-0"
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
            )}
            <ArenaEmblem size={34} />
            <div className="min-w-0">
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold uppercase tracking-tight truncate">
                {tournament.name}
              </h1>
              <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">
                Public Live Tournament Center · Read-Only
              </p>
            </div>
          </div>

          <Badge variant={syncMode === "supabase" ? "emerald" : "default"}>
            <span className="h-1.5 w-1.5 rounded-full bg-current animate-pulse-subtle" />
            {syncMode === "supabase" ? "Realtime Live" : "Auto-Sync"}
          </Badge>
        </header>

        {/* Podium */}
        {podium.champion && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-2xl bg-amber-400 text-arena-950 p-4 text-center">
              <Award className="h-5 w-5 mx-auto" />
              <div className="text-[10px] font-black uppercase tracking-widest">Champion</div>
              <div className="font-display text-2xl font-extrabold uppercase">
                {podium.champion.name}
              </div>
            </div>
            <div className="rounded-2xl chalk-card p-4 text-center">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-600 mt-5">
                Runner-Up
              </div>
              <div className="font-display text-2xl font-extrabold uppercase">
                {podium.runnerUp?.name ?? "—"}
              </div>
            </div>
            <div className="rounded-2xl bg-court text-white p-4 text-center">
              <div className="text-[10px] font-black uppercase tracking-widest text-orange-100 mt-5">
                Third Place
              </div>
              <div className="font-display text-2xl font-extrabold uppercase">
                {podium.thirdPlace?.name ?? "—"}
              </div>
            </div>
          </div>
        )}

        {/* Live Matches */}
        {liveMatches.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-extrabold uppercase flex items-center gap-2">
              <Radio className="h-5 w-5 text-red-400" />
              Live On Court
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {liveMatches.map((m) => {
                const cur = getCurrentSetRecord(m);
                const { setsA, setsB } = getSetsWon(m);
                return (
                  <Link key={m.id} href={`/live/${m.id}`} className="block">
                    <Card className="p-5 border-volt/50 hover:border-volt transition-colors space-y-3">
                      <div className="flex items-center justify-between">
                        <Badge variant="live">Set {m.currentSet}</Badge>
                        <span className="text-xs text-slate-400">{m.roundLabel}</span>
                      </div>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
                        <div>
                          <div className="font-display text-xl font-bold uppercase text-blue-300 truncate">
                            {m.teamAName}
                          </div>
                          <div className="font-display text-5xl font-extrabold tabular-nums">
                            {cur.scoreA}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">Sets {setsA}</div>
                        </div>
                        <span className="text-slate-600 font-bold">–</span>
                        <div>
                          <div className="font-display text-xl font-bold uppercase text-orange-300 truncate">
                            {m.teamBName}
                          </div>
                          <div className="font-display text-5xl font-extrabold tabular-nums">
                            {cur.scoreB}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">Sets {setsB}</div>
                        </div>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Knockout Snapshot */}
        {knockouts.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-display text-2xl font-extrabold uppercase">Knockout Matches</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {knockouts.map((m) => {
                const { setsA, setsB } = getSetsWon(m);
                return (
                  <Link key={m.id} href={`/live/${m.id}`}>
                    <Card className="p-4 space-y-2 hover:border-volt/50 transition-colors h-full">
                      <div className="flex items-center justify-between text-[10px] font-bold uppercase text-slate-400">
                        <span>{m.roundLabel}</span>
                        <Badge variant={m.status === "completed" ? "emerald" : "muted"}>
                          {m.status}
                        </Badge>
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between font-display text-lg font-bold uppercase">
                          <span className="truncate">{m.teamAName}</span>
                          <span className="text-volt tabular-nums">
                            {m.sets.length ? setsA : "—"}
                          </span>
                        </div>
                        <div className="flex justify-between font-display text-lg font-bold uppercase">
                          <span className="truncate">{m.teamBName}</span>
                          <span className="text-court tabular-nums">
                            {m.sets.length ? setsB : "—"}
                          </span>
                        </div>
                      </div>
                    </Card>
                  </Link>
                );
              })}
            </div>
          </section>
        )}

        {/* Compact Pool Standings */}
        <section className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold uppercase">Pool Standings</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tournament.pools.map((pool) => {
              const rows = standings[pool.id] ?? [];
              return (
                <Card key={pool.id} className="overflow-hidden">
                  <div className="px-4 py-2.5 bg-arena-800/60 border-b border-arena-700 font-display text-xl font-extrabold uppercase">
                    {pool.name}
                  </div>
                  <table className="w-full text-xs">
                    <thead className="text-slate-400 uppercase border-b border-arena-800">
                      <tr>
                        <th className="px-3 py-2 text-left">#</th>
                        <th className="px-3 py-2 text-left">Team</th>
                        <th className="px-2 py-2 text-center">W–L</th>
                        <th className="px-2 py-2 text-center">SD</th>
                        <th className="px-3 py-2 text-right text-volt">Pts</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-arena-800/70">
                      {rows.map((r) => (
                        <tr key={r.teamId} className={r.qualified ? "bg-volt/[0.05]" : ""}>
                          <td className="px-3 py-2 font-mono font-bold">{r.rank}</td>
                          <td className="px-3 py-2 font-semibold">{r.teamName}</td>
                          <td className="px-2 py-2 text-center font-mono">
                            {r.wins}–{r.losses}
                          </td>
                          <td className="px-2 py-2 text-center font-mono">
                            {r.setDiff > 0 ? `+${r.setDiff}` : r.setDiff}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-bold text-volt">
                            {r.matchPoints}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </Card>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function TournamentPublicLivePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-arena-950">
          <ArenaEmblem size={64} animate />
        </div>
      }
    >
      <TournamentLiveContent />
    </Suspense>
  );
}
