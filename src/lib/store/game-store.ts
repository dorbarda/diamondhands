import crypto from "crypto";
import fs from "fs";
import path from "path";
import { EventEmitter } from "events";
import type {
  ArenaRoomParticipant,
  ArenaRoomStatus,
  ArenaRoomView,
  ArenaRoomVisibility,
  ChatMessage,
  CountryRankImpact,
  CountryStanding,
  DailyDayCell,
  DailyDuelState,
  Direction,
  DuelPlayerSnapshot,
  DuelRecord,
  DuelSparkPoint,
  DuelView,
  LeaderboardEntry,
  MarketMode,
  PassportData,
  PassportStamp,
  PlayerProfile,
  PriceSource,
  PublicDuelResult,
  ReactionEvent,
  RecentDuelItem,
  RoomChatMessage,
  SeriesSnapshot,
  Timeframe,
  TopPickConsensusItem,
} from "@/lib/types";
import { generateGuestHandle, pickBotChoice, pickRandomBotPersona } from "@/lib/bots";
import { getCountryInfo, TOTAL_PASSPORT_COUNTRIES } from "@/lib/countries";
import { resolvePriceSource } from "@/lib/market-hours";
import { moderateChatMessage } from "@/lib/moderation";
import { getDuelSymbolPrice, getLiveQuote } from "@/lib/prices";
import {
  getReplayTapeLabel,
  pickRandomReplayTape,
  REPLAY_TAPES,
} from "@/lib/replay-tapes";
import {
  computeBpsSpread,
  computeDirectionalReturnPct,
  computeEloDelta,
  determineDuelOutcome,
  evaluateNewAchievements,
  TIMEFRAME_CONFIG,
} from "@/lib/scoring";
import { getAsset, getUniverseForSource } from "@/lib/universe";
import {
  isPostgresConfigured,
  loadStateFromPostgres,
  saveStateToPostgres,
} from "@/lib/store/pg-sync";
import {
  syncPlayerToSupabase,
  syncSettledDuelToSupabase,
} from "@/lib/store/supabase-sync";

interface QueueTicket {
  id: string;
  playerId: string;
  timeframe: Timeframe;
  marketMode: MarketMode;
  status: "waiting" | "matched" | "cancelled";
  duelId: string | null;
  createdAt: number;
  heartbeatAt: number;
}

interface ArenaRoomRecord {
  slug: string;
  title: string;
  visibility: ArenaRoomVisibility;
  maxPlayers: number;
  hostId: string;
  status: ArenaRoomStatus;
  round: number;
  timeframe: "30s" | "1m";
  priceSource: PriceSource;
  replayTapeId: string | null;
  replaySeed: number | null;
  autoStartAt: string | null;
  pickDeadlineAt: string | null;
  startedAt: string | null;
  endsAt: string | null;
  participants: Record<string, ArenaRoomParticipant>;
  chatMessages: RoomChatMessage[];
  createdAt: string;
  updatedAt: string;
}

interface PersistedState {
  players: Record<string, PlayerProfile>;
  duels: Record<string, DuelRecord>;
  stamps: Record<string, Record<string, PassportStamp>>;
  achievements: Record<string, Record<string, string>>;
  recentDuels: RecentDuelItem[];
}

export interface DuelEventPayload {
  type: "duel_updated" | "reaction" | "queue_matched" | "chat" | "room_updated" | "room_chat";
  duelId?: string;
  queueId?: string;
  roomSlug?: string;
  reaction?: ReactionEvent;
  chatMessage?: ChatMessage;
  roomChatMessage?: RoomChatMessage;
}

const DATA_DIR = process.env.DATA_DIR || process.cwd();
const DATA_FILE = path.join(DATA_DIR, ".diamondhands-data.json");
const REVEAL_MS = 2_000;
const CLASH_MS = 5_000;

function randomInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i++) {
    code += chars[bytes[i] % chars.length];
  }
  return code;
}

export function getUtcDateKey(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function createSeedState(): PersistedState {
  const now = Date.now();
  const today = getUtcDateKey(new Date(now));
  const seedPlayers: PlayerProfile[] = [
    { id: "seed-1", handle: "SeoulScalp", countryCode: "KR", points: 42, elo: 1248, wins: 61, losses: 19, draws: 3, currentStreak: 6, bestStreak: 9, dailyStreak: 7, favoriteSymbol: "NVDA", todayPickSymbol: "NVDA", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 138.6, isBot: false, createdAt: new Date(now - 86400_000 * 5).toISOString(), lastSeenAt: new Date(now - 30_000).toISOString() },
    { id: "seed-2", handle: "TelAvivTick", countryCode: "IL", points: 36, elo: 1214, wins: 54, losses: 18, draws: 2, currentStreak: 4, bestStreak: 8, dailyStreak: 5, favoriteSymbol: "TSLA", todayPickSymbol: "TSLA", todayPickDirection: "down", todayPickDate: today, todayPickEntryPrice: 420.1, isBot: false, createdAt: new Date(now - 86400_000 * 4).toISOString(), lastSeenAt: new Date(now - 45_000).toISOString() },
    { id: "seed-3", handle: "AustinAlpha", countryCode: "US", points: 31, elo: 1188, wins: 49, losses: 18, draws: 1, currentStreak: 3, bestStreak: 7, dailyStreak: 4, favoriteSymbol: "BTC", todayPickSymbol: "BTC", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 96560, isBot: false, createdAt: new Date(now - 86400_000 * 6).toISOString(), lastSeenAt: new Date(now - 60_000).toISOString() },
    { id: "seed-4", handle: "TokyoTape", countryCode: "JP", points: 27, elo: 1165, wins: 44, losses: 17, draws: 4, currentStreak: 5, bestStreak: 6, dailyStreak: 6, favoriteSymbol: "PLTR", todayPickSymbol: "NVDA", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 138.6, isBot: false, createdAt: new Date(now - 86400_000 * 3).toISOString(), lastSeenAt: new Date(now - 75_000).toISOString() },
    { id: "seed-5", handle: "LondonBell", countryCode: "GB", points: 23, elo: 1142, wins: 39, losses: 16, draws: 2, currentStreak: 2, bestStreak: 5, dailyStreak: 3, favoriteSymbol: "SOL", todayPickSymbol: "SOL", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 210.4, isBot: false, createdAt: new Date(now - 86400_000 * 3).toISOString(), lastSeenAt: new Date(now - 90_000).toISOString() },
    { id: "seed-6", handle: "ZurichCandle", countryCode: "CH", points: 19, elo: 1126, wins: 35, losses: 16, draws: 1, currentStreak: 1, bestStreak: 5, dailyStreak: 2, favoriteSymbol: "PLTR", todayPickSymbol: "PLTR", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 72.1, isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 120_000).toISOString() },
    { id: "seed-7", handle: "SambaShort", countryCode: "BR", points: 16, elo: 1108, wins: 31, losses: 15, draws: 2, currentStreak: 3, bestStreak: 4, dailyStreak: 3, favoriteSymbol: "NVDA", todayPickSymbol: "NVDA", todayPickDirection: "down", todayPickDate: today, todayPickEntryPrice: 146.5, isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 150_000).toISOString() },
    { id: "seed-8", handle: "SingaporeGap", countryCode: "SG", points: 14, elo: 1094, wins: 27, losses: 13, draws: 0, currentStreak: 2, bestStreak: 6, dailyStreak: 4, favoriteSymbol: "MSTR", todayPickSymbol: "MSTR", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 366.9, isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 180_000).toISOString() },
    { id: "seed-9", handle: "BerlinBull", countryCode: "DE", points: 12, elo: 1078, wins: 24, losses: 12, draws: 1, currentStreak: 2, bestStreak: 4, dailyStreak: 2, favoriteSymbol: "BTC", todayPickSymbol: "BTC", todayPickDirection: "up", todayPickDate: today, todayPickEntryPrice: 96560, isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 200_000).toISOString() },
    { id: "seed-10", handle: "TorontoDip", countryCode: "CA", points: 10, elo: 1062, wins: 21, losses: 11, draws: 1, currentStreak: 1, bestStreak: 3, dailyStreak: 1, favoriteSymbol: "TSLA", todayPickSymbol: "TSLA", todayPickDirection: "down", todayPickDate: today, todayPickEntryPrice: 420.1, isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 220_000).toISOString() },
  ];

  const players: Record<string, PlayerProfile> = {};
  for (const p of seedPlayers) {
    players[p.id] = p;
  }

  const recentDuels: RecentDuelItem[] = [
    { id: "recent-1", timeframe: "30s", priceSource: "replay", winnerHandle: "TelAvivTick", winnerCountry: "IL", winnerSymbol: "NVDA", winnerDirection: "up", winnerReturnPct: 0.42, loserHandle: "TokyoTape", loserCountry: "JP", loserSymbol: "TSLA", loserDirection: "up", loserReturnPct: -0.18, isDraw: false, settledAt: new Date(now - 18_000).toISOString() },
    { id: "recent-2", timeframe: "1m", priceSource: "live_crypto", winnerHandle: "AustinAlpha", winnerCountry: "US", winnerSymbol: "SOL", winnerDirection: "down", winnerReturnPct: 0.31, loserHandle: "LondonBell", loserCountry: "GB", loserSymbol: "BTC", loserDirection: "up", loserReturnPct: 0.09, isDraw: false, settledAt: new Date(now - 52_000).toISOString() },
    { id: "recent-3", timeframe: "30s", priceSource: "replay", winnerHandle: "SeoulScalp", winnerCountry: "KR", winnerSymbol: "PLTR", winnerDirection: "up", winnerReturnPct: 0.56, loserHandle: "SambaShort", loserCountry: "BR", loserSymbol: "GME", loserDirection: "down", loserReturnPct: 0.24, isDraw: false, settledAt: new Date(now - 95_000).toISOString() },
    { id: "recent-4", timeframe: "30s", priceSource: "live_crypto", winnerHandle: "ZurichCandle", winnerCountry: "CH", winnerSymbol: "DOGE", winnerDirection: "up", winnerReturnPct: 0.28, loserHandle: "SingaporeGap", loserCountry: "SG", loserSymbol: "ETH", loserDirection: "up", loserReturnPct: -0.05, isDraw: false, settledAt: new Date(now - 140_000).toISOString() },
    { id: "recent-5", timeframe: "1m", priceSource: "replay", winnerHandle: "TokyoTape", winnerCountry: "JP", winnerSymbol: "MSTR", winnerDirection: "up", winnerReturnPct: 0.74, loserHandle: "AustinAlpha", loserCountry: "US", loserSymbol: "AMD", loserDirection: "down", loserReturnPct: -0.33, isDraw: false, settledAt: new Date(now - 210_000).toISOString() },
    { id: "recent-6", timeframe: "30s", priceSource: "live_crypto", winnerHandle: "LondonBell", winnerCountry: "GB", winnerSymbol: "PEPE", winnerDirection: "down", winnerReturnPct: 0.49, loserHandle: "TelAvivTick", loserCountry: "IL", loserSymbol: "XRP", loserDirection: "up", loserReturnPct: 0.14, isDraw: false, settledAt: new Date(now - 285_000).toISOString() },
  ];

  return {
    players,
    duels: {},
    stamps: {},
    achievements: {},
    recentDuels,
  };
}

class GameStore {
  private state: PersistedState;
  private queue: Map<string, QueueTicket> = new Map();
  private presence: Map<string, number> = new Map();
  private duelMetaNewStamps: Map<string, Record<string, string | null>> = new Map();
  private duelMetaNewAchievements: Map<string, Record<string, string[]>> = new Map();
  private chatByDuel: Map<string, ChatMessage[]> = new Map();
  private botChatReplies: Map<string, number> = new Map();
  private liveSamplesByDuel: Map<string, DuelSparkPoint[]> = new Map();
  private reportedCounts: Map<string, number> = new Map();
  private chatMutedUntil: Map<string, number> = new Map();
  private rooms: Map<string, ArenaRoomRecord> = new Map();
  private pgHydrated = false;
  public emitter = new EventEmitter();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.emitter.setMaxListeners(1000);
    this.state = this.loadState();
    this.hydrateFromPostgres();
  }

  private hydrateFromPostgres() {
    if (!isPostgresConfigured()) return;
    void loadStateFromPostgres<PersistedState>().then((remote) => {
      if (remote && remote.players && remote.duels) {
        this.state = {
          players: { ...remote.players, ...this.state.players },
          duels: { ...remote.duels, ...this.state.duels },
          stamps: { ...remote.stamps, ...this.state.stamps },
          achievements: { ...remote.achievements, ...this.state.achievements },
          recentDuels:
            remote.recentDuels && remote.recentDuels.length > 0
              ? remote.recentDuels
              : this.state.recentDuels,
        };
        this.pgHydrated = true;
      }
    });
  }

  private loadState(): PersistedState {
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, "utf8");
        const parsed = JSON.parse(raw) as PersistedState;
        if (parsed && parsed.players && parsed.duels) {
          return parsed;
        }
      }
    } catch {
      // Fallback to fresh seed state
    }
    return createSeedState();
  }

  private scheduleSave() {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        fs.mkdirSync(DATA_DIR, { recursive: true });
        const tmp = `${DATA_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(this.state), "utf8");
        fs.renameSync(tmp, DATA_FILE);
      } catch {
        // Non-fatal in read-only serverless environments
      }
      if (isPostgresConfigured()) {
        void saveStateToPostgres(this.state);
      }
    }, 350);
  }

  getHealthMeta() {
    return {
      persistence: isPostgresConfigured() ? "postgres+file" : "file",
      postgresHydrated: this.pgHydrated,
      replayTapes: REPLAY_TAPES.length,
      activeRooms: this.rooms.size,
      totalPlayers: Object.keys(this.state.players).length,
      onlineCount: this.getOnlineCount(),
    };
  }

  touchPresence(playerId: string) {
    this.presence.set(playerId, Date.now());
    const player = this.state.players[playerId];
    if (player) {
      player.lastSeenAt = new Date().toISOString();
    }
  }

  getOnlineCount(): number {
    const cutoff = Date.now() - 45_000;
    let active = 0;
    for (const [pid, ts] of this.presence.entries()) {
      if (ts < cutoff) {
        this.presence.delete(pid);
      } else {
        active++;
      }
    }
    return Math.max(1, active);
  }

  getOrCreatePlayer(
    existingId: string | null,
    detectedCountry: string,
    detectedViaIp = false
  ): PlayerProfile {
    if (existingId && this.state.players[existingId]) {
      const existing = this.state.players[existingId];
      // Upgrade existing default country once when real IP country is detected and user didn't manually set one
      if (detectedViaIp && !existing.countryManual && !existing.countryAutoDetected) {
        existing.countryCode = detectedCountry || existing.countryCode;
        existing.countryAutoDetected = true;
        this.scheduleSave();
      }
      this.touchPresence(existingId);
      return existing;
    }

    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const player: PlayerProfile = {
      id,
      handle: generateGuestHandle(),
      countryCode: detectedCountry || "US",
      points: 0,
      elo: 1000,
      wins: 0,
      losses: 0,
      draws: 0,
      currentStreak: 0,
      bestStreak: 0,
      dailyStreak: 0,
      favoriteSymbol: null,
      todayPickSymbol: null,
      todayPickDirection: null,
      todayPickDate: null,
      todayPickEntryPrice: null,
      countryAutoDetected: detectedViaIp,
      countryManual: false,
      isBot: false,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    };
    this.state.players[id] = player;
    this.touchPresence(id);
    this.scheduleSave();
    return player;
  }

  getPlayer(playerId: string): PlayerProfile | null {
    return this.state.players[playerId] ?? null;
  }

  updatePlayerProfile(
    playerId: string,
    updates: { handle?: string; countryCode?: string }
  ): PlayerProfile | null {
    const player = this.state.players[playerId];
    if (!player) return null;

    if (typeof updates.handle === "string") {
      const clean = updates.handle.trim().replace(/[^a-zA-Z0-9_\-. ]/g, "").slice(0, 18);
      if (clean.length >= 2) {
        player.handle = clean;
      }
    }
    if (typeof updates.countryCode === "string") {
      const cleanCountry = updates.countryCode.trim().toUpperCase();
      if (/^[A-Z]{2}$/.test(cleanCountry)) {
        player.countryCode = cleanCountry;
        player.countryManual = true;
      }
    }
    player.lastSeenAt = new Date().toISOString();
    this.scheduleSave();
    return player;
  }

  private createBotPlayer(excludeCountry: string): PlayerProfile {
    const persona = pickRandomBotPersona(excludeCountry);
    const id = `bot-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();
    const bot: PlayerProfile = {
      id,
      handle: persona.handle,
      countryCode: persona.countryCode,
      points: persona.points,
      elo: persona.elo,
      wins: Math.max(4, persona.points + 8),
      losses: 8,
      draws: 1,
      currentStreak: persona.currentStreak,
      bestStreak: Math.max(persona.currentStreak, 4),
      dailyStreak: 0,
      favoriteSymbol: null,
      todayPickSymbol: null,
      todayPickDirection: null,
      todayPickDate: null,
      todayPickEntryPrice: null,
      isBot: true,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    };
    this.state.players[id] = bot;
    return bot;
  }

  private buildNewDuel(params: {
    player1Id: string;
    player2Id: string | null;
    timeframe: Timeframe;
    marketMode: MarketMode;
    status: DuelRecord["status"];
    inviteCode?: string | null;
    p2IsBot?: boolean;
    p2IsGhost?: boolean;
  }): DuelRecord {
    const priceSource = resolvePriceSource(params.marketMode, params.timeframe);
    const replay = priceSource === "replay" ? pickRandomReplayTape() : null;
    const now = Date.now();
    const meta = TIMEFRAME_CONFIG[params.timeframe];
    const p1 = this.state.players[params.player1Id];
    const isFirstDuel = p1 ? p1.wins + p1.losses + p1.draws === 0 : false;
    const pickWindowMs = isFirstDuel
      ? Math.max(meta.pickWindowMs, 20_000)
      : meta.pickWindowMs;

    const duel: DuelRecord = {
      id: crypto.randomUUID(),
      inviteCode: params.inviteCode ?? null,
      timeframe: params.timeframe,
      marketMode: params.marketMode,
      priceSource,
      replayTapeId: replay?.tapeId ?? null,
      replaySeed: replay?.seed ?? null,
      status: params.status,
      player1Id: params.player1Id,
      player2Id: params.player2Id,
      p1Symbol: null,
      p1Direction: null,
      p1EntryPrice: null,
      p1ExitPrice: null,
      p1ReturnPct: null,
      p1LockedAt: null,
      p2Symbol: null,
      p2Direction: null,
      p2EntryPrice: null,
      p2ExitPrice: null,
      p2ReturnPct: null,
      p2LockedAt: null,
      p2IsGhost: Boolean(params.p2IsGhost),
      p2IsBot: Boolean(params.p2IsBot),
      p2PlannedPickAt: params.p2IsBot
        ? new Date(now + 1800 + Math.floor(Math.random() * 2200)).toISOString()
        : null,
      winnerId: null,
      pointsDelta: meta.points,
      eloDelta: 0,
      pickDeadlineAt:
        params.status === "picking"
          ? new Date(now + pickWindowMs).toISOString()
          : null,
      clashDeadlineAt: null,
      inviteExpiresAt:
        params.status === "waiting_invite"
          ? new Date(now + 15 * 60_000).toISOString()
          : null,
      startedAt: null,
      endsAt: null,
      settledAt: null,
      createdAt: new Date(now).toISOString(),
      rematchDuelId: null,
    };

    this.state.duels[duel.id] = duel;
    this.scheduleSave();
    return duel;
  }

  joinQueue(
    playerId: string,
    timeframe: Timeframe,
    marketMode: MarketMode
  ): { matched: boolean; queueId: string; duelId: string | null } {
    const now = Date.now();
    this.touchPresence(playerId);

    // Cancel any existing waiting ticket for this player
    for (const ticket of this.queue.values()) {
      if (ticket.playerId === playerId && ticket.status === "waiting") {
        ticket.status = "cancelled";
      }
    }

    // Look for an active waiting human opponent in the same timeframe + marketMode
    const freshCutoff = now - 15_000;
    let matchedTicket: QueueTicket | null = null;
    for (const ticket of this.queue.values()) {
      if (
        ticket.status === "waiting" &&
        ticket.playerId !== playerId &&
        ticket.timeframe === timeframe &&
        ticket.marketMode === marketMode &&
        ticket.heartbeatAt >= freshCutoff
      ) {
        matchedTicket = ticket;
        break;
      }
    }

    if (matchedTicket) {
      const duel = this.buildNewDuel({
        player1Id: matchedTicket.playerId,
        player2Id: playerId,
        timeframe,
        marketMode,
        status: "picking",
      });
      matchedTicket.status = "matched";
      matchedTicket.duelId = duel.id;
      this.emitter.emit("event", {
        type: "queue_matched",
        queueId: matchedTicket.id,
        duelId: duel.id,
      } satisfies DuelEventPayload);
      return { matched: true, queueId: matchedTicket.id, duelId: duel.id };
    }

    const ticket: QueueTicket = {
      id: crypto.randomUUID(),
      playerId,
      timeframe,
      marketMode,
      status: "waiting",
      duelId: null,
      createdAt: now,
      heartbeatAt: now,
    };
    this.queue.set(ticket.id, ticket);
    return { matched: false, queueId: ticket.id, duelId: null };
  }

  checkQueueTicket(queueId: string, playerId: string): { status: string; duelId: string | null } {
    const ticket = this.queue.get(queueId);
    if (!ticket || ticket.playerId !== playerId) {
      return { status: "cancelled", duelId: null };
    }
    if (ticket.status === "waiting") {
      ticket.heartbeatAt = Date.now();
    }
    return { status: ticket.status, duelId: ticket.duelId };
  }

  cancelQueueTicket(queueId: string, playerId: string) {
    const ticket = this.queue.get(queueId);
    if (ticket && ticket.playerId === playerId && ticket.status === "waiting") {
      ticket.status = "cancelled";
    }
  }

  fallbackToGhostOrBot(queueId: string, playerId: string): { duelId: string } | null {
    const ticket = this.queue.get(queueId);
    if (!ticket || ticket.playerId !== playerId) return null;

    // If a real human matched in the last millisecond, honor that match!
    if (ticket.status === "matched" && ticket.duelId) {
      return { duelId: ticket.duelId };
    }
    if (ticket.status !== "waiting") return null;

    ticket.status = "matched";
    const me = this.state.players[playerId];
    const bot = this.createBotPlayer(me?.countryCode ?? "US");
    const isGhost = Math.random() < 0.45 && this.state.recentDuels.length > 0;

    const duel = this.buildNewDuel({
      player1Id: playerId,
      player2Id: bot.id,
      timeframe: ticket.timeframe,
      marketMode: ticket.marketMode,
      status: "picking",
      p2IsBot: true,
      p2IsGhost: isGhost,
    });
    ticket.duelId = duel.id;
    return { duelId: duel.id };
  }

  createPrivateInvite(
    playerId: string,
    timeframe: Timeframe,
    marketMode: MarketMode
  ): DuelRecord {
    const code = randomInviteCode();
    return this.buildNewDuel({
      player1Id: playerId,
      player2Id: null,
      timeframe,
      marketMode,
      status: "waiting_invite",
      inviteCode: code,
    });
  }

  getDuelByInviteCode(code: string): DuelRecord | null {
    const clean = code.trim().toUpperCase();
    for (const duel of Object.values(this.state.duels)) {
      if (duel.inviteCode === clean) return duel;
    }
    return null;
  }

  joinPrivateInvite(code: string, playerId: string): DuelRecord | null {
    const duel = this.getDuelByInviteCode(code);
    if (!duel) return null;

    if (
      duel.status === "waiting_invite" &&
      duel.inviteExpiresAt &&
      Date.now() >= new Date(duel.inviteExpiresAt).getTime()
    ) {
      duel.status = "cancelled";
      this.scheduleSave();
      return null;
    }

    if (duel.player1Id === playerId || duel.player2Id === playerId) {
      return duel.status === "cancelled" ? null : duel;
    }
    if (duel.status !== "waiting_invite" || duel.player2Id !== null) {
      return null;
    }

    duel.player2Id = playerId;
    duel.status = "picking";
    const meta = TIMEFRAME_CONFIG[duel.timeframe];
    const p1 = this.state.players[duel.player1Id];
    const p2 = this.state.players[playerId];
    const hasNewPlayer =
      (p1 ? p1.wins + p1.losses + p1.draws === 0 : false) ||
      (p2 ? p2.wins + p2.losses + p2.draws === 0 : false);
    const pickWindowMs = hasNewPlayer
      ? Math.max(meta.pickWindowMs || 12_000, 20_000)
      : meta.pickWindowMs || 12_000;
    duel.pickDeadlineAt = new Date(Date.now() + pickWindowMs).toISOString();
    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: duel.id } satisfies DuelEventPayload);
    return duel;
  }

  cancelPrivateInvite(duelId: string, playerId: string): DuelRecord | null {
    const duel = this.state.duels[duelId];
    if (!duel) return null;
    if (duel.player1Id !== playerId) return null;
    if (duel.status !== "waiting_invite") return duel;
    duel.status = "cancelled";
    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: duel.id } satisfies DuelEventPayload);
    return duel;
  }

  async createAsyncDuel(params: {
    playerId: string;
    timeframe: "1h" | "1d";
    marketMode: MarketMode;
    symbol: string;
    direction: Direction;
  }): Promise<DuelRecord> {
    const cleanSymbol = params.symbol.trim().toUpperCase();
    const priceSource = resolvePriceSource(params.marketMode, params.timeframe);
    const meta = TIMEFRAME_CONFIG[params.timeframe];
    const now = Date.now();

    // Try matching an existing waiting_async duel from another human first
    const openDuel = Object.values(this.state.duels).find(
      (d) =>
        d.status === "waiting_async" &&
        d.timeframe === params.timeframe &&
        d.priceSource === priceSource &&
        d.player1Id !== params.playerId &&
        !(d.p1Symbol === cleanSymbol && d.p1Direction === params.direction)
    );

    if (openDuel && openDuel.p1Symbol) {
      openDuel.player2Id = params.playerId;
      openDuel.p2Symbol = cleanSymbol;
      openDuel.p2Direction = params.direction;
      openDuel.p2LockedAt = new Date(now).toISOString();
      openDuel.startedAt = new Date(now).toISOString();
      openDuel.endsAt = new Date(now + meta.durationMs).toISOString();
      openDuel.p1EntryPrice = await getDuelSymbolPrice({
        symbol: openDuel.p1Symbol,
        priceSource: openDuel.priceSource,
        replayTapeId: openDuel.replayTapeId,
        replaySeed: openDuel.replaySeed,
        startedAt: openDuel.startedAt,
        durationMs: meta.durationMs,
        atMs: now,
      });
      openDuel.p2EntryPrice = await getDuelSymbolPrice({
        symbol: cleanSymbol,
        priceSource: openDuel.priceSource,
        replayTapeId: openDuel.replayTapeId,
        replaySeed: openDuel.replaySeed,
        startedAt: openDuel.startedAt,
        durationMs: meta.durationMs,
        atMs: now,
      });
      openDuel.status = "live";
      this.scheduleSave();
      this.emitter.emit("event", { type: "duel_updated", duelId: openDuel.id } satisfies DuelEventPayload);
      return openDuel;
    }

    // Otherwise start immediately against a Ghost/Bot rival so the player's 1h/1d duel ticks right away!
    const me = this.state.players[params.playerId];
    const bot = this.createBotPlayer(me?.countryCode ?? "US");
    const botChoice = pickBotChoice(priceSource, cleanSymbol, params.direction);

    const duel = this.buildNewDuel({
      player1Id: params.playerId,
      player2Id: bot.id,
      timeframe: params.timeframe,
      marketMode: params.marketMode,
      status: "live",
      p2IsBot: true,
      p2IsGhost: true,
    });

    duel.p1Symbol = cleanSymbol;
    duel.p1Direction = params.direction;
    duel.p1LockedAt = new Date(now).toISOString();
    duel.p2Symbol = botChoice.symbol;
    duel.p2Direction = botChoice.direction;
    duel.p2LockedAt = new Date(now).toISOString();
    duel.startedAt = new Date(now).toISOString();
    duel.endsAt = new Date(now + meta.durationMs).toISOString();

    duel.p1EntryPrice = await getDuelSymbolPrice({
      symbol: cleanSymbol,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: now,
    });
    duel.p2EntryPrice = await getDuelSymbolPrice({
      symbol: botChoice.symbol,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: now,
    });

    this.scheduleSave();
    return duel;
  }

  async submitPick(
    duelId: string,
    playerId: string,
    symbol: string,
    direction: Direction
  ): Promise<DuelRecord | null> {
    const duel = this.state.duels[duelId];
    if (!duel) return null;
    if (duel.status !== "picking" && duel.status !== "clash") return duel;

    const cleanSymbol = symbol.trim().toUpperCase();
    const validUniverse = getUniverseForSource(duel.priceSource);
    const isValid = validUniverse.some((a) => a.symbol === cleanSymbol);
    if (!isValid) {
      throw new Error(`Ticker ${cleanSymbol} is not available in ${duel.priceSource} mode.`);
    }

    const nowIso = new Date().toISOString();
    if (duel.player1Id === playerId) {
      duel.p1Symbol = cleanSymbol;
      duel.p1Direction = direction;
      duel.p1LockedAt = nowIso;
    } else if (duel.player2Id === playerId) {
      duel.p2Symbol = cleanSymbol;
      duel.p2Direction = direction;
      duel.p2LockedAt = nowIso;
    } else {
      return null;
    }

    // If opponent is a bot and hasn't locked yet, lock in bot pick right away (avoiding clash)
    if (duel.p2IsBot && !duel.p2Symbol) {
      const botPick = pickBotChoice(duel.priceSource, duel.p1Symbol, duel.p1Direction);
      duel.p2Symbol = botPick.symbol;
      duel.p2Direction = botPick.direction;
      duel.p2LockedAt = nowIso;
    }

    await this.advanceDuelLifecycle(duel);
    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: duel.id } satisfies DuelEventPayload);
    return duel;
  }

  async advanceDuelLifecycle(duel: DuelRecord): Promise<DuelRecord> {
    const now = Date.now();

    // 0. Expire unanswered private invites after 15 minutes
    if (
      duel.status === "waiting_invite" &&
      duel.inviteExpiresAt &&
      now >= new Date(duel.inviteExpiresAt).getTime()
    ) {
      duel.status = "cancelled";
      this.scheduleSave();
      return duel;
    }

    // 1. Bot paced pick during picking phase
    if (
      duel.status === "picking" &&
      duel.p2IsBot &&
      !duel.p2Symbol &&
      duel.p2PlannedPickAt &&
      now >= new Date(duel.p2PlannedPickAt).getTime()
    ) {
      const botPick = pickBotChoice(duel.priceSource, duel.p1Symbol, duel.p1Direction);
      duel.p2Symbol = botPick.symbol;
      duel.p2Direction = botPick.direction;
      duel.p2LockedAt = new Date(now).toISOString();
    }

    // 2. Auto-pick if pick deadline passed
    if (
      duel.status === "picking" &&
      duel.pickDeadlineAt &&
      now >= new Date(duel.pickDeadlineAt).getTime()
    ) {
      const universe = getUniverseForSource(duel.priceSource);
      if (!duel.p1Symbol) {
        const rand = universe[Math.floor(Math.random() * universe.length)];
        duel.p1Symbol = rand.symbol;
        duel.p1Direction = "up";
        duel.p1LockedAt = new Date(now).toISOString();
      }
      if (!duel.p2Symbol) {
        const botPick = pickBotChoice(duel.priceSource, duel.p1Symbol, duel.p1Direction);
        duel.p2Symbol = botPick.symbol;
        duel.p2Direction = botPick.direction;
        duel.p2LockedAt = new Date(now).toISOString();
      }
    }

    // 3. Transition picking -> clash OR live once both sides locked
    if (duel.status === "picking" && duel.p1Symbol && duel.p1Direction && duel.p2Symbol && duel.p2Direction) {
      const isSamePick =
        duel.p1Symbol === duel.p2Symbol && duel.p1Direction === duel.p2Direction;

      if (isSamePick && !duel.p2IsBot) {
        duel.status = "clash";
        duel.clashDeadlineAt = new Date(now + CLASH_MS).toISOString();
      } else {
        if (isSamePick && duel.p2IsBot) {
          const alt = pickBotChoice(duel.priceSource, duel.p1Symbol, duel.p1Direction);
          duel.p2Symbol = alt.symbol;
          duel.p2Direction = alt.direction;
        }
        await this.startLiveRace(duel, now);
      }
    }

    // 4. Resolve clash phase
    if (duel.status === "clash" && duel.p1Symbol && duel.p1Direction && duel.p2Symbol && duel.p2Direction) {
      const stillClashing =
        duel.p1Symbol === duel.p2Symbol && duel.p1Direction === duel.p2Direction;
      const clashExpired =
        duel.clashDeadlineAt && now >= new Date(duel.clashDeadlineAt).getTime();

      if (!stillClashing || clashExpired) {
        await this.startLiveRace(duel, now);
      }
    }

    // 5. Auto-settle once endsAt is reached
    if (duel.status === "live" && duel.endsAt && now >= new Date(duel.endsAt).getTime()) {
      await this.settleDuel(duel.id);
    }

    return duel;
  }

  private async startLiveRace(duel: DuelRecord, nowMs: number) {
    const meta = TIMEFRAME_CONFIG[duel.timeframe];
    const startMs = nowMs + (meta.isAsync ? 0 : REVEAL_MS);
    duel.startedAt = new Date(startMs).toISOString();
    duel.endsAt = new Date(startMs + meta.durationMs).toISOString();

    duel.p1EntryPrice = await getDuelSymbolPrice({
      symbol: duel.p1Symbol!,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: startMs,
    });

    duel.p2EntryPrice = await getDuelSymbolPrice({
      symbol: duel.p2Symbol!,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: startMs,
    });

    duel.status = "live";
    this.scheduleSave();
  }

  recordLiveSample(duelId: string, progress: number, p1Ret: number, p2Ret: number) {
    const t = Math.max(0, Math.min(1, Number(progress.toFixed(3))));
    const list = this.liveSamplesByDuel.get(duelId) ?? [{ t: 0, p1: 0, p2: 0 }];
    const last = list[list.length - 1];
    if (last && t - last.t < 0.04) return;
    list.push({ t, p1: Number(p1Ret.toFixed(4)), p2: Number(p2Ret.toFixed(4)) });
    if (list.length > 26) list.splice(1, list.length - 26);
    this.liveSamplesByDuel.set(duelId, list);
  }

  private buildSparklineForSettledDuel(duel: DuelRecord): DuelSparkPoint[] {
    const p1End = duel.p1ReturnPct ?? 0;
    const p2End = duel.p2ReturnPct ?? 0;
    const recorded = this.liveSamplesByDuel.get(duel.id);
    if (recorded && recorded.length >= 4) {
      const normalized = [...recorded];
      normalized.push({ t: 1, p1: Number(p1End.toFixed(4)), p2: Number(p2End.toFixed(4)) });
      return normalized.slice(-22);
    }
    return this.synthesizeSparkline(duel.id, p1End, p2End);
  }

  private synthesizeSparkline(seedKey: string, p1End: number, p2End: number): DuelSparkPoint[] {
    let hash = 2166136261;
    for (let i = 0; i < seedKey.length; i++) {
      hash ^= seedKey.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const pts: DuelSparkPoint[] = [{ t: 0, p1: 0, p2: 0 }];
    const steps = 16;
    const scale1 = Math.max(0.08, Math.abs(p1End) * 0.55);
    const scale2 = Math.max(0.08, Math.abs(p2End) * 0.55);
    for (let i = 1; i < steps; i++) {
      const frac = i / steps;
      const env = Math.sin(frac * Math.PI);
      const w1 = Math.sin(frac * 9.5 + (hash & 15)) * scale1 * env * 0.45;
      const w2 = Math.cos(frac * 8.2 + ((hash >> 4) & 15)) * scale2 * env * 0.45;
      pts.push({
        t: Number(frac.toFixed(3)),
        p1: Number((p1End * frac + w1).toFixed(4)),
        p2: Number((p2End * frac + w2).toFixed(4)),
      });
    }
    pts.push({ t: 1, p1: Number(p1End.toFixed(4)), p2: Number(p2End.toFixed(4)) });
    return pts;
  }

  /**
   * "Fade #1" challenge: spawns a 30s duel where the opponent locks in the #1 ranked player's
   * exact today pick, letting the challenger bet against them for the Giant Killer badge!
   */
  createFadeLeaderDuel(playerId: string): DuelRecord {
    const board = this.getLeaderboard();
    const leader = board.topPlayers[0];
    const targetSymbol = leader?.todayPickSymbol ?? "NVDA";
    const targetDirection: Direction = leader?.todayPickDirection ?? "up";
    const asset = getAsset(targetSymbol);
    const marketMode: MarketMode = asset?.kind === "crypto" ? "crypto" : "auto";

    // Create a Ghost persona mirroring the #1 leader
    const ghostId = `fade-leader-${crypto.randomUUID().slice(0, 8)}`;
    const nowIso = new Date().toISOString();
    const ghostPlayer: PlayerProfile = {
      id: ghostId,
      handle: leader?.handle ?? "SeoulScalp",
      countryCode: leader?.countryCode ?? "KR",
      points: leader?.points ?? 42,
      elo: leader?.elo ?? 1248,
      wins: leader?.wins ?? 61,
      losses: leader?.losses ?? 19,
      draws: 0,
      currentStreak: leader?.currentStreak ?? 6,
      bestStreak: leader?.bestStreak ?? 9,
      dailyStreak: 5,
      favoriteSymbol: targetSymbol,
      todayPickSymbol: targetSymbol,
      todayPickDirection: targetDirection,
      todayPickDate: getUtcDateKey(),
      todayPickEntryPrice: null,
      isBot: true,
      createdAt: nowIso,
      lastSeenAt: nowIso,
    };
    this.state.players[ghostId] = ghostPlayer;

    const duel = this.buildNewDuel({
      player1Id: playerId,
      player2Id: ghostId,
      timeframe: "30s",
      marketMode,
      status: "picking",
      p2IsBot: true,
      p2IsGhost: true,
    });

    // Ensure opponent's locked pick is valid for this duel's priceSource
    const universe = getUniverseForSource(duel.priceSource);
    const validSym = universe.some((a) => a.symbol === targetSymbol)
      ? targetSymbol
      : universe[0]?.symbol ?? "NVDA";

    duel.p2Symbol = validSym;
    duel.p2Direction = targetDirection;
    duel.p2LockedAt = nowIso;
    duel.isFadeLeader = true;
    duel.fadeTargetHandle = ghostPlayer.handle;

    this.scheduleSave();
    return duel;
  }

  async settleDuel(duelId: string): Promise<DuelRecord | null> {
    const duel = this.state.duels[duelId];
    if (!duel) return null;
    if (duel.status === "settled") return duel;
    if (duel.status !== "live" || !duel.p1Symbol || !duel.p2Symbol || !duel.p1Direction || !duel.p2Direction) {
      return duel;
    }

    const nowMs = Date.now();
    const endMs = duel.endsAt ? new Date(duel.endsAt).getTime() : nowMs;
    if (nowMs + 250 < endMs) {
      // Not finished yet
      return duel;
    }

    const meta = TIMEFRAME_CONFIG[duel.timeframe];
    const p1Exit = await getDuelSymbolPrice({
      symbol: duel.p1Symbol,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: endMs,
    });
    const p2Exit = await getDuelSymbolPrice({
      symbol: duel.p2Symbol,
      priceSource: duel.priceSource,
      replayTapeId: duel.replayTapeId,
      replaySeed: duel.replaySeed,
      startedAt: duel.startedAt,
      durationMs: meta.durationMs,
      atMs: endMs,
    });

    duel.p1ExitPrice = p1Exit;
    duel.p2ExitPrice = p2Exit;
    duel.p1ReturnPct = computeDirectionalReturnPct(duel.p1EntryPrice ?? p1Exit, p1Exit, duel.p1Direction);
    duel.p2ReturnPct = computeDirectionalReturnPct(duel.p2EntryPrice ?? p2Exit, p2Exit, duel.p2Direction);
    duel.sparkline = this.buildSparklineForSettledDuel(duel);
    this.liveSamplesByDuel.delete(duel.id);

    const outcome = determineDuelOutcome(duel.p1ReturnPct, duel.p2ReturnPct);
    const p1 = this.state.players[duel.player1Id];
    const p2 = duel.player2Id ? this.state.players[duel.player2Id] : null;

    if (outcome === "p1") {
      duel.winnerId = duel.player1Id;
    } else if (outcome === "p2") {
      duel.winnerId = duel.player2Id;
    } else {
      duel.winnerId = null;
    }

    const p1Elo = p1?.elo ?? 1000;
    const p2Elo = p2?.elo ?? 1000;
    const p1Score: 1 | 0.5 | 0 = outcome === "p1" ? 1 : outcome === "draw" ? 0.5 : 0;
    const eloShift = computeEloDelta(p1Elo, p2Elo, p1Score);
    duel.eloDelta = Math.abs(eloShift);

    const stampMeta: Record<string, string | null> = {};
    const achMeta: Record<string, string[]> = {};

    const applyPlayerStats = (
      player: PlayerProfile | null,
      opp: PlayerProfile | null,
      won: boolean,
      draw: boolean,
      symbol: string,
      direction: Direction,
      myRet: number,
      oppRet: number,
      signedElo: number
    ) => {
      if (!player || player.isBot) return;
      player.favoriteSymbol = symbol;
      if (draw) {
        player.draws += 1;
        player.elo = Math.max(100, player.elo + signedElo);
      } else if (won) {
        player.wins += 1;
        player.points += duel.pointsDelta;
        player.currentStreak += 1;
        if (player.currentStreak > player.bestStreak) {
          player.bestStreak = player.currentStreak;
        }
        player.elo = Math.max(100, player.elo + Math.max(1, Math.abs(signedElo)));

        // Stamp opponent's country in Trader Passport
        const oppCountry = opp?.countryCode || "US";
        if (!this.state.stamps[player.id]) this.state.stamps[player.id] = {};
        const existingStamp = this.state.stamps[player.id][oppCountry];
        if (!existingStamp) {
          this.state.stamps[player.id][oppCountry] = {
            countryCode: oppCountry,
            winsAgainst: 1,
            firstUnlockedAt: new Date(nowMs).toISOString(),
          };
          stampMeta[player.id] = oppCountry;
        } else {
          existingStamp.winsAgainst += 1;
          stampMeta[player.id] = null;
        }

        // Evaluate achievements
        if (!this.state.achievements[player.id]) this.state.achievements[player.id] = {};
        const existingCodes = new Set(Object.keys(this.state.achievements[player.id]));
        const earned = evaluateNewAchievements({
          won: true,
          direction,
          myReturnPct: myRet,
          opponentReturnPct: oppRet,
          newStreak: player.currentStreak,
          uniqueCountriesBeaten: Object.keys(this.state.stamps[player.id]).length,
          priceSource: duel.priceSource,
          timeframe: duel.timeframe,
          isFadeLeader: Boolean(duel.isFadeLeader),
          existingCodes,
        });
        for (const code of earned) {
          this.state.achievements[player.id][code] = new Date(nowMs).toISOString();
        }
        achMeta[player.id] = earned;
      } else {
        player.losses += 1;
        player.points -= duel.pointsDelta;
        player.currentStreak = 0;
        player.elo = Math.max(100, player.elo - Math.max(1, Math.abs(signedElo)));
      }
    };

    applyPlayerStats(
      p1,
      p2,
      outcome === "p1",
      outcome === "draw",
      duel.p1Symbol,
      duel.p1Direction,
      duel.p1ReturnPct,
      duel.p2ReturnPct,
      eloShift
    );
    applyPlayerStats(
      p2,
      p1,
      outcome === "p2",
      outcome === "draw",
      duel.p2Symbol,
      duel.p2Direction,
      duel.p2ReturnPct,
      duel.p1ReturnPct,
      -eloShift
    );

    duel.status = "settled";
    duel.settledAt = new Date(nowMs).toISOString();

    // Update Best-of-3 series tallies & award +2 bonus pts when a player clinches 2 wins
    if (duel.seriesId) {
      if (outcome === "p1") {
        duel.seriesP1Wins = (duel.seriesP1Wins ?? 0) + 1;
        if (duel.seriesP1Wins === 2 && p1 && !p1.isBot) {
          p1.points += 2;
        }
      } else if (outcome === "p2") {
        duel.seriesP2Wins = (duel.seriesP2Wins ?? 0) + 1;
        if (duel.seriesP2Wins === 2 && p2 && !p2.isBot) {
          p2.points += 2;
        }
      }
    }

    this.duelMetaNewStamps.set(duel.id, stampMeta);
    this.duelMetaNewAchievements.set(duel.id, achMeta);

    // Push into global Live Duels Feed
    const winnerIsP1 = outcome !== "p2";
    const winP = winnerIsP1 ? p1 : p2;
    const loseP = winnerIsP1 ? p2 : p1;
    if (winP && loseP) {
      this.state.recentDuels.unshift({
        id: duel.id,
        timeframe: duel.timeframe,
        priceSource: duel.priceSource,
        winnerHandle: winP.handle,
        winnerCountry: winP.countryCode,
        winnerSymbol: winnerIsP1 ? duel.p1Symbol : duel.p2Symbol,
        winnerDirection: winnerIsP1 ? duel.p1Direction : duel.p2Direction,
        winnerReturnPct: winnerIsP1 ? duel.p1ReturnPct : duel.p2ReturnPct,
        loserHandle: loseP.handle,
        loserCountry: loseP.countryCode,
        loserSymbol: winnerIsP1 ? duel.p2Symbol : duel.p1Symbol,
        loserDirection: winnerIsP1 ? duel.p2Direction : duel.p1Direction,
        loserReturnPct: winnerIsP1 ? duel.p2ReturnPct : duel.p1ReturnPct,
        isDraw: outcome === "draw",
        settledAt: duel.settledAt,
      });
      this.state.recentDuels = this.state.recentDuels.slice(0, 24);
    }

    if (p1) syncPlayerToSupabase(p1);
    if (p2) syncPlayerToSupabase(p2);
    const winnerStampCountry =
      duel.winnerId && stampMeta[duel.winnerId] ? stampMeta[duel.winnerId] : null;
    syncSettledDuelToSupabase(
      duel,
      duel.winnerId && winnerStampCountry
        ? {
            playerId: duel.winnerId,
            countryCode: winnerStampCountry,
            winsAgainst:
              this.state.stamps[duel.winnerId]?.[winnerStampCountry]?.winsAgainst ?? 1,
          }
        : null
    );

    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: duel.id } satisfies DuelEventPayload);
    return duel;
  }

  createRematch(
    originalDuelId: string,
    requesterId: string,
    escalateBestOf3 = false
  ): DuelRecord | null {
    const orig = this.state.duels[originalDuelId];
    if (!orig) return null;
    if (orig.rematchDuelId && this.state.duels[orig.rematchDuelId]) {
      return this.state.duels[orig.rematchDuelId];
    }
    if (orig.player1Id !== requesterId && orig.player2Id !== requesterId) return null;

    const oppId = orig.player1Id === requesterId ? orig.player2Id : orig.player1Id;
    if (!oppId) return null;

    const rematch = this.buildNewDuel({
      player1Id: orig.player1Id,
      player2Id: orig.player2Id,
      timeframe: orig.timeframe,
      marketMode: orig.marketMode,
      status: "picking",
      p2IsBot: orig.p2IsBot,
      p2IsGhost: orig.p2IsGhost,
    });

    // Continue or start a Best-of-3 series (keeping p1/p2 alignment consistent!)
    const origAlreadyClinched =
      (orig.seriesP1Wins ?? 0) >= 2 || (orig.seriesP2Wins ?? 0) >= 2;
    if (orig.seriesId && !origAlreadyClinched) {
      rematch.seriesId = orig.seriesId;
      rematch.seriesRound = (orig.seriesRound ?? 1) + 1;
      rematch.seriesP1Wins = orig.seriesP1Wins ?? 0;
      rematch.seriesP2Wins = orig.seriesP2Wins ?? 0;
    } else if (escalateBestOf3) {
      rematch.seriesId = crypto.randomUUID().slice(0, 8);
      rematch.seriesRound = 2;
      rematch.seriesP1Wins = orig.winnerId === orig.player1Id ? 1 : 0;
      rematch.seriesP2Wins = orig.winnerId === orig.player2Id ? 1 : 0;
    }

    orig.rematchDuelId = rematch.id;
    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: orig.id } satisfies DuelEventPayload);
    return rematch;
  }

  private settlePastDailyPickIfNeeded(player: PlayerProfile | undefined, todayKey: string) {
    if (!player) return;
    if (!player.dailyHistory) player.dailyHistory = {};
    if (
      player.todayPickDate &&
      player.todayPickDate < todayKey &&
      player.todayPickSymbol &&
      player.todayPickDirection &&
      player.dailyHistory[player.todayPickDate] !== "win" &&
      player.dailyHistory[player.todayPickDate] !== "loss"
    ) {
      const asset = getAsset(player.todayPickSymbol);
      const spy = getAsset("SPY");
      const spyRet = spy?.dayChangePct ?? 0.44;
      const pickRet =
        (player.todayPickDirection === "up" ? 1 : -1) * (asset?.dayChangePct ?? 0);
      const beatSpy = pickRet >= spyRet;
      player.dailyHistory[player.todayPickDate] = beatSpy ? "win" : "loss";
      if (beatSpy) {
        player.points += 2; // +2 pts daily settlement bonus for beating SPY
      }
      this.scheduleSave();
    }
  }

  private buildDailyWeekGrid(
    player: PlayerProfile | undefined,
    todayKey: string,
    myPickBeating: boolean | null
  ): DailyDayCell[] {
    const history = player?.dailyHistory ?? {};
    const cells: DailyDayCell[] = [];
    const todayDate = new Date(`${todayKey}T00:00:00.000Z`);
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(todayDate.getTime() - offset * 86_400_000);
      const key = getUtcDateKey(d);
      if (key === todayKey) {
        if (myPickBeating !== null) {
          cells.push({ dateKey: key, status: "pending" });
        } else {
          cells.push({ dateKey: key, status: "empty" });
        }
      } else {
        const prev = history[key];
        cells.push({ dateKey: key, status: prev ?? "empty" });
      }
    }
    return cells;
  }

  private getNextDailySettleAt(): string {
    const now = new Date();
    const nextUtcMidnight = Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0,
      0,
      0
    );
    return new Date(nextUtcMidnight).toISOString();
  }

  async getDailyDuel(playerId: string): Promise<DailyDuelState> {
    const dateKey = getUtcDateKey();
    const benchmarkSymbol = "SPY";
    const spyAsset = getAsset(benchmarkSymbol);
    const benchmarkReturnPct = spyAsset?.dayChangePct ?? 0.44;
    const player = this.state.players[playerId];
    this.settlePastDailyPickIfNeeded(player, dateKey);

    const participants = Object.values(this.state.players).filter(
      (p) => !p.isBot && p.todayPickDate === dateKey && Boolean(p.todayPickSymbol)
    ).length;

    let myPick: DailyDuelState["myPick"] = null;
    if (
      player &&
      player.todayPickDate === dateKey &&
      player.todayPickSymbol &&
      player.todayPickDirection
    ) {
      const asset = getAsset(player.todayPickSymbol);
      const source = asset?.kind === "crypto" ? "live_crypto" : "live_stocks";
      const currentPrice = await getLiveQuote(player.todayPickSymbol, source).catch(
        () => asset?.refPrice ?? player.todayPickEntryPrice ?? 100
      );
      const entry = player.todayPickEntryPrice ?? asset?.refPrice ?? currentPrice;
      const liveDelta = computeDirectionalReturnPct(
        entry,
        currentPrice,
        player.todayPickDirection
      );
      // Blend with session return when markets are closed so daily picks immediately show realistic daily P&L
      const returnPct =
        Math.abs(liveDelta) >= 0.01
          ? liveDelta
          : Number(
              (
                (player.todayPickDirection === "up" ? 1 : -1) *
                (asset?.dayChangePct ?? 0)
              ).toFixed(2)
            );
      const spreadBps = computeBpsSpread(returnPct, benchmarkReturnPct);
      myPick = {
        symbol: player.todayPickSymbol,
        direction: player.todayPickDirection,
        entryPrice: entry,
        currentPrice,
        returnPct,
        beatingBenchmark: returnPct >= benchmarkReturnPct,
        spreadBps,
      };
    }

    return {
      dateKey,
      benchmarkSymbol,
      benchmarkReturnPct,
      totalParticipants: Math.max(10, participants),
      nextSettleAt: this.getNextDailySettleAt(),
      weekGrid: this.buildDailyWeekGrid(
        player,
        dateKey,
        myPick ? myPick.beatingBenchmark : null
      ),
      myPick,
      dailyStreak: player?.dailyStreak ?? 0,
    };
  }

  async submitDailyPick(
    playerId: string,
    symbol: string,
    direction: Direction
  ): Promise<DailyDuelState | null> {
    const player = this.state.players[playerId];
    if (!player) return null;
    const clean = symbol.trim().toUpperCase();
    const asset = getAsset(clean);
    if (!asset) throw new Error(`Unknown ticker ${clean}`);

    const dateKey = getUtcDateKey();
    this.settlePastDailyPickIfNeeded(player, dateKey);

    const isNewToday = player.todayPickDate !== dateKey;
    const source = asset.kind === "crypto" ? "live_crypto" : "live_stocks";
    const entryPrice = await getLiveQuote(clean, source).catch(() => asset.refPrice);

    player.todayPickSymbol = clean;
    player.todayPickDirection = direction;
    player.todayPickDate = dateKey;
    player.todayPickEntryPrice = entryPrice;
    player.favoriteSymbol = clean;
    if (!player.dailyHistory) player.dailyHistory = {};
    player.dailyHistory[dateKey] = "pending";

    if (isNewToday) {
      player.dailyStreak = (player.dailyStreak ?? 0) + 1;
      player.points += 1; // +1 pt daily check-in reward
    }

    this.scheduleSave();
    return this.getDailyDuel(playerId);
  }

  emitReaction(duelId: string, playerId: string, emoji: string): ReactionEvent | null {
    const duel = this.state.duels[duelId];
    if (!duel) return null;
    const allowed = new Set(["🔥", "🚀", "💀", "😅", "👏"]);
    if (!allowed.has(emoji)) return null;

    const event: ReactionEvent = {
      id: crypto.randomUUID(),
      duelId,
      fromPlayerId: playerId,
      emoji,
      createdAt: new Date().toISOString(),
    };
    this.emitter.emit("event", { type: "reaction", duelId, reaction: event } satisfies DuelEventPayload);
    return event;
  }

  reportPlayer(reporterId: string, targetPlayerId: string): { reported: boolean; muted: boolean } {
    if (!targetPlayerId || reporterId === targetPlayerId) {
      return { reported: false, muted: false };
    }
    const nextCount = (this.reportedCounts.get(targetPlayerId) ?? 0) + 1;
    this.reportedCounts.set(targetPlayerId, nextCount);
    let muted = false;
    if (nextCount >= 3) {
      // Auto-timeout reported spammers for 15 minutes
      this.chatMutedUntil.set(targetPlayerId, Date.now() + 15 * 60_000);
      muted = true;
    }
    return { reported: true, muted };
  }

  sendModeratedChatMessage(
    duelId: string,
    playerId: string,
    rawText: string
  ): { ok: true; message: ChatMessage } | { ok: false; error: string; status: number } {
    const duel = this.state.duels[duelId];
    if (!duel) return { ok: false, error: "Duel not found.", status: 404 };
    if (duel.player1Id !== playerId && duel.player2Id !== playerId) {
      return { ok: false, error: "Only duel participants can chat.", status: 403 };
    }

    const sender = this.state.players[playerId];
    if (!sender) return { ok: false, error: "Player not found.", status: 403 };

    const mutedUntil = this.chatMutedUntil.get(playerId) ?? 0;
    if (mutedUntil > Date.now()) {
      return {
        ok: false,
        error: "Chat is temporarily muted for your account due to reports.",
        status: 403,
      };
    }

    const mod = moderateChatMessage(rawText);
    if (!mod.allowed) {
      return { ok: false, error: mod.reason ?? "Message blocked.", status: 400 };
    }

    const msg: ChatMessage = {
      id: crypto.randomUUID(),
      duelId,
      senderId: sender.id,
      senderHandle: sender.handle,
      senderCountry: sender.countryCode,
      text: mod.sanitized,
      createdAt: new Date().toISOString(),
    };

    const list = this.chatByDuel.get(duelId) ?? [];
    list.push(msg);
    if (list.length > 60) list.shift();
    this.chatByDuel.set(duelId, list);

    this.emitter.emit("event", {
      type: "chat",
      duelId,
      chatMessage: msg,
    } satisfies DuelEventPayload);

    // Subtle natural reply when chatting against a bot/ghost rival (max 2 short replies per duel)
    if (duel.p2IsBot && duel.player2Id && playerId === duel.player1Id) {
      const botRepliesSoFar = this.botChatReplies.get(duelId) ?? 0;
      const bot = this.state.players[duel.player2Id];
      if (bot && botRepliesSoFar < 2) {
        this.botChatReplies.set(duelId, botRepliesSoFar + 1);
        const lower = mod.sanitized.toLowerCase();
        const pool =
          duel.status === "settled"
            ? ["gg! 🤝", "rematch? 🔥", "close one!", "well played 💎"]
            : lower.includes("hi") || lower.includes("hey") || lower.includes("gl")
              ? ["gl! 💎", "hey! may the best ticker win", "gl hf 🚀"]
              : ["bold call 👀", "holding strong 💎", "let's see what the tape says", "no blinking 🔥"];
        const replyText = pool[Math.floor(Math.random() * pool.length)];

        setTimeout(() => {
          const replyMsg: ChatMessage = {
            id: crypto.randomUUID(),
            duelId,
            senderId: bot.id,
            senderHandle: bot.handle,
            senderCountry: bot.countryCode,
            text: replyText,
            createdAt: new Date().toISOString(),
          };
          const current = this.chatByDuel.get(duelId) ?? [];
          current.push(replyMsg);
          if (current.length > 60) current.shift();
          this.chatByDuel.set(duelId, current);
          this.emitter.emit("event", {
            type: "chat",
            duelId,
            chatMessage: replyMsg,
          } satisfies DuelEventPayload);
        }, 1100);
      }
    }

    return { ok: true, message: msg };
  }

  addChatMessage(duelId: string, playerId: string, rawText: string): ChatMessage | null {
    const res = this.sendModeratedChatMessage(duelId, playerId, rawText);
    return res.ok ? res.message : null;
  }

  async getDuelRecord(duelId: string): Promise<DuelRecord | null> {
    const duel = this.state.duels[duelId];
    if (!duel) return null;
    await this.advanceDuelLifecycle(duel);
    return duel;
  }

  private toSnapshot(player: PlayerProfile | null, isGhost = false): DuelPlayerSnapshot | null {
    if (!player) return null;
    return {
      id: player.id,
      handle: player.handle,
      countryCode: player.countryCode,
      points: player.points,
      elo: player.elo,
      currentStreak: player.currentStreak,
      isBot: player.isBot,
      isGhost,
    };
  }

  async getDuelView(duelId: string, viewerId: string): Promise<DuelView | null> {
    const duel = await this.getDuelRecord(duelId);
    if (!duel) return null;

    const role: DuelView["role"] =
      duel.player1Id === viewerId
        ? "p1"
        : duel.player2Id === viewerId
          ? "p2"
          : "spectator";

    const p1 = this.state.players[duel.player1Id] ?? null;
    const p2 = duel.player2Id ? this.state.players[duel.player2Id] ?? null : null;

    const me = role === "p2" ? p2 : p1;
    const opp = role === "p2" ? p1 : p2;

    const myRaw =
      role === "p2"
        ? {
            symbol: duel.p2Symbol,
            direction: duel.p2Direction,
            locked: Boolean(duel.p2Symbol),
            entryPrice: duel.p2EntryPrice,
            exitPrice: duel.p2ExitPrice,
            returnPct: duel.p2ReturnPct,
          }
        : {
            symbol: duel.p1Symbol,
            direction: duel.p1Direction,
            locked: Boolean(duel.p1Symbol),
            entryPrice: duel.p1EntryPrice,
            exitPrice: duel.p1ExitPrice,
            returnPct: duel.p1ReturnPct,
          };

    const oppRaw =
      role === "p2"
        ? {
            symbol: duel.p1Symbol,
            direction: duel.p1Direction,
            locked: Boolean(duel.p1Symbol),
            entryPrice: duel.p1EntryPrice,
            exitPrice: duel.p1ExitPrice,
            returnPct: duel.p1ReturnPct,
          }
        : {
            symbol: duel.p2Symbol,
            direction: duel.p2Direction,
            locked: Boolean(duel.p2Symbol),
            entryPrice: duel.p2EntryPrice,
            exitPrice: duel.p2ExitPrice,
            returnPct: duel.p2ReturnPct,
          };

    // Blind pick protection: NEVER reveal opponent symbol/direction while picking
    const hideOppPick = duel.status === "picking" || duel.status === "waiting_invite";

    let winnerRole: DuelView["winnerRole"] = null;
    if (duel.status === "settled") {
      if (!duel.winnerId) {
        winnerRole = "draw";
      } else if (me && duel.winnerId === me.id) {
        winnerRole = "me";
      } else {
        winnerRole = "opponent";
      }
    }

    let series: SeriesSnapshot | null = null;
    if (duel.seriesId) {
      const p1W = duel.seriesP1Wins ?? 0;
      const p2W = duel.seriesP2Wins ?? 0;
      const myWins = role === "p2" ? p2W : p1W;
      const opponentWins = role === "p2" ? p1W : p2W;
      series = {
        seriesId: duel.seriesId,
        bestOf: 3,
        round: duel.seriesRound ?? 1,
        myWins,
        opponentWins,
        seriesWinnerRole: myWins >= 2 ? "me" : opponentWins >= 2 ? "opponent" : null,
      };
    }

    const stampMap = this.duelMetaNewStamps.get(duel.id);
    const achMap = this.duelMetaNewAchievements.get(duel.id);
    const countryImpact =
      duel.status === "settled" && winnerRole === "me" && me
        ? this.getCountryRankImpact(me.countryCode)
        : null;

    return {
      id: duel.id,
      inviteCode: duel.inviteCode,
      timeframe: duel.timeframe,
      marketMode: duel.marketMode,
      priceSource: duel.priceSource,
      replayTapeLabel: duel.status === "settled" ? getReplayTapeLabel(duel.replayTapeId) : null,
      status: duel.status,
      role,
      me: this.toSnapshot(me, false),
      opponent: this.toSnapshot(opp, duel.p2IsGhost),
      myPick: myRaw,
      opponentPick: {
        ...oppRaw,
        symbol: hideOppPick ? null : oppRaw.symbol,
        direction: hideOppPick ? null : oppRaw.direction,
      },
      winnerRole,
      pointsDelta: duel.pointsDelta,
      eloDelta: duel.eloDelta,
      newCountryStamp: me && stampMap ? stampMap[me.id] ?? null : null,
      newAchievements: me && achMap ? achMap[me.id] ?? [] : [],
      opponentKind:
        duel.status === "settled"
          ? duel.p2IsBot
            ? duel.p2IsGhost
              ? "ghost"
              : "bot"
            : "human"
          : null,
      isFadeLeader: Boolean(duel.isFadeLeader),
      fadeTargetHandle: duel.fadeTargetHandle ?? null,
      countryImpact,
      sparkline: duel.status === "settled" ? duel.sparkline : undefined,
      series,
      chatMessages: [...(this.chatByDuel.get(duel.id) ?? [])],
      pickDeadlineAt: duel.pickDeadlineAt,
      clashDeadlineAt: duel.clashDeadlineAt,
      inviteExpiresAt: duel.inviteExpiresAt ?? null,
      startedAt: duel.startedAt,
      endsAt: duel.endsAt,
      settledAt: duel.settledAt,
      serverNow: new Date().toISOString(),
      rematchDuelId: duel.rematchDuelId ?? null,
    };
  }

  /**
   * Publicly accessible settled duel snapshot for playable `/r/[id]` share pages
   * and `/api/og?duelId=[id]` cards. Works for live settled duels AND recent feed items.
   */
  getPublicDuelResult(duelId: string): PublicDuelResult | null {
    const duel = this.state.duels[duelId];
    if (
      duel &&
      duel.status === "settled" &&
      duel.p1Symbol &&
      duel.p2Symbol &&
      duel.p1Direction &&
      duel.p2Direction
    ) {
      const p1 = this.state.players[duel.player1Id];
      const p2 = duel.player2Id ? this.state.players[duel.player2Id] : null;
      const p1Ret = duel.p1ReturnPct ?? 0;
      const p2Ret = duel.p2ReturnPct ?? 0;
      const winnerSide: PublicDuelResult["winnerSide"] = !duel.winnerId
        ? "draw"
        : duel.winnerId === duel.player1Id
          ? "p1"
          : "p2";
      const sparkline =
        duel.sparkline && duel.sparkline.length >= 2
          ? duel.sparkline
          : this.synthesizeSparkline(duel.id, p1Ret, p2Ret);

      return {
        id: duel.id,
        timeframe: duel.timeframe,
        priceSource: duel.priceSource,
        replayTapeLabel: getReplayTapeLabel(duel.replayTapeId),
        isFadeLeader: Boolean(duel.isFadeLeader),
        p1Handle: p1?.handle ?? "Trader",
        p1Country: p1?.countryCode ?? "US",
        p1Symbol: duel.p1Symbol,
        p1Direction: duel.p1Direction,
        p1EntryPrice: duel.p1EntryPrice,
        p1ExitPrice: duel.p1ExitPrice,
        p1ReturnPct: p1Ret,
        p2Handle: p2?.handle ?? "Rival",
        p2Country: p2?.countryCode ?? "US",
        p2Symbol: duel.p2Symbol,
        p2Direction: duel.p2Direction,
        p2EntryPrice: duel.p2EntryPrice,
        p2ExitPrice: duel.p2ExitPrice,
        p2ReturnPct: p2Ret,
        winnerSide,
        pointsDelta: duel.pointsDelta,
        settledAt: duel.settledAt ?? duel.createdAt,
        sparkline,
      };
    }

    const recent = this.state.recentDuels.find((r) => r.id === duelId);
    if (!recent) return null;
    return {
      id: recent.id,
      timeframe: recent.timeframe,
      priceSource: recent.priceSource,
      replayTapeLabel: null,
      p1Handle: recent.winnerHandle,
      p1Country: recent.winnerCountry,
      p1Symbol: recent.winnerSymbol,
      p1Direction: recent.winnerDirection,
      p1EntryPrice: null,
      p1ExitPrice: null,
      p1ReturnPct: recent.winnerReturnPct,
      p2Handle: recent.loserHandle,
      p2Country: recent.loserCountry,
      p2Symbol: recent.loserSymbol,
      p2Direction: recent.loserDirection,
      p2EntryPrice: null,
      p2ExitPrice: null,
      p2ReturnPct: recent.loserReturnPct,
      winnerSide: recent.isDraw ? "draw" : "p1",
      pointsDelta: TIMEFRAME_CONFIG[recent.timeframe].points,
      settledAt: recent.settledAt,
      sparkline: this.synthesizeSparkline(
        recent.id,
        recent.winnerReturnPct,
        recent.loserReturnPct
      ),
    };
  }

  async getPlayerAsyncDuels(playerId: string): Promise<DuelView[]> {
    const mine = Object.values(this.state.duels)
      .filter(
        (d) =>
          (d.player1Id === playerId || d.player2Id === playerId) &&
          (d.timeframe === "1h" ||
            d.timeframe === "1d" ||
            d.status === "live" ||
            d.status === "picking")
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 20);

    const views: DuelView[] = [];
    for (const d of mine) {
      const view = await this.getDuelView(d.id, playerId);
      if (view) views.push(view);
    }
    return views;
  }

  getPassport(playerId: string): PassportData | null {
    const player = this.state.players[playerId];
    if (!player) return null;

    const stamps = Object.values(this.state.stamps[playerId] ?? {}).sort(
      (a, b) => b.winsAgainst - a.winsAgainst
    );
    const achievements = Object.entries(this.state.achievements[playerId] ?? {}).map(
      ([code, unlockedAt]) => ({ code, unlockedAt })
    );
    const continents = new Set(stamps.map((s) => getCountryInfo(s.countryCode).continent));
    const totalDuels = player.wins + player.losses + player.draws;
    const winRate = totalDuels > 0 ? Math.round((player.wins / totalDuels) * 100) : 0;

    return {
      player,
      stamps,
      achievements,
      totalCountries: TOTAL_PASSPORT_COUNTRIES,
      continentsUnlocked: continents.size,
      totalDuels,
      winRate,
    };
  }

  private computePlayerTodayReturn(player: PlayerProfile, today: string): number | null {
    const sym = player.todayPickDate === today ? player.todayPickSymbol : player.favoriteSymbol;
    if (!sym) return null;
    const dir: Direction =
      player.todayPickDate === today && player.todayPickDirection
        ? player.todayPickDirection
        : "up";
    const asset = getAsset(sym);
    if (!asset) return null;
    return Number(((dir === "up" ? 1 : -1) * asset.dayChangePct).toFixed(2));
  }

  getCountryStandings(): CountryStanding[] {
    const humans = Object.values(this.state.players).filter((p) => !p.isBot);
    const map = new Map<string, { points: number; wins: number; players: number }>();

    for (const p of humans) {
      const code = (p.countryCode || "US").toUpperCase();
      const cur = map.get(code) ?? { points: 0, wins: 0, players: 0 };
      cur.points += Math.max(0, p.points);
      cur.wins += p.wins;
      cur.players += 1;
      map.set(code, cur);
    }

    return Array.from(map.entries())
      .map(([code, agg]) => ({
        rank: 0,
        countryCode: code,
        countryName: getCountryInfo(code).name,
        points: agg.points,
        wins: agg.wins,
        players: agg.players,
      }))
      .sort((a, b) => b.points - a.points || b.wins - a.wins)
      .map((item, idx) => ({ ...item, rank: idx + 1 }));
  }

  getCountryRankImpact(countryCode: string): CountryRankImpact | null {
    const standings = this.getCountryStandings();
    const idx = standings.findIndex(
      (c) => c.countryCode === (countryCode || "US").toUpperCase()
    );
    if (idx < 0) return null;
    const mine = standings[idx];
    const above = idx > 0 ? standings[idx - 1] : null;
    return {
      countryCode: mine.countryCode,
      rank: mine.rank,
      points: mine.points,
      pointsToNext: above ? Math.max(1, above.points - mine.points) : null,
      nextCountryCode: above ? above.countryCode : null,
    };
  }

  getLeaderboard(): {
    topPlayers: LeaderboardEntry[];
    hotStreaks: LeaderboardEntry[];
    top10Consensus: TopPickConsensusItem[];
    countryStandings: CountryStanding[];
    recentDuels: RecentDuelItem[];
    onlineCount: number;
    dateKey: string;
  } {
    const today = getUtcDateKey();
    const humans = Object.values(this.state.players).filter((p) => !p.isBot);
    const rankedHumans = humans.filter(
      (p) =>
        p.wins + p.losses + p.draws > 0 ||
        p.points !== 0 ||
        Boolean(p.todayPickSymbol)
    );

    const sortedByPoints = [...rankedHumans].sort(
      (a, b) => b.points - a.points || b.elo - a.elo
    );

    const toEntry = (p: PlayerProfile, idx: number): LeaderboardEntry => {
      const hasToday = p.todayPickDate === today && Boolean(p.todayPickSymbol);
      const sym = hasToday ? p.todayPickSymbol : p.favoriteSymbol;
      const dir: Direction | null = hasToday
        ? p.todayPickDirection
        : sym
          ? "up"
          : null;
      return {
        rank: idx + 1,
        id: p.id,
        handle: p.handle,
        countryCode: p.countryCode,
        points: p.points,
        elo: p.elo,
        wins: p.wins,
        losses: p.losses,
        currentStreak: p.currentStreak,
        bestStreak: p.bestStreak,
        todayPickSymbol: sym,
        todayPickDirection: dir,
        todayReturnPct: this.computePlayerTodayReturn(p, today),
      };
    };

    const topPlayers: LeaderboardEntry[] = sortedByPoints
      .slice(0, 50)
      .map(toEntry);

    const hotStreaks: LeaderboardEntry[] = [...rankedHumans]
      .filter((p) => p.currentStreak > 0 || p.bestStreak > 0)
      .sort(
        (a, b) =>
          b.currentStreak - a.currentStreak ||
          b.bestStreak - a.bestStreak ||
          b.points - a.points
      )
      .slice(0, 20)
      .map(toEntry);

    // Aggregate "What the Top 10 Picked Today"
    const top10 = topPlayers.slice(0, 10);
    const aggMap = new Map<
      string,
      { count: number; longCount: number; shortCount: number; retSum: number; handles: string[] }
    >();

    for (const row of top10) {
      if (!row.todayPickSymbol) continue;
      const existing = aggMap.get(row.todayPickSymbol) ?? {
        count: 0,
        longCount: 0,
        shortCount: 0,
        retSum: 0,
        handles: [],
      };
      existing.count += 1;
      if (row.todayPickDirection === "down") existing.shortCount += 1;
      else existing.longCount += 1;
      existing.retSum += row.todayReturnPct ?? 0;
      existing.handles.push(row.handle);
      aggMap.set(row.todayPickSymbol, existing);
    }

    const top10Consensus: TopPickConsensusItem[] = Array.from(aggMap.entries())
      .map(([symbol, data]) => ({
        symbol,
        count: data.count,
        longCount: data.longCount,
        shortCount: data.shortCount,
        avgReturnPct: Number((data.retSum / Math.max(1, data.count)).toFixed(2)),
        pickedByHandles: data.handles,
      }))
      .sort((a, b) => b.count - a.count || b.avgReturnPct - a.avgReturnPct);

    return {
      topPlayers,
      hotStreaks,
      top10Consensus,
      countryStandings: this.getCountryStandings().slice(0, 20),
      recentDuels: this.state.recentDuels.slice(0, 10),
      onlineCount: this.getOnlineCount(),
      dateKey: today,
    };
  }

  // =========================================================================
  // LIVE CREATOR / GROUP ARENA ROOMS (`/room/[slug]`) — 2 to 500 players
  // =========================================================================

  private randomRoomSlug(): string {
    const chars = "abcdefghjkmnpqrstuvwxyz23456789";
    let slug = "";
    const bytes = crypto.randomBytes(6);
    for (let i = 0; i < 6; i++) {
      slug += chars[bytes[i] % chars.length];
    }
    return slug;
  }

  createRoom(
    hostId: string,
    rawTitle?: string,
    timeframe: "30s" | "1m" = "30s",
    options?: { visibility?: ArenaRoomVisibility; maxPlayers?: number }
  ): ArenaRoomView | null {
    const host = this.state.players[hostId];
    if (!host) return null;

    // Prune stale rooms older than 6 hours to keep memory tidy
    const cutoff = Date.now() - 6 * 3_600_000;
    for (const [slug, r] of this.rooms.entries()) {
      if (new Date(r.updatedAt).getTime() < cutoff) {
        this.rooms.delete(slug);
      }
    }

    const visibility: ArenaRoomVisibility = options?.visibility ?? "private";
    const maxPlayers = Math.max(2, Math.min(5, options?.maxPlayers ?? 5));
    const slug = this.randomRoomSlug();
    const defaultTitle =
      visibility === "public" ? "Public 5-Player Party" : `${host.handle}'s Party`;
    const title =
      (rawTitle || defaultTitle)
        .replace(/[\u0000-\u001F\u007F]/g, " ")
        .trim()
        .slice(0, 42) || defaultTitle;
    const priceSource = resolvePriceSource("auto", timeframe);
    const now = Date.now();
    const nowIso = new Date(now).toISOString();

    const room: ArenaRoomRecord = {
      slug,
      title,
      visibility,
      maxPlayers,
      hostId: host.id,
      status: "lobby",
      round: 0,
      timeframe,
      priceSource,
      replayTapeId: null,
      replaySeed: null,
      autoStartAt: visibility === "public" ? new Date(now + 3_500).toISOString() : null,
      pickDeadlineAt: null,
      startedAt: null,
      endsAt: null,
      participants: {
        [host.id]: {
          playerId: host.id,
          handle: host.handle,
          countryCode: host.countryCode,
          symbol: null,
          direction: null,
          entryPrice: null,
          currentPrice: null,
          returnPct: null,
          locked: false,
          roomPoints: 0,
          isHost: true,
          isBot: false,
        },
      },
      chatMessages: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    this.rooms.set(slug, room);
    return this.buildRoomView(room, host.id);
  }

  /**
   * Public Party Matchmaking (5 players): joins an open public party with <5 players,
   * or creates a new public 5-player party that auto-fills remaining seats after 3.5s.
   */
  async joinOrCreatePublicParty(
    playerId: string,
    timeframe: "30s" | "1m" = "30s"
  ): Promise<ArenaRoomView | null> {
    const player = this.state.players[playerId];
    if (!player) return null;

    // Look for an open public lobby with the same timeframe and open seat
    const openPublic = Array.from(this.rooms.values()).find(
      (r) =>
        r.visibility === "public" &&
        r.status === "lobby" &&
        r.timeframe === timeframe &&
        Object.keys(r.participants).length < r.maxPlayers &&
        !r.participants[playerId]
    );

    if (openPublic) {
      this.joinRoom(openPublic.slug, playerId);
      // If the 5th real player just filled the party, kick off Round 1 immediately!
      if (Object.keys(openPublic.participants).length >= openPublic.maxPlayers) {
        await this.beginRoomPickingRound(openPublic, openPublic.timeframe);
      }
      return this.buildRoomView(openPublic, playerId);
    }

    return this.createRoom(playerId, "Public 5-Player Party", timeframe, {
      visibility: "public",
      maxPlayers: 5,
    });
  }

  private fillRoomToMaxWithBots(room: ArenaRoomRecord) {
    const usedHandles = new Set(Object.values(room.participants).map((p) => p.handle));
    const hostCountry = this.state.players[room.hostId]?.countryCode ?? "US";

    while (Object.keys(room.participants).length < room.maxPlayers) {
      let persona = pickRandomBotPersona(hostCountry);
      let tries = 0;
      while (usedHandles.has(persona.handle) && tries < 8) {
        persona = pickRandomBotPersona();
        tries += 1;
      }
      usedHandles.add(persona.handle);
      const botId = `party-bot-${crypto.randomUUID().slice(0, 8)}`;
      room.participants[botId] = {
        playerId: botId,
        handle: persona.handle,
        countryCode: persona.countryCode,
        symbol: null,
        direction: null,
        entryPrice: null,
        currentPrice: null,
        returnPct: null,
        locked: false,
        roomPoints: 0,
        isHost: false,
        isBot: true,
      };
    }
  }

  private lockBotPicksInRoom(room: ArenaRoomRecord) {
    const taken = new Set<string>();
    for (const p of Object.values(room.participants)) {
      if (p.symbol && p.direction) {
        taken.add(`${p.symbol}:${p.direction}`);
      }
    }
    const universe = getUniverseForSource(room.priceSource);
    for (const p of Object.values(room.participants)) {
      if (!p.isBot || p.locked) continue;
      let choice = pickBotChoice(room.priceSource);
      let tries = 0;
      while (taken.has(`${choice.symbol}:${choice.direction}`) && tries < 10) {
        const rand = universe[Math.floor(Math.random() * universe.length)];
        choice = {
          symbol: rand?.symbol ?? choice.symbol,
          direction: Math.random() < 0.65 ? "up" : "down",
        };
        tries += 1;
      }
      taken.add(`${choice.symbol}:${choice.direction}`);
      p.symbol = choice.symbol;
      p.direction = choice.direction;
      p.locked = true;
    }
  }

  joinRoom(slug: string, playerId: string): ArenaRoomView | null {
    const room = this.rooms.get(slug.toLowerCase());
    if (!room) return null;
    const player = this.state.players[playerId];
    if (!player) return null;

    if (!room.participants[player.id]) {
      // Allow replacing a bot in a public lobby if a human arrives, else enforce maxPlayers (5)
      if (Object.keys(room.participants).length >= room.maxPlayers) {
        return this.buildRoomView(room, player.id);
      }
      room.participants[player.id] = {
        playerId: player.id,
        handle: player.handle,
        countryCode: player.countryCode,
        symbol: null,
        direction: null,
        entryPrice: null,
        currentPrice: null,
        returnPct: null,
        locked: false,
        roomPoints: 0,
        isHost: room.hostId === player.id,
        isBot: false,
      };
      room.updatedAt = new Date().toISOString();
      this.emitter.emit("event", {
        type: "room_updated",
        roomSlug: room.slug,
      } satisfies DuelEventPayload);
    } else {
      room.participants[player.id].handle = player.handle;
      room.participants[player.id].countryCode = player.countryCode;
    }

    return this.buildRoomView(room, player.id);
  }

  private async beginRoomPickingRound(
    room: ArenaRoomRecord,
    timeframe: "30s" | "1m"
  ) {
    const priceSource = resolvePriceSource("auto", timeframe);
    const tape = priceSource === "replay" ? pickRandomReplayTape() : null;
    const now = Date.now();

    room.round += 1;
    room.timeframe = timeframe;
    room.priceSource = priceSource;
    room.replayTapeId = tape?.tapeId ?? null;
    room.replaySeed = tape?.seed ?? null;
    room.status = "picking";
    room.autoStartAt = null;
    room.pickDeadlineAt = new Date(now + 12_000).toISOString();
    room.startedAt = null;
    room.endsAt = null;
    room.updatedAt = new Date(now).toISOString();

    for (const p of Object.values(room.participants)) {
      p.symbol = null;
      p.direction = null;
      p.entryPrice = null;
      p.currentPrice = null;
      p.returnPct = null;
      p.locked = false;
    }

    this.emitter.emit("event", {
      type: "room_updated",
      roomSlug: room.slug,
    } satisfies DuelEventPayload);
  }

  async startRoomRound(
    slug: string,
    requesterId: string,
    timeframe: "30s" | "1m" = "30s",
    fillBots = false
  ): Promise<ArenaRoomView | null> {
    const room = this.rooms.get(slug.toLowerCase());
    if (!room) return null;
    // In private parties only the host starts rounds; in public parties any seated participant can start the next round
    if (room.visibility === "private" && room.hostId !== requesterId) return null;
    if (room.visibility === "public" && !room.participants[requesterId]) return null;

    if (fillBots || room.visibility === "public") {
      this.fillRoomToMaxWithBots(room);
    }

    await this.beginRoomPickingRound(room, timeframe);
    return this.buildRoomView(room, requesterId);
  }

  async submitRoomPick(
    slug: string,
    playerId: string,
    symbol: string,
    direction: Direction
  ): Promise<ArenaRoomView | null> {
    const room = this.rooms.get(slug.toLowerCase());
    if (!room) return null;
    if (room.status !== "picking") return this.getRoomView(slug, playerId);

    this.joinRoom(slug, playerId);
    const participant = room.participants[playerId];
    if (!participant) return null;

    const clean = symbol.trim().toUpperCase();
    const universe = getUniverseForSource(room.priceSource);
    if (!universe.some((a) => a.symbol === clean)) {
      throw new Error(`Ticker ${clean} is not available in this round.`);
    }

    participant.symbol = clean;
    participant.direction = direction;
    participant.locked = true;
    room.updatedAt = new Date().toISOString();

    // If all human participants have locked in, lock bots immediately and start the live race!
    const all = Object.values(room.participants);
    const humans = all.filter((p) => !p.isBot);
    if (humans.length >= 1 && humans.every((p) => p.locked)) {
      this.lockBotPicksInRoom(room);
      await this.startRoomLiveRace(room, Date.now());
    }

    this.emitter.emit("event", {
      type: "room_updated",
      roomSlug: room.slug,
    } satisfies DuelEventPayload);

    return this.buildRoomView(room, playerId);
  }

  private async startRoomLiveRace(room: ArenaRoomRecord, nowMs: number) {
    const durationMs = TIMEFRAME_CONFIG[room.timeframe].durationMs;
    room.startedAt = new Date(nowMs).toISOString();
    room.endsAt = new Date(nowMs + durationMs).toISOString();
    room.status = "live";

    const lockedParticipants = Object.values(room.participants).filter((p) => p.symbol && p.direction);
    const uniqueSymbols = Array.from(new Set(lockedParticipants.map((p) => p.symbol!)));

    const priceMap = new Map<string, number>();
    await Promise.all(
      uniqueSymbols.map(async (sym) => {
        const px = await getDuelSymbolPrice({
          symbol: sym,
          priceSource: room.priceSource,
          replayTapeId: room.replayTapeId,
          replaySeed: room.replaySeed,
          startedAt: room.startedAt,
          durationMs,
          atMs: nowMs,
        });
        priceMap.set(sym, px);
      })
    );

    for (const p of lockedParticipants) {
      const px = priceMap.get(p.symbol!) ?? 100;
      p.entryPrice = px;
      p.currentPrice = px;
      p.returnPct = 0;
    }
    room.updatedAt = new Date(nowMs).toISOString();
  }

  private async refreshRoomPricesAndLifecycle(room: ArenaRoomRecord) {
    const now = Date.now();
    const durationMs = TIMEFRAME_CONFIG[room.timeframe].durationMs;

    // 1. Public 5-player party auto-fill & auto-start after 3.5s matchmaking window
    if (
      room.visibility === "public" &&
      room.status === "lobby" &&
      room.autoStartAt &&
      now >= new Date(room.autoStartAt).getTime()
    ) {
      this.fillRoomToMaxWithBots(room);
      await this.beginRoomPickingRound(room, room.timeframe);
    }

    // 2. Auto-pick & start race when 12s pick window expires
    if (room.status === "picking" && room.pickDeadlineAt && now >= new Date(room.pickDeadlineAt).getTime()) {
      this.lockBotPicksInRoom(room);
      const universe = getUniverseForSource(room.priceSource);
      for (const p of Object.values(room.participants)) {
        if (!p.symbol) {
          const rand = universe[Math.floor(Math.random() * universe.length)];
          p.symbol = rand.symbol;
          p.direction = "up";
          p.locked = true;
        }
      }
      await this.startRoomLiveRace(room, now);
      this.emitter.emit("event", {
        type: "room_updated",
        roomSlug: room.slug,
      } satisfies DuelEventPayload);
    }

    // 3. Live prices & settlement
    if (room.status === "live" && room.endsAt) {
      const endMs = new Date(room.endsAt).getTime();
      const evalMs = Math.min(now, endMs);
      const active = Object.values(room.participants).filter((p) => p.symbol && p.direction);
      const uniqueSymbols = Array.from(new Set(active.map((p) => p.symbol!)));

      const priceMap = new Map<string, number>();
      await Promise.all(
        uniqueSymbols.map(async (sym) => {
          const px = await getDuelSymbolPrice({
            symbol: sym,
            priceSource: room.priceSource,
            replayTapeId: room.replayTapeId,
            replaySeed: room.replaySeed,
            startedAt: room.startedAt,
            durationMs,
            atMs: evalMs,
          });
          priceMap.set(sym, px);
        })
      );

      for (const p of active) {
        const px = priceMap.get(p.symbol!) ?? p.entryPrice ?? 100;
        p.currentPrice = px;
        p.returnPct = computeDirectionalReturnPct(p.entryPrice ?? px, px, p.direction!);
      }

      if (now >= endMs) {
        room.status = "settled";
        // Award party points: Top 1 gets +3, Top 2 gets +2, Top 3 gets +1
        const ranked = [...active].sort((a, b) => (b.returnPct ?? -999) - (a.returnPct ?? -999));
        const rewards = [3, 2, 1];
        ranked.slice(0, 3).forEach((p, idx) => {
          p.roomPoints += rewards[idx] ?? 1;
          const profile = this.state.players[p.playerId];
          if (profile && !profile.isBot && idx === 0 && ranked.length >= 2) {
            profile.points += 1;
          }
        });
        room.updatedAt = new Date(now).toISOString();
        this.scheduleSave();
        this.emitter.emit("event", {
          type: "room_updated",
          roomSlug: room.slug,
        } satisfies DuelEventPayload);
      }
    }
  }

  async getRoomView(slug: string, viewerId: string): Promise<ArenaRoomView | null> {
    const room = this.rooms.get(slug.toLowerCase());
    if (!room) return null;
    await this.refreshRoomPricesAndLifecycle(room);
    return this.buildRoomView(room, viewerId);
  }

  addRoomChat(
    slug: string,
    playerId: string,
    rawText: string
  ): { ok: true; message: RoomChatMessage } | { ok: false; error: string; status: number } {
    const room = this.rooms.get(slug.toLowerCase());
    if (!room) return { ok: false, error: "Party not found.", status: 404 };
    const sender = this.state.players[playerId];
    if (!sender) return { ok: false, error: "Player not found.", status: 403 };

    const mutedUntil = this.chatMutedUntil.get(playerId) ?? 0;
    if (mutedUntil > Date.now()) {
      return { ok: false, error: "Chat is temporarily muted.", status: 403 };
    }

    const mod = moderateChatMessage(rawText);
    if (!mod.allowed) {
      return { ok: false, error: mod.reason ?? "Message blocked.", status: 400 };
    }

    const msg: RoomChatMessage = {
      id: crypto.randomUUID(),
      roomSlug: room.slug,
      senderId: sender.id,
      senderHandle: sender.handle,
      senderCountry: sender.countryCode,
      text: mod.sanitized,
      createdAt: new Date().toISOString(),
    };
    room.chatMessages.push(msg);
    if (room.chatMessages.length > 80) room.chatMessages.shift();
    room.updatedAt = new Date().toISOString();

    this.emitter.emit("event", {
      type: "room_chat",
      roomSlug: room.slug,
      roomChatMessage: msg,
    } satisfies DuelEventPayload);

    return { ok: true, message: msg };
  }

  private buildRoomView(room: ArenaRoomRecord, viewerId: string): ArenaRoomView {
    const host = this.state.players[room.hostId];
    const hideOthersPicks = room.status === "picking";
    const participants = Object.values(room.participants)
      .map((p) => ({
        ...p,
        symbol: hideOthersPicks && p.playerId !== viewerId ? null : p.symbol,
        direction: hideOthersPicks && p.playerId !== viewerId ? null : p.direction,
      }))
      .sort((a, b) => {
        if (room.status === "live" || room.status === "settled") {
          return (b.returnPct ?? -999) - (a.returnPct ?? -999) || b.roomPoints - a.roomPoints;
        }
        return b.roomPoints - a.roomPoints || (b.isHost ? 1 : 0) - (a.isHost ? 1 : 0);
      });

    return {
      slug: room.slug,
      title: room.title,
      visibility: room.visibility,
      maxPlayers: room.maxPlayers,
      hostId: room.hostId,
      hostHandle: host?.handle ?? "Host",
      hostCountry: host?.countryCode ?? "US",
      status: room.status,
      round: room.round,
      timeframe: room.timeframe,
      priceSource: room.priceSource,
      replayTapeLabel: room.status === "settled" ? getReplayTapeLabel(room.replayTapeId) : null,
      autoStartAt: room.autoStartAt,
      pickDeadlineAt: room.pickDeadlineAt,
      startedAt: room.startedAt,
      endsAt: room.endsAt,
      participants,
      myParticipant: participants.find((p) => p.playerId === viewerId) ?? null,
      isHost: room.hostId === viewerId,
      chatMessages: [...room.chatMessages],
      serverNow: new Date().toISOString(),
    };
  }
}

const globalForStore = globalThis as unknown as { __diamondhandsStore?: GameStore };

export function getGameStore(): GameStore {
  if (!globalForStore.__diamondhandsStore) {
    globalForStore.__diamondhandsStore = new GameStore();
  }
  return globalForStore.__diamondhandsStore;
}
