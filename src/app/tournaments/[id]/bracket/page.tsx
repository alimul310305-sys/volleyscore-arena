"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Activity,
  Award,
  Edit3,
  RefreshCw,
  Shuffle,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { type BracketPreset, type Match } from "@/types/volleyball";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { QuickResultModal } from "@/components/volleyball/quick-result-modal";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Label,
  SectionHeader,
  SelectField,
} from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { BRACKET_PRESET_LABELS, getTournamentPodium } from "@/lib/engines/bracket";
import { getSetsWon } from "@/lib/engines/scoring";

export default function KnockoutBracketPage() {
  const params = useParams<{ id: string }>();
  const {
    state,
    hydrated,
    updateTournament,
    syncBracket,
    overrideBracketMatch,
    upsertMatch,
    isAdminUnlocked,
  } = useVolleyStore();

  const [overrideMatch, setOverrideMatch] = useState<Match | null>(null);
  const [overrideA, setOverrideA] = useState<string>("");
  const [overrideB, setOverrideB] = useState<string>("");
  const [resultMatch, setResultMatch] = useState<Match | null>(null);

  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load knockout bracket."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const knockouts = state.matches.filter(
    (m) => m.tournamentId === tournament.id && m.stage !== "pool" && m.stage !== "friendly"
  );
  const bySlot = (slot: Match["bracketSlot"]) =>
    knockouts.find((m) => m.bracketSlot === slot);

  const qfs = [bySlot("QF1"), bySlot("QF2"), bySlot("QF3"), bySlot("QF4")].filter(
    (m): m is Match => Boolean(m)
  );
  const sfs = [bySlot("SF1"), bySlot("SF2")].filter((m): m is Match => Boolean(m));
  const finalMatch = bySlot("FINAL");
  const thirdMatch = bySlot("THIRD");
  const podium = getTournamentPodium(tournament.id, state.matches);

  const openOverride = (m: Match) => {
    setOverrideMatch(m);
    setOverrideA(m.teamAId.startsWith("tbd_") ? "" : m.teamAId);
    setOverrideB(m.teamBId.startsWith("tbd_") ? "" : m.teamBId);
  };

  const saveOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideMatch) return;
    overrideBracketMatch(
      tournament.id,
      overrideMatch.id,
      overrideA || null,
      overrideB || null
    );
    toast.success(`Updated ${overrideMatch.roundLabel} matchup`);
    setOverrideMatch(null);
  };

  const renderBracketCard = (m: Match, accent?: "gold" | "bronze") => {
    const { setsA, setsB } = getSetsWon(m);
    const isLive = m.status === "live" || m.status === "between_sets";
    return (
      <div
        key={m.id}
        className={`rounded-2xl border p-4 space-y-3 bg-arena-850/95 transition-all ${
          accent === "gold"
            ? "border-amber-400/50 shadow-[0_0_30px_-14px_rgba(251,191,36,0.45)]"
            : accent === "bronze"
              ? "border-orange-500/40"
              : isLive
                ? "border-volt/60"
                : "border-arena-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-300">
            {m.roundLabel}
          </span>
          <Badge
            variant={
              isLive ? "live" : m.status === "completed" ? "emerald" : "muted"
            }
          >
            {m.status === "between_sets" ? "Between Sets" : m.status}
          </Badge>
        </div>

        {/* Team A & B rows */}
        <div className="space-y-1.5">
          {[
            {
              side: "A" as const,
              name: m.teamAName,
              color: m.teamAColor,
              sets: setsA,
              won: m.winner === "A",
              isTbd: m.teamAId.startsWith("tbd_"),
            },
            {
              side: "B" as const,
              name: m.teamBName,
              color: m.teamBColor,
              sets: setsB,
              won: m.winner === "B",
              isTbd: m.teamBId.startsWith("tbd_"),
            },
          ].map((row) => (
            <div
              key={row.side}
              className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 border ${
                row.won
                  ? "bg-volt/15 border-volt/50 text-chalk"
                  : "bg-arena-900/80 border-arena-800 text-slate-200"
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: row.isTbd ? "#475569" : row.color }}
                />
                <span
                  className={`font-display text-lg font-extrabold uppercase truncate ${
                    row.isTbd ? "text-slate-500 italic" : ""
                  }`}
                >
                  {row.name}
                </span>
              </span>
              <span
                className={`font-display text-xl font-extrabold tabular-nums ${
                  row.won ? "text-volt" : "text-slate-400"
                }`}
              >
                {m.sets.length > 0 ? row.sets : "—"}
              </span>
            </div>
          ))}
        </div>

        {/* Compact set pills */}
        {m.sets.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {m.sets.map((s) => (
              <span
                key={s.setNumber}
                className="rounded-md bg-arena-900 border border-arena-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400"
              >
                {s.scoreA}-{s.scoreB}
              </span>
            ))}
          </div>
        )}

        {/* Controls */}
        <div className="flex items-center gap-1.5 pt-1">
          {isAdminUnlocked && (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="px-2"
                onClick={() => openOverride(m)}
                title="Manually edit matchup"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                className="flex-1"
                onClick={() => setResultMatch(m)}
              >
                <Edit3 className="h-3.5 w-3.5" />
                Result
              </Button>
            </>
          )}
          <Link href={`/scoring/${m.id}`} className={isAdminUnlocked ? "flex-1" : "w-full"}>
            <Button size="sm" className="w-full">
              <Activity className="h-3.5 w-3.5" />
              Score
            </Button>
          </Link>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow="Knockout Stage"
        number="05"
        title="Knockout"
        highlight="Bracket"
        description={BRACKET_PRESET_LABELS[tournament.bracketPreset].description}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={!isAdminUnlocked}
              onClick={() => {
                syncBracket(tournament.id, { forcePopulateFromStandings: true });
                toast.success("Bracket synced from latest pool standings!");
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Populate from Standings
            </Button>
          </div>
        }
      />

      {/* Preset Selector Bar */}
      {isAdminUnlocked && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center gap-3">
          <Label htmlFor="bracket-preset" className="shrink-0">
            Bracket Format:
          </Label>
          <SelectField
            id="bracket-preset"
            value={tournament.bracketPreset}
            onChange={(e) => {
              const nextPreset = e.target.value as BracketPreset;
              updateTournament(tournament.id, { bracketPreset: nextPreset });
              setTimeout(() => {
                syncBracket(tournament.id, { forcePopulateFromStandings: true, rebuild: true });
              }, 0);
              toast.success(`Switched bracket to ${BRACKET_PRESET_LABELS[nextPreset].name}`);
            }}
            className="flex-1"
          >
            {(Object.keys(BRACKET_PRESET_LABELS) as BracketPreset[]).map((key) => (
              <option key={key} value={key}>
                {BRACKET_PRESET_LABELS[key].name}
              </option>
            ))}
          </SelectField>
        </Card>
      )}

      {/* Podium Highlight */}
      {(podium.champion || podium.runnerUp || podium.thirdPlace) && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-3xl bg-amber-400 text-arena-950 p-5 text-center border border-amber-300">
            <Award className="h-6 w-6 mx-auto mb-1" />
            <div className="text-[11px] font-black uppercase tracking-widest">
              Champion
            </div>
            <div className="font-display text-3xl font-extrabold uppercase mt-1">
              {podium.champion?.name ?? "TBD"}
            </div>
          </div>
          <div className="rounded-3xl chalk-card p-5 text-center">
            <div className="text-[11px] font-black uppercase tracking-widest text-slate-600 mt-7">
              Runner-Up
            </div>
            <div className="font-display text-3xl font-extrabold uppercase mt-1">
              {podium.runnerUp?.name ?? "TBD"}
            </div>
          </div>
          <div className="rounded-3xl bg-court text-white p-5 text-center">
            <div className="text-[11px] font-black uppercase tracking-widest text-orange-100 mt-7">
              Third Place
            </div>
            <div className="font-display text-3xl font-extrabold uppercase mt-1">
              {podium.thirdPlace?.name ?? "TBD"}
            </div>
          </div>
        </div>
      )}

      {/* Visual Bracket Layout */}
      <div className="overflow-x-auto pb-2">
        <div
          className={`grid gap-6 min-w-[300px] ${
            qfs.length > 0
              ? "lg:grid-cols-3"
              : sfs.length > 0
                ? "lg:grid-cols-2"
                : "lg:grid-cols-1 max-w-md"
          } items-center`}
        >
          {/* Quarterfinals Column */}
          {qfs.length > 0 && (
            <div className="space-y-4">
              <div className="text-xs font-black uppercase tracking-[0.2em] text-slate-400">
                Quarterfinals
              </div>
              {qfs.map((m) => renderBracketCard(m))}
            </div>
          )}

          {/* Semifinals Column */}
          {sfs.length > 0 && (
            <div className="space-y-6">
              <div className="text-xs font-black uppercase tracking-[0.2em] text-teamA">
                Semifinals
              </div>
              <div className="space-y-6">
                {sfs.map((m) => renderBracketCard(m))}
              </div>
            </div>
          )}

          {/* Final & Third-Place Column */}
          <div className="space-y-6">
            {finalMatch && (
              <div className="space-y-3">
                <div className="text-xs font-black uppercase tracking-[0.2em] text-amber-400 flex items-center gap-1.5">
                  <Trophy className="h-3.5 w-3.5" />
                  Championship Final
                </div>
                {renderBracketCard(finalMatch, "gold")}
              </div>
            )}

            {thirdMatch && (
              <div className="space-y-3">
                <div className="text-xs font-black uppercase tracking-[0.2em] text-court">
                  Third-Place Playoff
                </div>
                {renderBracketCard(thirdMatch, "bronze")}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Manual Override Dialog */}
      <Dialog
        open={Boolean(overrideMatch)}
        onOpenChange={(open) => !open && setOverrideMatch(null)}
      >
        <DialogContent
          title={`Edit ${overrideMatch?.roundLabel ?? "Matchup"}`}
          description="Manually override either team in this knockout slot."
        >
          <form onSubmit={saveOverride} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Team A</Label>
              <SelectField value={overrideA} onChange={(e) => setOverrideA(e.target.value)}>
                <option value="">TBD ({overrideMatch?.teamAPlaceholder})</option>
                {tournament.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="space-y-1.5">
              <Label>Team B</Label>
              <SelectField value={overrideB} onChange={(e) => setOverrideB(e.target.value)}>
                <option value="">TBD ({overrideMatch?.teamBPlaceholder})</option>
                {tournament.teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </SelectField>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setOverrideMatch(null)}>
                Cancel
              </Button>
              <Button type="submit">Update Matchup</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <QuickResultModal
        match={resultMatch}
        open={Boolean(resultMatch)}
        onOpenChange={(open) => !open && setResultMatch(null)}
        onSave={upsertMatch}
      />
    </div>
  );
}
