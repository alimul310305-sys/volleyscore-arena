"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Plus, Radio, Zap } from "lucide-react";
import { toast } from "sonner";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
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
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { useVolleyStore } from "@/lib/data/store";
import { getCurrentSetRecord, getSetsWon } from "@/lib/engines/scoring";

export default function ScoringHubPage() {
  const router = useRouter();
  const { state, hydrated, createQuickExhibitionMatch, isAdminUnlocked } =
    useVolleyStore();
  const [open, setOpen] = useState(false);
  const [teamA, setTeamA] = useState("Team Blue");
  const [teamB, setTeamB] = useState("Team Orange");
  const [court, setCourt] = useState("Center Court");
  const [bestOf, setBestOf] = useState<3 | 5>(5);
  const [regTarget, setRegTarget] = useState(25);
  const [decTarget, setDecTarget] = useState(15);
  const [filter, setFilter] = useState<"active" | "scheduled" | "completed" | "all">("all");

  const sorted = [...state.matches]
    .filter((m) => {
      if (filter === "active") return m.status === "live" || m.status === "between_sets";
      if (filter === "scheduled") return m.status === "scheduled";
      if (filter === "completed") return m.status === "completed";
      return true;
    })
    .sort((a, b) => {
      const rank = (s: string) =>
        s === "live" || s === "between_sets" ? 0 : s === "scheduled" ? 1 : 2;
      return rank(a.status) - rank(b.status);
    });

  const handleQuickCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const created = createQuickExhibitionMatch({
      teamAName: teamA,
      teamBName: teamB,
      court,
      config: {
        bestOf,
        regularSetTarget: Math.max(1, Math.min(60, regTarget)),
        decidingSetTarget: Math.max(1, Math.min(60, decTarget)),
      },
    });
    toast.success("Match created — complete coin toss to begin!");
    setOpen(false);
    router.push(`/scoring/${created.id}`);
  };

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;

  return (
    <div className="space-y-6">
      <AdminLockBanner />

      <SectionHeader
        eyebrow="Courtside Control"
        title="Live Scoring"
        highlight="Hub"
        description="Resume an active match, start toss setup for a tournament fixture, or launch a standalone exhibition match immediately."
        actions={
          <Button onClick={() => setOpen(true)} disabled={!isAdminUnlocked}>
            <Plus className="h-4 w-4" />
            Quick Exhibition Match
          </Button>
        }
      />

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: "all", label: "All Matches" },
            { id: "active", label: "Live Now" },
            { id: "scheduled", label: "Scheduled" },
            { id: "completed", label: "Completed" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider transition-colors ${
              filter === tab.id
                ? "bg-volt text-arena-950"
                : "bg-arena-850 border border-arena-700 text-slate-300 hover:border-arena-600"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {sorted.length === 0 ? (
        <EmptyState
          icon={<Zap className="h-6 w-6" />}
          title="No Matches Found"
          description="Create a quick exhibition match or generate fixtures inside a tournament."
          action={
            <Button onClick={() => setOpen(true)} disabled={!isAdminUnlocked}>
              Create Quick Match
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sorted.map((m) => {
            const cur = getCurrentSetRecord(m);
            const { setsA, setsB } = getSetsWon(m);
            const isLive = m.status === "live" || m.status === "between_sets";
            return (
              <Card
                key={m.id}
                className={`p-5 flex flex-col justify-between gap-4 ${
                  isLive ? "border-volt/60 glow-volt" : ""
                }`}
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 truncate">
                      {m.roundLabel}
                    </span>
                    <Badge
                      variant={
                        isLive
                          ? "live"
                          : m.status === "completed"
                            ? "emerald"
                            : "muted"
                      }
                    >
                      {m.status === "between_sets" ? "Between Sets" : m.status}
                    </Badge>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamAColor }}
                        />
                        <span className="font-display text-2xl font-extrabold uppercase truncate">
                          {m.teamAName}
                        </span>
                      </span>
                      <span className="font-display text-2xl font-extrabold tabular-nums text-teamA">
                        {isLive ? cur.scoreA : m.sets.length > 0 ? setsA : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: m.teamBColor }}
                        />
                        <span className="font-display text-2xl font-extrabold uppercase truncate">
                          {m.teamBName}
                        </span>
                      </span>
                      <span className="font-display text-2xl font-extrabold tabular-nums text-court">
                        {isLive ? cur.scoreB : m.sets.length > 0 ? setsB : "—"}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-arena-800">
                  <Link href={`/live/${m.id}`}>
                    <Button variant="ghost" size="sm" title="Open Spectator Scoreboard">
                      <Radio className="h-3.5 w-3.5 text-red-400" />
                    </Button>
                  </Link>
                  <Link href={`/scoring/${m.id}`} className="flex-1">
                    <Button
                      variant={isLive ? "default" : "secondary"}
                      size="sm"
                      className="w-full"
                    >
                      <Activity className="h-3.5 w-3.5" />
                      {isLive
                        ? "Resume Scoring"
                        : m.status === "completed"
                          ? "View / Correct"
                          : "Setup Toss"}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Create Dialog */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Quick Exhibition Match"
          description="Customize teams and target scores (up to 60 points per set)."
        >
          <form onSubmit={handleQuickCreate} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Team A</Label>
                <Input value={teamA} onChange={(e) => setTeamA(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label>Team B</Label>
                <Input value={teamB} onChange={(e) => setTeamB(e.target.value)} required />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Court</Label>
                <Input value={court} onChange={(e) => setCourt(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Format</Label>
                <SelectField
                  value={String(bestOf)}
                  onChange={(e) => setBestOf(Number(e.target.value) === 3 ? 3 : 5)}
                >
                  <option value="5">Best of 5</option>
                  <option value="3">Best of 3</option>
                </SelectField>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Regular Target (1–60)</Label>
                <Input
                  type="number"
                  min={1}
                  max={60}
                  value={regTarget}
                  onChange={(e) => setRegTarget(Number(e.target.value) || 25)}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Deciding Target (1–60)</Label>
                <Input
                  type="number"
                  min={1}
                  max={60}
                  value={decTarget}
                  onChange={(e) => setDecTarget(Number(e.target.value) || 15)}
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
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
