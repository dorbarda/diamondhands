import { describe, expect, it } from "vitest";
import { moderateChatMessage } from "@/lib/moderation";

describe("moderateChatMessage", () => {
  it("allows normal trading banter and emojis", () => {
    const res = moderateChatMessage("GL! NVDA to the moon 🚀💎");
    expect(res.allowed).toBe(true);
    expect(res.sanitized).toBe("GL! NVDA to the moon 🚀💎");
  });

  it("blocks external URLs and telegram/discord invites", () => {
    expect(moderateChatMessage("check https://scam.io now").allowed).toBe(false);
    expect(moderateChatMessage("join t.me/freeSignals").allowed).toBe(false);
    expect(moderateChatMessage("visit freebets.com").allowed).toBe(false);
  });

  it("blocks crypto wallet addresses", () => {
    expect(
      moderateChatMessage("send to 0x742d35Cc6634C0532925a3b844Bc454e4438f44e").allowed
    ).toBe(false);
  });

  it("blocks severe hate speech and scam phrases", () => {
    expect(moderateChatMessage("dm for signals bro").allowed).toBe(false);
    expect(moderateChatMessage("you are a retard").allowed).toBe(false);
  });

  it("masks mild profanity while allowing message", () => {
    const res = moderateChatMessage("holy shit nice call!");
    expect(res.allowed).toBe(true);
    expect(res.sanitized).toContain("s***");
    expect(res.sanitized).not.toContain("shit");
  });

  it("blocks excessive character spam", () => {
    expect(moderateChatMessage("aaaaaaaaaaaaaaa").allowed).toBe(false);
  });
});
