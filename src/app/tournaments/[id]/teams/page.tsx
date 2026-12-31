"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Plus, Trash2, Trophy, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { type PlayerRosterEntry, type Team } from "@/types/volleyball";
import { AdminLockBanner } from "@/components/volleyball/admin-gate";
import { TournamentNav } from "@/components/volleyball/tournament-nav";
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
import { generateId, TEAM_COLOR_PALETTE } from "@/lib/utils";

export default function TeamManagementPage() {
  const params = useParams<{ id: string }>();
  const { state, hydrated, updateTeam, deleteTeam, addTeamToPool, isAdminUnlocked } =
    useVolleyStore();

  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newJersey, setNewJersey] = useState("");
  const [newPos, setNewPos] = useState<PlayerRosterEntry["position"]>("OH");
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamPoolId, setNewTeamPoolId] = useState("");

  const tournament = state.tournaments.find((t) => t.id === params.id);

  if (!hydrated) return <div className="h-64 rounded-3xl bg-arena-850/60 animate-pulse" />;
  if (!tournament) {
    return (
      <EmptyState
        icon={<Trophy className="h-6 w-6" />}
        title="Tournament Not Found"
        description="Cannot load team management."
        action={
          <Link href="/">
            <Button>Back to Dashboard</Button>
          </Link>
        }
      />
    );
  }

  const selectedTeam: Team | undefined = tournament.teams.find(
    (t) => t.id === selectedTeamId
  );

  const getPoolName = (teamId: string) =>
    tournament.pools.find((p) => p.teamIds.includes(teamId))?.name ?? "Unassigned";

  const handleAddTeam = (e: React.FormEvent) => {
    e.preventDefault();
    const targetPool = newTeamPoolId || tournament.pools[0]?.id;
    if (!targetPool) {
      toast.error("Create a pool first.");
      return;
    }
    if (!newTeamName.trim()) {
      toast.error("Enter a team name.");
      return;
    }
    addTeamToPool(tournament.id, targetPool, newTeamName.trim());
    setNewTeamName("");
    toast.success("Team added");
  };

  const handleAddPlayer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeam) return;
    const jerseyNum = Number(newJersey);
    if (!newPlayerName.trim() || Number.isNaN(jerseyNum) || jerseyNum < 0 || jerseyNum > 99) {
      toast.error("Enter a valid player name and jersey number (0–99).");
      return;
    }
    if (selectedTeam.roster.some((p) => p.jerseyNumber === jerseyNum)) {
      toast.error(`Jersey #${jerseyNum} is already assigned.`);
      return;
    }
    const nextRoster: PlayerRosterEntry[] = [
      ...selectedTeam.roster,
      {
        id: generateId("plr"),
        teamId: selectedTeam.id,
        jerseyNumber: jerseyNum,
        name: newPlayerName.trim(),
        position: newPos,
        isLibero: newPos === "L",
      },
    ].sort((a, b) => a.jerseyNumber - b.jerseyNumber);
    updateTeam(tournament.id, selectedTeam.id, { roster: nextRoster });
    setNewPlayerName("");
    setNewJersey("");
    toast.success(`Added #${jerseyNum} ${newPlayerName.trim()}`);
  };

  const handleRemovePlayer = (playerId: string) => {
    if (!selectedTeam) return;
    updateTeam(tournament.id, selectedTeam.id, {
      roster: selectedTeam.roster.filter((p) => p.id !== playerId),
    });
  };

  return (
    <div className="space-y-6">
      <AdminLockBanner />
      <TournamentNav tournamentId={tournament.id} />

      <SectionHeader
        eyebrow="Team Management"
        number="02"
        title="Teams &"
        highlight="Rosters"
        description="Edit team names, accent colors, short codes, and player rosters linked directly to your rotation box."
      />

      {/* Quick Add Team */}
      <Card className="p-4">
        <form onSubmit={handleAddTeam} className="grid grid-cols-1 sm:grid-cols-[1fr_200px_auto] gap-3">
          <Input
            value={newTeamName}
            disabled={!isAdminUnlocked}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder="New team name..."
          />
          <SelectField
            value={newTeamPoolId || tournament.pools[0]?.id || ""}
            disabled={!isAdminUnlocked}
            onChange={(e) => setNewTeamPoolId(e.target.value)}
          >
            {tournament.pools.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </SelectField>
          <Button type="submit" disabled={!isAdminUnlocked}>
            <Plus className="h-4 w-4" />
            Add Team
          </Button>
        </form>
      </Card>

      {tournament.teams.length === 0 ? (
        <EmptyState
          icon={<Users className="h-6 w-6" />}
          title="No Teams Yet"
          description="Add teams above or inside Pool Management."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {tournament.teams.map((team) => (
            <Card key={team.id} className="p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-10 w-10 rounded-2xl flex items-center justify-center font-display text-lg font-extrabold text-white shrink-0"
                    style={{ backgroundColor: team.accentColor }}
                  >
                    {team.shortCode.slice(0, 3)}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-2xl font-extrabold uppercase tracking-tight truncate leading-none">
                      {team.name}
                    </h3>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="muted">{getPoolName(team.id)}</Badge>
                      <span className="text-[11px] font-mono text-slate-400">
                        {team.roster.length} players
                      </span>
                    </div>
                  </div>
                </div>
                {isAdminUnlocked && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-red-400 hover:text-red-300 h-8 w-8"
                    onClick={() => {
                      deleteTeam(tournament.id, team.id);
                      toast.info(`Removed ${team.name}`);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                )}
              </div>

              {isAdminUnlocked && (
                <div className="grid grid-cols-[1fr_76px] gap-2">
                  <Input
                    value={team.name}
                    onChange={(e) =>
                      updateTeam(tournament.id, team.id, { name: e.target.value })
                    }
                    className="h-9 text-sm"
                    aria-label="Team name"
                  />
                  <Input
                    value={team.shortCode}
                    maxLength={4}
                    onChange={(e) =>
                      updateTeam(tournament.id, team.id, {
                        shortCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="h-9 text-xs font-mono text-center uppercase"
                    aria-label="Team short code"
                  />
                </div>
              )}

              {/* Accent color dots */}
              {isAdminUnlocked && (
                <div className="flex items-center gap-1.5">
                  {TEAM_COLOR_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() =>
                        updateTeam(tournament.id, team.id, { accentColor: c })
                      }
                      className={`h-5 w-5 rounded-full transition-transform ${
                        team.accentColor === c
                          ? "ring-2 ring-white scale-110"
                          : "opacity-60 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: c }}
                      aria-label={`Set color ${c}`}
                    />
                  ))}
                </div>
              )}

              <Button
                variant="secondary"
                size="sm"
                className="w-full"
                onClick={() => setSelectedTeamId(team.id)}
              >
                <UserPlus className="h-3.5 w-3.5" />
                Manage Roster ({team.roster.length})
              </Button>
            </Card>
          ))}
        </div>
      )}

      {/* Roster Modal */}
      <Dialog
        open={Boolean(selectedTeam)}
        onOpenChange={(open) => !open && setSelectedTeamId(null)}
      >
        <DialogContent
          title={selectedTeam ? `${selectedTeam.name} Roster` : "Roster"}
          description="Players here auto-label jersey numbers on the 6-position live rotation court."
        >
          {selectedTeam && (
            <div className="space-y-4">
              {isAdminUnlocked && (
                <form onSubmit={handleAddPlayer} className="grid grid-cols-[64px_1fr_80px_auto] gap-2">
                  <div>
                    <Label className="sr-only">Jersey</Label>
                    <Input
                      type="number"
                      min={0}
                      max={99}
                      placeholder="#"
                      value={newJersey}
                      onChange={(e) => setNewJersey(e.target.value)}
                      className="text-center font-mono"
                      required
                    />
                  </div>
                  <Input
                    placeholder="Player name"
                    value={newPlayerName}
                    onChange={(e) => setNewPlayerName(e.target.value)}
                    required
                  />
                  <SelectField
                    value={newPos}
                    onChange={(e) =>
                      setNewPos(e.target.value as PlayerRosterEntry["position"])
                    }
                  >
                    <option value="OH">OH</option>
                    <option value="MB">MB</option>
                    <option value="S">S</option>
                    <option value="OPP">OPP</option>
                    <option value="L">L</option>
                    <option value="DS">DS</option>
                  </SelectField>
                  <Button type="submit" size="icon" className="h-10 w-10">
                    <Plus className="h-4 w-4" />
                  </Button>
                </form>
              )}

              <div className="space-y-2 max-h-72 overflow-y-auto">
                {selectedTeam.roster.length === 0 ? (
                  <p className="text-sm text-slate-400 text-center py-6">
                    No players registered yet.
                  </p>
                ) : (
                  selectedTeam.roster.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between rounded-xl border border-arena-700 bg-arena-900/70 px-3 py-2"
                    >
                      <div className="flex items-center gap-3">
                        <span className="h-8 w-8 rounded-lg bg-arena-800 border border-arena-700 flex items-center justify-center font-mono font-bold text-volt text-sm">
                          #{p.jerseyNumber}
                        </span>
                        <div>
                          <div className="text-sm font-semibold">{p.name}</div>
                          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                            {p.position || "Player"}
                            {p.isCaptain ? " · Captain" : ""}
                            {p.isLibero ? " · Libero" : ""}
                          </div>
                        </div>
                      </div>
                      {isAdminUnlocked && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-red-400"
                          onClick={() => handleRemovePlayer(p.id)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
