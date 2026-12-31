export type TeamSide = "A" | "B";
export type CourtSide = "left" | "right";
export type TossChoice = "serve" | "receive" | "side";
export type MatchStatus =
  | "scheduled"
  | "live"
  | "between_sets"
  | "completed";

export type MatchStage =
  | "pool"
  | "quarterfinal"
  | "semifinal"
  | "third_place"
  | "final"
  | "friendly";

export type PointSystemPreset = "fivb_3_2_1_0" | "simple_2_1" | "custom";

export type TieBreakerKey =
  | "match_points"
  | "wins"
  | "set_ratio"
  | "set_diff"
  | "point_ratio"
  | "point_diff"
  | "head_to_head";

export type BracketPreset =
  | "four_pool_sf" // A1 vs C1, B1 vs D1 -> Final & 3rd
  | "four_pool_qf" // A1vD2, B1vC2, C1vB2, D1vA2 -> SF -> Final & 3rd
  | "two_pool_sf" // A1 vs B2, B1 vs A2 -> Final & 3rd
  | "two_pool_final" // A1 vs B1 -> Final
  | "one_pool_sf" // #1 vs #4, #2 vs #3 -> Final & 3rd
  | "three_pool_sf" // A1, B1, C1 + best runner-up -> SF -> Final & 3rd
  | "custom_sf"; // Manual/custom top 4 seeding

export interface MatchConfig {
  bestOf: 3 | 5;
  regularSetTarget: number; // 1..60 (default 25)
  decidingSetTarget: number; // 1..60 (default 15)
  winByTwo: boolean; // default true
  maxTimeoutsPerSet: number; // default 2
  maxPointsPerSet: number; // hard cap 60
  autoRotateOnSideOut: boolean; // default true
  autoSwitchSidesOnNewSet: boolean; // default true
}

export interface PlayerRosterEntry {
  id: string;
  teamId: string;
  jerseyNumber: number;
  name: string;
  position?: "S" | "OH" | "MB" | "OPP" | "L" | "DS" | "";
  isCaptain?: boolean;
  isLibero?: boolean;
}

export interface Team {
  id: string;
  tournamentId?: string;
  name: string;
  shortCode: string;
  accentColor: string;
  roster: PlayerRosterEntry[];
  createdAt: string;
}

export interface Pool {
  id: string;
  tournamentId: string;
  name: string; // e.g., "Pool A"
  order: number;
  teamIds: string[];
}

export interface TossInfo {
  completed: boolean;
  winner: TeamSide;
  winnerChoice: TossChoice;
  firstServer: TeamSide;
  teamACourtSide: CourtSide; // B occupies the opposite side
  recordedAt: string;
  notes?: string;
}

/**
 * Standard FIVB 6-position volleyball rotation box.
 * Position 1 (Right Back) is the active serving position.
 */
export interface RotationState {
  pos1: string; // Right Back (Server)
  pos2: string; // Right Front
  pos3: string; // Middle Front
  pos4: string; // Left Front
  pos5: string; // Left Back
  pos6: string; // Middle Back
  startingLineup?: {
    pos1: string;
    pos2: string;
    pos3: string;
    pos4: string;
    pos5: string;
    pos6: string;
  };
  rotationCount: number;
}

export interface TimeoutRecord {
  id: string;
  setNumber: number;
  team: TeamSide;
  scoreA: number;
  scoreB: number;
  timestamp: string;
}

export interface SetRecord {
  setNumber: number;
  scoreA: number;
  scoreB: number;
  targetScore: number;
  winner: TeamSide | null;
  isComplete: boolean;
  timeoutsA: number;
  timeoutsB: number;
  firstServer: TeamSide;
  teamACourtSide: CourtSide;
  rotationA: RotationState;
  rotationB: RotationState;
  startedAt: string;
  completedAt?: string;
}

export type MatchEventType =
  | "toss_recorded"
  | "match_started"
  | "match_paused"
  | "match_resumed"
  | "match_reopened"
  | "point_scored"
  | "point_removed"
  | "timeout_called"
  | "rotation_changed"
  | "server_switched"
  | "sides_switched"
  | "set_completed"
  | "set_started"
  | "score_corrected"
  | "undo"
  | "match_completed"
  | "match_reset";

export interface MatchEvent {
  id: string;
  type: MatchEventType;
  setNumber: number;
  team?: TeamSide;
  description: string;
  scoreA: number;
  scoreB: number;
  timestamp: string;
}

export interface MatchUndoSnapshot {
  status: MatchStatus;
  currentSet: number;
  servingTeam: TeamSide;
  teamACourtSide: CourtSide;
  sets: SetRecord[];
  timeouts: TimeoutRecord[];
  winner: TeamSide | null;
  completedAt?: string;
  description: string;
}

export interface Match {
  id: string;
  tournamentId?: string;
  tournamentName?: string;
  poolId?: string;
  poolName?: string;
  stage: MatchStage;
  roundLabel: string; // e.g., "Pool A · Round 1", "Semifinal 1", "Final", "3rd Place"
  court?: string;
  matchNumber?: number;
  bracketSlot?: "QF1" | "QF2" | "QF3" | "QF4" | "SF1" | "SF2" | "THIRD" | "FINAL";
  teamAId: string;
  teamBId: string;
  teamAName: string;
  teamBName: string;
  teamAShortCode: string;
  teamBShortCode: string;
  teamAColor: string;
  teamBColor: string;
  teamAPlaceholder?: string; // e.g., "Pool A Winner"
  teamBPlaceholder?: string; // e.g., "Pool C Winner"
  scheduledAt?: string;
  status: MatchStatus;
  isPaused?: boolean;
  config: MatchConfig;
  toss: TossInfo | null;
  currentSet: number;
  servingTeam: TeamSide;
  teamACourtSide: CourtSide;
  sets: SetRecord[];
  timeouts: TimeoutRecord[];
  events: MatchEvent[];
  undoStack: MatchUndoSnapshot[];
  winner: TeamSide | null;
  startedAt?: string;
  completedAt?: string;
  updatedAt: string;
  createdAt: string;
}

export interface RankingRules {
  preset: PointSystemPreset;
  pointsWin3_0: number;
  pointsWin3_1: number;
  pointsWin3_2: number;
  pointsLoss2_3: number;
  pointsLoss1_3: number;
  pointsLoss0_3: number;
  simpleWinPoints: number;
  simpleLossPoints: number;
  qualifiersPerPool: number;
  tieBreakers: TieBreakerKey[];
}

export interface BracketSlotConfig {
  slot: "QF1" | "QF2" | "QF3" | "QF4" | "SF1" | "SF2" | "THIRD" | "FINAL";
  label: string;
  teamASource: string; // e.g., "pool:A:1", "winner:SF1", "loser:SF1", "manual"
  teamBSource: string;
}

export interface Tournament {
  id: string;
  name: string;
  date: string;
  endDate?: string;
  location?: string;
  description?: string;
  status: "upcoming" | "in_progress" | "completed";
  defaultMatchConfig: MatchConfig;
  rankingRules: RankingRules;
  bracketPreset: BracketPreset;
  bracketAutoSync: boolean;
  pools: Pool[];
  teams: Team[];
  createdAt: string;
  updatedAt: string;
}

export interface PoolStandingRow {
  rank: number;
  teamId: string;
  teamName: string;
  shortCode: string;
  accentColor: string;
  poolId: string;
  poolName: string;
  played: number;
  wins: number;
  losses: number;
  matchPoints: number;
  setsWon: number;
  setsLost: number;
  setDiff: number;
  setRatio: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  pointRatio: number;
  qualified: boolean;
  form: ("W" | "L")[];
}

export interface AppSettings {
  clubName: string;
  timeoutDurationSec: number;
  scorerPin: string; // Optional PIN lock for admin/scorer controls UX
  soundEffects: boolean;
  autoAdvanceBracket: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  clubName: "VolleyScore Arena",
  timeoutDurationSec: 30,
  scorerPin: "",
  soundEffects: true,
  autoAdvanceBracket: true,
};

export interface AppState {
  tournaments: Tournament[];
  matches: Match[];
  settings?: AppSettings;
  lastUpdated: string;
}

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  bestOf: 5,
  regularSetTarget: 25,
  decidingSetTarget: 15,
  winByTwo: true,
  maxTimeoutsPerSet: 2,
  maxPointsPerSet: 60,
  autoRotateOnSideOut: true,
  autoSwitchSidesOnNewSet: true,
};

export const DEFAULT_RANKING_RULES: RankingRules = {
  preset: "fivb_3_2_1_0",
  pointsWin3_0: 3,
  pointsWin3_1: 3,
  pointsWin3_2: 2,
  pointsLoss2_3: 1,
  pointsLoss1_3: 0,
  pointsLoss0_3: 0,
  simpleWinPoints: 2,
  simpleLossPoints: 1,
  qualifiersPerPool: 1,
  tieBreakers: [
    "wins",
    "match_points",
    "set_ratio",
    "set_diff",
    "point_ratio",
    "point_diff",
    "head_to_head",
  ],
};

export const EMPTY_ROTATION = (): RotationState => ({
  pos1: "",
  pos2: "",
  pos3: "",
  pos4: "",
  pos5: "",
  pos6: "",
  rotationCount: 0,
});

export const ROTATION_POSITION_META: {
  key: "pos1" | "pos2" | "pos3" | "pos4" | "pos5" | "pos6";
  number: 1 | 2 | 3 | 4 | 5 | 6;
  label: string;
  shortLabel: string;
  row: "front" | "back";
  roleHint: string;
}[] = [
  { key: "pos4", number: 4, label: "Left Front", shortLabel: "LF", row: "front", roleHint: "Outside" },
  { key: "pos3", number: 3, label: "Middle Front", shortLabel: "MF", row: "front", roleHint: "Middle" },
  { key: "pos2", number: 2, label: "Right Front", shortLabel: "RF", row: "front", roleHint: "Opposite" },
  { key: "pos5", number: 5, label: "Left Back", shortLabel: "LB", row: "back", roleHint: "Defense" },
  { key: "pos6", number: 6, label: "Middle Back", shortLabel: "MB", row: "back", roleHint: "Libero/Mid" },
  { key: "pos1", number: 1, label: "Right Back", shortLabel: "RB", row: "back", roleHint: "Server" },
];
