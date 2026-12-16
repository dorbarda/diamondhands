export interface CountryInfo {
  code: string;
  name: string;
  flag: string;
  continent: "Americas" | "Europe" | "Asia" | "Middle East" | "Africa" | "Oceania";
}

export const COUNTRIES: CountryInfo[] = [
  { code: "US", name: "United States", flag: "🇺🇸", continent: "Americas" },
  { code: "IL", name: "Israel", flag: "🇮🇱", continent: "Middle East" },
  { code: "GB", name: "United Kingdom", flag: "🇬🇧", continent: "Europe" },
  { code: "CA", name: "Canada", flag: "🇨🇦", continent: "Americas" },
  { code: "DE", name: "Germany", flag: "🇩🇪", continent: "Europe" },
  { code: "FR", name: "France", flag: "🇫🇷", continent: "Europe" },
  { code: "JP", name: "Japan", flag: "🇯🇵", continent: "Asia" },
  { code: "KR", name: "South Korea", flag: "🇰🇷", continent: "Asia" },
  { code: "SG", name: "Singapore", flag: "🇸🇬", continent: "Asia" },
  { code: "AU", name: "Australia", flag: "🇦🇺", continent: "Oceania" },
  { code: "BR", name: "Brazil", flag: "🇧🇷", continent: "Americas" },
  { code: "IN", name: "India", flag: "🇮🇳", continent: "Asia" },
  { code: "NL", name: "Netherlands", flag: "🇳🇱", continent: "Europe" },
  { code: "SE", name: "Sweden", flag: "🇸🇪", continent: "Europe" },
  { code: "CH", name: "Switzerland", flag: "🇨🇭", continent: "Europe" },
  { code: "ES", name: "Spain", flag: "🇪🇸", continent: "Europe" },
  { code: "IT", name: "Italy", flag: "🇮🇹", continent: "Europe" },
  { code: "PL", name: "Poland", flag: "🇵🇱", continent: "Europe" },
  { code: "MX", name: "Mexico", flag: "🇲🇽", continent: "Americas" },
  { code: "AR", name: "Argentina", flag: "🇦🇷", continent: "Americas" },
  { code: "AE", name: "UAE", flag: "🇦🇪", continent: "Middle East" },
  { code: "TR", name: "Turkey", flag: "🇹🇷", continent: "Middle East" },
  { code: "ZA", name: "South Africa", flag: "🇿🇦", continent: "Africa" },
  { code: "NG", name: "Nigeria", flag: "🇳🇬", continent: "Africa" },
  { code: "NZ", name: "New Zealand", flag: "🇳🇿", continent: "Oceania" },
  { code: "PH", name: "Philippines", flag: "🇵🇭", continent: "Asia" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩", continent: "Asia" },
  { code: "TH", name: "Thailand", flag: "🇹🇭", continent: "Asia" },
  { code: "VN", name: "Vietnam", flag: "🇻🇳", continent: "Asia" },
  { code: "TW", name: "Taiwan", flag: "🇹🇼", continent: "Asia" },
  { code: "HK", name: "Hong Kong", flag: "🇭🇰", continent: "Asia" },
  { code: "PT", name: "Portugal", flag: "🇵🇹", continent: "Europe" },
  { code: "IE", name: "Ireland", flag: "🇮🇪", continent: "Europe" },
  { code: "NO", name: "Norway", flag: "🇳🇴", continent: "Europe" },
  { code: "DK", name: "Denmark", flag: "🇩🇰", continent: "Europe" },
  { code: "FI", name: "Finland", flag: "🇫🇮", continent: "Europe" },
  { code: "BE", name: "Belgium", flag: "🇧🇪", continent: "Europe" },
  { code: "AT", name: "Austria", flag: "🇦🇹", continent: "Europe" },
  { code: "CZ", name: "Czechia", flag: "🇨🇿", continent: "Europe" },
  { code: "GR", name: "Greece", flag: "🇬🇷", continent: "Europe" },
  { code: "CL", name: "Chile", flag: "🇨🇱", continent: "Americas" },
  { code: "CO", name: "Colombia", flag: "🇨🇴", continent: "Americas" },
  { code: "PE", name: "Peru", flag: "🇵🇪", continent: "Americas" },
  { code: "EG", name: "Egypt", flag: "🇪🇬", continent: "Africa" },
  { code: "KE", name: "Kenya", flag: "🇰🇪", continent: "Africa" },
  { code: "MA", name: "Morocco", flag: "🇲🇦", continent: "Africa" },
  { code: "MY", name: "Malaysia", flag: "🇲🇾", continent: "Asia" },
  { code: "SA", name: "Saudi Arabia", flag: "🇸🇦", continent: "Middle East" },
  { code: "UA", name: "Ukraine", flag: "🇺🇦", continent: "Europe" },
  { code: "RO", name: "Romania", flag: "🇷🇴", continent: "Europe" },
];

const COUNTRY_MAP = new Map(COUNTRIES.map((c) => [c.code.toUpperCase(), c]));

/**
 * Converts any ISO 3166-1 alpha-2 code into its flag emoji.
 */
export function countryCodeToFlag(code: string | null | undefined): string {
  const clean = (code || "US").trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(clean)) return "🌐";
  const found = COUNTRY_MAP.get(clean);
  if (found) return found.flag;
  return String.fromCodePoint(
    ...clean.split("").map((char) => 0x1f1e6 + char.charCodeAt(0) - 65)
  );
}

export function getCountryInfo(code: string | null | undefined): CountryInfo {
  const clean = (code || "US").trim().toUpperCase();
  const found = COUNTRY_MAP.get(clean);
  if (found) return found;
  return {
    code: /^[A-Z]{2}$/.test(clean) ? clean : "US",
    name: clean || "Global",
    flag: countryCodeToFlag(clean),
    continent: "Americas",
  };
}

export const TOTAL_PASSPORT_COUNTRIES = 195;
