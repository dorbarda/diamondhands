import crypto from "crypto";
import { cookies, headers } from "next/headers";

export const SESSION_COOKIE_NAME = "diamondhands_session";

function getSecret(): string {
  return process.env.SESSION_SECRET || "diamondhands-dev-secret-change-in-production";
}

export function signPlayerId(playerId: string): string {
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(playerId)
    .digest("base64url");
  return `${playerId}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): string | null {
  if (!token) return null;
  const dotIdx = token.lastIndexOf(".");
  if (dotIdx <= 0) return null;
  const playerId = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expected = crypto
    .createHmac("sha256", getSecret())
    .update(playerId)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  const valid = crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  return valid ? playerId : null;
}

export async function readPlayerIdFromCookies(): Promise<string | null> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(raw);
}

export async function detectCountryFromHeaders(): Promise<string> {
  const hdrs = await headers();
  const candidate =
    hdrs.get("x-vercel-ip-country") ||
    hdrs.get("cf-ipcountry") ||
    hdrs.get("x-country-code") ||
    "";
  const clean = candidate.trim().toUpperCase();
  if (/^[A-Z]{2}$/.test(clean) && clean !== "XX" && clean !== "T1") {
    return clean;
  }
  return "US";
}

export function buildSessionCookie(playerId: string, isHttps = false) {
  return {
    name: SESSION_COOKIE_NAME,
    value: signPlayerId(playerId),
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isHttps || process.env.VERCEL === "1",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  };
}
