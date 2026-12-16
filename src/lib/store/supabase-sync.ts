import crypto from "crypto";
import { getSupabaseAdmin } from "@/lib/store/supabase";
import type { DuelRecord, PlayerProfile } from "@/lib/types";

/**
 * Non-blocking write-through persistence to Supabase Postgres when configured.
 * Keeps live matchmaking and ticks at sub-millisecond speed while durably persisting
 * players, settled duels, World Vault country stamps, and achievements.
 */
export function syncPlayerToSupabase(player: PlayerProfile): void {
  const sb = getSupabaseAdmin();
  if (!sb || player.isBot) return;

  const tokenHash = crypto.createHash("sha256").update(player.id).digest("hex");
  void sb
    .from("players")
    .upsert(
      {
        id: player.id,
        guest_token_hash: tokenHash,
        handle: player.handle,
        country_code: player.countryCode,
        points: player.points,
        elo: player.elo,
        wins: player.wins,
        losses: player.losses,
        draws: player.draws,
        current_streak: player.currentStreak,
        best_streak: player.bestStreak,
        favorite_symbol: player.favoriteSymbol,
        is_bot: false,
        last_seen_at: player.lastSeenAt,
      },
      { onConflict: "id" }
    )
    .then(() => {});
}

export function syncSettledDuelToSupabase(
  duel: DuelRecord,
  winnerCountryStamp?: { playerId: string; countryCode: string; winsAgainst: number } | null
): void {
  const sb = getSupabaseAdmin();
  if (!sb) return;

  void sb
    .from("duels")
    .upsert(
      {
        id: duel.id,
        invite_code: duel.inviteCode,
        timeframe: duel.timeframe,
        market_mode: duel.marketMode,
        price_source: duel.priceSource,
        replay_tape_id: duel.replayTapeId,
        replay_seed: duel.replaySeed,
        status: duel.status,
        player1_id: duel.player1Id,
        player2_id: duel.player2Id,
        p1_symbol: duel.p1Symbol,
        p1_direction: duel.p1Direction,
        p1_entry_price: duel.p1EntryPrice,
        p1_exit_price: duel.p1ExitPrice,
        p1_return_pct: duel.p1ReturnPct,
        p1_locked_at: duel.p1LockedAt,
        p2_symbol: duel.p2Symbol,
        p2_direction: duel.p2Direction,
        p2_entry_price: duel.p2EntryPrice,
        p2_exit_price: duel.p2ExitPrice,
        p2_return_pct: duel.p2ReturnPct,
        p2_locked_at: duel.p2LockedAt,
        p2_is_ghost: duel.p2IsGhost,
        p2_is_bot: duel.p2IsBot,
        winner_id: duel.winnerId,
        points_delta: duel.pointsDelta,
        elo_delta: duel.eloDelta,
        started_at: duel.startedAt,
        ends_at: duel.endsAt,
        settled_at: duel.settledAt,
      },
      { onConflict: "id" }
    )
    .then(() => {});

  if (winnerCountryStamp) {
    void sb
      .from("passport_stamps")
      .upsert(
        {
          player_id: winnerCountryStamp.playerId,
          country_code: winnerCountryStamp.countryCode,
          wins_against: winnerCountryStamp.winsAgainst,
        },
        { onConflict: "player_id,country_code" }
      )
      .then(() => {});
  }
}
