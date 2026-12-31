"use client";

import React from "react";
import Link from "next/link";
import { Radio, Tv } from "lucide-react";
import {
  Badge,
  Card,
  EmptyState,
  SectionHeader,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { getCurrentSetRecord, getSetsWon } from "@/lib/engines/scoring";

export default function PublicLiveDirectoryPage() {
  const { state, hydrated, syncMode } = useVolleyStore();

  const liveMatches = state.matches.filter(
    (m) => m.status === "live" || m.status === "between_sets"
  );
  const recentMatches = state.matches
    .filter((m) => m.status === "completed")
    .slice(0, 6);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;

  return (
    <div className="space-y-8">
      <SectionHeader
        eyebrow={`Public Spectator Hub · ${syncMode === "supabase" ? "Supabase Realtime" : "Local Multi-Tab Sync"}`}
        title="Live"
        highlight="Scoreboards"
        description="Open any match below for a read-only, mobile-friendly broadcast scoreboard with QR code sharing. No login required."
      />

      {/* Live Now */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500 animate-pulse-subtle" />
          Live On Court ({liveMatches.length})
        </h2>

        {liveMatches.length === 0 ? (
          <EmptyState
            icon={<Tv className="h-6 w-6" />}
            title="No Matches Currently Live"
            description="As soon as a scorer records the toss and starts a match, it appears here automatically."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveMatches.map((m) => {
              const cur = getCurrentSetRecord(m);
              const { setsA, setsB } = getSetsWon(m);
              return (
                <Link key={m.id} href={`/live/${m.id}`} className="block group">
                  <Card className="p-6 space-y-4 border-volt/40 group-hover:border-volt transition-all">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="live">
                        {m.status === "between_sets" ? "Between Sets" : `Live · Set ${m.currentSet}`}
                      </Badge>
                      <span className="text-xs font-mono text-slate-400">
                        {m.tournamentName ? `${m.tournamentName} · ` : ""}
                        {m.roundLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                      <div className="text-center space-y-1">
                        <div className="font-display text-2xl font-extrabold uppercase truncate text-blue-300">
                          {m.teamAName}
                        </div>
                        <div className="font-display text-6xl font-extrabold tabular-nums leading-none">
                          {cur.scoreA}
                        </div>
                        <div className="text-xs font-mono text-slate-400">Sets: {setsA}</div>
                      </div>
                      <span className="font-display text-xl font-bold text-slate-600">VS</span>
                      <div className="text-center space-y-1">
                        <div className="font-display text-2xl font-extrabold uppercase truncate text-orange-300">
                          {m.teamBName}
                        </div>
                        <div className="font-display text-6xl font-extrabold tabular-nums leading-none">
                          {cur.scoreB}
                        </div>
                        <div className="text-xs font-mono text-slate-400">Sets: {setsB}</div>
                      </div>
                    </div>

                    <div className="text-center text-xs font-bold uppercase tracking-wider text-volt pt-2 border-t border-arena-800 flex items-center justify-center gap-1.5">
                      <Radio className="h-3.5 w-3.5" />
                      Tap to Watch Live Scoreboard →
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Results */}
      {recentMatches.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            Recent Finals
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recentMatches.map((m) => {
              const { setsA, setsB } = getSetsWon(m);
              return (
                <Link key={m.id} href={`/live/${m.id}`} className="block group">
                  <Card className="p-4 space-y-2 group-hover:border-arena-600 transition-colors">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase text-slate-400">
                      <span className="truncate">{m.roundLabel}</span>
                      <Badge variant="emerald">Final</Badge>
                    </div>
                    <div className="font-display text-xl font-extrabold uppercase">
                      {m.teamAName} <span className="text-volt tabular-nums">{setsA}</span>
                      <span className="text-slate-600 mx-1.5">–</span>
                      <span className="text-court tabular-nums">{setsB}</span> {m.teamBName}
                    </div>
                    <div className="text-xs font-mono text-slate-400">
                      {m.sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(" · ")}
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
