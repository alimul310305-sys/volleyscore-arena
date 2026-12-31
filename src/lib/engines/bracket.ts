import {
  type BracketPreset,
  type Match,
  type PoolStandingRow,
  type Team,
  type Tournament,
} from "../../types/volleyball.ts";
import { createMatch } from "./scoring.ts";
import { calculateAllPoolStandings } from "./standings.ts";

export interface ResolvedSeed {
  team: Team | null;
  placeholder: string;
}

export interface BracketBlueprintSlot {
  slot: NonNullable<Match["bracketSlot"]>;
  stage: Match["stage"];
  roundLabel: string;
  teamAKey: string;
  teamBKey: string;
  teamAPlaceholder: string;
  teamBPlaceholder: string;
}

export const BRACKET_PRESET_LABELS: Record<
  BracketPreset,
  { name: string; description: string }
> = {
  four_pool_sf: {
    name: "4 Pools → Semifinals (Default)",
    description: "SF1: Pool A Winner vs Pool C Winner · SF2: Pool B Winner vs Pool D Winner · Final & 3rd Place",
  },
  four_pool_qf: {
    name: "4 Pools → Quarterfinals (Top 2)",
    description: "QF: A1vD2, B1vC2, C1vB2, D1vA2 → SF → Final & 3rd Place",
  },
  two_pool_sf: {
    name: "2 Pools → Semifinals (Top 2)",
    description: "SF1: A1 vs B2 · SF2: B1 vs A2 → Final & 3rd Place",
  },
  two_pool_final: {
    name: "2 Pools → Direct Final",
    description: "Pool A Winner vs Pool B Winner",
  },
  one_pool_sf: {
    name: "1 Pool → Top 4 Semifinals",
    description: "SF1: #1 vs #4 · SF2: #2 vs #3 → Final & 3rd Place",
  },
  three_pool_sf: {
    name: "3 Pools → Semifinals + Wildcard",
    description: "A1 vs Best 2nd · B1 vs C1 → Final & 3rd Place",
  },
  custom_sf: {
    name: "Custom / Manual Bracket",
    description: "SF1, SF2, Final & 3rd Place — assign any teams manually",
  },
};

export function getBracketBlueprint(preset: BracketPreset): BracketBlueprintSlot[] {
  switch (preset) {
    case "four_pool_sf":
      return [
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "pool:0:1",
          teamBKey: "pool:2:1",
          teamAPlaceholder: "Pool A Winner",
          teamBPlaceholder: "Pool C Winner",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "pool:1:1",
          teamBKey: "pool:3:1",
          teamAPlaceholder: "Pool B Winner",
          teamBPlaceholder: "Pool D Winner",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];

    case "four_pool_qf":
      return [
        {
          slot: "QF1",
          stage: "quarterfinal",
          roundLabel: "Quarterfinal 1",
          teamAKey: "pool:0:1",
          teamBKey: "pool:3:2",
          teamAPlaceholder: "Pool A #1",
          teamBPlaceholder: "Pool D #2",
        },
        {
          slot: "QF2",
          stage: "quarterfinal",
          roundLabel: "Quarterfinal 2",
          teamAKey: "pool:1:1",
          teamBKey: "pool:2:2",
          teamAPlaceholder: "Pool B #1",
          teamBPlaceholder: "Pool C #2",
        },
        {
          slot: "QF3",
          stage: "quarterfinal",
          roundLabel: "Quarterfinal 3",
          teamAKey: "pool:2:1",
          teamBKey: "pool:1:2",
          teamAPlaceholder: "Pool C #1",
          teamBPlaceholder: "Pool B #2",
        },
        {
          slot: "QF4",
          stage: "quarterfinal",
          roundLabel: "Quarterfinal 4",
          teamAKey: "pool:3:1",
          teamBKey: "pool:0:2",
          teamAPlaceholder: "Pool D #1",
          teamBPlaceholder: "Pool A #2",
        },
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "winner:QF1",
          teamBKey: "winner:QF3",
          teamAPlaceholder: "Winner of QF1",
          teamBPlaceholder: "Winner of QF3",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "winner:QF2",
          teamBKey: "winner:QF4",
          teamAPlaceholder: "Winner of QF2",
          teamBPlaceholder: "Winner of QF4",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];

    case "two_pool_sf":
      return [
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "pool:0:1",
          teamBKey: "pool:1:2",
          teamAPlaceholder: "Pool A #1",
          teamBPlaceholder: "Pool B #2",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "pool:1:1",
          teamBKey: "pool:0:2",
          teamAPlaceholder: "Pool B #1",
          teamBPlaceholder: "Pool A #2",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];

    case "two_pool_final":
      return [
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "pool:0:1",
          teamBKey: "pool:1:1",
          teamAPlaceholder: "Pool A Winner",
          teamBPlaceholder: "Pool B Winner",
        },
      ];

    case "one_pool_sf":
      return [
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "pool:0:1",
          teamBKey: "pool:0:4",
          teamAPlaceholder: "Seed #1",
          teamBPlaceholder: "Seed #4",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "pool:0:2",
          teamBKey: "pool:0:3",
          teamAPlaceholder: "Seed #2",
          teamBPlaceholder: "Seed #3",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];

    case "three_pool_sf":
      return [
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "pool:0:1",
          teamBKey: "wildcard:2",
          teamAPlaceholder: "Pool A Winner",
          teamBPlaceholder: "Best Runner-Up",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "pool:1:1",
          teamBKey: "pool:2:1",
          teamAPlaceholder: "Pool B Winner",
          teamBPlaceholder: "Pool C Winner",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];

    case "custom_sf":
    default:
      return [
        {
          slot: "SF1",
          stage: "semifinal",
          roundLabel: "Semifinal 1",
          teamAKey: "manual",
          teamBKey: "manual",
          teamAPlaceholder: "TBD Team A",
          teamBPlaceholder: "TBD Team B",
        },
        {
          slot: "SF2",
          stage: "semifinal",
          roundLabel: "Semifinal 2",
          teamAKey: "manual",
          teamBKey: "manual",
          teamAPlaceholder: "TBD Team A",
          teamBPlaceholder: "TBD Team B",
        },
        {
          slot: "FINAL",
          stage: "final",
          roundLabel: "Final",
          teamAKey: "winner:SF1",
          teamBKey: "winner:SF2",
          teamAPlaceholder: "Winner of SF1",
          teamBPlaceholder: "Winner of SF2",
        },
        {
          slot: "THIRD",
          stage: "third_place",
          roundLabel: "Third-Place Match",
          teamAKey: "loser:SF1",
          teamBKey: "loser:SF2",
          teamAPlaceholder: "Loser of SF1",
          teamBPlaceholder: "Loser of SF2",
        },
      ];
  }
}

function pickBestRunnerUp(
  standingsByPool: Record<string, PoolStandingRow[]>,
  rank: number
): PoolStandingRow | null {
  const candidates: PoolStandingRow[] = [];
  for (const rows of Object.values(standingsByPool)) {
    const found = rows.find((r) => r.rank === rank && r.played > 0);
    if (found) candidates.push(found);
  }
  candidates.sort((a, b) => {
    if (b.wins !== a.wins) return b.wins - a.wins;
    if (b.matchPoints !== a.matchPoints) return b.matchPoints - a.matchPoints;
    if (b.setRatio !== a.setRatio) return b.setRatio - a.setRatio;
    return b.pointRatio - a.pointRatio;
  });
  return candidates[0] ?? null;
}

function resolvePoolKey(
  key: string,
  placeholder: string,
  tournament: Tournament,
  standingsByPool: Record<string, PoolStandingRow[]>
): ResolvedSeed {
  if (key.startsWith("pool:")) {
    const [, poolIdxStr, rankStr] = key.split(":");
    const poolIdx = Number(poolIdxStr);
    const rank = Number(rankStr);
    const sortedPools = [...tournament.pools].sort((a, b) => a.order - b.order);
    const pool = sortedPools[poolIdx];
    if (!pool) return { team: null, placeholder };
    const rows = standingsByPool[pool.id] ?? [];
    const row = rows.find((r) => r.rank === rank && r.played > 0);
    if (!row) return { team: null, placeholder };
    const team = tournament.teams.find((t) => t.id === row.teamId) ?? null;
    return { team, placeholder };
  }

  if (key.startsWith("wildcard:")) {
    const rank = Number(key.split(":")[1]);
    const row = pickBestRunnerUp(standingsByPool, rank);
    if (!row) return { team: null, placeholder };
    const team = tournament.teams.find((t) => t.id === row.teamId) ?? null;
    return { team, placeholder };
  }

  return { team: null, placeholder };
}

function resolveMatchRef(
  key: string,
  knockoutBySlot: Map<string, Match>,
  tournament: Tournament
): { id: string; name: string; shortCode: string; color: string } | null {
  if (!key.startsWith("winner:") && !key.startsWith("loser:")) return null;
  const [kind, slot] = key.split(":");
  const ref = knockoutBySlot.get(slot);
  if (!ref || ref.status !== "completed" || !ref.winner) return null;
  const wantA = kind === "winner" ? ref.winner === "A" : ref.winner === "B";
  const teamId = wantA ? ref.teamAId : ref.teamBId;
  const team = tournament.teams.find((t) => t.id === teamId);
  return {
    id: teamId,
    name: wantA ? ref.teamAName : ref.teamBName,
    shortCode: wantA ? ref.teamAShortCode : ref.teamBShortCode,
    color: team?.accentColor ?? (wantA ? ref.teamAColor : ref.teamBColor),
  };
}

/**
 * Generates or updates knockout bracket matches for a tournament.
 * Automatically propagates pool winners (when forcePopulate=true or team is still TBD)
 * and always propagates SF/QF winners & losers downstream!
 */
export function buildOrSyncKnockoutMatches(
  tournament: Tournament,
  allMatches: Match[],
  options?: { forcePopulateFromStandings?: boolean; rebuild?: boolean }
): Match[] {
  const blueprint = getBracketBlueprint(tournament.bracketPreset);
  const standingsByPool = calculateAllPoolStandings(tournament, allMatches);
  const existingKnockouts = allMatches.filter(
    (m) => m.tournamentId === tournament.id && m.stage !== "pool" && m.stage !== "friendly"
  );

  const bySlot = new Map<string, Match>();
  if (!options?.rebuild) {
    for (const m of existingKnockouts) {
      if (m.bracketSlot) bySlot.set(m.bracketSlot, m);
    }
  }

  const nextKnockouts: Match[] = [];

  for (const bp of blueprint) {
    const existing = bySlot.get(bp.slot);
    const isPoolSeed = bp.teamAKey.startsWith("pool:") || bp.teamAKey.startsWith("wildcard:");
    const isPoolSeedB = bp.teamBKey.startsWith("pool:") || bp.teamBKey.startsWith("wildcard:");

    const seedA = isPoolSeed
      ? resolvePoolKey(bp.teamAKey, bp.teamAPlaceholder, tournament, standingsByPool)
      : { team: null, placeholder: bp.teamAPlaceholder };
    const seedB = isPoolSeedB
      ? resolvePoolKey(bp.teamBKey, bp.teamBPlaceholder, tournament, standingsByPool)
      : { team: null, placeholder: bp.teamBPlaceholder };

    const refA = resolveMatchRef(bp.teamAKey, bySlot, tournament);
    const refB = resolveMatchRef(bp.teamBKey, bySlot, tournament);

    if (!existing) {
      const created = createMatch({
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        stage: bp.stage,
        roundLabel: bp.roundLabel,
        bracketSlot: bp.slot,
        court: bp.slot === "FINAL" ? "Center Court" : bp.slot === "THIRD" ? "Court 2" : "Center Court",
        teamAId: refA?.id ?? seedA.team?.id ?? `tbd_${bp.slot}_A`,
        teamBId: refB?.id ?? seedB.team?.id ?? `tbd_${bp.slot}_B`,
        teamAName: refA?.name ?? seedA.team?.name ?? bp.teamAPlaceholder,
        teamBName: refB?.name ?? seedB.team?.name ?? bp.teamBPlaceholder,
        teamAShortCode: refA?.shortCode ?? seedA.team?.shortCode ?? "TBD",
        teamBShortCode: refB?.shortCode ?? seedB.team?.shortCode ?? "TBD",
        teamAColor: refA?.color ?? seedA.team?.accentColor ?? "#3B82F6",
        teamBColor: refB?.color ?? seedB.team?.accentColor ?? "#F97316",
        teamAPlaceholder: bp.teamAPlaceholder,
        teamBPlaceholder: bp.teamBPlaceholder,
        config: tournament.defaultMatchConfig,
      });
      bySlot.set(bp.slot, created);
      nextKnockouts.push(created);
    } else {
      // Only update scheduled matches (don't overwrite completed/live scores!)
      let updated = { ...existing };
      if (existing.status === "scheduled") {
        const shouldSyncA =
          options?.forcePopulateFromStandings ||
          existing.teamAId.startsWith("tbd_") ||
          Boolean(refA);
        const shouldSyncB =
          options?.forcePopulateFromStandings ||
          existing.teamBId.startsWith("tbd_") ||
          Boolean(refB);

        if (shouldSyncA) {
          if (refA) {
            updated.teamAId = refA.id;
            updated.teamAName = refA.name;
            updated.teamAShortCode = refA.shortCode;
            updated.teamAColor = refA.color;
          } else if (seedA.team && (options?.forcePopulateFromStandings || existing.teamAId.startsWith("tbd_"))) {
            updated.teamAId = seedA.team.id;
            updated.teamAName = seedA.team.name;
            updated.teamAShortCode = seedA.team.shortCode;
            updated.teamAColor = seedA.team.accentColor;
          }
        }

        if (shouldSyncB) {
          if (refB) {
            updated.teamBId = refB.id;
            updated.teamBName = refB.name;
            updated.teamBShortCode = refB.shortCode;
            updated.teamBColor = refB.color;
          } else if (seedB.team && (options?.forcePopulateFromStandings || existing.teamBId.startsWith("tbd_"))) {
            updated.teamBId = seedB.team.id;
            updated.teamBName = seedB.team.name;
            updated.teamBShortCode = seedB.team.shortCode;
            updated.teamBColor = seedB.team.accentColor;
          }
        }
      }
      bySlot.set(bp.slot, updated);
      nextKnockouts.push(updated);
    }
  }

  return nextKnockouts;
}

export function getTournamentPodium(
  tournamentId: string,
  allMatches: Match[]
): {
  champion: { name: string; shortCode: string; color: string } | null;
  runnerUp: { name: string; shortCode: string; color: string } | null;
  thirdPlace: { name: string; shortCode: string; color: string } | null;
} {
  const finalMatch = allMatches.find(
    (m) => m.tournamentId === tournamentId && m.bracketSlot === "FINAL" && m.status === "completed" && m.winner
  );
  const thirdMatch = allMatches.find(
    (m) => m.tournamentId === tournamentId && m.bracketSlot === "THIRD" && m.status === "completed" && m.winner
  );

  const pick = (m: Match | undefined, side: "winner" | "loser") => {
    if (!m || !m.winner) return null;
    const isA = side === "winner" ? m.winner === "A" : m.winner === "B";
    return {
      name: isA ? m.teamAName : m.teamBName,
      shortCode: isA ? m.teamAShortCode : m.teamBShortCode,
      color: isA ? m.teamAColor : m.teamBColor,
    };
  };

  return {
    champion: pick(finalMatch, "winner"),
    runnerUp: pick(finalMatch, "loser"),
    thirdPlace: pick(thirdMatch, "winner"),
  };
}
