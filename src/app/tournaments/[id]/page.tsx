"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  Activity,
  Award,
  Code2,
  Copy,
  Download,
  ExternalLink,
  Radio,
  Trash2,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  EyebrowPill,
  SectionHeader,
} from "@/components/ui/primitives";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { BRACKET_PRESET_LABELS, getTournamentPodium } from "@/lib/engines/bracket";
import { getCurrentSetRecord } from "@/lib/engines/scoring";
import { calculateAllPoolStandings } from "@/lib/engines/standings";
import { downloadFile, formatShortDate } from "@/lib/utils";

export default function TournamentOverviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { state, hydrated, deleteTournament, isAdminUnlocked } = useVolleyStore();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const tournament = state.tournaments.find((t) => t.id === params.id);
  const tMatches = useMemo(
    () => state.matches.filter((m) => m.tournamentId === params.id),
    [state.matches, params.id]
  );

  if (!hydrated) {
    return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  }

  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="This tournament may have been removed or the URL is incorrect."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const standings = calculateAllPoolStandings(tournament, state.matches);
  const podium = getTournamentPodium(tournament.id, state.matches);
  const liveMatches = tMatches.filter(
    (m) => m.status === "live" || m.status === "between_sets"
  );
  const completedMatches = tMatches.filter((m) => m.status === "completed");
  const poolMatches = tMatches.filter((m) => m.stage === "pool");
  const origin =
    typeof window !== "undefined"
      ? process.env.NEXT_PUBLIC_SITE_URL || window.location.origin
      : "";
  const spectatorUrl = `${origin}/tournaments/${tournament.id}/live`;
  const embedSnippet = `<iframe src="${spectatorUrl}?embed=1" width="100%" height="680" style="border:0;border-radius:16px;" allow="fullscreen" title="${tournament.name} Live Scoreboard"></iframe>`;

  const copyText = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`${label} copied`);
    } catch {
      toast.error("Copy failed — select manually");
    }
  };

  const handleExport = () => {
    const payload = JSON.stringify({ tournament, matches: tMatches }, null, 2);
    downloadFile(
      `${tournament.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.json`,
      payload
    );
    toast.success("Tournament JSON exported");
  };

  const handleDelete = () => {
    deleteTournament(tournament.id);
    toast.success("Tournament deleted");
    router.push("/");
  };

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow={`${formatShortDate(tournament.date)} · ${tournament.location || "Indoor Arena"}`}
        title={tournament.name}
        description={
          tournament.description ||
          BRACKET_PRESET_LABELS[tournament.bracketPreset].description
        }
        actions={
          <>
            <Link href={`/tournaments/${tournament.id}/live`}>
              <Button variant="secondary" size="sm">
                <Radio className="h-4 w-4 text-red-400" />
                Public Live
              </Button>
            </Link>
            <Button variant="outline" size="sm" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export JSON
            </Button>
            <Button
              variant="destructive"
              size="sm"
              disabled={!isAdminUnlocked}
              onClick={() => setConfirmDelete(true)}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </>
        }
      />

      {/* Contrast Stats Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-3xl chalk-card p-5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
            Pools
          </div>
          <div className="font-display text-5xl font-extrabold mt-1">
            {tournament.pools.length}
          </div>
        </div>
        <div className="rounded-3xl bg-volt text-arena-950 p-5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-arena-900">
            Registered Teams
          </div>
          <div className="font-display text-5xl font-extrabold mt-1">
            {tournament.teams.length}
          </div>
        </div>
        <Card className="rounded-3xl p-5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Matches Completed
          </div>
          <div className="font-display text-5xl font-extrabold mt-1 text-teamA">
            {completedMatches.length}
            <span className="text-2xl text-slate-500">/{tMatches.length}</span>
          </div>
        </Card>
        <Card className="rounded-3xl p-5">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Format
          </div>
          <div className="font-display text-3xl font-extrabold mt-2 text-court uppercase">
            Bo{tournament.defaultMatchConfig.bestOf} · {tournament.defaultMatchConfig.regularSetTarget}/
            {tournament.defaultMatchConfig.decidingSetTarget}
          </div>
        </Card>
      </div>

      {/* Podium Banner (when completed) */}
      {(podium.champion || podium.runnerUp || podium.thirdPlace) && (
        <Card className="p-6 bg-gradient-to-r from-amber-500/10 via-arena-850 to-arena-850 border-amber-500/35">
          <div className="flex items-center gap-2 mb-4">
            <Award className="h-5 w-5 text-amber-400" />
            <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
              Tournament Podium
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-amber-500/15 border border-amber-400/40 p-4 text-center">
              <div className="text-[11px] font-black uppercase tracking-widest text-amber-300">
                1st · Champion
              </div>
              <div className="font-display text-3xl font-extrabold uppercase mt-1">
                {podium.champion?.name ?? "TBD"}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-400/10 border border-slate-400/30 p-4 text-center">
              <div className="text-[11px] font-black uppercase tracking-widest text-slate-300">
                2nd · Runner-Up
              </div>
              <div className="font-display text-3xl font-extrabold uppercase mt-1">
                {podium.runnerUp?.name ?? "TBD"}
              </div>
            </div>
            <div className="rounded-2xl bg-orange-600/15 border border-orange-500/35 p-4 text-center">
              <div className="text-[11px] font-black uppercase tracking-widest text-orange-300">
                3rd · Bronze
              </div>
              <div className="font-display text-3xl font-extrabold uppercase mt-1">
                {podium.thirdPlace?.name ?? "TBD"}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* 01. Live Matches */}
      {liveMatches.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            <span className="text-court mr-2">01.</span>Live Right Now
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {liveMatches.map((m) => {
              const cur = getCurrentSetRecord(m);
              return (
                <Card key={m.id} className="p-5 flex items-center justify-between gap-4 border-volt/40">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge variant="live">Live · Set {m.currentSet}</Badge>
                      <span className="text-xs text-slate-400 truncate">{m.roundLabel}</span>
                    </div>
                    <div className="font-display text-2xl font-extrabold uppercase">
                      {m.teamAName} <span className="text-volt tabular-nums">{cur.scoreA}</span>
                      <span className="text-slate-500 mx-2">–</span>
                      <span className="text-court tabular-nums">{cur.scoreB}</span> {m.teamBName}
                    </div>
                  </div>
                  <Link href={`/scoring/${m.id}`}>
                    <Button size="sm">
                      <Activity className="h-4 w-4" />
                      Score
                    </Button>
                  </Link>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* 02. Pool Leaders Snapshot */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            <span className="text-court mr-2">{liveMatches.length > 0 ? "02" : "01"}.</span>
            Pool Leaders
          </h2>
          <Link
            href={`/tournaments/${tournament.id}/standings`}
            className="text-xs font-bold uppercase tracking-wider text-volt hover:underline"
          >
            Full Standings →
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {tournament.pools.map((pool) => {
            const rows = standings[pool.id] ?? [];
            const leader = rows[0];
            const pm = poolMatches.filter((m) => m.poolId === pool.id);
            const done = pm.filter((m) => m.status === "completed").length;
            return (
              <Card key={pool.id} className="p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl font-extrabold uppercase">
                    {pool.name}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    {done}/{pm.length}
                  </span>
                </div>
                {leader ? (
                  <div className="rounded-xl bg-arena-900/80 border border-arena-800 p-3">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-volt">
                      Current Leader
                    </div>
                    <div className="font-display text-xl font-bold uppercase truncate mt-0.5">
                      {leader.teamName}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">
                      {leader.wins}W–{leader.losses}L · {leader.matchPoints} pts
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">No teams assigned yet.</p>
                )}
              </Card>
            );
          })}
        </div>
      </div>

      {/* 03. Share & Website Embed Panel */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Code2 className="h-5 w-5 text-volt" />
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            Share &amp; Embed On Your Main Website
          </h2>
        </div>
        <p className="text-sm text-slate-400">
          Drop this live read-only spectator scoreboard into any page on your main website using
          an iframe, or share the direct public URL.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <EyebrowPill tone="blue">Direct Spectator Link</EyebrowPill>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-xl bg-arena-950 border border-arena-700 px-3 py-2 text-xs font-mono text-slate-300">
                {spectatorUrl}
              </code>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => copyText(spectatorUrl, "Spectator URL")}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
              <Link href={`/tournaments/${tournament.id}/live`} target="_blank">
                <Button size="sm" variant="outline">
                  <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="space-y-1.5">
            <EyebrowPill tone="orange">HTML Iframe Embed</EyebrowPill>
            <div className="flex items-center gap-2">
              <code className="flex-1 truncate rounded-xl bg-arena-950 border border-arena-700 px-3 py-2 text-xs font-mono text-slate-300">
                {embedSnippet}
              </code>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => copyText(embedSnippet, "Embed iframe code")}
              >
                <Copy className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Delete Confirmation Dialog */}
      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent
          title="Delete Tournament?"
          description={`This permanently removes "${tournament.name}" and all its pools, teams, fixtures, and scores.`}
        >
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Yes, Delete Tournament
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
