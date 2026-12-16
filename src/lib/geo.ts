import { headers } from "next/headers";

interface CachedGeo {
  countryCode: string;
  expiresAt: number;
}

const GEO_CACHE = new Map<string, CachedGeo>();
const GEO_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours per IP

const LANGUAGE_TO_COUNTRY: Record<string, string> = {
  he: "IL",
  iw: "IL",
  ja: "JP",
  ko: "KR",
  tr: "TR",
  pl: "PL",
  nl: "NL",
  sv: "SE",
  no: "NO",
  nb: "NO",
  da: "DK",
  fi: "FI",
  el: "GR",
  cs: "CZ",
  uk: "UA",
  ro: "RO",
  vi: "VN",
  th: "TH",
  id: "ID",
  hi: "IN",
  de: "DE",
  fr: "FR",
  it: "IT",
  es: "ES",
  pt: "BR",
};

export function isValidCountryCode(code: string | null | undefined): code is string {
  if (!code) return false;
  const clean = code.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(clean) && clean !== "XX" && clean !== "T1";
}

export function isPrivateOrLocalIp(ip: string): boolean {
  const clean = ip.trim().toLowerCase().replace(/^::ffff:/, "");
  if (!clean || clean === "::1" || clean === "localhost") return true;
  if (clean.startsWith("127.") || clean.startsWith("10.") || clean.startsWith("192.168.")) {
    return true;
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (clean.startsWith("fc") || clean.startsWith("fd") || clean.startsWith("fe80:")) {
    return true;
  }
  return false;
}

export function extractClientIpFromHeaders(hdrs: { get(name: string): string | null }): string | null {
  const forwarded = hdrs.get("x-forwarded-for");
  if (forwarded) {
    const parts = forwarded.split(",").map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (!isPrivateOrLocalIp(part)) return part;
    }
    if (parts[0]) return parts[0];
  }
  return (
    hdrs.get("cf-connecting-ip") ||
    hdrs.get("fly-client-ip") ||
    hdrs.get("x-real-ip") ||
    null
  );
}

/**
 * Fallback country parser from Accept-Language header (e.g. "he-IL,he;q=0.9,en-US;q=0.8" -> "IL").
 */
export function countryFromAcceptLanguage(acceptLanguage: string | null | undefined): string | null {
  if (!acceptLanguage) return null;
  const tags = acceptLanguage
    .split(",")
    .map((part) => part.split(";")[0].trim())
    .filter(Boolean);

  for (const tag of tags) {
    const subparts = tag.split(/[-_]/);
    if (subparts.length >= 2) {
      const region = subparts[subparts.length - 1].toUpperCase();
      if (isValidCountryCode(region)) return region;
    }
    const lang = subparts[0].toLowerCase();
    if (LANGUAGE_TO_COUNTRY[lang]) return LANGUAGE_TO_COUNTRY[lang];
  }
  return null;
}

async function lookupCountryByIp(ip: string): Promise<string | null> {
  const cleanIp = ip.trim().replace(/^::ffff:/, "");
  if (isPrivateOrLocalIp(cleanIp)) return null;

  const now = Date.now();
  const cached = GEO_CACHE.get(cleanIp);
  if (cached && cached.expiresAt > now) {
    return cached.countryCode;
  }

  // Prune cache opportunistically if very large
  if (GEO_CACHE.size > 20_000) {
    for (const [k, v] of GEO_CACHE.entries()) {
      if (v.expiresAt <= now) GEO_CACHE.delete(k);
    }
  }

  let country: string | null = null;

  // Primary free fast Cloudflare-backed GeoIP API (api.country.is)
  try {
    const res = await fetch(`https://api.country.is/${encodeURIComponent(cleanIp)}`, {
      signal: AbortSignal.timeout(1500),
      cache: "no-store",
    });
    if (res.ok) {
      const data = (await res.json()) as { country?: string };
      if (isValidCountryCode(data.country)) {
        country = data.country.toUpperCase();
      }
    }
  } catch {
    // Fall through to backup provider
  }

  // Secondary free GeoIP fallback (ipwho.is)
  if (!country) {
    try {
      const res = await fetch(`https://ipwho.is/${encodeURIComponent(cleanIp)}?fields=success,country_code`, {
        signal: AbortSignal.timeout(1500),
        cache: "no-store",
      });
      if (res.ok) {
        const data = (await res.json()) as { success?: boolean; country_code?: string };
        if (data.success && isValidCountryCode(data.country_code)) {
          country = data.country_code.toUpperCase();
        }
      }
    } catch {
      // Ignore network failure
    }
  }

  if (country) {
    GEO_CACHE.set(cleanIp, { countryCode: country, expiresAt: now + GEO_TTL_MS });
  }
  return country;
}

/**
 * 3-tier zero-cost country detector:
 * 1. Edge CDN/platform country headers (Cloudflare / Vercel / Fly)
 * 2. Cached GeoIP lookup on the client's public IP (Railway / Docker / self-hosted)
 * 3. Accept-Language region fallback -> "US"
 */
export async function detectCountryFromRequest(): Promise<{
  countryCode: string;
  detectedViaIp: boolean;
}> {
  const hdrs = await headers();

  // Tier 1: Edge headers
  const headerCandidate =
    hdrs.get("cf-ipcountry") ||
    hdrs.get("x-vercel-ip-country") ||
    hdrs.get("fly-client-country") ||
    hdrs.get("x-country-code");
  if (isValidCountryCode(headerCandidate)) {
    return { countryCode: headerCandidate.toUpperCase(), detectedViaIp: true };
  }

  // Tier 2: Public IP GeoIP lookup (cached 24h per IP)
  const ip = extractClientIpFromHeaders(hdrs);
  if (ip) {
    const geoCountry = await lookupCountryByIp(ip);
    if (geoCountry) {
      return { countryCode: geoCountry, detectedViaIp: true };
    }
  }

  // Tier 3: Browser Accept-Language fallback
  const langCountry = countryFromAcceptLanguage(hdrs.get("accept-language"));
  if (langCountry) {
    return { countryCode: langCountry, detectedViaIp: false };
  }

  return { countryCode: "US", detectedViaIp: false };
}
