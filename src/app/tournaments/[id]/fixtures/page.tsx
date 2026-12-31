"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  CalendarPlus,
  Edit3,
  Radio,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { type Match } from "@/types/volleyball";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { QuickResultModal } from "@/components/volleyball/quick-result-modal";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeader,
  SelectField,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";
import { getSetsWon } from "@/lib/engines/scoring";

export default function FixturesPage() {
  const params = useParams<{ id: string }>();
  const {
    state,
    hydrated,
    regeneratePoolFixtures,
    upsertMatch,
    isAdminUnlocked,
  } = useVolleyStore();

  const [poolFilter, setPoolFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [resultMatch, setResultMatch] = useState<Match | null>(null);

  const tournament = state.tournaments.find((t) => t.id === params.id);

  const filtered = useMemo(() => {
    return state.matches
      .filter((m) => m.tournamentId === params.id)
      .filter((m) => {
        if (poolFilter === "knockout") return m.stage !== "pool";
        if (poolFilter !== "all") return m.poolId === poolFilter;
        return true;
      })
      .filter((m) => {
        if (statusFilter === "all") return true;
        if (statusFilter === "live") return m.status === "live" || m.status === "between_sets";
        return m.status === statusFilter;
      })
      .sort((a, b) => (a.matchNumber ?? 999) - (b.matchNumber ?? 999));
  }, [state.matches, params.id, poolFilter, statusFilter]);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load fixtures."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow="Match Schedule"
        number="03"
        title="Fixtures &"
        highlight="Results"
        description="Generate round-robin fixtures, record quick set results, or launch the full courtside live scoring console."
        actions={
          <Button
            disabled={!isAdminUnlocked || tournament.teams.length < 2}
            onClick={() => {
              regeneratePoolFixtures(tournament.id);
              toast.success("Pool fixtures regenerated using circle round-robin");
            }}
          >
            <CalendarPlus className="h-4 w-4" />
            Regenerate Pool Fixtures
          </Button>
        }
      />

      {/* Filter Bar */}
      <Card className="p-4 flex flex-wrap items-center gap-3">
        <SelectField
          value={poolFilter}
          onChange={(e) => setPoolFilter(e.target.value)}
          className="w-44"
          aria-label="Filter by pool or stage"
        >
          <option value="all">All Pools &amp; Stages</option>
          {tournament.pools.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
          <option value="knockout">Knockout Stage</option>
        </SelectField>

        <SelectField
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-40"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="scheduled">Scheduled</option>
          <option value="live">Live</option>
          <option value="completed">Completed</option>
        </SelectField>

        <span className="ml-auto text-xs font-mono text-slate-400">
          Showing {filtered.length} matches
        </span>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<CalendarPlus className="h-6 w-6" />}
          title="No Fixtures Match Filters"
          description="Generate round-robin pool fixtures or clear your active filters."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((m) => {
            const { setsA, setsB } = getSetsWon(m);
            const isLive = m.status === "live" || m.status === "between_sets";
            return (
              <Card
                key={m.id}
                className={`p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                  isLive ? "border-volt/50 bg-arena-850" : ""
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 flex-1">
                  {/* Stage Pill */}
                  <div className="sm:w-36 shrink-0 space-y-1">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
                      {m.roundLabel}
                    </div>
                    <Badge
                      variant={
                        isLive
                          ? "live"
                          : m.status === "completed"
                            ? "emerald"
                            : "muted"
                      }
                    >
                      {m.status === "between_sets"
                        ? "Between Sets"
                        : m.isPaused
                          ? "Paused"
                          : m.status}
                    </Badge>
                  </div>

                  {/* Teams & Scores */}
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center justify-between sm:justify-start gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamAColor }}
                        />
                        <span
                          className={`font-display text-xl font-extrabold uppercase truncate ${
                            m.winner === "A" ? "text-volt" : "text-chalk"
                          }`}
                        >
                          {m.teamAName}
                        </span>
                      </div>
                      <span className="font-mono text-sm text-slate-500">vs</span>
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`font-display text-xl font-extrabold uppercase truncate ${
                            m.winner === "B" ? "text-volt" : "text-chalk"
                          }`}
                        >
                          {m.teamBName}
                        </span>
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamBColor }}
                        />
                      </div>
                    </div>

                    {m.sets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
                        <span className="font-bold text-chalk">
                          Sets {setsA}–{setsB}
                        </span>
                        <span className="text-slate-600">|</span>
                        {m.sets.map((s) => (
                          <span
                            key={s.setNumber}
                            className="rounded-md bg-arena-900 border border-arena-700 px-1.5 py-0.5 text-[11px]"
                          >
                            {s.scoreA}–{s.scoreB}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link href={`/live/${m.id}`}>
                    <Button variant="ghost" size="sm" title="Spectator Scoreboard">
                      <Radio className="h-3.5 w-3.5 text-red-400" />
                      <span className="hidden sm:inline">Board</span>
                    </Button>
                  </Link>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!isAdminUnlocked}
                    onClick={() => setResultMatch(m)}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    {m.status === "completed" ? "Edit Result" : "Enter Result"}
                  </Button>
                  <Link href={`/scoring/${m.id}`}>
                    <Button size="sm">
                      <Activity className="h-3.5 w-3.5" />
                      {isLive ? "Resume Live" : "Live Score"}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <QuickResultModal
        match={resultMatch}
        open={Boolean(resultMatch)}
        onOpenChange={(open) => !open && setResultMatch(null)}
        onSave={upsertMatch}
      />
    </div>
  );
}
