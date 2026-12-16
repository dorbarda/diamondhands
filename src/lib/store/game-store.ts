import crypto from "crypto";
import fs from "fs";
import path from "path";
import { EventEmitter } from "events";
import type {
  Direction,
  DuelPlayerSnapshot,
  DuelRecord,
  DuelView,
  LeaderboardEntry,
  MarketMode,
  PassportData,
  PassportStamp,
  PlayerProfile,
  ReactionEvent,
  RecentDuelItem,
  Timeframe,
} from "@/lib/types";
import { generateGuestHandle, pickBotChoice, pickRandomBotPersona } from "@/lib/bots";
import { getCountryInfo, TOTAL_PASSPORT_COUNTRIES } from "@/lib/countries";
import { resolvePriceSource } from "@/lib/market-hours";
import { getDuelSymbolPrice } from "@/lib/prices";
import { getReplayTapeLabel, pickRandomReplayTape } from "@/lib/replay-tapes";
import {
  computeDirectionalReturnPct,
  computeEloDelta,
  determineDuelOutcome,
  evaluateNewAchievements,
  TIMEFRAME_CONFIG,
} from "@/lib/scoring";
import { getUniverseForSource } from "@/lib/universe";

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

interface PersistedState {
  players: Record<string, PlayerProfile>;
  duels: Record<string, DuelRecord>;
  stamps: Record<string, Record<string, PassportStamp>>;
  achievements: Record<string, Record<string, string>>;
  recentDuels: RecentDuelItem[];
}

export interface DuelEventPayload {
  type: "duel_updated" | "reaction" | "queue_matched";
  duelId?: string;
  queueId?: string;
  reaction?: ReactionEvent;
}

const DATA_FILE = path.join(process.cwd(), ".diamondhands-data.json");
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

function createSeedState(): PersistedState {
  const now = Date.now();
  const seedPlayers: PlayerProfile[] = [
    { id: "seed-1", handle: "SeoulScalp", countryCode: "KR", points: 42, elo: 1248, wins: 61, losses: 19, draws: 3, currentStreak: 6, bestStreak: 9, favoriteSymbol: "NVDA", isBot: false, createdAt: new Date(now - 86400_000 * 5).toISOString(), lastSeenAt: new Date(now - 30_000).toISOString() },
    { id: "seed-2", handle: "TelAvivTick", countryCode: "IL", points: 36, elo: 1214, wins: 54, losses: 18, draws: 2, currentStreak: 4, bestStreak: 8, favoriteSymbol: "TSLA", isBot: false, createdAt: new Date(now - 86400_000 * 4).toISOString(), lastSeenAt: new Date(now - 45_000).toISOString() },
    { id: "seed-3", handle: "AustinAlpha", countryCode: "US", points: 31, elo: 1188, wins: 49, losses: 18, draws: 1, currentStreak: 3, bestStreak: 7, favoriteSymbol: "BTC", isBot: false, createdAt: new Date(now - 86400_000 * 6).toISOString(), lastSeenAt: new Date(now - 60_000).toISOString() },
    { id: "seed-4", handle: "TokyoTape", countryCode: "JP", points: 27, elo: 1165, wins: 44, losses: 17, draws: 4, currentStreak: 5, bestStreak: 6, favoriteSymbol: "PLTR", isBot: false, createdAt: new Date(now - 86400_000 * 3).toISOString(), lastSeenAt: new Date(now - 75_000).toISOString() },
    { id: "seed-5", handle: "LondonBell", countryCode: "GB", points: 23, elo: 1142, wins: 39, losses: 16, draws: 2, currentStreak: 2, bestStreak: 5, favoriteSymbol: "SOL", isBot: false, createdAt: new Date(now - 86400_000 * 3).toISOString(), lastSeenAt: new Date(now - 90_000).toISOString() },
    { id: "seed-6", handle: "ZurichCandle", countryCode: "CH", points: 19, elo: 1126, wins: 35, losses: 16, draws: 1, currentStreak: 1, bestStreak: 5, favoriteSymbol: "AMD", isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 120_000).toISOString() },
    { id: "seed-7", handle: "SambaShort", countryCode: "BR", points: 16, elo: 1108, wins: 31, losses: 15, draws: 2, currentStreak: 3, bestStreak: 4, favoriteSymbol: "DOGE", isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 150_000).toISOString() },
    { id: "seed-8", handle: "SingaporeGap", countryCode: "SG", points: 14, elo: 1094, wins: 27, losses: 13, draws: 0, currentStreak: 2, bestStreak: 6, favoriteSymbol: "COIN", isBot: false, createdAt: new Date(now - 86400_000 * 2).toISOString(), lastSeenAt: new Date(now - 180_000).toISOString() },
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
  public emitter = new EventEmitter();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.emitter.setMaxListeners(500);
    this.state = this.loadState();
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
        const tmp = `${DATA_FILE}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(this.state), "utf8");
        fs.renameSync(tmp, DATA_FILE);
      } catch {
        // Non-fatal in read-only serverless environments
      }
    }, 350);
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

  getOrCreatePlayer(existingId: string | null, detectedCountry: string): PlayerProfile {
    if (existingId && this.state.players[existingId]) {
      this.touchPresence(existingId);
      return this.state.players[existingId];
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
      favoriteSymbol: null,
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
      favoriteSymbol: null,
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
          ? new Date(now + meta.pickWindowMs).toISOString()
          : null,
      clashDeadlineAt: null,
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

    if (duel.player1Id === playerId || duel.player2Id === playerId) {
      return duel;
    }
    if (duel.status !== "waiting_invite" || duel.player2Id !== null) {
      return null;
    }

    duel.player2Id = playerId;
    duel.status = "picking";
    const meta = TIMEFRAME_CONFIG[duel.timeframe];
    duel.pickDeadlineAt = new Date(Date.now() + (meta.pickWindowMs || 12_000)).toISOString();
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

    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: duel.id } satisfies DuelEventPayload);
    return duel;
  }

  createRematch(originalDuelId: string, requesterId: string): DuelRecord | null {
    const orig = this.state.duels[originalDuelId];
    if (!orig) return null;
    if (orig.rematchDuelId && this.state.duels[orig.rematchDuelId]) {
      return this.state.duels[orig.rematchDuelId];
    }
    if (orig.player1Id !== requesterId && orig.player2Id !== requesterId) return null;

    const oppId = orig.player1Id === requesterId ? orig.player2Id : orig.player1Id;
    if (!oppId) return null;

    const rematch = this.buildNewDuel({
      player1Id: requesterId,
      player2Id: oppId,
      timeframe: orig.timeframe,
      marketMode: orig.marketMode,
      status: "picking",
      p2IsBot: orig.p2IsBot,
      p2IsGhost: orig.p2IsGhost,
    });
    orig.rematchDuelId = rematch.id;
    this.scheduleSave();
    this.emitter.emit("event", { type: "duel_updated", duelId: orig.id } satisfies DuelEventPayload);
    return rematch;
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

    const stampMap = this.duelMetaNewStamps.get(duel.id);
    const achMap = this.duelMetaNewAchievements.get(duel.id);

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
      pickDeadlineAt: duel.pickDeadlineAt,
      clashDeadlineAt: duel.clashDeadlineAt,
      startedAt: duel.startedAt,
      endsAt: duel.endsAt,
      settledAt: duel.settledAt,
      serverNow: new Date().toISOString(),
      rematchDuelId: duel.rematchDuelId ?? null,
    };
  }

  async getPlayerAsyncDuels(playerId: string): Promise<DuelView[]> {
    const mine = Object.values(this.state.duels)
      .filter(
        (d) =>
          (d.timeframe === "1h" || d.timeframe === "1d") &&
          (d.player1Id === playerId || d.player2Id === playerId)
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

  getLeaderboard(): {
    topPlayers: LeaderboardEntry[];
    hotStreaks: LeaderboardEntry[];
    recentDuels: RecentDuelItem[];
    onlineCount: number;
  } {
    const humans = Object.values(this.state.players).filter((p) => !p.isBot);

    const topPlayers: LeaderboardEntry[] = [...humans]
      .sort((a, b) => b.points - a.points || b.elo - a.elo)
      .slice(0, 50)
      .map((p, idx) => ({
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
      }));

    const hotStreaks: LeaderboardEntry[] = [...humans]
      .filter((p) => p.currentStreak > 0)
      .sort((a, b) => b.currentStreak - a.currentStreak || b.points - a.points)
      .slice(0, 20)
      .map((p, idx) => ({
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
      }));

    return {
      topPlayers,
      hotStreaks,
      recentDuels: this.state.recentDuels.slice(0, 10),
      onlineCount: this.getOnlineCount(),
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
