"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowUpRight,
  Calendar,
  CircleDot,
  Flame,
  Plus,
  Radio,
  Sparkles,
  Trophy,
  Users,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { ArenaEmblem } from "@/components/brand/arena-mascot";
import {
  Badge,
  Button,
  Card,
  EyebrowPill,
  Input,
  Label,
} from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { getCurrentSetRecord, getSetsWon } from "@/lib/engines/scoring";
import { formatShortDate } from "@/lib/utils";

export default function HomeDashboardPage() {
  const router = useRouter();
  const {
    state,
    hydrated,
    createQuickExhibitionMatch,
    loadDemoTournament,
    isAdminUnlocked,
  } = useVolleyStore();

  const [quickOpen, setQuickOpen] = useState(false);
  const [quickA, setQuickA] = useState("Cobalt Spikers");
  const [quickB, setQuickB] = useState("Sunset Aces");
  const [quickCourt, setQuickCourt] = useState("Center Court");

  const liveMatches = state.matches.filter(
    (m) => m.status === "live" || m.status === "between_sets"
  );
  const featuredLive = liveMatches[0] ?? null;
  const completedCount = state.matches.filter((m) => m.status === "completed").length;
  const totalTeams = state.tournaments.reduce((sum, t) => sum + t.teams.length, 0);
  const upcomingMatches = state.matches
    .filter((m) => m.status === "scheduled" && !m.teamAId.startsWith("tbd_"))
    .slice(0, 6);

  const handleQuickMatch = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createQuickExhibitionMatch({
      teamAName: quickA,
      teamBName: quickB,
      court: quickCourt,
    });
    toast.success("Exhibition match created — proceed to toss!");
    setQuickOpen(false);
    router.push(`/scoring/${created.id}`);
  };

  if (!hydrated) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-72 rounded-3xl bg-arena-850/70" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-arena-850/70" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Energetic Varsity Club Hero */}
      <section className="relative rounded-[28px] border border-arena-700/90 bg-gradient-to-br from-arena-950 via-arena-850 to-arena-800 p-6 sm:p-10 lg:p-12 overflow-hidden">
        {/* Bold geometric color accent streaks */}
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-court/25 blur-[90px]" />
        <div className="pointer-events-none absolute -left-20 -bottom-24 h-72 w-72 rounded-full bg-teamA/25 blur-[90px]" />
        <div className="pointer-events-none absolute right-8 bottom-4 hidden lg:block opacity-20">
          <ArenaEmblem size={210} />
        </div>

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <EyebrowPill tone="volt">VolleyScore Arena</EyebrowPill>
              {liveMatches.length > 0 && (
                <Badge variant="live">
                  <span className="h-1.5 w-1.5 rounded-full bg-red-400 animate-pulse-subtle" />
                  {liveMatches.length} Live On Court
                </Badge>
              )}
            </div>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl font-extrabold uppercase tracking-tight leading-[0.92]">
              Call Every <span className="text-court">Rally.</span>
              <br />
              Run The <span className="text-volt">Bracket.</span>
            </h1>

            <p className="text-base sm:text-lg text-slate-300 max-w-xl leading-relaxed">
              Live courtside volleyball scoring, FIVB 6-position rotations, toss &amp; timeout
              tracking, round-robin pool standings, and QR-powered spectator scoreboards — built
              for energetic clubs and serious tournaments.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button
                size="lg"
                onClick={() => setQuickOpen(true)}
                disabled={!isAdminUnlocked}
                className="rounded-full pl-6 pr-2 gap-3"
              >
                <span>Quick Live Match</span>
                <span className="h-8 w-8 rounded-full bg-arena-950 text-volt flex items-center justify-center">
                  <Zap className="h-4 w-4" />
                </span>
              </Button>

              <Link
                href="/tournaments/new"
                className="inline-flex items-center gap-3 rounded-full bg-chalk pl-6 pr-2 h-12 text-sm font-extrabold uppercase tracking-wider text-arena-950 hover:bg-white transition-colors"
              >
                <span>Create Tournament</span>
                <span className="h-8 w-8 rounded-full bg-arena-950 text-chalk flex items-center justify-center">
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </Link>

              <Link
                href="/live"
                className="inline-flex items-center gap-2 rounded-full border border-arena-600 bg-arena-900/60 px-5 h-12 text-sm font-bold uppercase tracking-wider text-chalk hover:border-volt hover:text-volt transition-colors"
              >
                <Radio className="h-4 w-4 text-red-400" />
                Spectator View
              </Link>
            </div>
          </div>

          {/* Featured Live Broadcast Card */}
          <div className="lg:col-span-5">
            {featuredLive ? (
              <div className="rounded-3xl border border-arena-600/80 bg-arena-950/90 p-5 sm:p-6 space-y-4 shadow-2xl">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-red-300">
                    <span className="h-2 w-2 rounded-full bg-red-500 animate-pulse-subtle" />
                    {featuredLive.status === "between_sets"
                      ? "Between Sets"
                      : featuredLive.isPaused
                        ? "Paused"
                        : "Featured Live"}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {featuredLive.roundLabel}
                  </span>
                </div>

                {(() => {
                  const cur = getCurrentSetRecord(featuredLive);
                  const { setsA, setsB } = getSetsWon(featuredLive);
                  return (
                    <>
                      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2">
                        <div className="text-center space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-blue-300">
                            {featuredLive.servingTeam === "A" && (
                              <CircleDot className="h-3.5 w-3.5 text-volt" />
                            )}
                            <span className="truncate max-w-[120px]">
                              {featuredLive.teamAName}
                            </span>
                          </div>
                          <div className="font-display text-6xl font-extrabold tabular-nums leading-none text-chalk">
                            {cur.scoreA}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            Sets: {setsA}
                          </div>
                        </div>

                        <div className="flex flex-col items-center gap-1">
                          <span className="rounded-full bg-volt/15 border border-volt/35 px-2.5 py-0.5 text-[10px] font-black uppercase text-volt">
                            Set {featuredLive.currentSet}
                          </span>
                          <span className="text-xs font-black text-slate-500">VS</span>
                        </div>

                        <div className="text-center space-y-1">
                          <div className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-orange-300">
                            <span className="truncate max-w-[120px]">
                              {featuredLive.teamBName}
                            </span>
                            {featuredLive.servingTeam === "B" && (
                              <CircleDot className="h-3.5 w-3.5 text-volt" />
                            )}
                          </div>
                          <div className="font-display text-6xl font-extrabold tabular-nums leading-none text-chalk">
                            {cur.scoreB}
                          </div>
                          <div className="text-[11px] font-mono text-slate-400">
                            Sets: {setsB}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-arena-800">
                        <Link
                          href={`/scoring/${featuredLive.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-volt py-2.5 text-xs font-extrabold uppercase tracking-wider text-arena-950 hover:bg-volt-light transition-colors"
                        >
                          <Activity className="h-3.5 w-3.5" />
                          Open Console
                        </Link>
                        <Link
                          href={`/live/${featuredLive.id}`}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-arena-700 bg-arena-900 py-2.5 text-xs font-extrabold uppercase tracking-wider text-chalk hover:border-volt transition-colors"
                        >
                          <Radio className="h-3.5 w-3.5 text-red-400" />
                          Live Board
                        </Link>
                      </div>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="rounded-3xl border border-arena-700 bg-arena-950/75 p-6 text-center space-y-3">
                <div className="mx-auto flex justify-center">
                  <ArenaEmblem size={68} animate />
                </div>
                <h3 className="font-display text-2xl font-extrabold uppercase">
                  Ready For First Serve
                </h3>
                <p className="text-sm text-slate-400">
                  Launch a quick match or load the 16-team Championship Cup demo to test live
                  scoring right away.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" onClick={() => setQuickOpen(true)}>
                    Start Exhibition
                  </Button>
                  <Button size="sm" variant="secondary" onClick={loadDemoTournament}>
                    Load Demo Cup
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Horizontal Sports Club Marquee Ticker */}
      <div className="overflow-hidden marquee-mask rounded-full border border-arena-700/70 bg-arena-950/70 py-2.5">
        <div className="flex w-max animate-marquee items-center gap-8 px-6 text-xs font-extrabold uppercase tracking-[0.2em] text-slate-300">
          {[
            "Best of 5 & 3 Formats",
            "Target Up To 60 Points",
            "FIVB 6-Position Rotation",
            "2 Timeouts Per Set",
            "4-Pool Semifinal Auto-Bracket",
            "QR Code Spectator Board",
            "Instant Multi-Tab Live Sync",
            "Supabase Realtime Ready",
            "Best of 5 & 3 Formats",
            "Target Up To 60 Points",
            "FIVB 6-Position Rotation",
            "2 Timeouts Per Set",
            "4-Pool Semifinal Auto-Bracket",
            "QR Code Spectator Board",
            "Instant Multi-Tab Live Sync",
            "Supabase Realtime Ready",
          ].map((label, idx) => (
            <span key={idx} className="inline-flex items-center gap-3 whitespace-nowrap">
              <Sparkles className="h-3.5 w-3.5 text-volt" />
              {label}
            </span>
          ))}
        </div>
      </div>

      {/* Color-Blocked KPI Row (Chalk + Volt + Navy contrast!) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl chalk-card p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-600">
            <span>Tournaments</span>
            <Trophy className="h-4 w-4 text-court" />
          </div>
          <div className="font-display text-5xl font-extrabold tabular-nums text-arena-950 leading-none">
            {state.tournaments.length}
          </div>
          <div className="text-xs font-medium text-slate-600">Active &amp; archived events</div>
        </div>

        <div className="rounded-3xl bg-volt text-arena-950 p-5 flex flex-col justify-between gap-2 border border-volt-dark/40">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-arena-900">
            <span>Live Now</span>
            <Flame className="h-4 w-4 text-arena-950" />
          </div>
          <div className="font-display text-5xl font-extrabold tabular-nums leading-none">
            {liveMatches.length}
          </div>
          <div className="text-xs font-semibold text-arena-900/80">Streaming to spectators</div>
        </div>

        <Card className="rounded-3xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
            <span>Teams Registered</span>
            <Users className="h-4 w-4 text-teamA" />
          </div>
          <div className="font-display text-5xl font-extrabold tabular-nums text-chalk leading-none">
            {totalTeams}
          </div>
          <div className="text-xs text-slate-400">Across all tournament pools</div>
        </Card>

        <Card className="rounded-3xl p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-xs font-extrabold uppercase tracking-wider text-slate-400">
            <span>Completed</span>
            <Calendar className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="font-display text-5xl font-extrabold tabular-nums text-chalk leading-none">
            {completedCount}
          </div>
          <div className="text-xs text-slate-400">Matches recorded &amp; ranked</div>
        </Card>
      </section>

      {/* Active Tournaments */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <EyebrowPill tone="orange">01 · Club Events</EyebrowPill>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold uppercase tracking-tight mt-2">
              Your <span className="text-volt">Tournaments</span>
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {state.tournaments.length === 0 && (
              <Button variant="secondary" size="sm" onClick={loadDemoTournament}>
                Load Demo Cup
              </Button>
            )}
            <Link href="/tournaments/new">
              <Button size="sm">
                <Plus className="h-4 w-4" />
                New Tournament
              </Button>
            </Link>
          </div>
        </div>

        {state.tournaments.length === 0 ? (
          <Card className="p-8 text-center border-dashed space-y-3">
            <p className="text-slate-300 font-semibold">No tournaments yet.</p>
            <div className="flex flex-wrap justify-center gap-2">
              <Link href="/tournaments/new">
                <Button>Create Your First Tournament</Button>
              </Link>
              <Button variant="secondary" onClick={loadDemoTournament}>
                Load 16-Team Demo Cup
              </Button>
            </div>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.tournaments.map((t) => {
              const tMatches = state.matches.filter((m) => m.tournamentId === t.id);
              const tCompleted = tMatches.filter((m) => m.status === "completed").length;
              const tLive = tMatches.filter(
                (m) => m.status === "live" || m.status === "between_sets"
              ).length;
              const pct =
                tMatches.length > 0 ? Math.round((tCompleted / tMatches.length) * 100) : 0;

              return (
                <Card
                  key={t.id}
                  className="p-6 hover:border-volt/50 transition-all flex flex-col justify-between gap-5"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 mb-1.5">
                          <Badge
                            variant={
                              t.status === "in_progress"
                                ? "live"
                                : t.status === "completed"
                                  ? "emerald"
                                  : "blue"
                            }
                          >
                            {t.status.replace("_", " ")}
                          </Badge>
                          {tLive > 0 && <Badge variant="default">{tLive} Live</Badge>}
                        </div>
                        <h3 className="font-display text-3xl font-extrabold uppercase tracking-tight leading-none">
                          {t.name}
                        </h3>
                      </div>
                      <span className="text-xs font-mono text-slate-400 shrink-0">
                        {formatShortDate(t.date)}
                      </span>
                    </div>

                    {t.location && (
                      <p className="text-xs font-medium text-slate-400">{t.location}</p>
                    )}

                    <div className="grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-xl bg-arena-900/80 border border-arena-800 p-2.5">
                        <div className="font-display text-2xl font-extrabold text-volt">
                          {t.pools.length}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Pools
                        </div>
                      </div>
                      <div className="rounded-xl bg-arena-900/80 border border-arena-800 p-2.5">
                        <div className="font-display text-2xl font-extrabold text-teamA">
                          {t.teams.length}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Teams
                        </div>
                      </div>
                      <div className="rounded-xl bg-arena-900/80 border border-arena-800 p-2.5">
                        <div className="font-display text-2xl font-extrabold text-court">
                          {tCompleted}/{tMatches.length}
                        </div>
                        <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                          Matches
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        <span>Progress</span>
                        <span className="text-volt">{pct}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-arena-900 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-teamA via-volt to-court transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link href={`/tournaments/${t.id}`} className="flex-1">
                      <Button variant="default" size="sm" className="w-full">
                        Manage Event
                      </Button>
                    </Link>
                    <Link href={`/tournaments/${t.id}/standings`}>
                      <Button variant="secondary" size="sm">
                        Standings
                      </Button>
                    </Link>
                    <Link href={`/tournaments/${t.id}/bracket`}>
                      <Button variant="outline" size="sm">
                        Bracket
                      </Button>
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming Ready Fixtures */}
      {upcomingMatches.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-3">
            <div>
              <EyebrowPill tone="blue">02 · Up Next</EyebrowPill>
              <h2 className="font-display text-3xl font-extrabold uppercase tracking-tight mt-2">
                Ready To <span className="text-court">Serve</span>
              </h2>
            </div>
            <Link href="/scoring" className="text-xs font-bold uppercase tracking-wider text-volt hover:underline">
              All Matches →
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {upcomingMatches.map((m) => (
              <Card
                key={m.id}
                className="p-4 flex flex-col justify-between gap-3 hover:border-arena-600 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  <span className="truncate">{m.roundLabel}</span>
                  {m.court && <span className="text-slate-500">{m.court}</span>}
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.teamAColor }}
                    />
                    <span className="font-display text-xl font-bold uppercase truncate">
                      {m.teamAName}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: m.teamBColor }}
                    />
                    <span className="font-display text-xl font-bold uppercase truncate">
                      {m.teamBName}
                    </span>
                  </div>
                </div>
                <Link href={`/scoring/${m.id}`}>
                  <Button variant="secondary" size="sm" className="w-full">
                    Setup Toss &amp; Score
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        </section>
      )}

      {/* Quick Exhibition Modal */}
      <Dialog open={quickOpen} onOpenChange={setQuickOpen}>
        <DialogContent
          title="Quick Live Match"
          description="Start a standalone match immediately with toss setup, timeouts, and 6-position rotation."
        >
          <form onSubmit={handleQuickMatch} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="quick-a">Team A Name</Label>
              <Input
                id="quick-a"
                value={quickA}
                onChange={(e) => setQuickA(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-b">Team B Name</Label>
              <Input
                id="quick-b"
                value={quickB}
                onChange={(e) => setQuickB(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="quick-court">Court / Venue</Label>
              <Input
                id="quick-court"
                value={quickCourt}
                onChange={(e) => setQuickCourt(e.target.value)}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setQuickOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Proceed to Toss</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
