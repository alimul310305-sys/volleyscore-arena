"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, Coins, History, Radio, Search, Timer } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  SectionHeader,
  SelectField,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { getSetsWon } from "@/lib/engines/scoring";
import { formatShortDate, formatTime } from "@/lib/utils";

export default function MatchHistoryPage() {
  const { state, hydrated } = useVolleyStore();
  const [query, setQuery] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.matches
      .filter((m) => m.status !== "scheduled")
      .filter((m) => (stageFilter === "all" ? true : m.stage === stageFilter))
      .filter((m) => {
        if (!q) return true;
        return (
          m.teamAName.toLowerCase().includes(q) ||
          m.teamBName.toLowerCase().includes(q) ||
          (m.tournamentName ?? "").toLowerCase().includes(q) ||
          m.roundLabel.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }, [state.matches, query, stageFilter]);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Archive & Audit Trail"
        title="Match"
        highlight="History"
        description="Search past and live matches, inspect set-by-set scorelines, coin toss decisions, timeout logs, and scoring events."
      />

      {/* Search & Filter */}
      <Card className="p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by team, tournament, or round..."
            className="pl-9"
          />
        </div>
        <SelectField
          value={stageFilter}
          onChange={(e) => setStageFilter(e.target.value)}
          className="sm:w-44"
        >
          <option value="all">All Stages</option>
          <option value="pool">Pool Matches</option>
          <option value="semifinal">Semifinals</option>
          <option value="third_place">Third Place</option>
          <option value="final">Finals</option>
          <option value="friendly">Exhibition</option>
        </SelectField>
      </Card>

      {items.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="No Match Records Found"
          description="Completed and in-progress matches appear here automatically with full audit logs."
        />
      ) : (
        <div className="space-y-3">
          {items.map((m) => {
            const { setsA, setsB } = getSetsWon(m);
            const expanded = expandedId === m.id;
            const winnerName =
              m.winner === "A" ? m.teamAName : m.winner === "B" ? m.teamBName : null;

            return (
              <Card key={m.id} className="overflow-hidden">
                <div className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase text-slate-400">
                      <Badge
                        variant={
                          m.status === "completed" ? "emerald" : "live"
                        }
                      >
                        {m.status === "between_sets" ? "Between Sets" : m.status}
                      </Badge>
                      <span>{m.tournamentName || "Exhibition"}</span>
                      <span>·</span>
                      <span>{m.roundLabel}</span>
                      <span>·</span>
                      <span className="font-mono">{formatShortDate(m.updatedAt)}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 font-display text-2xl font-extrabold uppercase">
                      <span className={m.winner === "A" ? "text-volt" : "text-chalk"}>
                        {m.teamAName}
                      </span>
                      <span className="font-mono text-lg text-slate-400">
                        {setsA}–{setsB}
                      </span>
                      <span className={m.winner === "B" ? "text-volt" : "text-chalk"}>
                        {m.teamBName}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                      {m.sets.map((s) => (
                        <span
                          key={s.setNumber}
                          className="rounded-md bg-arena-900 border border-arena-700 px-2 py-0.5"
                        >
                          S{s.setNumber}: {s.scoreA}–{s.scoreB}
                        </span>
                      ))}
                      {winnerName && (
                        <span className="text-volt font-sans font-bold">
                          Winner: {winnerName}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setExpandedId(expanded ? null : m.id)}
                    >
                      {expanded ? "Hide Details" : "Details & Log"}
                    </Button>
                    <Link href={`/live/${m.id}`}>
                      <Button variant="secondary" size="sm">
                        <Radio className="h-3.5 w-3.5 text-red-400" />
                      </Button>
                    </Link>
                    <Link href={`/scoring/${m.id}`}>
                      <Button size="sm">
                        <Activity className="h-3.5 w-3.5" />
                        Open
                      </Button>
                    </Link>
                  </div>
                </div>

                {expanded && (
                  <div className="px-5 py-4 border-t border-arena-800 bg-arena-950/60 space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="rounded-xl border border-arena-800 bg-arena-900/60 p-3 space-y-1">
                        <div className="font-bold uppercase text-slate-300 flex items-center gap-1.5">
                          <Coins className="h-3.5 w-3.5 text-court" />
                          Coin Toss Summary
                        </div>
                        {m.toss ? (
                          <p className="text-slate-400">
                            Won by{" "}
                            <strong className="text-chalk">
                              {m.toss.winner === "A" ? m.teamAName : m.teamBName}
                            </strong>{" "}
                            · Selected <strong className="text-chalk">{m.toss.winnerChoice}</strong> ·
                            First Server:{" "}
                            <strong className="text-chalk">
                              {m.toss.firstServer === "A" ? m.teamAName : m.teamBName}
                            </strong>{" "}
                            · {m.toss.teamACourtSide === "left" ? m.teamAName : m.teamBName} on Left
                          </p>
                        ) : (
                          <p className="text-slate-500">Entered via quick result (no toss logged).</p>
                        )}
                      </div>

                      <div className="rounded-xl border border-arena-800 bg-arena-900/60 p-3 space-y-1">
                        <div className="font-bold uppercase text-slate-300 flex items-center gap-1.5">
                          <Timer className="h-3.5 w-3.5 text-volt" />
                          Timeouts Logged ({m.timeouts.length})
                        </div>
                        {m.timeouts.length === 0 ? (
                          <p className="text-slate-500">No timeouts called.</p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {m.timeouts.map((to) => (
                              <span
                                key={to.id}
                                className="rounded-md bg-arena-800 px-2 py-0.5 font-mono text-[11px] text-slate-300"
                              >
                                S{to.setNumber} ·{" "}
                                {to.team === "A" ? m.teamAShortCode : m.teamBShortCode} ({to.scoreA}-
                                {to.scoreB})
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 max-h-48 overflow-y-auto">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Event Timeline ({m.events.length})
                      </div>
                      {m.events.slice(0, 20).map((evt) => (
                        <div
                          key={evt.id}
                          className="flex items-center justify-between gap-2 text-xs py-1 border-b border-arena-800/50"
                        >
                          <span className="text-slate-300 truncate">
                            <span className="font-mono text-slate-500 mr-2">S{evt.setNumber}</span>
                            {evt.description}
                          </span>
                          <span className="font-mono text-[11px] text-slate-500 shrink-0">
                            {evt.scoreA}–{evt.scoreB} · {formatTime(evt.timestamp)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
