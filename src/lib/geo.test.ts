import { describe, expect, it } from "vitest";
import {
  countryFromAcceptLanguage,
  extractClientIpFromHeaders,
  isPrivateOrLocalIp,
  isValidCountryCode,
} from "@/lib/geo";

describe("geo", () => {
  it("validates 2-letter ISO country codes and rejects reserved codes", () => {
    expect(isValidCountryCode("IL")).toBe(true);
    expect(isValidCountryCode("us")).toBe(true);
    expect(isValidCountryCode("XX")).toBe(false);
    expect(isValidCountryCode("T1")).toBe(false);
    expect(isValidCountryCode("")).toBe(false);
  });

  it("identifies private and loopback IPs vs public IPs", () => {
    expect(isPrivateOrLocalIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrLocalIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrLocalIp("192.168.1.44")).toBe(true);
    expect(isPrivateOrLocalIp("172.18.0.2")).toBe(true);
    expect(isPrivateOrLocalIp("::1")).toBe(true);
    expect(isPrivateOrLocalIp("8.8.8.8")).toBe(false);
    expect(isPrivateOrLocalIp("77.125.44.12")).toBe(false);
  });

  it("extracts the first public client IP from x-forwarded-for chain", () => {
    const mockHeaders = new Headers({
      "x-forwarded-for": "10.0.0.2, 77.125.44.12, 192.168.1.1",
    });
    expect(extractClientIpFromHeaders(mockHeaders)).toBe("77.125.44.12");
  });

  it("parses country from Accept-Language header as fallback", () => {
    expect(countryFromAcceptLanguage("he-IL,he;q=0.9,en-US;q=0.8")).toBe("IL");
    expect(countryFromAcceptLanguage("ja,en;q=0.8")).toBe("JP");
    expect(countryFromAcceptLanguage("pt-BR,pt;q=0.9")).toBe("BR");
    expect(countryFromAcceptLanguage("en-GB,en;q=0.9")).toBe("GB");
  });
});
