import {
  type CourtSide,
  DEFAULT_MATCH_CONFIG,
  EMPTY_ROTATION,
  type Match,
  type MatchConfig,
  type MatchEvent,
  type MatchEventType,
  type MatchUndoSnapshot,
  type RotationState,
  type SetRecord,
  type TeamSide,
  type TimeoutRecord,
  type TossChoice,
  type TossInfo,
} from "../../types/volleyball.ts";

export const HARD_MAX_POINTS = 60;
const MAX_UNDO_HISTORY = 80;

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function oppositeTeam(team: TeamSide): TeamSide {
  return team === "A" ? "B" : "A";
}

export function oppositeCourtSide(side: CourtSide): CourtSide {
  return side === "left" ? "right" : "left";
}

export function setsNeededToWin(config: MatchConfig): number {
  return Math.ceil(config.bestOf / 2);
}

export function getTargetScoreForSet(setNumber: number, config: MatchConfig): number {
  const raw = setNumber >= config.bestOf ? config.decidingSetTarget : config.regularSetTarget;
  return Math.max(1, Math.min(HARD_MAX_POINTS, Math.round(raw)));
}

export function evaluateSetWinner(
  scoreA: number,
  scoreB: number,
  targetScore: number,
  winByTwo: boolean,
  hardCap = HARD_MAX_POINTS
): TeamSide | null {
  const cap = Math.min(HARD_MAX_POINTS, Math.max(targetScore, hardCap));
  if (scoreA === scoreB) return null;

  if (!winByTwo) {
    if (scoreA >= targetScore && scoreA > scoreB) return "A";
    if (scoreB >= targetScore && scoreB > scoreA) return "B";
    return null;
  }

  // Hard cap: first to reach 60 (or cap) wins even by 1 point to prevent infinite deuce
  if (scoreA >= cap && scoreA > scoreB) return "A";
  if (scoreB >= cap && scoreB > scoreA) return "B";

  if (scoreA >= targetScore && scoreA - scoreB >= 2) return "A";
  if (scoreB >= targetScore && scoreB - scoreA >= 2) return "B";

  return null;
}

export function getSetsWon(match: Pick<Match, "sets">): { setsA: number; setsB: number } {
  let setsA = 0;
  let setsB = 0;
  for (const s of match.sets) {
    if (s.isComplete && s.winner === "A") setsA++;
    if (s.isComplete && s.winner === "B") setsB++;
  }
  return { setsA, setsB };
}

export function getCurrentSetRecord(match: Match): SetRecord {
  const found = match.sets.find((s) => s.setNumber === match.currentSet);
  if (found) return found;
  // Defensive fallback
  return {
    setNumber: match.currentSet,
    scoreA: 0,
    scoreB: 0,
    targetScore: getTargetScoreForSet(match.currentSet, match.config),
    winner: null,
    isComplete: false,
    timeoutsA: 0,
    timeoutsB: 0,
    firstServer: match.servingTeam,
    teamACourtSide: match.teamACourtSide,
    rotationA: EMPTY_ROTATION(),
    rotationB: EMPTY_ROTATION(),
    startedAt: match.startedAt ?? match.createdAt,
  };
}

export function isSetPoint(match: Match, team: TeamSide): boolean {
  if (match.status !== "live") return false;
  const set = getCurrentSetRecord(match);
  if (set.isComplete) return false;
  const nextA = team === "A" ? set.scoreA + 1 : set.scoreA;
  const nextB = team === "B" ? set.scoreB + 1 : set.scoreB;
  return (
    evaluateSetWinner(nextA, nextB, set.targetScore, match.config.winByTwo, match.config.maxPointsPerSet) === team
  );
}

export function isMatchPoint(match: Match, team: TeamSide): boolean {
  if (!isSetPoint(match, team)) return false;
  const { setsA, setsB } = getSetsWon(match);
  const needed = setsNeededToWin(match.config);
  return (team === "A" ? setsA + 1 : setsB + 1) >= needed;
}

export function getLeadingTeam(match: Match): TeamSide | null {
  const set = getCurrentSetRecord(match);
  if (set.scoreA > set.scoreB) return "A";
  if (set.scoreB > set.scoreA) return "B";
  return null;
}

export function getTotalPoints(match: Match): { pointsA: number; pointsB: number } {
  return match.sets.reduce(
    (acc, s) => ({
      pointsA: acc.pointsA + s.scoreA,
      pointsB: acc.pointsB + s.scoreB,
    }),
    { pointsA: 0, pointsB: 0 }
  );
}

export function cloneRotation(rot: RotationState): RotationState {
  return {
    pos1: rot.pos1,
    pos2: rot.pos2,
    pos3: rot.pos3,
    pos4: rot.pos4,
    pos5: rot.pos5,
    pos6: rot.pos6,
    startingLineup: rot.startingLineup ? { ...rot.startingLineup } : undefined,
    rotationCount: rot.rotationCount,
  };
}

/**
 * Standard FIVB clockwise rotation:
 * Looking down with net at top: LF(4)->MF(3)->RF(2)->RB(1)->MB(6)->LB(5)->LF(4)
 */
export function rotateClockwise(rot: RotationState): RotationState {
  return {
    pos1: rot.pos2,
    pos2: rot.pos3,
    pos3: rot.pos4,
    pos4: rot.pos5,
    pos5: rot.pos6,
    pos6: rot.pos1,
    startingLineup: rot.startingLineup ? { ...rot.startingLineup } : undefined,
    rotationCount: rot.rotationCount + 1,
  };
}

export function rotateCounterClockwise(rot: RotationState): RotationState {
  return {
    pos1: rot.pos6,
    pos2: rot.pos1,
    pos3: rot.pos2,
    pos4: rot.pos3,
    pos5: rot.pos4,
    pos6: rot.pos5,
    startingLineup: rot.startingLineup ? { ...rot.startingLineup } : undefined,
    rotationCount: Math.max(0, rot.rotationCount - 1),
  };
}

export function hasAnyRotationNumber(rot: RotationState): boolean {
  return Boolean(rot.pos1 || rot.pos2 || rot.pos3 || rot.pos4 || rot.pos5 || rot.pos6);
}

function cloneSnapshot(match: Match, description: string): MatchUndoSnapshot {
  return {
    status: match.status,
    currentSet: match.currentSet,
    servingTeam: match.servingTeam,
    teamACourtSide: match.teamACourtSide,
    sets: match.sets.map((s) => ({
      ...s,
      rotationA: cloneRotation(s.rotationA),
      rotationB: cloneRotation(s.rotationB),
    })),
    timeouts: match.timeouts.map((t) => ({ ...t })),
    winner: match.winner,
    completedAt: match.completedAt,
    description,
  };
}

function pushUndo(match: Match, description: string): MatchUndoSnapshot[] {
  const next = [...match.undoStack, cloneSnapshot(match, description)];
  return next.length > MAX_UNDO_HISTORY ? next.slice(next.length - MAX_UNDO_HISTORY) : next;
}

function addEvent(
  match: Match,
  type: MatchEventType,
  description: string,
  setNumber: number,
  scoreA: number,
  scoreB: number,
  team?: TeamSide
): MatchEvent[] {
  const evt: MatchEvent = {
    id: uid("evt"),
    type,
    setNumber,
    team,
    description,
    scoreA,
    scoreB,
    timestamp: nowIso(),
  };
  return [evt, ...match.events].slice(0, 150);
}

export function createMatch(input: {
  id?: string;
  tournamentId?: string;
  tournamentName?: string;
  poolId?: string;
  poolName?: string;
  stage?: Match["stage"];
  roundLabel?: string;
  court?: string;
  matchNumber?: number;
  bracketSlot?: Match["bracketSlot"];
  teamAId: string;
  teamBId: string;
  teamAName: string;
  teamBName: string;
  teamAShortCode?: string;
  teamBShortCode?: string;
  teamAColor?: string;
  teamBColor?: string;
  teamAPlaceholder?: string;
  teamBPlaceholder?: string;
  scheduledAt?: string;
  config?: Partial<MatchConfig>;
}): Match {
  const now = nowIso();
  const config: MatchConfig = {
    ...DEFAULT_MATCH_CONFIG,
    ...input.config,
    regularSetTarget: Math.max(
      1,
      Math.min(HARD_MAX_POINTS, input.config?.regularSetTarget ?? DEFAULT_MATCH_CONFIG.regularSetTarget)
    ),
    decidingSetTarget: Math.max(
      1,
      Math.min(HARD_MAX_POINTS, input.config?.decidingSetTarget ?? DEFAULT_MATCH_CONFIG.decidingSetTarget)
    ),
    maxPointsPerSet: HARD_MAX_POINTS,
    maxTimeoutsPerSet: Math.max(1, Math.min(2, input.config?.maxTimeoutsPerSet ?? 2)),
  };

  return {
    id: input.id ?? uid("match"),
    tournamentId: input.tournamentId,
    tournamentName: input.tournamentName,
    poolId: input.poolId,
    poolName: input.poolName,
    stage: input.stage ?? "friendly",
    roundLabel: input.roundLabel ?? "Exhibition Match",
    court: input.court,
    matchNumber: input.matchNumber,
    bracketSlot: input.bracketSlot,
    teamAId: input.teamAId,
    teamBId: input.teamBId,
    teamAName: input.teamAName,
    teamBName: input.teamBName,
    teamAShortCode: input.teamAShortCode ?? input.teamAName.slice(0, 3).toUpperCase(),
    teamBShortCode: input.teamBShortCode ?? input.teamBName.slice(0, 3).toUpperCase(),
    teamAColor: input.teamAColor ?? "#3B82F6",
    teamBColor: input.teamBColor ?? "#F97316",
    teamAPlaceholder: input.teamAPlaceholder,
    teamBPlaceholder: input.teamBPlaceholder,
    scheduledAt: input.scheduledAt,
    status: "scheduled",
    config,
    toss: null,
    currentSet: 1,
    servingTeam: "A",
    teamACourtSide: "left",
    sets: [],
    timeouts: [],
    events: [],
    undoStack: [],
    winner: null,
    createdAt: now,
    updatedAt: now,
  };
}

export function recordTossAndStart(
  match: Match,
  input: {
    winner: TeamSide;
    winnerChoice: TossChoice;
    firstServer: TeamSide;
    teamACourtSide: CourtSide;
    notes?: string;
    config?: Partial<MatchConfig>;
    rotationA?: RotationState;
    rotationB?: RotationState;
  }
): Match {
  const now = nowIso();
  const config: MatchConfig = {
    ...match.config,
    ...input.config,
    regularSetTarget: Math.max(
      1,
      Math.min(HARD_MAX_POINTS, input.config?.regularSetTarget ?? match.config.regularSetTarget)
    ),
    decidingSetTarget: Math.max(
      1,
      Math.min(HARD_MAX_POINTS, input.config?.decidingSetTarget ?? match.config.decidingSetTarget)
    ),
    maxPointsPerSet: HARD_MAX_POINTS,
    maxTimeoutsPerSet: Math.max(1, Math.min(2, input.config?.maxTimeoutsPerSet ?? match.config.maxTimeoutsPerSet)),
  };

  const toss: TossInfo = {
    completed: true,
    winner: input.winner,
    winnerChoice: input.winnerChoice,
    firstServer: input.firstServer,
    teamACourtSide: input.teamACourtSide,
    recordedAt: now,
    notes: input.notes,
  };

  const rotA: RotationState = input.rotationA
    ? {
        ...cloneRotation(input.rotationA),
        startingLineup: {
          pos1: input.rotationA.pos1,
          pos2: input.rotationA.pos2,
          pos3: input.rotationA.pos3,
          pos4: input.rotationA.pos4,
          pos5: input.rotationA.pos5,
          pos6: input.rotationA.pos6,
        },
        rotationCount: 0,
      }
    : EMPTY_ROTATION();

  const rotB: RotationState = input.rotationB
    ? {
        ...cloneRotation(input.rotationB),
        startingLineup: {
          pos1: input.rotationB.pos1,
          pos2: input.rotationB.pos2,
          pos3: input.rotationB.pos3,
          pos4: input.rotationB.pos4,
          pos5: input.rotationB.pos5,
          pos6: input.rotationB.pos6,
        },
        rotationCount: 0,
      }
    : EMPTY_ROTATION();

  const set1: SetRecord = {
    setNumber: 1,
    scoreA: 0,
    scoreB: 0,
    targetScore: getTargetScoreForSet(1, config),
    winner: null,
    isComplete: false,
    timeoutsA: 0,
    timeoutsB: 0,
    firstServer: input.firstServer,
    teamACourtSide: input.teamACourtSide,
    rotationA: rotA,
    rotationB: rotB,
    startedAt: now,
  };

  const winnerName = input.winner === "A" ? match.teamAName : match.teamBName;
  const serverName = input.firstServer === "A" ? match.teamAName : match.teamBName;
  const choiceLabel =
    input.winnerChoice === "serve"
      ? "Serve"
      : input.winnerChoice === "receive"
        ? "Receive"
        : "Court Side";

  const updated: Match = {
    ...match,
    config,
    toss,
    status: "live",
    currentSet: 1,
    servingTeam: input.firstServer,
    teamACourtSide: input.teamACourtSide,
    sets: [set1],
    timeouts: [],
    winner: null,
    startedAt: now,
    completedAt: undefined,
    updatedAt: now,
    undoStack: [],
  };

  updated.events = addEvent(
    updated,
    "match_started",
    `Set 1 started · ${serverName} serving first (${input.teamACourtSide === "left" ? match.teamAName : match.teamBName} on Left)`,
    1,
    0,
    0,
    input.firstServer
  );
  updated.events = addEvent(
    updated,
    "toss_recorded",
    `Toss won by ${winnerName}, chose ${choiceLabel}`,
    1,
    0,
    0,
    input.winner
  );

  return updated;
}

export function addPoint(match: Match, team: TeamSide): Match {
  if (match.status !== "live" || match.isPaused) return match;
  if (match.status !== "live") return match;
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;

  const current = match.sets[setIndex];
  if (current.isComplete) return match;

  const currentScore = team === "A" ? current.scoreA : current.scoreB;
  if (currentScore >= Math.min(HARD_MAX_POINTS, match.config.maxPointsPerSet)) {
    return match;
  }

  const teamName = team === "A" ? match.teamAName : match.teamBName;
  const undoStack = pushUndo(match, `Point for ${teamName}`);

  const nextScoreA = team === "A" ? current.scoreA + 1 : current.scoreA;
  const nextScoreB = team === "B" ? current.scoreB + 1 : current.scoreB;

  const wasSideOut = match.servingTeam !== team;
  const nextServingTeam: TeamSide = team;

  let nextRotA = cloneRotation(current.rotationA);
  let nextRotB = cloneRotation(current.rotationB);

  if (wasSideOut && match.config.autoRotateOnSideOut) {
    if (team === "A" && hasAnyRotationNumber(nextRotA)) {
      nextRotA = rotateClockwise(nextRotA);
    } else if (team === "B" && hasAnyRotationNumber(nextRotB)) {
      nextRotB = rotateClockwise(nextRotB);
    }
  }

  const setWinner = evaluateSetWinner(
    nextScoreA,
    nextScoreB,
    current.targetScore,
    match.config.winByTwo,
    match.config.maxPointsPerSet
  );

  const now = nowIso();
  const updatedSet: SetRecord = {
    ...current,
    scoreA: nextScoreA,
    scoreB: nextScoreB,
    rotationA: nextRotA,
    rotationB: nextRotB,
    winner: setWinner,
    isComplete: setWinner !== null,
    completedAt: setWinner ? now : undefined,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));

  let status: Match["status"] = "live";
  let matchWinner: TeamSide | null = null;
  let completedAt: string | undefined = undefined;

  let events = addEvent(
    match,
    "point_scored",
    `${teamName} +1${wasSideOut ? " (side-out)" : ""}`,
    current.setNumber,
    nextScoreA,
    nextScoreB,
    team
  );

  if (setWinner) {
    const setsA = sets.filter((s) => s.isComplete && s.winner === "A").length;
    const setsB = sets.filter((s) => s.isComplete && s.winner === "B").length;
    const needed = setsNeededToWin(match.config);
    const setWinnerName = setWinner === "A" ? match.teamAName : match.teamBName;

    events = [
      {
        id: uid("evt"),
        type: "set_completed" as const,
        setNumber: current.setNumber,
        team: setWinner,
        description: `Set ${current.setNumber} won by ${setWinnerName} (${nextScoreA}–${nextScoreB})`,
        scoreA: nextScoreA,
        scoreB: nextScoreB,
        timestamp: now,
      },
      ...events,
    ].slice(0, 150);

    if (setsA >= needed || setsB >= needed) {
      status = "completed";
      matchWinner = setsA >= needed ? "A" : "B";
      completedAt = now;
      events = [
        {
          id: uid("evt"),
          type: "match_completed" as const,
          setNumber: current.setNumber,
          team: matchWinner,
          description: `Match won by ${matchWinner === "A" ? match.teamAName : match.teamBName} (${setsA}–${setsB} sets)`,
          scoreA: nextScoreA,
          scoreB: nextScoreB,
          timestamp: now,
        },
        ...events,
      ].slice(0, 150);
    } else {
      // Do NOT auto-start the next set — wait for scorer confirmation
      status = "between_sets";
    }
  }

  return {
    ...match,
    status,
    servingTeam: nextServingTeam,
    sets,
    events,
    undoStack,
    winner: matchWinner,
    completedAt,
    updatedAt: now,
  };
}

export function subtractPoint(match: Match, team: TeamSide): Match {
  if (match.status === "scheduled") return match;
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;

  const current = match.sets[setIndex];
  const score = team === "A" ? current.scoreA : current.scoreB;
  if (score <= 0) return match;

  const teamName = team === "A" ? match.teamAName : match.teamBName;
  const undoStack = pushUndo(match, `Subtract point from ${teamName}`);

  const nextScoreA = team === "A" ? current.scoreA - 1 : current.scoreA;
  const nextScoreB = team === "B" ? current.scoreB - 1 : current.scoreB;

  const setWinner = evaluateSetWinner(
    nextScoreA,
    nextScoreB,
    current.targetScore,
    match.config.winByTwo,
    match.config.maxPointsPerSet
  );

  const now = nowIso();
  const updatedSet: SetRecord = {
    ...current,
    scoreA: nextScoreA,
    scoreB: nextScoreB,
    winner: setWinner,
    isComplete: setWinner !== null,
    completedAt: setWinner ? current.completedAt ?? now : undefined,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));

  // Re-evaluate match status based on completed sets
  const { status, winner } = recomputeMatchStatus(sets, match.config, match.currentSet);

  const events = addEvent(
    match,
    "point_removed",
    `${teamName} −1 correction`,
    current.setNumber,
    nextScoreA,
    nextScoreB,
    team
  );

  return {
    ...match,
    status,
    winner,
    completedAt: status === "completed" ? match.completedAt ?? now : undefined,
    sets,
    events,
    undoStack,
    updatedAt: now,
  };
}

function recomputeMatchStatus(
  sets: SetRecord[],
  config: MatchConfig,
  currentSetNumber: number
): { status: Match["status"]; winner: TeamSide | null } {
  const needed = setsNeededToWin(config);
  const setsA = sets.filter((s) => s.isComplete && s.winner === "A").length;
  const setsB = sets.filter((s) => s.isComplete && s.winner === "B").length;
  if (setsA >= needed) return { status: "completed", winner: "A" };
  if (setsB >= needed) return { status: "completed", winner: "B" };

  const cur = sets.find((s) => s.setNumber === currentSetNumber);
  if (cur?.isComplete) return { status: "between_sets", winner: null };
  return { status: "live", winner: null };
}

export function startNextSet(
  match: Match,
  options?: {
    firstServer?: TeamSide;
    teamACourtSide?: CourtSide;
    copyPreviousRotation?: boolean;
    customTargetScore?: number;
  }
): Match {
  if (match.status !== "between_sets") return match;
  const prevSet = getCurrentSetRecord(match);
  const nextSetNum = prevSet.setNumber + 1;
  if (nextSetNum > match.config.bestOf) return match;

  const undoStack = pushUndo(match, `Start Set ${nextSetNum}`);
  const now = nowIso();

  // Default alternating serve from previous set's first server
  const nextFirstServer: TeamSide =
    options?.firstServer ?? oppositeTeam(prevSet.firstServer);

  const nextCourtSide: CourtSide =
    options?.teamACourtSide ??
    (match.config.autoSwitchSidesOnNewSet
      ? oppositeCourtSide(prevSet.teamACourtSide)
      : prevSet.teamACourtSide);

  const targetScore = options?.customTargetScore
    ? Math.max(1, Math.min(HARD_MAX_POINTS, options.customTargetScore))
    : getTargetScoreForSet(nextSetNum, match.config);

  const rotA: RotationState = options?.copyPreviousRotation
    ? {
        ...(prevSet.rotationA.startingLineup
          ? { ...prevSet.rotationA.startingLineup }
          : cloneRotation(prevSet.rotationA)),
        startingLineup: prevSet.rotationA.startingLineup
          ? { ...prevSet.rotationA.startingLineup }
          : {
              pos1: prevSet.rotationA.pos1,
              pos2: prevSet.rotationA.pos2,
              pos3: prevSet.rotationA.pos3,
              pos4: prevSet.rotationA.pos4,
              pos5: prevSet.rotationA.pos5,
              pos6: prevSet.rotationA.pos6,
            },
        rotationCount: 0,
      }
    : EMPTY_ROTATION();

  const rotB: RotationState = options?.copyPreviousRotation
    ? {
        ...(prevSet.rotationB.startingLineup
          ? { ...prevSet.rotationB.startingLineup }
          : cloneRotation(prevSet.rotationB)),
        startingLineup: prevSet.rotationB.startingLineup
          ? { ...prevSet.rotationB.startingLineup }
          : {
              pos1: prevSet.rotationB.pos1,
              pos2: prevSet.rotationB.pos2,
              pos3: prevSet.rotationB.pos3,
              pos4: prevSet.rotationB.pos4,
              pos5: prevSet.rotationB.pos5,
              pos6: prevSet.rotationB.pos6,
            },
        rotationCount: 0,
      }
    : EMPTY_ROTATION();

  const newSet: SetRecord = {
    setNumber: nextSetNum,
    scoreA: 0,
    scoreB: 0,
    targetScore,
    winner: null,
    isComplete: false,
    timeoutsA: 0,
    timeoutsB: 0,
    firstServer: nextFirstServer,
    teamACourtSide: nextCourtSide,
    rotationA: rotA,
    rotationB: rotB,
    startedAt: now,
  };

  const serverName = nextFirstServer === "A" ? match.teamAName : match.teamBName;
  const events = addEvent(
    match,
    "set_started",
    `Set ${nextSetNum} started · Target ${targetScore} · ${serverName} serving`,
    nextSetNum,
    0,
    0,
    nextFirstServer
  );

  return {
    ...match,
    status: "live",
    currentSet: nextSetNum,
    servingTeam: nextFirstServer,
    teamACourtSide: nextCourtSide,
    sets: [...match.sets, newSet],
    events,
    undoStack,
    updatedAt: now,
  };
}

export function callTimeout(match: Match, team: TeamSide): Match {
  if (match.status !== "live" || match.isPaused) return match;
  if (match.status !== "live") return match;
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;

  const current = match.sets[setIndex];
  const used = team === "A" ? current.timeoutsA : current.timeoutsB;
  if (used >= match.config.maxTimeoutsPerSet) return match;

  const teamName = team === "A" ? match.teamAName : match.teamBName;
  const undoStack = pushUndo(match, `Timeout called by ${teamName}`);
  const now = nowIso();

  const updatedSet: SetRecord = {
    ...current,
    timeoutsA: team === "A" ? current.timeoutsA + 1 : current.timeoutsA,
    timeoutsB: team === "B" ? current.timeoutsB + 1 : current.timeoutsB,
  };

  const record: TimeoutRecord = {
    id: uid("to"),
    setNumber: current.setNumber,
    team,
    scoreA: current.scoreA,
    scoreB: current.scoreB,
    timestamp: now,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));
  const usedAfter = used + 1;
  const events = addEvent(
    match,
    "timeout_called",
    `Timeout #${usedAfter} called by ${teamName} (${current.scoreA}–${current.scoreB})`,
    current.setNumber,
    current.scoreA,
    current.scoreB,
    team
  );

  return {
    ...match,
    sets,
    timeouts: [...match.timeouts, record],
    events,
    undoStack,
    updatedAt: now,
  };
}

export function switchServer(match: Match, team?: TeamSide): Match {
  if (match.status !== "live" && match.status !== "between_sets") return match;
  const next = team ?? oppositeTeam(match.servingTeam);
  if (next === match.servingTeam) return match;

  const undoStack = pushUndo(match, `Switch serve to ${next === "A" ? match.teamAName : match.teamBName}`);
  const cur = getCurrentSetRecord(match);
  const events = addEvent(
    match,
    "server_switched",
    `Serve switched to ${next === "A" ? match.teamAName : match.teamBName}`,
    cur.setNumber,
    cur.scoreA,
    cur.scoreB,
    next
  );

  return {
    ...match,
    servingTeam: next,
    events,
    undoStack,
    updatedAt: nowIso(),
  };
}

export function switchCourtSides(match: Match): Match {
  const undoStack = pushUndo(match, "Switch court sides");
  const nextSide = oppositeCourtSide(match.teamACourtSide);
  const cur = getCurrentSetRecord(match);
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  const sets =
    setIndex >= 0
      ? match.sets.map((s, idx) => (idx === setIndex ? { ...s, teamACourtSide: nextSide } : s))
      : match.sets;

  const events = addEvent(
    match,
    "sides_switched",
    `Court sides switched (${nextSide === "left" ? match.teamAName : match.teamBName} now on Left)`,
    cur.setNumber,
    cur.scoreA,
    cur.scoreB
  );

  return {
    ...match,
    teamACourtSide: nextSide,
    sets,
    events,
    undoStack,
    updatedAt: nowIso(),
  };
}

export function rotateTeam(
  match: Match,
  team: TeamSide,
  direction: "cw" | "ccw" = "cw"
): Match {
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;
  const current = match.sets[setIndex];
  const teamName = team === "A" ? match.teamAName : match.teamBName;
  const undoStack = pushUndo(match, `Rotate ${teamName} ${direction === "cw" ? "clockwise" : "back"}`);

  const updatedRot =
    direction === "cw"
      ? rotateClockwise(team === "A" ? current.rotationA : current.rotationB)
      : rotateCounterClockwise(team === "A" ? current.rotationA : current.rotationB);

  const updatedSet: SetRecord = {
    ...current,
    rotationA: team === "A" ? updatedRot : current.rotationA,
    rotationB: team === "B" ? updatedRot : current.rotationB,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));
  const events = addEvent(
    match,
    "rotation_changed",
    `${teamName} rotated ${direction === "cw" ? "clockwise" : "counter-clockwise"} (Server: #${updatedRot.pos1 || "—"})`,
    current.setNumber,
    current.scoreA,
    current.scoreB,
    team
  );

  return {
    ...match,
    sets,
    events,
    undoStack,
    updatedAt: nowIso(),
  };
}

export function updateTeamRotation(
  match: Match,
  team: TeamSide,
  rotation: RotationState,
  saveAsStarting = false
): Match {
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;
  const current = match.sets[setIndex];

  const nextRot: RotationState = {
    ...cloneRotation(rotation),
    startingLineup: saveAsStarting
      ? {
          pos1: rotation.pos1,
          pos2: rotation.pos2,
          pos3: rotation.pos3,
          pos4: rotation.pos4,
          pos5: rotation.pos5,
          pos6: rotation.pos6,
        }
      : rotation.startingLineup ?? current[team === "A" ? "rotationA" : "rotationB"].startingLineup,
  };

  const updatedSet: SetRecord = {
    ...current,
    rotationA: team === "A" ? nextRot : current.rotationA,
    rotationB: team === "B" ? nextRot : current.rotationB,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));

  return {
    ...match,
    sets,
    updatedAt: nowIso(),
  };
}

export function resetSetRotation(match: Match, team: TeamSide): Match {
  const setIndex = match.sets.findIndex((s) => s.setNumber === match.currentSet);
  if (setIndex === -1) return match;
  const current = match.sets[setIndex];
  const teamName = team === "A" ? match.teamAName : match.teamBName;
  const undoStack = pushUndo(match, `Reset ${teamName} rotation`);

  const target = team === "A" ? current.rotationA : current.rotationB;
  const resetRot: RotationState = target.startingLineup
    ? {
        ...target.startingLineup,
        startingLineup: { ...target.startingLineup },
        rotationCount: 0,
      }
    : EMPTY_ROTATION();

  const updatedSet: SetRecord = {
    ...current,
    rotationA: team === "A" ? resetRot : current.rotationA,
    rotationB: team === "B" ? resetRot : current.rotationB,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));
  const events = addEvent(
    match,
    "rotation_changed",
    `${teamName} rotation reset to starting lineup`,
    current.setNumber,
    current.scoreA,
    current.scoreB,
    team
  );

  return {
    ...match,
    sets,
    events,
    undoStack,
    updatedAt: nowIso(),
  };
}

export function correctSetRecord(
  match: Match,
  setNumber: number,
  patch: {
    scoreA: number;
    scoreB: number;
    timeoutsA: number;
    timeoutsB: number;
    targetScore?: number;
    servingTeam?: TeamSide;
  }
): Match {
  const setIndex = match.sets.findIndex((s) => s.setNumber === setNumber);
  if (setIndex === -1) return match;

  const undoStack = pushUndo(match, `Score correction in Set ${setNumber}`);
  const current = match.sets[setIndex];
  const scoreA = Math.max(0, Math.min(HARD_MAX_POINTS, Math.round(patch.scoreA)));
  const scoreB = Math.max(0, Math.min(HARD_MAX_POINTS, Math.round(patch.scoreB)));
  const timeoutsA = Math.max(0, Math.min(match.config.maxTimeoutsPerSet, Math.round(patch.timeoutsA)));
  const timeoutsB = Math.max(0, Math.min(match.config.maxTimeoutsPerSet, Math.round(patch.timeoutsB)));
  const targetScore = patch.targetScore
    ? Math.max(1, Math.min(HARD_MAX_POINTS, Math.round(patch.targetScore)))
    : current.targetScore;

  const setWinner = evaluateSetWinner(
    scoreA,
    scoreB,
    targetScore,
    match.config.winByTwo,
    match.config.maxPointsPerSet
  );

  const now = nowIso();
  const updatedSet: SetRecord = {
    ...current,
    scoreA,
    scoreB,
    timeoutsA,
    timeoutsB,
    targetScore,
    winner: setWinner,
    isComplete: setWinner !== null,
    completedAt: setWinner ? current.completedAt ?? now : undefined,
  };

  const sets = match.sets.map((s, idx) => (idx === setIndex ? updatedSet : s));
  const { status, winner } = recomputeMatchStatus(sets, match.config, match.currentSet);

  const events = addEvent(
    match,
    "score_corrected",
    `Set ${setNumber} corrected to ${scoreA}–${scoreB} (TO ${timeoutsA}/${timeoutsB})`,
    setNumber,
    scoreA,
    scoreB
  );

  return {
    ...match,
    status,
    winner,
    servingTeam: patch.servingTeam ?? match.servingTeam,
    completedAt: status === "completed" ? match.completedAt ?? now : undefined,
    sets,
    events,
    undoStack,
    updatedAt: now,
  };
}

export function applyQuickMatchResult(
  match: Match,
  setScores: { scoreA: number; scoreB: number }[]
): Match {
  const now = nowIso();
  const validSets = setScores.filter((s) => s.scoreA > 0 || s.scoreB > 0);
  if (validSets.length === 0) return match;

  const sets: SetRecord[] = validSets.map((s, idx) => {
    const setNum = idx + 1;
    const scoreA = Math.max(0, Math.min(HARD_MAX_POINTS, Math.round(s.scoreA)));
    const scoreB = Math.max(0, Math.min(HARD_MAX_POINTS, Math.round(s.scoreB)));
    const target = getTargetScoreForSet(setNum, match.config);
    const evalWinner = evaluateSetWinner(scoreA, scoreB, target, match.config.winByTwo);
    const winner: TeamSide | null =
      evalWinner ?? (scoreA > scoreB ? "A" : scoreB > scoreA ? "B" : null);

    return {
      setNumber: setNum,
      scoreA,
      scoreB,
      targetScore: target,
      winner,
      isComplete: winner !== null,
      timeoutsA: 0,
      timeoutsB: 0,
      firstServer: setNum % 2 === 1 ? "A" : "B",
      teamACourtSide: setNum % 2 === 1 ? "left" : "right",
      rotationA: EMPTY_ROTATION(),
      rotationB: EMPTY_ROTATION(),
      startedAt: now,
      completedAt: winner ? now : undefined,
    };
  });

  const setsA = sets.filter((s) => s.winner === "A").length;
  const setsB = sets.filter((s) => s.winner === "B").length;
  const needed = setsNeededToWin(match.config);
  const matchWinner: TeamSide | null =
    setsA >= needed ? "A" : setsB >= needed ? "B" : setsA > setsB ? "A" : setsB > setsA ? "B" : null;

  const last = sets[sets.length - 1];
  const isCompleted = setsA >= needed || setsB >= needed;

  return {
    ...match,
    status: isCompleted ? "completed" : "live",
    currentSet: last.setNumber,
    winner: isCompleted ? matchWinner : null,
    sets,
    startedAt: match.startedAt ?? now,
    completedAt: isCompleted ? now : undefined,
    events: addEvent(
      match,
      "score_corrected",
      `Result entered (${setsA}–${setsB} sets: ${sets.map((s) => `${s.scoreA}-${s.scoreB}`).join(", ")})`,
      last.setNumber,
      last.scoreA,
      last.scoreB
    ),
    updatedAt: now,
  };
}

export function undoLastAction(match: Match): Match {
  if (match.undoStack.length === 0) return match;
  const prev = match.undoStack[match.undoStack.length - 1];
  const remaining = match.undoStack.slice(0, -1);
  const curSet = prev.sets.find((s) => s.setNumber === prev.currentSet);

  const events = addEvent(
    match,
    "undo",
    `Undid: ${prev.description}`,
    prev.currentSet,
    curSet?.scoreA ?? 0,
    curSet?.scoreB ?? 0
  );

  return {
    ...match,
    status: prev.status,
    currentSet: prev.currentSet,
    servingTeam: prev.servingTeam,
    teamACourtSide: prev.teamACourtSide,
    sets: prev.sets,
    timeouts: prev.timeouts,
    winner: prev.winner,
    completedAt: prev.completedAt,
    events,
    undoStack: remaining,
    updatedAt: nowIso(),
  };
}

export function togglePauseMatch(match: Match): Match {
  if (match.status !== "live") return match;
  const nextPaused = !match.isPaused;
  const cur = getCurrentSetRecord(match);
  const events = addEvent(
    match,
    nextPaused ? "match_paused" : "match_resumed",
    nextPaused ? "Match paused by scorer" : "Match resumed",
    cur.setNumber,
    cur.scoreA,
    cur.scoreB
  );
  return {
    ...match,
    isPaused: nextPaused,
    events,
    updatedAt: nowIso(),
  };
}

export function reopenMatch(match: Match): Match {
  if (match.status !== "completed") return match;
  const undoStack = pushUndo(match, "Reopen completed match");
  const cur = getCurrentSetRecord(match);
  const events = addEvent(
    match,
    "match_reopened",
    "Completed match reopened for authorized score review",
    cur.setNumber,
    cur.scoreA,
    cur.scoreB
  );
  return {
    ...match,
    status: cur.isComplete ? "between_sets" : "live",
    isPaused: false,
    winner: null,
    completedAt: undefined,
    events,
    undoStack,
    updatedAt: nowIso(),
  };
}

export function resetMatch(match: Match): Match {
  const now = nowIso();
  return {
    ...match,
    status: "scheduled",
    isPaused: false,
    toss: null,
    currentSet: 1,
    servingTeam: "A",
    teamACourtSide: "left",
    sets: [],
    timeouts: [],
    undoStack: [],
    winner: null,
    startedAt: undefined,
    completedAt: undefined,
    events: [
      {
        id: uid("evt"),
        type: "match_reset",
        setNumber: 1,
        description: "Match reset to pre-toss scheduled state",
        scoreA: 0,
        scoreB: 0,
        timestamp: now,
      },
    ],
    updatedAt: now,
  };
}

export function renameMatchTeams(
  match: Match,
  patch: {
    teamAName?: string;
    teamBName?: string;
    teamAShortCode?: string;
    teamBShortCode?: string;
    teamAColor?: string;
    teamBColor?: string;
  }
): Match {
  return {
    ...match,
    teamAName: patch.teamAName ?? match.teamAName,
    teamBName: patch.teamBName ?? match.teamBName,
    teamAShortCode: patch.teamAShortCode ?? match.teamAShortCode,
    teamBShortCode: patch.teamBShortCode ?? match.teamBShortCode,
    teamAColor: patch.teamAColor ?? match.teamAColor,
    teamBColor: patch.teamBColor ?? match.teamBColor,
    updatedAt: nowIso(),
  };
}
