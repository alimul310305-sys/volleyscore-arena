import assert from "node:assert/strict";
import {
  addPoint,
  callTimeout,
  correctSetRecord,
  createMatch,
  evaluateSetWinner,
  getSetsWon,
  recordTossAndStart,
  rotateClockwise,
  rotateCounterClockwise,
  rotateTeam,
  startNextSet,
  subtractPoint,
  undoLastAction,
} from "../src/lib/engines/scoring.ts";
import {
  calculatePoolStandings,
  generateAllPoolFixtures,
} from "../src/lib/engines/standings.ts";
import {
  buildOrSyncKnockoutMatches,
  getTournamentPodium,
} from "../src/lib/engines/bracket.ts";
import {
  DEFAULT_MATCH_CONFIG,
  DEFAULT_RANKING_RULES,
  type Tournament,
} from "../src/types/volleyball.ts";

console.log("Running VolleyScore Arena engine tests...");

// 1. Set win logic (25 win-by-2, deuce, cap 60, deciding set 15)
assert.equal(evaluateSetWinner(24, 20, 25, true), null);
assert.equal(evaluateSetWinner(25, 23, 25, true), "A");
assert.equal(evaluateSetWinner(25, 24, 25, true), null);
assert.equal(evaluateSetWinner(26, 24, 25, true), "A");
assert.equal(evaluateSetWinner(60, 59, 25, true, 60), "A");
assert.equal(evaluateSetWinner(15, 13, 15, true), "A");
assert.equal(evaluateSetWinner(15, 14, 15, true), null);
console.log("  ✓ Set win & cap-60 rules passed");

// 2. Clockwise & counter-clockwise rotation math (FIVB: 4->3->2->1->6->5->4)
const startRot = { pos1: "1", pos2: "2", pos3: "3", pos4: "4", pos5: "5", pos6: "6", rotationCount: 0 };
const cw = rotateClockwise(startRot);
assert.deepEqual(
  { p1: cw.pos1, p2: cw.pos2, p3: cw.pos3, p4: cw.pos4, p5: cw.pos5, p6: cw.pos6 },
  { p1: "2", p2: "3", p3: "4", p4: "5", p5: "6", p6: "1" }
);
const back = rotateCounterClockwise(cw);
assert.deepEqual(
  { p1: back.pos1, p2: back.pos2, p3: back.pos3, p4: back.pos4, p5: back.pos5, p6: back.pos6 },
  { p1: "1", p2: "2", p3: "3", p4: "4", p5: "5", p6: "6" }
);
console.log("  ✓ FIVB 6-position rotation passed");

// 3. Toss, scoring, side-out auto-rotation, timeout limit, undo, no auto-next-set
let match = createMatch({
  teamAId: "tA",
  teamBId: "tB",
  teamAName: "Blue Hawks",
  teamBName: "Orange Blaze",
  config: { bestOf: 5, regularSetTarget: 5, decidingSetTarget: 5, winByTwo: true },
});
match = recordTossAndStart(match, {
  winner: "A",
  winnerChoice: "serve",
  firstServer: "A",
  teamACourtSide: "left",
  rotationA: startRot,
  rotationB: { pos1: "11", pos2: "12", pos3: "13", pos4: "14", pos5: "15", pos6: "16", rotationCount: 0 },
});
assert.equal(match.status, "live");
assert.equal(match.servingTeam, "A");

// Timeout max 2 per set
match = callTimeout(match, "A");
match = callTimeout(match, "A");
match = callTimeout(match, "A"); // should be ignored!
assert.equal(match.sets[0].timeoutsA, 2);
match = undoLastAction(match); // undo 2nd timeout
assert.equal(match.sets[0].timeoutsA, 1);

// Side-out triggers clockwise rotation for B
match = addPoint(match, "B");
assert.equal(match.servingTeam, "B");
assert.equal(match.sets[0].rotationB.pos1, "12");

// Win set 1: must stop at between_sets (NO auto start set 2!)
match = addPoint(match, "B");
match = addPoint(match, "B");
match = addPoint(match, "B");
match = addPoint(match, "B");
assert.equal(match.status, "between_sets");
assert.equal(match.sets[0].winner, "B");
assert.equal(match.currentSet, 1);

// Attempting to score while between_sets should be blocked
const blocked = addPoint(match, "A");
assert.equal(blocked.sets[0].scoreA, 0);

// Confirm next set resets timeouts to 0
match = startNextSet(match, { copyPreviousRotation: true });
assert.equal(match.status, "live");
assert.equal(match.currentSet, 2);
assert.equal(match.sets[1].timeoutsA, 0);
assert.equal(match.sets[1].timeoutsB, 0);
assert.equal(match.teamACourtSide, "right"); // auto-switched sides

// Score correction & subtract point
match = addPoint(match, "A");
match = subtractPoint(match, "A");
assert.equal(match.sets[1].scoreA, 0);
match = correctSetRecord(match, 2, { scoreA: 5, scoreB: 2, timeoutsA: 1, timeoutsB: 0 });
assert.equal(match.sets[1].winner, "A");
assert.equal(getSetsWon(match).setsA, 1);
assert.equal(getSetsWon(match).setsB, 1);

// Manual rotate button
match = startNextSet(match);
match = rotateTeam(match, "A", "cw");
assert.equal(match.sets[2].rotationA.rotationCount, 1);
console.log("  ✓ Live scoring, toss, timeouts, undo, set confirmation, correction passed");

// 4. Hard cap 60 test
let capMatch = createMatch({
  teamAId: "a",
  teamBId: "b",
  teamAName: "A",
  teamBName: "B",
  config: { bestOf: 5, regularSetTarget: 60, decidingSetTarget: 60, winByTwo: true },
});
capMatch = recordTossAndStart(capMatch, {
  winner: "A",
  winnerChoice: "serve",
  firstServer: "A",
  teamACourtSide: "left",
});
capMatch = correctSetRecord(capMatch, 1, { scoreA: 59, scoreB: 59, timeoutsA: 0, timeoutsB: 0 });
assert.equal(capMatch.sets[0].isComplete, false);
capMatch = addPoint(capMatch, "A");
assert.equal(capMatch.sets[0].scoreA, 60);
assert.equal(capMatch.sets[0].winner, "A");
assert.equal(capMatch.status, "between_sets");
console.log("  ✓ Hard cap 60 enforcement passed");

// 5. Tournament round-robin, standings & 4-pool bracket propagation (A1vC1, B1vD1)
const makeT = (id: string, name: string) => ({
  id,
  name,
  shortCode: name.slice(0, 3).toUpperCase(),
  accentColor: "#3B82F6",
  roster: [],
  createdAt: new Date().toISOString(),
});
const teams = [
  makeT("a1", "A One"), makeT("a2", "A Two"),
  makeT("b1", "B One"), makeT("b2", "B Two"),
  makeT("c1", "C One"), makeT("c2", "C Two"),
  makeT("d1", "D One"), makeT("d2", "D Two"),
];
const tourney: Tournament = {
  id: "t1",
  name: "Test Cup",
  date: "2026-12-31",
  status: "in_progress",
  defaultMatchConfig: { ...DEFAULT_MATCH_CONFIG, bestOf: 3, regularSetTarget: 25, decidingSetTarget: 15 },
  rankingRules: { ...DEFAULT_RANKING_RULES },
  bracketPreset: "four_pool_sf",
  bracketAutoSync: true,
  pools: [
    { id: "pA", tournamentId: "t1", name: "Pool A", order: 0, teamIds: ["a1", "a2"] },
    { id: "pB", tournamentId: "t1", name: "Pool B", order: 1, teamIds: ["b1", "b2"] },
    { id: "pC", tournamentId: "t1", name: "Pool C", order: 2, teamIds: ["c1", "c2"] },
    { id: "pD", tournamentId: "t1", name: "Pool D", order: 3, teamIds: ["d1", "d2"] },
  ],
  teams,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

let poolFixtures = generateAllPoolFixtures(tourney);
assert.equal(poolFixtures.length, 4);

// Make first team in each pool win 2-0
poolFixtures = poolFixtures.map((m) => ({
  ...m,
  status: "completed" as const,
  winner: m.teamAId.endsWith("1") ? ("A" as const) : ("B" as const),
  sets: [
    {
      setNumber: 1, scoreA: m.teamAId.endsWith("1") ? 25 : 15, scoreB: m.teamAId.endsWith("1") ? 15 : 25,
      targetScore: 25, winner: m.teamAId.endsWith("1") ? ("A" as const) : ("B" as const),
      isComplete: true, timeoutsA: 0, timeoutsB: 0, firstServer: "A" as const, teamACourtSide: "left" as const,
      rotationA: startRot, rotationB: startRot, startedAt: "",
    },
    {
      setNumber: 2, scoreA: m.teamAId.endsWith("1") ? 25 : 18, scoreB: m.teamAId.endsWith("1") ? 18 : 25,
      targetScore: 25, winner: m.teamAId.endsWith("1") ? ("A" as const) : ("B" as const),
      isComplete: true, timeoutsA: 0, timeoutsB: 0, firstServer: "B" as const, teamACourtSide: "right" as const,
      rotationA: startRot, rotationB: startRot, startedAt: "",
    },
  ],
}));

const standingsA = calculatePoolStandings(tourney, tourney.pools[0], poolFixtures);
assert.equal(standingsA[0].teamId, "a1");
assert.equal(standingsA[0].wins, 1);
assert.equal(standingsA[0].qualified, true);

let knockouts = buildOrSyncKnockoutMatches(tourney, poolFixtures, { forcePopulateFromStandings: true });
const sf1 = knockouts.find((m) => m.bracketSlot === "SF1")!;
const sf2 = knockouts.find((m) => m.bracketSlot === "SF2")!;
assert.equal(sf1.teamAId, "a1");
assert.equal(sf1.teamBId, "c1");
assert.equal(sf2.teamAId, "b1");
assert.equal(sf2.teamBId, "d1");

// Complete SF1 (a1 beats c1) and SF2 (b1 beats d1)
knockouts = knockouts.map((m) =>
  m.bracketSlot === "SF1" || m.bracketSlot === "SF2"
    ? { ...m, status: "completed" as const, winner: "A" as const }
    : m
);
knockouts = buildOrSyncKnockoutMatches(tourney, [...poolFixtures, ...knockouts]);
const finalM = knockouts.find((m) => m.bracketSlot === "FINAL")!;
const thirdM = knockouts.find((m) => m.bracketSlot === "THIRD")!;
assert.equal(finalM.teamAId, "a1");
assert.equal(finalM.teamBId, "b1");
assert.equal(thirdM.teamAId, "c1");
assert.equal(thirdM.teamBId, "d1");

// Complete Final & 3rd place and verify podium
knockouts = knockouts.map((m) =>
  m.bracketSlot === "FINAL"
    ? { ...m, status: "completed" as const, winner: "B" as const }
    : m.bracketSlot === "THIRD"
      ? { ...m, status: "completed" as const, winner: "A" as const }
      : m
);
const podium = getTournamentPodium("t1", [...poolFixtures, ...knockouts]);
assert.equal(podium.champion?.name, "B One");
assert.equal(podium.runnerUp?.name, "A One");
assert.equal(podium.thirdPlace?.name, "C One");
console.log("  ✓ Round-robin, standings & 4-pool SF/Final/3rd-place auto-propagation passed");

console.log("\nALL ENGINE TESTS PASSED!");
