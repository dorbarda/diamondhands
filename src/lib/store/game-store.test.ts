import { describe, expect, it } from "vitest";
import { getGameStore } from "@/lib/store/game-store";

describe("game-store end-to-end multiplayer flows", () => {
  it("pairs two real human players atomically, masks blind picks, handles clash, and settles with Passport stamps", async () => {
    const store = getGameStore();
    const p1 = store.getOrCreatePlayer(null, "IL");
    const p2 = store.getOrCreatePlayer(null, "JP");

    // 1. Atomic human-vs-human matchmaking
    const q1 = store.joinQueue(p1.id, "30s", "replay");
    expect(q1.matched).toBe(false);
    expect(q1.duelId).toBeNull();

    const q2 = store.joinQueue(p2.id, "30s", "replay");
    expect(q2.matched).toBe(true);
    expect(q2.duelId).toBeTruthy();

    const duelId = q2.duelId!;

    // Waiting player's ticket should now be matched to the exact same duel
    const ticketCheck = store.checkQueueTicket(q1.queueId, p1.id);
    expect(ticketCheck.status).toBe("matched");
    expect(ticketCheck.duelId).toBe(duelId);

    // 2. Blind pick masking: P1 locks NVDA UP; P2 sees locked=true but symbol=null!
    await store.submitPick(duelId, p1.id, "NVDA", "up");
    const p2ViewBeforeLock = await store.getDuelView(duelId, p2.id);
    expect(p2ViewBeforeLock?.status).toBe("picking");
    expect(p2ViewBeforeLock?.opponentPick.locked).toBe(true);
    expect(p2ViewBeforeLock?.opponentPick.symbol).toBeNull();

    // 3. Clash detection: P2 picks the exact same NVDA UP -> status transitions to 'clash'
    await store.submitPick(duelId, p2.id, "NVDA", "up");
    const clashView = await store.getDuelView(duelId, p2.id);
    expect(clashView?.status).toBe("clash");

    // 4. Clash resolution: P2 switches to TSLA DOWN -> transitions immediately to 'live'
    await store.submitPick(duelId, p2.id, "TSLA", "down");
    const liveView = await store.getDuelView(duelId, p1.id);
    expect(liveView?.status).toBe("live");
    expect(liveView?.myPick.symbol).toBe("NVDA");
    expect(liveView?.opponentPick.symbol).toBe("TSLA");
    expect(liveView?.replayTapeLabel).toBeNull(); // Hidden until settled!

    // 5. Fast-forward endsAt to settle authoritatively
    const rawDuel = await store.getDuelRecord(duelId);
    expect(rawDuel).not.toBeNull();
    rawDuel!.startedAt = new Date(Date.now() - 35_000).toISOString();
    rawDuel!.endsAt = new Date(Date.now() - 5_000).toISOString();

    await store.settleDuel(duelId);
    const settledP1 = await store.getDuelView(duelId, p1.id);
    expect(settledP1?.status).toBe("settled");
    expect(settledP1?.replayTapeLabel).toBeTruthy(); // Revealed after Final Bell!
    expect(settledP1?.opponentKind).toBe("human");

    // Verify Passport stamp awarded to whichever human won
    const winnerId = rawDuel!.winnerId;
    if (winnerId) {
      const passport = store.getPassport(winnerId);
      const expectedCountry = winnerId === p1.id ? "JP" : "IL";
      expect(passport?.stamps.some((s) => s.countryCode === expectedCountry)).toBe(true);
      expect(passport?.achievements.some((a) => a.code === "first_win")).toBe(true);
    }
  });

  it("supports 4-second Ghost/Bot fallback, private /d/[code] invites, and 1h async contests", async () => {
    const store = getGameStore();
    const solo = store.getOrCreatePlayer(null, "US");

    // Ghost/Bot fallback
    const q = store.joinQueue(solo.id, "1m", "replay");
    const fb = store.fallbackToGhostOrBot(q.queueId, solo.id);
    expect(fb?.duelId).toBeTruthy();
    const fbView = await store.getDuelView(fb!.duelId, solo.id);
    expect(fbView?.status).toBe("picking");
    expect(fbView?.opponent).not.toBeNull();

    // Private friend invite
    const friend = store.getOrCreatePlayer(null, "GB");
    const invite = store.createPrivateInvite(solo.id, "30s", "replay");
    expect(invite.inviteCode).toHaveLength(6);
    const joined = store.joinPrivateInvite(invite.inviteCode!, friend.id);
    expect(joined?.status).toBe("picking");
    expect(joined?.player2Id).toBe(friend.id);

    // 1h async contest
    const asyncDuel = await store.createAsyncDuel({
      playerId: solo.id,
      timeframe: "1h",
      marketMode: "crypto",
      symbol: "BTC",
      direction: "up",
    });
    expect(asyncDuel.status).toBe("live");
    expect(asyncDuel.pointsDelta).toBe(2);
    const list = await store.getPlayerAsyncDuels(solo.id);
    expect(list.some((d) => d.id === asyncDuel.id)).toBe(true);
  });

  it("supports Daily Duel picks, Top-10 consensus aggregation, and Best-of-3 series escalation", async () => {
    const store = getGameStore();
    const player = store.getOrCreatePlayer(null, "IL");

    // Daily Duel lock-in
    const daily = await store.submitDailyPick(player.id, "NVDA", "up");
    expect(daily?.myPick?.symbol).toBe("NVDA");
    expect(daily?.myPick?.direction).toBe("up");
    expect(daily?.dailyStreak).toBe(1);

    // Global Score Table & Top-10 Consensus
    const board = store.getLeaderboard();
    expect(board.topPlayers.length).toBeGreaterThanOrEqual(10);
    expect(board.top10Consensus.length).toBeGreaterThan(0);
    expect(board.top10Consensus[0].count).toBeGreaterThanOrEqual(2);

    // Best-of-3 escalation from a settled duel
    const q = store.joinQueue(player.id, "30s", "replay");
    const fb = store.fallbackToGhostOrBot(q.queueId, player.id);
    const d1 = await store.submitPick(fb!.duelId, player.id, "NVDA", "up");
    d1!.startedAt = new Date(Date.now() - 35_000).toISOString();
    d1!.endsAt = new Date(Date.now() - 5_000).toISOString();
    await store.settleDuel(d1!.id);

    const r2 = store.createRematch(d1!.id, player.id, true);
    expect(r2?.seriesId).toBeTruthy();
    expect(r2?.seriesRound).toBe(2);
    const view2 = await store.getDuelView(r2!.id, player.id);
    expect(view2?.series?.bestOf).toBe(3);
    expect(view2?.series?.round).toBe(2);

    // Ephemeral rival chat: participant can send, outsider is blocked, only handle + country flag exposed
    const sent = store.addChatMessage(r2!.id, player.id, "  good luck! 💎  ");
    expect(sent?.text).toBe("good luck! 💎");
    expect(sent?.senderCountry).toBe("IL");
    expect(sent?.senderHandle).toBe(player.handle);

    const outsider = store.getOrCreatePlayer(null, "FR");
    expect(store.addChatMessage(r2!.id, outsider.id, "intruder")).toBeNull();

    const updatedView = await store.getDuelView(r2!.id, player.id);
    expect(updatedView?.chatMessages.some((m) => m.id === sent?.id)).toBe(true);
  });

  it("supports Country World Cup, Fade #1, sparkline public results, moderated chat, Daily 7-day grid, and Live Arena Rooms", async () => {
    const store = getGameStore();
    const host = store.getOrCreatePlayer(null, "IL");
    const guest = store.getOrCreatePlayer(null, "DE");

    // 1. Country World Cup standings in leaderboard
    const board = store.getLeaderboard();
    expect(board.countryStandings.length).toBeGreaterThanOrEqual(5);
    expect(board.countryStandings[0].rank).toBe(1);

    // 2. Daily Duel 7-day Wordle grid & settlement timestamp
    const daily = await store.submitDailyPick(host.id, "AAPL", "up");
    expect(daily?.weekGrid).toHaveLength(7);
    expect(daily?.weekGrid[6].status).toBe("pending");
    expect(daily?.nextSettleAt).toBeTruthy();

    // 3. Fade #1 challenge + moderated chat + public sparkline result
    const fadeDuel = store.createFadeLeaderDuel(host.id);
    expect(fadeDuel.isFadeLeader).toBe(true);
    expect(fadeDuel.p2Symbol).toBeTruthy();

    const blockedLink = store.sendModeratedChatMessage(
      fadeDuel.id,
      host.id,
      "join https://scam.io now"
    );
    expect(blockedLink.ok).toBe(false);

    await store.submitPick(fadeDuel.id, host.id, "TSLA", "down");
    const rec = await store.getDuelRecord(fadeDuel.id);
    rec!.startedAt = new Date(Date.now() - 35_000).toISOString();
    rec!.endsAt = new Date(Date.now() - 5_000).toISOString();
    await store.settleDuel(fadeDuel.id);

    const pub = store.getPublicDuelResult(fadeDuel.id);
    expect(pub).not.toBeNull();
    expect(pub!.sparkline.length).toBeGreaterThanOrEqual(4);

    // 4. Multi-player Creator Arena Room
    const room = store.createRoom(host.id, "FinTwit Showdown", "30s");
    expect(room).not.toBeNull();
    store.joinRoom(room!.slug, guest.id);

    const started = await store.startRoomRound(room!.slug, host.id, "30s");
    expect(started?.status).toBe("picking");
    expect(started?.round).toBe(1);

    await store.submitRoomPick(room!.slug, host.id, "NVDA", "up");
    // Blind pick masking for guest before guest locks
    const guestPickingView = await store.getRoomView(room!.slug, guest.id);
    const hostEntrySeenByGuest = guestPickingView?.participants.find(
      (p) => p.playerId === host.id
    );
    expect(hostEntrySeenByGuest?.locked).toBe(true);
    expect(hostEntrySeenByGuest?.symbol).toBeNull();

    // Once all participants lock, room transitions immediately to live!
    const liveRoom = await store.submitRoomPick(room!.slug, guest.id, "TSLA", "down");
    expect(liveRoom?.status).toBe("live");
    expect(liveRoom?.participants.length).toBe(2);

    const chatOk = store.addRoomChat(room!.slug, host.id, "LFG team! 🚀");
    expect(chatOk.ok).toBe(true);
    const chatBlocked = store.addRoomChat(room!.slug, guest.id, "free crypto at t.me/abc");
    expect(chatBlocked.ok).toBe(false);

    // 5. Public 5-Player Party matchmaking & auto-fill to 5 seats
    const pA = store.getOrCreatePlayer(null, "US");
    const pB = store.getOrCreatePlayer(null, "GB");
    const pub1 = await store.joinOrCreatePublicParty(pA.id, "30s");
    expect(pub1?.visibility).toBe("public");
    expect(pub1?.maxPlayers).toBe(5);
    const pub2 = await store.joinOrCreatePublicParty(pB.id, "30s");
    expect(pub2?.slug).toBe(pub1?.slug);
    expect(pub2?.participants.length).toBe(2);

    // Starting public party fills remaining 3 seats to 5 players total
    const pubStarted = await store.startRoomRound(pub1!.slug, pA.id, "30s", true);
    expect(pubStarted?.participants.length).toBe(5);
    expect(pubStarted?.status).toBe("picking");
    expect(pubStarted?.participants.filter((p) => p.isBot).length).toBe(3);
  });

  it("sets 15m invite expiry, supports cancelling private invites, gives first-time players a 20s pick window, and hides 0W-0L empty guests from leaderboard", async () => {
    const store = getGameStore();
    const freshGuest = store.getOrCreatePlayer(null, "IL");

    // Fresh 0W-0L guest with 0 pts and no daily pick should NOT clutter Global Leaderboard
    const board = store.getLeaderboard();
    expect(board.topPlayers.some((p) => p.id === freshGuest.id)).toBe(false);

    // Private invite sets 15-minute expiry and can be cancelled by host
    const invite = store.createPrivateInvite(freshGuest.id, "30s", "replay");
    expect(invite.inviteExpiresAt).toBeTruthy();
    const cancelled = store.cancelPrivateInvite(invite.id, freshGuest.id);
    expect(cancelled?.status).toBe("cancelled");
    const joiner = store.getOrCreatePlayer(null, "US");
    expect(store.joinPrivateInvite(invite.inviteCode!, joiner.id)).toBeNull();

    // First-time player receives a calmer 20s pick window on their very first duel
    const q = store.joinQueue(freshGuest.id, "30s", "replay");
    const fb = store.fallbackToGhostOrBot(q.queueId, freshGuest.id);
    const duelView = await store.getDuelView(fb!.duelId, freshGuest.id);
    const pickMsRemaining =
      new Date(duelView!.pickDeadlineAt!).getTime() - Date.now();
    expect(pickMsRemaining).toBeGreaterThan(15_000);
  });
});
