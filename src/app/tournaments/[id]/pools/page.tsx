"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CalendarPlus, Plus, Trash2, Trophy, Edit3, Check } from "lucide-react";
import { toast } from "sonner";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
import {
  Button,
  Card,
  EmptyState,
  Input,
  SectionHeader,
  SelectField,
} from "@/components/ui/primitives";
import { useVolleyStore } from "@/lib/data/store";

export default function PoolManagementPage() {
  const params = useParams<{ id: string }>();
  const {
    state,
    hydrated,
    addPool,
    updatePool,
    deletePool,
    addTeamToPool,
    updateTeam,
    deleteTeam,
    moveTeamToPool,
    regeneratePoolFixtures,
    isAdminUnlocked,
  } = useVolleyStore();

  const [newPoolName, setNewPoolName] = useState("");
  const [newTeamNames, setNewTeamNames] = useState<Record<string, string>>({});
  const [editingPoolId, setEditingPoolId] = useState<string | null>(null);
  const [editingPoolVal, setEditingPoolVal] = useState("");
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingTeamVal, setEditingTeamVal] = useState("");

  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load pool management for an unknown tournament."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const handleAddPool = (e: React.FormEvent) => {
    e.preventDefault();
    const created = addPool(tournament.id, newPoolName || undefined);
    if (created) {
      toast.success(`Added ${created.name}`);
      setNewPoolName("");
    }
  };

  const handleAddTeam = (poolId: string) => {
    const val = (newTeamNames[poolId] ?? "").trim();
    if (!val) {
      toast.error("Enter a team name first.");
      return;
    }
    addTeamToPool(tournament.id, poolId, val);
    setNewTeamNames((prev) => ({ ...prev, [poolId]: "" }));
    toast.success(`Added "${val}"`);
  };

  const handleGenerateFixtures = () => {
    regeneratePoolFixtures(tournament.id);
    toast.success("Round-robin pool fixtures generated!");
  };

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow="Pool Management"
        number="01"
        title="Pools &"
        highlight="Assignments"
        description="Create any number of pools, add or rename teams, move teams across pools, and generate round-robin fixtures."
        actions={
          <Button
            onClick={handleGenerateFixtures}
            disabled={!isAdminUnlocked || tournament.teams.length < 2}
          >
            <CalendarPlus className="h-4 w-4" />
            Generate Round-Robin Fixtures
          </Button>
        }
      />

      {/* Add Pool Bar */}
      <Card className="p-4">
        <form onSubmit={handleAddPool} className="flex flex-col sm:flex-row gap-3">
          <Input
            value={newPoolName}
            disabled={!isAdminUnlocked}
            onChange={(e) => setNewPoolName(e.target.value)}
            placeholder="New pool name (leave blank for auto Pool A/B/C...)"
            className="flex-1"
          />
          <Button type="submit" disabled={!isAdminUnlocked} variant="secondary">
            <Plus className="h-4 w-4" />
            Add Pool
          </Button>
        </form>
      </Card>

      {/* Pool Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {tournament.pools.map((pool) => {
          const poolTeams = pool.teamIds
            .map((id) => tournament.teams.find((t) => t.id === id))
            .filter(Boolean);

          return (
            <Card key={pool.id} className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-arena-700/80">
                {editingPoolId === pool.id ? (
                  <div className="flex items-center gap-2 flex-1">
                    <Input
                      value={editingPoolVal}
                      onChange={(e) => setEditingPoolVal(e.target.value)}
                      className="h-8"
                      autoFocus
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (editingPoolVal.trim()) {
                          updatePool(tournament.id, pool.id, editingPoolVal.trim());
                          toast.success("Pool renamed");
                        }
                        setEditingPoolId(null);
                      }}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight">
                      {pool.name}
                    </h3>
                    <span className="rounded-full bg-arena-800 px-2 py-0.5 text-[11px] font-bold text-slate-400">
                      {poolTeams.length} teams
                    </span>
                  </div>
                )}

                {isAdminUnlocked && (
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        setEditingPoolId(pool.id);
                        setEditingPoolVal(pool.name);
                      }}
                      title="Rename pool"
                    >
                      <Edit3 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        deletePool(tournament.id, pool.id);
                        toast.info(`Removed ${pool.name}`);
                      }}
                      className="text-red-400 hover:text-red-300"
                      title="Delete pool"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              {/* Team List */}
              <div className="space-y-2">
                {poolTeams.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No teams in {pool.name} yet. Add one below.
                  </p>
                ) : (
                  poolTeams.map((team) => {
                    if (!team) return null;
                    return (
                      <div
                        key={team.id}
                        className="rounded-xl border border-arena-700/80 bg-arena-900/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                      >
                        {editingTeamId === team.id ? (
                          <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                            <Input
                              value={editingTeamVal}
                              onChange={(e) => setEditingTeamVal(e.target.value)}
                              className="h-8"
                              autoFocus
                            />
                            <Button
                              size="sm"
                              onClick={() => {
                                if (editingTeamVal.trim()) {
                                  updateTeam(tournament.id, team.id, {
                                    name: editingTeamVal.trim(),
                                  });
                                  toast.success("Team renamed everywhere");
                                }
                                setEditingTeamId(null);
                              }}
                            >
                              <Check className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className="h-3 w-3 rounded-full shrink-0"
                              style={{ backgroundColor: team.accentColor }}
                            />
                            <span className="font-semibold text-sm truncate">
                              {team.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {team.shortCode}
                            </span>
                          </div>
                        )}

                        {isAdminUnlocked && editingTeamId !== team.id && (
                          <div className="flex items-center gap-1.5">
                            {tournament.pools.length > 1 && (
                              <SelectField
                                value={pool.id}
                                onChange={(e) => {
                                  moveTeamToPool(tournament.id, team.id, e.target.value);
                                  toast.success(`Moved ${team.name}`);
                                }}
                                className="h-7 w-24 text-[11px] px-2 py-0"
                              >
                                {tournament.pools.map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.name}
                                  </option>
                                ))}
                              </SelectField>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => {
                                setEditingTeamId(team.id);
                                setEditingTeamVal(team.name);
                              }}
                              title="Edit team name"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-red-400 hover:text-red-300"
                              onClick={() => {
                                deleteTeam(tournament.id, team.id);
                                toast.info(`Removed ${team.name}`);
                              }}
                              title="Delete team"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              {/* Add Team Input */}
              <div className="flex gap-2 pt-2">
                <Input
                  value={newTeamNames[pool.id] ?? ""}
                  disabled={!isAdminUnlocked}
                  onChange={(e) =>
                    setNewTeamNames((prev) => ({ ...prev, [pool.id]: e.target.value }))
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      handleAddTeam(pool.id);
                    }
                  }}
                  placeholder={`Add team to ${pool.name}...`}
                  className="h-9 text-sm"
                />
                <Button
                  type="button"
                  size="sm"
                  disabled={!isAdminUnlocked}
                  onClick={() => handleAddTeam(pool.id)}
                >
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
