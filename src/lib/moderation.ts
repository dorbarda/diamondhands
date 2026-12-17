/**
 * Lightweight, zero-dependency server-side chat moderation & spam protection.
 * Blocks links, crypto scam wallets, slurs/severe profanity, and repetitive spam.
 */

export interface ModerationResult {
  allowed: boolean;
  sanitized: string;
  reason?: string;
}

const URL_PATTERN =
  /(?:https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|io|gg|xyz|app|co|me|tv|ru|cn|tk|ly|link|site|shop|bet|casino|finance)\b|t\.me\/|discord\.gg\/)/i;

const WALLET_PATTERN =
  /(?:\b0x[a-fA-F0-9]{16,}\b|\bbc1[a-zA-Z0-9]{20,}\b|\b[13][a-km-zA-HJ-NP-Z1-9]{25,34}\b|\b[1-9A-HJ-NP-Za-km-z]{32,44}\b)/;

// Severe slurs, hate speech, self-harm, and explicit scam phrases (word-boundary matched)
const BLOCKED_TERMS = [
  "nigger",
  "nigga",
  "faggot",
  "kike",
  "chink",
  "spic",
  "retard",
  "kys",
  "kill yourself",
  "rape",
  "hitler",
  "nazi",
  "free crypto",
  "guaranteed profit",
  "whatsapp me",
  "telegram me",
  "dm for signals",
  "airdrop claim",
];

// Mild profanity masked instead of hard-blocked so trash talk stays clean
const MASKED_TERMS = ["fuck", "shit", "bitch", "asshole", "cunt", "dick", "bastard"];

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeForCheck(text: string): string {
  return text
    .toLowerCase()
    .replace(/[@4]/g, "a")
    .replace(/[3]/g, "e")
    .replace(/[1!|]/g, "i")
    .replace(/[0]/g, "o")
    .replace(/[$5]/g, "s")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function moderateChatMessage(raw: string): ModerationResult {
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 180);

  if (!cleaned) {
    return { allowed: false, sanitized: "", reason: "Message cannot be empty." };
  }

  if (URL_PATTERN.test(cleaned)) {
    return {
      allowed: false,
      sanitized: "",
      reason: "Links and external URLs are not allowed in chat.",
    };
  }

  if (WALLET_PATTERN.test(cleaned)) {
    return {
      allowed: false,
      sanitized: "",
      reason: "Wallet addresses are not allowed in chat.",
    };
  }

  // Excessive single-character spam (e.g. "aaaaaaaaaaaa")
  if (/(.)\1{9,}/u.test(cleaned)) {
    return {
      allowed: false,
      sanitized: "",
      reason: "Please avoid repetitive spam.",
    };
  }

  const normalized = normalizeForCheck(cleaned);
  for (const term of BLOCKED_TERMS) {
    const regex = new RegExp(`(?:^|\\s)${escapeRegex(term)}(?:\\s|$)`, "i");
    if (regex.test(normalized)) {
      return {
        allowed: false,
        sanitized: "",
        reason: "Message blocked by safety filter.",
      };
    }
  }

  let sanitized = cleaned;
  for (const word of MASKED_TERMS) {
    const regex = new RegExp(`\\b${escapeRegex(word)}\\w*\\b`, "gi");
    sanitized = sanitized.replace(regex, (m) => m[0] + "*".repeat(Math.max(2, m.length - 1)));
  }

  return { allowed: true, sanitized };
}
