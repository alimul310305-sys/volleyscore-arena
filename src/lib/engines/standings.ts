import {
  type Match,
  type Pool,
  type PoolStandingRow,
  type RankingRules,
  type Team,
  type TieBreakerKey,
  type Tournament,
} from "../../types/volleyball.ts";
import { createMatch, getSetsWon, getTotalPoints } from "./scoring.ts";

/**
 * Generates balanced round-robin fixtures for a single pool using the circle method.
 * Handles both even and odd numbers of teams cleanly.
 */
export function generatePoolRoundRobin(
  tournament: Tournament,
  pool: Pool,
  startingMatchNumber = 1
): Match[] {
  const poolTeams: Team[] = pool.teamIds
    .map((id) => tournament.teams.find((t) => t.id === id))
    .filter((t): t is Team => Boolean(t));

  if (poolTeams.length < 2) return [];

  const list: (Team | null)[] = [...poolTeams];
  if (list.length % 2 === 1) {
    list.push(null); // Bye
  }

  const n = list.length;
  const totalRounds = n - 1;
  const matches: Match[] = [];
  let matchNo = startingMatchNumber;

  for (let round = 0; round < totalRounds; round++) {
    for (let i = 0; i < n / 2; i++) {
      const home = list[i];
      const away = list[n - 1 - i];
      if (!home || !away) continue;

      const swap = (round + i) % 2 === 1;
      const teamA = swap ? away : home;
      const teamB = swap ? home : away;

      matches.push(
        createMatch({
          tournamentId: tournament.id,
          tournamentName: tournament.name,
          poolId: pool.id,
          poolName: pool.name,
          stage: "pool",
          roundLabel: `${pool.name} · Round ${round + 1}`,
          court: `Court ${((matchNo - 1) % 2) + 1}`,
          matchNumber: matchNo++,
          teamAId: teamA.id,
          teamBId: teamB.id,
          teamAName: teamA.name,
          teamBName: teamB.name,
          teamAShortCode: teamA.shortCode,
          teamBShortCode: teamB.shortCode,
          teamAColor: teamA.accentColor,
          teamBColor: teamB.accentColor,
          config: tournament.defaultMatchConfig,
        })
      );
    }

    // Circle rotation: keep index 0 fixed
    const last = list.pop()!;
    list.splice(1, 0, last);
  }

  return matches;
}

export function generateAllPoolFixtures(tournament: Tournament): Match[] {
  let matchNo = 1;
  const all: Match[] = [];
  const sortedPools = [...tournament.pools].sort((a, b) => a.order - b.order);
  for (const pool of sortedPools) {
    const generated = generatePoolRoundRobin(tournament, pool, matchNo);
    all.push(...generated);
    matchNo += generated.length;
  }
  return all;
}

function getAwardedMatchPoints(
  won: boolean,
  setsWon: number,
  setsLost: number,
  rules: RankingRules
): number {
  if (rules.preset === "simple_2_1") {
    return won ? rules.simpleWinPoints : rules.simpleLossPoints;
  }
  // FIVB 3-2-1-0 (or custom equivalent)
  if (won) {
    if (setsLost === 0) return rules.pointsWin3_0;
    if (setsLost === 1) return rules.pointsWin3_1;
    return rules.pointsWin3_2;
  } else {
    if (setsWon >= 2 && setsLost === 3) return rules.pointsLoss2_3;
    if (setsWon === 1 && setsLost === 2) return rules.pointsLoss2_3; // Best-of-3 deciding loss
    if (setsWon === 1) return rules.pointsLoss1_3;
    return rules.pointsLoss0_3;
  }
}

function headToHeadComparison(
  teamAId: string,
  teamBId: string,
  poolMatches: Match[]
): number {
  let winsA = 0;
  let winsB = 0;
  let diffA = 0;
  for (const m of poolMatches) {
    if (m.status !== "completed" || !m.winner) continue;
    const isDirect =
      (m.teamAId === teamAId && m.teamBId === teamBId) ||
      (m.teamAId === teamBId && m.teamBId === teamAId);
    if (!isDirect) continue;
    const { setsA, setsB } = getSetsWon(m);
    if (m.teamAId === teamAId) {
      if (m.winner === "A") winsA++;
      else winsB++;
      diffA += setsA - setsB;
    } else {
      if (m.winner === "B") winsA++;
      else winsB++;
      diffA += setsB - setsA;
    }
  }
  if (winsA !== winsB) return winsB - winsA;
  return -diffA;
}

export function calculatePoolStandings(
  tournament: Tournament,
  pool: Pool,
  allMatches: Match[]
): PoolStandingRow[] {
  const poolMatches = allMatches.filter(
    (m) =>
      m.tournamentId === tournament.id &&
      m.stage === "pool" &&
      m.poolId === pool.id &&
      m.status === "completed"
  );

  const map = new Map<string, PoolStandingRow>();

  for (const teamId of pool.teamIds) {
    const team = tournament.teams.find((t) => t.id === teamId);
    if (!team) continue;
    map.set(teamId, {
      rank: 1,
      teamId: team.id,
      teamName: team.name,
      shortCode: team.shortCode,
      accentColor: team.accentColor,
      poolId: pool.id,
      poolName: pool.name,
      played: 0,
      wins: 0,
      losses: 0,
      matchPoints: 0,
      setsWon: 0,
      setsLost: 0,
      setDiff: 0,
      setRatio: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      pointRatio: 0,
      qualified: false,
      form: [],
    });
  }

  const orderedMatches = [...poolMatches].sort((a, b) =>
    (a.completedAt ?? a.updatedAt).localeCompare(b.completedAt ?? b.updatedAt)
  );

  for (const m of orderedMatches) {
    const rowA = map.get(m.teamAId);
    const rowB = map.get(m.teamBId);
    if (!rowA || !rowB || !m.winner) continue;

    const { setsA, setsB } = getSetsWon(m);
    const { pointsA, pointsB } = getTotalPoints(m);
    const aWon = m.winner === "A";

    rowA.played += 1;
    rowB.played += 1;
    rowA.setsWon += setsA;
    rowA.setsLost += setsB;
    rowB.setsWon += setsB;
    rowB.setsLost += setsA;
    rowA.pointsFor += pointsA;
    rowA.pointsAgainst += pointsB;
    rowB.pointsFor += pointsB;
    rowB.pointsAgainst += pointsA;

    if (aWon) {
      rowA.wins += 1;
      rowB.losses += 1;
      rowA.form.push("W");
      rowB.form.push("L");
    } else {
      rowB.wins += 1;
      rowA.losses += 1;
      rowB.form.push("W");
      rowA.form.push("L");
    }

    rowA.matchPoints += getAwardedMatchPoints(aWon, setsA, setsB, tournament.rankingRules);
    rowB.matchPoints += getAwardedMatchPoints(!aWon, setsB, setsA, tournament.rankingRules);
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    setDiff: r.setsWon - r.setsLost,
    setRatio: r.setsLost === 0 ? (r.setsWon > 0 ? 999 : 0) : r.setsWon / r.setsLost,
    pointDiff: r.pointsFor - r.pointsAgainst,
    pointRatio: r.pointsAgainst === 0 ? (r.pointsFor > 0 ? 999 : 0) : r.pointsFor / r.pointsAgainst,
  }));

  const tieBreakers: TieBreakerKey[] = tournament.rankingRules.tieBreakers;

  rows.sort((a, b) => {
    for (const key of tieBreakers) {
      let cmp = 0;
      switch (key) {
        case "wins":
          cmp = b.wins - a.wins;
          break;
        case "match_points":
          cmp = b.matchPoints - a.matchPoints;
          break;
        case "set_ratio":
          cmp = b.setRatio - a.setRatio;
          break;
        case "set_diff":
          cmp = b.setDiff - a.setDiff;
          break;
        case "point_ratio":
          cmp = b.pointRatio - a.pointRatio;
          break;
        case "point_diff":
          cmp = b.pointDiff - a.pointDiff;
          break;
        case "head_to_head":
          cmp = headToHeadComparison(a.teamId, b.teamId, poolMatches);
          break;
      }
      if (Math.abs(cmp) > 1e-6) return cmp;
    }
    return a.teamName.localeCompare(b.teamName);
  });

  return rows.map((r, idx) => ({
    ...r,
    rank: idx + 1,
    qualified: idx < tournament.rankingRules.qualifiersPerPool && r.played > 0,
  }));
}

export function calculateAllPoolStandings(
  tournament: Tournament,
  allMatches: Match[]
): Record<string, PoolStandingRow[]> {
  const result: Record<string, PoolStandingRow[]> = {};
  const sortedPools = [...tournament.pools].sort((a, b) => a.order - b.order);
  for (const pool of sortedPools) {
    result[pool.id] = calculatePoolStandings(tournament, pool, allMatches);
  }
  return result;
}
