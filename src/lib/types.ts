export type Timeframe = "30s" | "1m" | "1h" | "1d";

export type MarketMode = "auto" | "stocks" | "crypto" | "replay";

export type PriceSource = "live_crypto" | "live_stocks" | "replay";

export type Direction = "up" | "down";

export type DuelStatus =
  | "waiting_invite"
  | "waiting_async"
  | "picking"
  | "clash"
  | "live"
  | "settled"
  | "cancelled";

export type AssetKind = "stock" | "crypto";

export interface TickerAsset {
  symbol: string;
  name: string;
  kind: AssetKind;
  exchange: "NASDAQ" | "NYSE" | "CRYPTO";
  category:
    | "AI & Chips"
    | "Big Tech"
    | "High Beta"
    | "Finance & Consumer"
    | "Health & Energy"
    | "ETF"
    | "Crypto";
  yahooSymbol: string;
  binanceSymbol?: string;
  coinbasePair?: string;
  refPrice: number;
  dayChangePct: number;
}

export interface PlayerProfile {
  id: string;
  handle: string;
  countryCode: string;
  points: number;
  elo: number;
  wins: number;
  losses: number;
  draws: number;
  currentStreak: number;
  bestStreak: number;
  dailyStreak: number;
  favoriteSymbol: string | null;
  todayPickSymbol: string | null;
  todayPickDirection: Direction | null;
  todayPickDate: string | null; // YYYY-MM-DD UTC
  todayPickEntryPrice: number | null;
  dailyHistory?: Record<string, "win" | "loss" | "pending">; // YYYY-MM-DD -> result
  countryAutoDetected?: boolean;
  countryManual?: boolean;
  isBot: boolean;
  createdAt: string;
  lastSeenAt: string;
}

export interface ChatMessage {
  id: string;
  duelId: string;
  senderId: string;
  senderHandle: string;
  senderCountry: string;
  text: string;
  createdAt: string;
}

export interface DuelPlayerSnapshot {
  id: string;
  handle: string;
  countryCode: string;
  points: number;
  elo: number;
  currentStreak: number;
  isBot: boolean;
  isGhost?: boolean;
}

export interface SeriesSnapshot {
  seriesId: string;
  bestOf: 3;
  round: number;
  myWins: number;
  opponentWins: number;
  seriesWinnerRole: "me" | "opponent" | null;
}

export interface DuelSparkPoint {
  t: number; // 0..1
  p1: number; // returnPct
  p2: number; // returnPct
}

export interface CountryRankImpact {
  countryCode: string;
  rank: number;
  points: number;
  pointsToNext: number | null;
  nextCountryCode: string | null;
}

export interface DuelRecord {
  id: string;
  inviteCode: string | null;
  timeframe: Timeframe;
  marketMode: MarketMode;
  priceSource: PriceSource;
  replayTapeId: string | null;
  replaySeed: number | null;
  status: DuelStatus;
  player1Id: string;
  player2Id: string | null;
  p1Symbol: string | null;
  p1Direction: Direction | null;
  p1EntryPrice: number | null;
  p1ExitPrice: number | null;
  p1ReturnPct: number | null;
  p1LockedAt: string | null;
  p2Symbol: string | null;
  p2Direction: Direction | null;
  p2EntryPrice: number | null;
  p2ExitPrice: number | null;
  p2ReturnPct: number | null;
  p2LockedAt: string | null;
  p2IsGhost: boolean;
  p2IsBot: boolean;
  p2PlannedPickAt: string | null;
  isFadeLeader?: boolean;
  fadeTargetHandle?: string | null;
  sparkline?: DuelSparkPoint[];
  winnerId: string | null;
  pointsDelta: number;
  eloDelta: number;
  pickDeadlineAt: string | null;
  clashDeadlineAt: string | null;
  inviteExpiresAt?: string | null;
  startedAt: string | null;
  endsAt: string | null;
  settledAt: string | null;
  createdAt: string;
  rematchDuelId?: string | null;
  seriesId?: string | null;
  seriesRound?: number;
  seriesP1Wins?: number;
  seriesP2Wins?: number;
}

/**
 * Client-safe view of a duel (masks opponent's blind pick while status === 'picking').
 */
export interface DuelView {
  id: string;
  inviteCode: string | null;
  timeframe: Timeframe;
  marketMode: MarketMode;
  priceSource: PriceSource;
  replayTapeLabel: string | null; // revealed ONLY when settled
  status: DuelStatus;
  role: "p1" | "p2" | "spectator";
  me: DuelPlayerSnapshot | null;
  opponent: DuelPlayerSnapshot | null;
  myPick: {
    symbol: string | null;
    direction: Direction | null;
    locked: boolean;
    entryPrice: number | null;
    exitPrice: number | null;
    returnPct: number | null;
  };
  opponentPick: {
    symbol: string | null; // masked as null until both locked / clash / live / settled
    direction: Direction | null;
    locked: boolean;
    entryPrice: number | null;
    exitPrice: number | null;
    returnPct: number | null;
  };
  winnerRole: "me" | "opponent" | "draw" | null;
  pointsDelta: number;
  eloDelta: number;
  newCountryStamp: string | null;
  newAchievements: string[];
  opponentKind: "human" | "ghost" | "bot" | null; // revealed only once settled
  isFadeLeader?: boolean;
  fadeTargetHandle?: string | null;
  countryImpact?: CountryRankImpact | null;
  sparkline?: DuelSparkPoint[];
  series: SeriesSnapshot | null;
  chatMessages: ChatMessage[];
  pickDeadlineAt: string | null;
  clashDeadlineAt: string | null;
  inviteExpiresAt?: string | null;
  startedAt: string | null;
  endsAt: string | null;
  settledAt: string | null;
  serverNow: string;
  rematchDuelId: string | null;
}

export interface PassportStamp {
  countryCode: string;
  winsAgainst: number;
  firstUnlockedAt: string;
}

export interface AchievementDefinition {
  code: string;
  title: string;
  description: string;
  icon: string;
}

export interface PassportData {
  player: PlayerProfile;
  stamps: PassportStamp[];
  achievements: { code: string; unlockedAt: string }[];
  totalCountries: number;
  continentsUnlocked: number;
  totalDuels: number;
  winRate: number;
}

export interface LeaderboardEntry {
  rank: number;
  id: string;
  handle: string;
  countryCode: string;
  points: number;
  elo: number;
  wins: number;
  losses: number;
  currentStreak: number;
  bestStreak: number;
  todayPickSymbol: string | null;
  todayPickDirection: Direction | null;
  todayReturnPct: number | null;
}

export interface TopPickConsensusItem {
  symbol: string;
  count: number;
  longCount: number;
  shortCount: number;
  avgReturnPct: number;
  pickedByHandles: string[];
}

export interface CountryStanding {
  rank: number;
  countryCode: string;
  countryName: string;
  points: number;
  wins: number;
  players: number;
}

export interface DailyDayCell {
  dateKey: string;
  status: "win" | "loss" | "pending" | "empty";
}

export interface DailyDuelState {
  dateKey: string; // YYYY-MM-DD UTC
  benchmarkSymbol: string;
  benchmarkReturnPct: number;
  totalParticipants: number;
  nextSettleAt: string;
  weekGrid: DailyDayCell[];
  myPick: {
    symbol: string;
    direction: Direction;
    entryPrice: number;
    currentPrice: number;
    returnPct: number;
    beatingBenchmark: boolean;
    spreadBps: number;
  } | null;
  dailyStreak: number;
}

export interface PublicDuelResult {
  id: string;
  timeframe: Timeframe;
  priceSource: PriceSource;
  replayTapeLabel: string | null;
  isFadeLeader?: boolean;
  p1Handle: string;
  p1Country: string;
  p1Symbol: string;
  p1Direction: Direction;
  p1EntryPrice: number | null;
  p1ExitPrice: number | null;
  p1ReturnPct: number;
  p2Handle: string;
  p2Country: string;
  p2Symbol: string;
  p2Direction: Direction;
  p2EntryPrice: number | null;
  p2ExitPrice: number | null;
  p2ReturnPct: number;
  winnerSide: "p1" | "p2" | "draw";
  pointsDelta: number;
  settledAt: string;
  sparkline: DuelSparkPoint[];
}

export interface MarketSnapshotQuote {
  symbol: string;
  price: number;
  changePct: number;
  source: "live" | "ref";
}

export interface RecentDuelItem {
  id: string;
  timeframe: Timeframe;
  priceSource: PriceSource;
  winnerHandle: string;
  winnerCountry: string;
  winnerSymbol: string;
  winnerDirection: Direction;
  winnerReturnPct: number;
  loserHandle: string;
  loserCountry: string;
  loserSymbol: string;
  loserDirection: Direction;
  loserReturnPct: number;
  isDraw: boolean;
  settledAt: string;
}

export interface ReactionEvent {
  id: string;
  duelId: string;
  fromPlayerId: string;
  emoji: string;
  createdAt: string;
}

export type ArenaRoomStatus = "lobby" | "picking" | "live" | "settled";

export type ArenaRoomVisibility = "public" | "private";

export interface ArenaRoomParticipant {
  playerId: string;
  handle: string;
  countryCode: string;
  symbol: string | null;
  direction: Direction | null;
  entryPrice: number | null;
  currentPrice: number | null;
  returnPct: number | null;
  locked: boolean;
  roomPoints: number;
  isHost: boolean;
  isBot?: boolean;
}

export interface RoomChatMessage {
  id: string;
  roomSlug: string;
  senderId: string;
  senderHandle: string;
  senderCountry: string;
  text: string;
  createdAt: string;
}

export interface ArenaRoomView {
  slug: string;
  title: string;
  visibility: ArenaRoomVisibility;
  maxPlayers: number;
  hostId: string;
  hostHandle: string;
  hostCountry: string;
  status: ArenaRoomStatus;
  round: number;
  timeframe: "30s" | "1m";
  priceSource: PriceSource;
  replayTapeLabel: string | null;
  autoStartAt: string | null;
  pickDeadlineAt: string | null;
  startedAt: string | null;
  endsAt: string | null;
  participants: ArenaRoomParticipant[];
  myParticipant: ArenaRoomParticipant | null;
  isHost: boolean;
  chatMessages: RoomChatMessage[];
  serverNow: string;
}

