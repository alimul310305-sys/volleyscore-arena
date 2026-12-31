"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Trophy } from "lucide-react";
import { toast } from "sonner";
import {
  type BracketPreset,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_RANKING_RULES,
  type PointSystemPreset,
} from "@/types/volleyball";
import { BRACKET_PRESET_LABELS } from "@/lib/engines/bracket";
import { useVolleyStore } from "@/lib/data/store";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import {
  Button,
  Card,
  Input,
  Label,
  SectionHeader,
  SelectField,
  Switch,
  Textarea,
} from "@/components/ui/primitives";

export default function CreateTournamentPage() {
  const router = useRouter();
  const { createTournament, isAdminUnlocked } = useVolleyStore();

  const [name, setName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [endDate, setEndDate] = useState("");
  const [location, setLocation] = useState("");
  const [description, setDescription] = useState("");
  const [poolCount, setPoolCount] = useState(4);
  const [teamsPerPool, setTeamsPerPool] = useState(4);
  const [bracketPreset, setBracketPreset] = useState<BracketPreset>("four_pool_sf");
  const [bestOf, setBestOf] = useState<3 | 5>(5);
  const [regularSetTarget, setRegularSetTarget] = useState(25);
  const [decidingSetTarget, setDecidingSetTarget] = useState(15);
  const [winByTwo, setWinByTwo] = useState(true);
  const [pointPreset, setPointPreset] = useState<PointSystemPreset>("fivb_3_2_1_0");
  const [qualifiersPerPool, setQualifiersPerPool] = useState(1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Please enter a tournament name.");
      return;
    }

    const created = createTournament({
      name,
      date,
      endDate: endDate || undefined,
      location: location || undefined,
      description: description || undefined,
      poolCount,
      teamsPerPool,
      bracketPreset,
      defaultMatchConfig: {
        ...DEFAULT_MATCH_CONFIG,
        bestOf,
        regularSetTarget: Math.max(1, Math.min(60, regularSetTarget)),
        decidingSetTarget: Math.max(1, Math.min(60, decidingSetTarget)),
        winByTwo,
      },
      rankingRules: {
        ...DEFAULT_RANKING_RULES,
        preset: pointPreset,
        qualifiersPerPool,
      },
    });

    toast.success(`Created "${created.name}" with ${poolCount} pools`);
    router.push(`/tournaments/${created.id}`);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminLockBanner />

      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-volt"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Arena
      </Link>

      <SectionHeader
        eyebrow="Tournament Builder"
        title="Create"
        highlight="Tournament"
        description="Configure pools, starter teams, scoring format (up to 60 points/set), tie-breaker rules, and knockout bracket structure."
      />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card className="p-6 space-y-5">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            <span className="text-court mr-2">01.</span>Event Details
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="t-name">Tournament Name *</Label>
              <Input
                id="t-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Inter-College Invitational 2027"
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-date">Start Date</Label>
              <Input
                id="t-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-end">End Date (Optional)</Label>
              <Input
                id="t-end"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="t-loc">Venue / Courts</Label>
              <Input
                id="t-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g., Main Indoor Stadium, Courts 1–2"
              />
            </div>

            <div className="sm:col-span-2 space-y-1.5">
              <Label htmlFor="t-desc">Description (Optional)</Label>
              <Textarea
                id="t-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Format notes, rules, or club welcome message..."
              />
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-5">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            <span className="text-court mr-2">02.</span>Pools &amp; Knockout Bracket
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="t-pools">Number of Pools</Label>
              <Input
                id="t-pools"
                type="number"
                min={1}
                max={12}
                value={poolCount}
                onChange={(e) => {
                  const val = Math.max(1, Math.min(12, Number(e.target.value) || 4));
                  setPoolCount(val);
                  if (val === 4) {
                    setBracketPreset("four_pool_sf");
                    setQualifiersPerPool(1);
                  } else if (val === 3) {
                    setBracketPreset("three_pool_sf");
                    setQualifiersPerPool(1);
                  } else if (val === 2) {
                    setBracketPreset("two_pool_sf");
                    setQualifiersPerPool(2);
                  } else if (val === 1) {
                    setBracketPreset("one_pool_sf");
                    setQualifiersPerPool(4);
                  } else {
                    setBracketPreset("custom_sf");
                    setQualifiersPerPool(1);
                  }
                }}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-per-pool">Starter Teams / Pool</Label>
              <Input
                id="t-per-pool"
                type="number"
                min={0}
                max={12}
                value={teamsPerPool}
                onChange={(e) =>
                  setTeamsPerPool(Math.max(0, Math.min(12, Number(e.target.value) || 0)))
                }
              />
              <p className="text-[11px] text-slate-500">
                Set 0 to add teams manually later.
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-qual">Qualifiers / Pool</Label>
              <Input
                id="t-qual"
                type="number"
                min={1}
                max={4}
                value={qualifiersPerPool}
                onChange={(e) =>
                  setQualifiersPerPool(Math.max(1, Math.min(4, Number(e.target.value) || 1)))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="t-bracket">Knockout Bracket Structure</Label>
            <SelectField
              id="t-bracket"
              value={bracketPreset}
              onChange={(e) => {
                const nextPreset = e.target.value as BracketPreset;
                setBracketPreset(nextPreset);
                if (nextPreset === "four_pool_qf" || nextPreset === "two_pool_sf") {
                  setQualifiersPerPool(2);
                } else if (nextPreset === "one_pool_sf") {
                  setQualifiersPerPool(4);
                } else if (
                  nextPreset === "four_pool_sf" ||
                  nextPreset === "two_pool_final" ||
                  nextPreset === "three_pool_sf"
                ) {
                  setQualifiersPerPool(1);
                }
              }}
            >
              {(Object.keys(BRACKET_PRESET_LABELS) as BracketPreset[]).map((key) => (
                <option key={key} value={key}>
                  {BRACKET_PRESET_LABELS[key].name}
                </option>
              ))}
            </SelectField>
            <p className="text-xs text-volt/90">
              {BRACKET_PRESET_LABELS[bracketPreset].description}
            </p>
          </div>
        </Card>

        <Card className="p-6 space-y-5">
          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight">
            <span className="text-court mr-2">03.</span>Scoring &amp; Ranking Rules
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="t-bo">Match Format</Label>
              <SelectField
                id="t-bo"
                value={String(bestOf)}
                onChange={(e) => setBestOf(Number(e.target.value) === 3 ? 3 : 5)}
              >
                <option value="5">Best of 5 Sets</option>
                <option value="3">Best of 3 Sets</option>
              </SelectField>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-reg">Regular Set Target</Label>
              <Input
                id="t-reg"
                type="number"
                min={1}
                max={60}
                value={regularSetTarget}
                onChange={(e) =>
                  setRegularSetTarget(Math.max(1, Math.min(60, Number(e.target.value) || 25)))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-dec">Deciding Set Target</Label>
              <Input
                id="t-dec"
                type="number"
                min={1}
                max={60}
                value={decidingSetTarget}
                onChange={(e) =>
                  setDecidingSetTarget(Math.max(1, Math.min(60, Number(e.target.value) || 15)))
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="t-pts">Ranking Points</Label>
              <SelectField
                id="t-pts"
                value={pointPreset}
                onChange={(e) => setPointPreset(e.target.value as PointSystemPreset)}
              >
                <option value="fivb_3_2_1_0">FIVB (3-2-1-0)</option>
                <option value="simple_2_1">Simple (2 Win / 1 Loss)</option>
              </SelectField>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-arena-700/80">
            <div>
              <div className="text-sm font-semibold">Win by 2 Points</div>
              <div className="text-xs text-slate-400">
                Requires 2-point lead to win a set (hard safety cap at 60)
              </div>
            </div>
            <Switch
              checked={winByTwo}
              onCheckedChange={setWinByTwo}
              label="Win by 2 points"
            />
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <Link href="/">
            <Button type="button" variant="ghost">
              Cancel
            </Button>
          </Link>
          <Button type="submit" size="lg" disabled={!isAdminUnlocked} className="rounded-full px-8">
            <Trophy className="h-4 w-4" />
            Create Tournament
          </Button>
        </div>
      </form>
    </div>
  );
}
