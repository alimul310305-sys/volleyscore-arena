import {
  type AppState,
  DEFAULT_APP_SETTINGS,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_RANKING_RULES,
  type Match,
  type PlayerRosterEntry,
  type Pool,
  type Team,
  type Tournament,
} from "@/types/volleyball";
import { buildOrSyncKnockoutMatches } from "@/lib/engines/bracket";
import {
  addPoint,
  applyQuickMatchResult,
  callTimeout,
  recordTossAndStart,
  updateTeamRotation,
} from "@/lib/engines/scoring";
import { generateAllPoolFixtures } from "@/lib/engines/standings";

function makeRoster(teamId: string, prefix: string): PlayerRosterEntry[] {
  const names = [
    ["Aarav Mehta", "S"],
    ["Rohan Kulkarni", "OH"],
    ["Liam Carter", "MB"],
    ["Vikram Nair", "OPP"],
    ["Noah Silva", "OH"],
    ["Kabir Shah", "MB"],
    ["Ethan Park", "L"],
    ["Dev Patel", "DS"],
  ] as const;
  const jerseys = [1, 4, 7, 10, 12, 15, 18, 21];
  return names.map(([name, position], i) => ({
    id: `${prefix}_p${i + 1}`,
    teamId,
    jerseyNumber: jerseys[i],
    name,
    position,
    isCaptain: i === 0,
    isLibero: position === "L",
  }));
}

export function createDemoState(): AppState {
  const now = new Date().toISOString();
  const tournamentId = "tourn_champ_2026";

  const poolSpecs: { id: string; name: string; order: number; teams: [string, string, string][] }[] = [
    {
      id: "pool_a",
      name: "Pool A",
      order: 0,
      teams: [
        ["Apex Spikers", "APX", "#3B82F6"],
        ["Metro Titans", "MET", "#06B6D4"],
        ["Coastal Hawks", "CHK", "#10B981"],
        ["Summit Eagles", "SME", "#8B5CF6"],
      ],
    },
    {
      id: "pool_b",
      name: "Pool B",
      order: 1,
      teams: [
        ["Blaze Warriors", "BLZ", "#F97316"],
        ["Velocity Club", "VEL", "#EAB308"],
        ["Ironclad Six", "IRN", "#EC4899"],
        ["River Falcons", "RVF", "#EF4444"],
      ],
    },
    {
      id: "pool_c",
      name: "Pool C",
      order: 2,
      teams: [
        ["Nova Strikers", "NOV", "#3B82F6"],
        ["Harbor Knights", "HBK", "#10B981"],
        ["Pulse United", "PLS", "#8B5CF6"],
        ["Apex Legends", "ALV", "#06B6D4"],
      ],
    },
    {
      id: "pool_d",
      name: "Pool D",
      order: 3,
      teams: [
        ["Solaris Volley", "SOL", "#F97316"],
        ["Thunderbolts", "THB", "#EAB308"],
        ["Redline Aces", "RLA", "#EF4444"],
        ["Crest Wolves", "CWL", "#EC4899"],
      ],
    },
  ];

  const pools: Pool[] = [];
  const teams: Team[] = [];

  for (const spec of poolSpecs) {
    const teamIds: string[] = [];
    spec.teams.forEach(([name, shortCode, accentColor], idx) => {
      const id = `team_${spec.id}_${idx + 1}`;
      teamIds.push(id);
      teams.push({
        id,
        tournamentId,
        name,
        shortCode,
        accentColor,
        roster: makeRoster(id, id),
        createdAt: now,
      });
    });
    pools.push({
      id: spec.id,
      tournamentId,
      name: spec.name,
      order: spec.order,
      teamIds,
    });
  }

  const tournament: Tournament = {
    id: tournamentId,
    name: "Championship Cup 2026",
    date: "2026-12-31",
    endDate: "2027-01-02",
    location: "National Indoor Arena, Courts 1–2",
    description:
      "Premier 16-team invitational featuring 4 round-robin pools followed by semifinals, third-place playoff, and championship final.",
    status: "in_progress",
    defaultMatchConfig: { ...DEFAULT_MATCH_CONFIG },
    rankingRules: { ...DEFAULT_RANKING_RULES },
    bracketPreset: "four_pool_sf",
    bracketAutoSync: true,
    pools,
    teams,
    createdAt: now,
    updatedAt: now,
  };

  let poolMatches = generateAllPoolFixtures(tournament);

  // Seed realistic completed scores for Pools A, B, C, D leaving one live match in Pool A
  const sampleResultsByPool: Record<string, { scoreA: number; scoreB: number }[][]> = {
    pool_a: [
      [
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 22 },
        { scoreA: 22, scoreB: 25 },
        { scoreA: 25, scoreB: 18 },
      ],
      [
        { scoreA: 25, scoreB: 21 },
        { scoreA: 25, scoreB: 17 },
        { scoreA: 25, scoreB: 20 },
      ],
      [
        { scoreA: 18, scoreB: 25 },
        { scoreA: 25, scoreB: 23 },
        { scoreA: 19, scoreB: 25 },
        { scoreA: 20, scoreB: 25 },
      ],
      [
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 22 },
        { scoreA: 25, scoreB: 16 },
      ],
    ],
    pool_b: [
      [
        { scoreA: 25, scoreB: 16 },
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 21 },
      ],
      [
        { scoreA: 21, scoreB: 25 },
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 23 },
        { scoreA: 25, scoreB: 17 },
      ],
      [
        { scoreA: 25, scoreB: 18 },
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 15 },
      ],
      [
        { scoreA: 23, scoreB: 25 },
        { scoreA: 25, scoreB: 22 },
        { scoreA: 25, scoreB: 19 },
        { scoreA: 22, scoreB: 25 },
        { scoreA: 15, scoreB: 12 },
      ],
      [
        { scoreA: 25, scoreB: 17 },
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 23 },
      ],
      [
        { scoreA: 25, scoreB: 22 },
        { scoreA: 22, scoreB: 25 },
        { scoreA: 25, scoreB: 18 },
        { scoreA: 25, scoreB: 21 },
      ],
    ],
    pool_c: [
      [
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 18 },
        { scoreA: 25, scoreB: 22 },
      ],
      [
        { scoreA: 25, scoreB: 21 },
        { scoreA: 20, scoreB: 25 },
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 18 },
      ],
      [
        { scoreA: 25, scoreB: 16 },
        { scoreA: 25, scoreB: 14 },
        { scoreA: 25, scoreB: 19 },
      ],
      [
        { scoreA: 19, scoreB: 25 },
        { scoreA: 25, scoreB: 23 },
        { scoreA: 21, scoreB: 25 },
        { scoreA: 20, scoreB: 25 },
      ],
      [
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 22 },
      ],
      [
        { scoreA: 22, scoreB: 25 },
        { scoreA: 25, scoreB: 21 },
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 23 },
      ],
    ],
    pool_d: [
      [
        { scoreA: 25, scoreB: 17 },
        { scoreA: 25, scoreB: 21 },
        { scoreA: 25, scoreB: 18 },
      ],
      [
        { scoreA: 20, scoreB: 25 },
        { scoreA: 21, scoreB: 25 },
        { scoreA: 25, scoreB: 22 },
        { scoreA: 22, scoreB: 25 },
      ],
      [
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 22 },
        { scoreA: 25, scoreB: 16 },
      ],
      [
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 19 },
        { scoreA: 25, scoreB: 21 },
      ],
      [
        { scoreA: 25, scoreB: 18 },
        { scoreA: 22, scoreB: 25 },
        { scoreA: 25, scoreB: 20 },
        { scoreA: 25, scoreB: 21 },
      ],
      [
        { scoreA: 19, scoreB: 25 },
        { scoreA: 20, scoreB: 25 },
        { scoreA: 21, scoreB: 25 },
      ],
    ],
  };

  const poolCursor: Record<string, number> = { pool_a: 0, pool_b: 0, pool_c: 0, pool_d: 0 };
  poolMatches = poolMatches.map((m) => {
    const pid = m.poolId ?? "";
    const results = sampleResultsByPool[pid] ?? [];
    const idx = poolCursor[pid] ?? 0;
    poolCursor[pid] = idx + 1;
    if (idx < results.length) {
      return applyQuickMatchResult(m, results[idx]);
    }
    return m;
  });

  // Make the 5th Pool A match a LIVE match with realistic toss, set score, timeouts, and 6-player rotation!
  const livePoolAMatchIdx = poolMatches.findIndex(
    (m) => m.poolId === "pool_a" && m.status === "scheduled"
  );
  if (livePoolAMatchIdx >= 0) {
    let live = recordTossAndStart(poolMatches[livePoolAMatchIdx], {
      winner: "A",
      winnerChoice: "serve",
      firstServer: "A",
      teamACourtSide: "left",
      notes: "Center Court toss conducted by Ref. Sharma",
      rotationA: {
        pos1: "1",
        pos2: "4",
        pos3: "7",
        pos4: "10",
        pos5: "12",
        pos6: "15",
        rotationCount: 0,
      },
      rotationB: {
        pos1: "2",
        pos2: "5",
        pos3: "8",
        pos4: "11",
        pos5: "14",
        pos6: "19",
        rotationCount: 0,
      },
    });
    // Simulate a competitive rally sequence (18 - 16)
    const rallySequence: ("A" | "B")[] = [
      "A", "A", "B", "A", "B", "B", "A", "A", "A", "B",
      "A", "B", "B", "A", "B", "A", "A", "B", "B", "A",
      "B", "A", "A", "B", "B", "A", "A", "B", "A", "B",
      "B", "A", "A", "B",
    ];
    for (const side of rallySequence) {
      live = addPoint(live, side);
    }
    live = callTimeout(live, "B");
    live = updateTeamRotation(live, "A", live.sets[0].rotationA, false);
    // Keep ID predictable for easy demo linking
    live = {
      ...live,
      id: "match_live_demo",
      court: "Center Court",
      roundLabel: "Pool A · Featured Live",
    };
    poolMatches[livePoolAMatchIdx] = live;
  }

  // Generate knockout matches auto-populated from standings
  const knockoutMatches = buildOrSyncKnockoutMatches(tournament, poolMatches, {
    forcePopulateFromStandings: true,
  });

  const allMatches: Match[] = [...poolMatches, ...knockoutMatches];

  return {
    tournaments: [tournament],
    matches: allMatches,
    settings: { ...DEFAULT_APP_SETTINGS },
    lastUpdated: now,
  };
}
