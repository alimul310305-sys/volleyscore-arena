"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  type AppSettings,
  type AppState,
  DEFAULT_APP_SETTINGS,
  DEFAULT_MATCH_CONFIG,
  DEFAULT_RANKING_RULES,
  type Match,
  type MatchConfig,
  type PlayerRosterEntry,
  type Pool,
  type RankingRules,
  type Team,
  type Tournament,
} from "@/types/volleyball";
import { buildOrSyncKnockoutMatches } from "@/lib/engines/bracket";
import { createMatch } from "@/lib/engines/scoring";
import { generateAllPoolFixtures } from "@/lib/engines/standings";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { generateId, getPoolLetter, makeShortCode, TEAM_COLOR_PALETTE } from "@/lib/utils";
import { createDemoState } from "./seed";

const STORAGE_KEY = "volleyscore_arena_state_v1";
const ADMIN_SESSION_KEY = "volleyscore_arena_admin_unlocked";
const BROADCAST_CHANNEL = "volleyscore_arena_live_sync";
const SUPABASE_WORKSPACE_KEY = "default";

export type SyncMode = "local" | "supabase";

interface VolleyStoreContextValue {
  state: AppState;
  hydrated: boolean;
  syncMode: SyncMode;
  supabaseError: string | null;
  lastSyncedAt: string | null;
  // Tournament actions
  createTournament: (input: {
    name: string;
    date: string;
    endDate?: string;
    location?: string;
    description?: string;
    poolCount: number;
    teamsPerPool?: number;
    bracketPreset: Tournament["bracketPreset"];
    defaultMatchConfig?: Partial<MatchConfig>;
    rankingRules?: Partial<RankingRules>;
  }) => Tournament;
  updateTournament: (id: string, patch: Partial<Tournament>) => void;
  deleteTournament: (id: string) => void;
  // Pool actions
  addPool: (tournamentId: string, name?: string) => Pool | null;
  updatePool: (tournamentId: string, poolId: string, name: string) => void;
  deletePool: (tournamentId: string, poolId: string) => void;
  // Team & Roster actions
  addTeamToPool: (
    tournamentId: string,
    poolId: string,
    name: string,
    accentColor?: string
  ) => Team | null;
  updateTeam: (
    tournamentId: string,
    teamId: string,
    patch: { name?: string; shortCode?: string; accentColor?: string; roster?: PlayerRosterEntry[] }
  ) => void;
  deleteTeam: (tournamentId: string, teamId: string) => void;
  moveTeamToPool: (tournamentId: string, teamId: string, targetPoolId: string) => void;
  // Fixtures & Bracket
  regeneratePoolFixtures: (tournamentId: string) => void;
  addCustomMatch: (match: Match) => void;
  syncBracket: (
    tournamentId: string,
    options?: { forcePopulateFromStandings?: boolean; rebuild?: boolean }
  ) => void;
  overrideBracketMatch: (
    tournamentId: string,
    matchId: string,
    teamAId: string | null,
    teamBId: string | null
  ) => void;
  // Match updates (used by Live Scoring Console!)
  upsertMatch: (match: Match) => void;
  deleteMatch: (matchId: string) => void;
  createQuickExhibitionMatch: (input: {
    teamAName: string;
    teamBName: string;
    teamAColor?: string;
    teamBColor?: string;
    court?: string;
    config?: Partial<MatchConfig>;
  }) => Match;
  // Data management
  loadDemoTournament: () => void;
  resetAllData: () => void;
  importStateJson: (json: string) => { ok: boolean; error?: string };
  exportStateJson: () => string;
  // Settings & Scorer/Admin Lock UX
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  isAdminUnlocked: boolean;
  unlockAdmin: (pin: string) => boolean;
  lockAdmin: () => void;
}

const VolleyStoreContext = createContext<VolleyStoreContextValue | null>(null);

function safeLoadLocal(): AppState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AppState;
    if (Array.isArray(parsed.tournaments) && Array.isArray(parsed.matches)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function safeSaveLocal(next: AppState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors gracefully
  }
}

export function VolleyStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>({
    tournaments: [],
    matches: [],
    lastUpdated: "",
  });
  const [hydrated, setHydrated] = useState(false);
  const [syncMode, setSyncMode] = useState<SyncMode>("local");
  const [supabaseError, setSupabaseError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [adminUnlockedSession, setAdminUnlockedSession] = useState(true);

  const channelRef = useRef<BroadcastChannel | null>(null);
  const clientIdRef = useRef<string>(generateId("tab"));
  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const commitState = useCallback(
    (updater: (prev: AppState) => AppState, skipRemote = false) => {
      setState((prev) => {
        const next = {
          ...updater(prev),
          lastUpdated: new Date().toISOString(),
        };
        safeSaveLocal(next);
        setLastSyncedAt(next.lastUpdated);

        // Broadcast to other open tabs (instant spectator scoreboard live sync!)
        if (!skipRemote && channelRef.current) {
          try {
            channelRef.current.postMessage({
              sender: clientIdRef.current,
              state: next,
            });
          } catch {
            // Ignore broadcast failures
          }
        }

        // Persist to Supabase snapshot table when configured
        if (!skipRemote && isSupabaseConfigured()) {
          const client = getSupabaseClient();
          if (client) {
            void client
              .from("app_state_snapshots")
              .upsert(
                {
                  workspace_key: SUPABASE_WORKSPACE_KEY,
                  payload: next,
                  updated_at: next.lastUpdated,
                },
                { onConflict: "workspace_key" }
              )
              .then(({ error }) => {
                if (error) {
                  setSupabaseError(error.message);
                } else {
                  setSupabaseError(null);
                }
              });
          }
        }

        return next;
      });
    },
    []
  );

  // Hydrate initial data + attach real-time listeners
  useEffect(() => {
    const supabaseActive = isSupabaseConfigured();
    setSyncMode(supabaseActive ? "supabase" : "local");

    // 1. Load local cache immediately for snappy UI
    const local = safeLoadLocal();
    const initial = local ?? createDemoState();
    setState(initial);
    if (!local) {
      safeSaveLocal(initial);
    }
    setLastSyncedAt(initial.lastUpdated || new Date().toISOString());
    const envPin = process.env.NEXT_PUBLIC_SCORER_PIN || "";
    const activePin = initial.settings?.scorerPin || envPin;
    if (activePin) {
      const savedUnlock = window.sessionStorage.getItem(ADMIN_SESSION_KEY) === "1";
      setAdminUnlockedSession(savedUnlock);
    } else {
      setAdminUnlockedSession(true);
    }
    setHydrated(true);

    // 2. Setup BroadcastChannel for instant multi-tab sync
    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL);
      bc.onmessage = (event) => {
        const msg = event.data as { sender?: string; state?: AppState };
        if (msg?.sender === clientIdRef.current) return;
        if (msg?.state && Array.isArray(msg.state.matches)) {
          setState(msg.state);
          safeSaveLocal(msg.state);
          setLastSyncedAt(msg.state.lastUpdated);
        }
      };
      channelRef.current = bc;
    }

    // 3. Fallback storage event listener (for cross-tab sync in older contexts)
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as AppState;
          if (Array.isArray(parsed.matches)) {
            setState(parsed);
            setLastSyncedAt(parsed.lastUpdated);
          }
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener("storage", onStorage);

    // 4. Supabase initial fetch + Realtime subscription (when configured)
    let supabaseCleanup: (() => void) | undefined;
    if (supabaseActive) {
      const client = getSupabaseClient();
      if (client) {
        void client
          .from("app_state_snapshots")
          .select("payload, updated_at")
          .eq("workspace_key", SUPABASE_WORKSPACE_KEY)
          .maybeSingle()
          .then(({ data, error }) => {
            if (error) {
              setSupabaseError(error.message);
              return;
            }
            if (data?.payload) {
              const remote = data.payload as AppState;
              if (Array.isArray(remote.tournaments) && Array.isArray(remote.matches)) {
                setState(remote);
                safeSaveLocal(remote);
                setLastSyncedAt(data.updated_at ?? remote.lastUpdated);
              }
            }
          });

        const sub = client
          .channel("volleypulse-realtime")
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "app_state_snapshots",
              filter: `workspace_key=eq.${SUPABASE_WORKSPACE_KEY}`,
            },
            (payload) => {
              const row = payload.new as { payload?: AppState; updated_at?: string };
              if (row?.payload && Array.isArray(row.payload.matches)) {
                setState(row.payload);
                safeSaveLocal(row.payload);
                setLastSyncedAt(row.updated_at ?? row.payload.lastUpdated);
              }
            }
          )
          .subscribe();

        supabaseCleanup = () => {
          void client.removeChannel(sub);
        };
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      channelRef.current?.close();
      channelRef.current = null;
      supabaseCleanup?.();
    };
  }, []);

  // Helper: sync knockouts after a tournament match changes
  const withBracketAutoSync = (
    tournaments: Tournament[],
    matches: Match[],
    tournamentId?: string
  ): Match[] => {
    if (!tournamentId) return matches;
    const t = tournaments.find((x) => x.id === tournamentId);
    if (!t || !t.bracketAutoSync) return matches;
    const hasKnockouts = matches.some(
      (m) => m.tournamentId === tournamentId && m.stage !== "pool" && m.stage !== "friendly"
    );
    if (!hasKnockouts) return matches;

    const synced = buildOrSyncKnockoutMatches(t, matches, {
      forcePopulateFromStandings: false,
    });
    const others = matches.filter(
      (m) => !(m.tournamentId === tournamentId && m.stage !== "pool" && m.stage !== "friendly")
    );
    return [...others, ...synced];
  };

  const createTournament: VolleyStoreContextValue["createTournament"] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const id = generateId("tourn");
      const pools: Pool[] = [];
      const teams: Team[] = [];
      const count = Math.max(1, Math.min(16, input.poolCount));
      const perPool = input.teamsPerPool ?? 0;

      for (let i = 0; i < count; i++) {
        const poolId = generateId("pool");
        const letter = getPoolLetter(i);
        const teamIds: string[] = [];
        for (let j = 0; j < perPool; j++) {
          const teamId = generateId("team");
          const teamName = `Team ${letter}${j + 1}`;
          teamIds.push(teamId);
          teams.push({
            id: teamId,
            tournamentId: id,
            name: teamName,
            shortCode: `${letter}${j + 1}`,
            accentColor: TEAM_COLOR_PALETTE[(i + j) % TEAM_COLOR_PALETTE.length],
            roster: [],
            createdAt: now,
          });
        }
        pools.push({
          id: poolId,
          tournamentId: id,
          name: `Pool ${letter}`,
          order: i,
          teamIds,
        });
      }

      const tournament: Tournament = {
        id,
        name: input.name.trim() || "New Volleyball Tournament",
        date: input.date || new Date().toISOString().slice(0, 10),
        endDate: input.endDate,
        location: input.location,
        description: input.description,
        status: "upcoming",
        defaultMatchConfig: { ...DEFAULT_MATCH_CONFIG, ...input.defaultMatchConfig },
        rankingRules: { ...DEFAULT_RANKING_RULES, ...input.rankingRules },
        bracketPreset: input.bracketPreset,
        bracketAutoSync: true,
        pools,
        teams,
        createdAt: now,
        updatedAt: now,
      };

      const initialFixtures = generateAllPoolFixtures(tournament);
      const initialKnockouts = buildOrSyncKnockoutMatches(tournament, initialFixtures, {
        forcePopulateFromStandings: false,
      });

      commitState((prev) => ({
        ...prev,
        tournaments: [tournament, ...prev.tournaments],
        matches: [...prev.matches, ...initialFixtures, ...initialKnockouts],
      }));

      return tournament;
    },
    [commitState]
  );

  const updateTournament = useCallback(
    (id: string, patch: Partial<Tournament>) => {
      commitState((prev) => {
        const tournaments = prev.tournaments.map((t) =>
          t.id === id ? { ...t, ...patch, updatedAt: new Date().toISOString() } : t
        );
        const matches = patch.name
          ? prev.matches.map((m) =>
              m.tournamentId === id ? { ...m, tournamentName: patch.name } : m
            )
          : prev.matches;
        return { ...prev, tournaments, matches };
      });
    },
    [commitState]
  );

  const deleteTournament = useCallback(
    (id: string) => {
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.filter((t) => t.id !== id),
        matches: prev.matches.filter((m) => m.tournamentId !== id),
      }));
    },
    [commitState]
  );

  const addPool = useCallback(
    (tournamentId: string, name?: string) => {
      let created: Pool | null = null;
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) => {
          if (t.id !== tournamentId) return t;
          const nextOrder = t.pools.length;
          created = {
            id: generateId("pool"),
            tournamentId,
            name: name?.trim() || `Pool ${getPoolLetter(nextOrder)}`,
            order: nextOrder,
            teamIds: [],
          };
          return {
            ...t,
            pools: [...t.pools, created],
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      return created;
    },
    [commitState]
  );

  const updatePool = useCallback(
    (tournamentId: string, poolId: string, name: string) => {
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                pools: t.pools.map((p) => (p.id === poolId ? { ...p, name } : p)),
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
        matches: prev.matches.map((m) =>
          m.tournamentId === tournamentId && m.poolId === poolId ? { ...m, poolName: name } : m
        ),
      }));
    },
    [commitState]
  );

  const deletePool = useCallback(
    (tournamentId: string, poolId: string) => {
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) => {
          if (t.id !== tournamentId) return t;
          const pool = t.pools.find((p) => p.id === poolId);
          const removedIds = new Set(pool?.teamIds ?? []);
          return {
            ...t,
            pools: t.pools.filter((p) => p.id !== poolId),
            teams: t.teams.filter((tm) => !removedIds.has(tm.id)),
            updatedAt: new Date().toISOString(),
          };
        }),
        matches: prev.matches.filter(
          (m) => !(m.tournamentId === tournamentId && m.poolId === poolId)
        ),
      }));
    },
    [commitState]
  );

  const addTeamToPool = useCallback(
    (tournamentId: string, poolId: string, name: string, accentColor?: string) => {
      const cleanName = name.trim();
      if (!cleanName) return null;
      let created: Team | null = null;
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) => {
          if (t.id !== tournamentId) return t;
          created = {
            id: generateId("team"),
            tournamentId,
            name: cleanName,
            shortCode: makeShortCode(cleanName),
            accentColor:
              accentColor ?? TEAM_COLOR_PALETTE[t.teams.length % TEAM_COLOR_PALETTE.length],
            roster: [],
            createdAt: new Date().toISOString(),
          };
          return {
            ...t,
            teams: [...t.teams, created],
            pools: t.pools.map((p) =>
              p.id === poolId ? { ...p, teamIds: [...p.teamIds, created!.id] } : p
            ),
            updatedAt: new Date().toISOString(),
          };
        }),
      }));
      return created;
    },
    [commitState]
  );

  const updateTeam = useCallback(
    (
      tournamentId: string,
      teamId: string,
      patch: { name?: string; shortCode?: string; accentColor?: string; roster?: PlayerRosterEntry[] }
    ) => {
      commitState((prev) => {
        const nextShortCode =
          patch.shortCode ?? (patch.name ? makeShortCode(patch.name) : undefined);
        const tournaments = prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                teams: t.teams.map((tm) =>
                  tm.id === teamId
                    ? {
                        ...tm,
                        ...patch,
                        shortCode: nextShortCode ?? tm.shortCode,
                      }
                    : tm
                ),
                updatedAt: new Date().toISOString(),
              }
            : t
        );
        // Propagate team name/color updates to all matches referencing this team
        const matches = prev.matches.map((m) => {
          if (m.tournamentId !== tournamentId) return m;
          let updated = m;
          if (m.teamAId === teamId) {
            updated = {
              ...updated,
              teamAName: patch.name ?? updated.teamAName,
              teamAShortCode: nextShortCode ?? updated.teamAShortCode,
              teamAColor: patch.accentColor ?? updated.teamAColor,
            };
          }
          if (m.teamBId === teamId) {
            updated = {
              ...updated,
              teamBName: patch.name ?? updated.teamBName,
              teamBShortCode: nextShortCode ?? updated.teamBShortCode,
              teamBColor: patch.accentColor ?? updated.teamBColor,
            };
          }
          return updated;
        });
        return { ...prev, tournaments, matches };
      });
    },
    [commitState]
  );

  const deleteTeam = useCallback(
    (tournamentId: string, teamId: string) => {
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                teams: t.teams.filter((tm) => tm.id !== teamId),
                pools: t.pools.map((p) => ({
                  ...p,
                  teamIds: p.teamIds.filter((id) => id !== teamId),
                })),
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
        matches: prev.matches.filter(
          (m) =>
            !(
              m.tournamentId === tournamentId &&
              m.stage === "pool" &&
              (m.teamAId === teamId || m.teamBId === teamId)
            )
        ),
      }));
    },
    [commitState]
  );

  const moveTeamToPool = useCallback(
    (tournamentId: string, teamId: string, targetPoolId: string) => {
      commitState((prev) => ({
        ...prev,
        tournaments: prev.tournaments.map((t) =>
          t.id === tournamentId
            ? {
                ...t,
                pools: t.pools.map((p) => {
                  const filtered = p.teamIds.filter((id) => id !== teamId);
                  if (p.id === targetPoolId) {
                    return { ...p, teamIds: [...filtered, teamId] };
                  }
                  return { ...p, teamIds: filtered };
                }),
                updatedAt: new Date().toISOString(),
              }
            : t
        ),
      }));
    },
    [commitState]
  );

  const regeneratePoolFixtures = useCallback(
    (tournamentId: string) => {
      commitState((prev) => {
        const tournament = prev.tournaments.find((t) => t.id === tournamentId);
        if (!tournament) return prev;
        const generated = generateAllPoolFixtures(tournament);
        const nonPool = prev.matches.filter(
          (m) => !(m.tournamentId === tournamentId && m.stage === "pool")
        );
        return { ...prev, matches: [...nonPool, ...generated] };
      });
    },
    [commitState]
  );

  const addCustomMatch = useCallback(
    (match: Match) => {
      commitState((prev) => ({ ...prev, matches: [match, ...prev.matches] }));
    },
    [commitState]
  );

  const syncBracket = useCallback(
    (
      tournamentId: string,
      options?: { forcePopulateFromStandings?: boolean; rebuild?: boolean }
    ) => {
      commitState((prev) => {
        const tournament = prev.tournaments.find((t) => t.id === tournamentId);
        if (!tournament) return prev;
        const synced = buildOrSyncKnockoutMatches(tournament, prev.matches, options);
        const others = prev.matches.filter(
          (m) => !(m.tournamentId === tournamentId && m.stage !== "pool" && m.stage !== "friendly")
        );
        return { ...prev, matches: [...others, ...synced] };
      });
    },
    [commitState]
  );

  const overrideBracketMatch = useCallback(
    (
      tournamentId: string,
      matchId: string,
      teamAId: string | null,
      teamBId: string | null
    ) => {
      commitState((prev) => {
        const t = prev.tournaments.find((x) => x.id === tournamentId);
        if (!t) return prev;
        const matches = prev.matches.map((m) => {
          if (m.id !== matchId) return m;
          const teamA = teamAId ? t.teams.find((x) => x.id === teamAId) : undefined;
          const teamB = teamBId ? t.teams.find((x) => x.id === teamBId) : undefined;
          return {
            ...m,
            teamAId: teamA?.id ?? (teamAId === null ? `tbd_${m.bracketSlot ?? m.id}_A` : m.teamAId),
            teamAName: teamA?.name ?? (teamAId === null ? m.teamAPlaceholder ?? "TBD" : m.teamAName),
            teamAShortCode: teamA?.shortCode ?? (teamAId === null ? "TBD" : m.teamAShortCode),
            teamAColor: teamA?.accentColor ?? m.teamAColor,
            teamBId: teamB?.id ?? (teamBId === null ? `tbd_${m.bracketSlot ?? m.id}_B` : m.teamBId),
            teamBName: teamB?.name ?? (teamBId === null ? m.teamBPlaceholder ?? "TBD" : m.teamBName),
            teamBShortCode: teamB?.shortCode ?? (teamBId === null ? "TBD" : m.teamBShortCode),
            teamBColor: teamB?.accentColor ?? m.teamBColor,
            updatedAt: new Date().toISOString(),
          };
        });
        return { ...prev, matches };
      });
    },
    [commitState]
  );

  const upsertMatch = useCallback(
    (match: Match) => {
      commitState((prev) => {
        const exists = prev.matches.some((m) => m.id === match.id);
        let matches = exists
          ? prev.matches.map((m) => (m.id === match.id ? match : m))
          : [match, ...prev.matches];

        // Auto-sync knockout bracket when a match completes or updates
        matches = withBracketAutoSync(prev.tournaments, matches, match.tournamentId);

        // Update tournament status automatically
        const tournaments = prev.tournaments.map((t) => {
          if (t.id !== match.tournamentId) return t;
          const tMatches = matches.filter((m) => m.tournamentId === t.id);
          const finalDone = tMatches.some(
            (m) => m.bracketSlot === "FINAL" && m.status === "completed"
          );
          const anyActive = tMatches.some((m) => m.status !== "scheduled");
          const nextStatus: Tournament["status"] = finalDone
            ? "completed"
            : anyActive
              ? "in_progress"
              : "upcoming";
          return nextStatus !== t.status ? { ...t, status: nextStatus } : t;
        });

        return { ...prev, tournaments, matches };
      });
    },
    [commitState]
  );

  const deleteMatch = useCallback(
    (matchId: string) => {
      commitState((prev) => ({
        ...prev,
        matches: prev.matches.filter((m) => m.id !== matchId),
      }));
    },
    [commitState]
  );

  const createQuickExhibitionMatch: VolleyStoreContextValue["createQuickExhibitionMatch"] =
    useCallback(
      (input) => {
        const match = createMatch({
          stage: "friendly",
          roundLabel: "Exhibition Match",
          court: input.court || "Center Court",
          teamAId: generateId("extA"),
          teamBId: generateId("extB"),
          teamAName: input.teamAName.trim() || "Team A",
          teamBName: input.teamBName.trim() || "Team B",
          teamAShortCode: makeShortCode(input.teamAName.trim() || "Team A"),
          teamBShortCode: makeShortCode(input.teamBName.trim() || "Team B"),
          teamAColor: input.teamAColor ?? "#3B82F6",
          teamBColor: input.teamBColor ?? "#F97316",
          config: input.config,
        });
        commitState((prev) => ({ ...prev, matches: [match, ...prev.matches] }));
        return match;
      },
      [commitState]
    );

  const loadDemoTournament = useCallback(() => {
    const demo = createDemoState();
    commitState(() => demo);
  }, [commitState]);

  const resetAllData = useCallback(() => {
    commitState(() => ({
      tournaments: [],
      matches: [],
      lastUpdated: new Date().toISOString(),
    }));
  }, [commitState]);

  const exportStateJson = useCallback(() => {
    return JSON.stringify(stateRef.current, null, 2);
  }, []);

  const settings = useMemo<AppSettings>(() => {
    const envPin = process.env.NEXT_PUBLIC_SCORER_PIN || "";
    return {
      ...DEFAULT_APP_SETTINGS,
      ...(state.settings ?? {}),
      scorerPin: state.settings?.scorerPin ?? envPin,
    };
  }, [state.settings]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commitState((prev) => ({
        ...prev,
        settings: {
          ...DEFAULT_APP_SETTINGS,
          ...(prev.settings ?? {}),
          ...patch,
        },
      }));
      if (patch.scorerPin !== undefined && patch.scorerPin === "") {
        setAdminUnlockedSession(true);
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
        }
      }
    },
    [commitState]
  );

  const isAdminUnlocked = useMemo(() => {
    if (!settings.scorerPin) return true;
    return adminUnlockedSession;
  }, [settings.scorerPin, adminUnlockedSession]);

  const unlockAdmin = useCallback(
    (pin: string) => {
      if (!settings.scorerPin || pin.trim() === settings.scorerPin.trim()) {
        setAdminUnlockedSession(true);
        if (typeof window !== "undefined") {
          window.sessionStorage.setItem(ADMIN_SESSION_KEY, "1");
        }
        return true;
      }
      return false;
    },
    [settings.scorerPin]
  );

  const lockAdmin = useCallback(() => {
    setAdminUnlockedSession(false);
    if (typeof window !== "undefined") {
      window.sessionStorage.removeItem(ADMIN_SESSION_KEY);
    }
  }, []);

  const importStateJson = useCallback(
    (json: string): { ok: boolean; error?: string } => {
      try {
        const parsed = JSON.parse(json) as AppState;
        if (!Array.isArray(parsed.tournaments) || !Array.isArray(parsed.matches)) {
          return { ok: false, error: "Invalid JSON format: missing tournaments or matches arrays." };
        }
        commitState(() => parsed);
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : "Failed to parse JSON" };
      }
    },
    [commitState]
  );

  const value = useMemo<VolleyStoreContextValue>(
    () => ({
      state,
      hydrated,
      syncMode,
      supabaseError,
      lastSyncedAt,
      createTournament,
      updateTournament,
      deleteTournament,
      addPool,
      updatePool,
      deletePool,
      addTeamToPool,
      updateTeam,
      deleteTeam,
      moveTeamToPool,
      regeneratePoolFixtures,
      addCustomMatch,
      syncBracket,
      overrideBracketMatch,
      upsertMatch,
      deleteMatch,
      createQuickExhibitionMatch,
      loadDemoTournament,
      resetAllData,
      importStateJson,
      exportStateJson,
      settings,
      updateSettings,
      isAdminUnlocked,
      unlockAdmin,
      lockAdmin,
    }),
    [
      state,
      hydrated,
      syncMode,
      supabaseError,
      lastSyncedAt,
      createTournament,
      updateTournament,
      deleteTournament,
      addPool,
      updatePool,
      deletePool,
      addTeamToPool,
      updateTeam,
      deleteTeam,
      moveTeamToPool,
      regeneratePoolFixtures,
      addCustomMatch,
      syncBracket,
      overrideBracketMatch,
      upsertMatch,
      deleteMatch,
      createQuickExhibitionMatch,
      loadDemoTournament,
      resetAllData,
      importStateJson,
      exportStateJson,
      settings,
      updateSettings,
      isAdminUnlocked,
      unlockAdmin,
      lockAdmin,
    ]
  );

  return <VolleyStoreContext.Provider value={value}>{children}</VolleyStoreContext.Provider>;
}

export function useVolleyStore() {
  const ctx = useContext(VolleyStoreContext);
  if (!ctx) throw new Error("useVolleyStore must be used inside VolleyStoreProvider");
  return ctx;
}
