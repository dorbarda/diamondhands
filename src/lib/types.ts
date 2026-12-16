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
  category: "AI & Chips" | "Big Tech" | "High Beta" | "ETF" | "Crypto";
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
  winnerId: string | null;
  pointsDelta: number;
  eloDelta: number;
  pickDeadlineAt: string | null;
  clashDeadlineAt: string | null;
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
  series: SeriesSnapshot | null;
  chatMessages: ChatMessage[];
  pickDeadlineAt: string | null;
  clashDeadlineAt: string | null;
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

export interface DailyDuelState {
  dateKey: string; // YYYY-MM-DD UTC
  benchmarkSymbol: string;
  benchmarkReturnPct: number;
  totalParticipants: number;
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
