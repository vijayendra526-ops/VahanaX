/**
 * Daily mandi (market yard) prices from Agmarknet via data.gov.in.
 * Resource: "Current Daily Price of Various Commodities from Various Markets
 * (Mandi)" — https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070
 * Requires a free data.gov.in API key (register at data.gov.in -> My Account
 * -> Generate API key). Without a key the API returns
 * "Authorization field missing"; there is no working public/demo key, so we
 * never hardcode one. The farmer app passes EXPO_PUBLIC_DATA_GOV_API_KEY.
 */
export const MANDI_RESOURCE_ID = "9ef84268-d588-465a-a308-a864a43d0070";

export interface MandiRate {
  commodity: string;
  market: string;
  district: string;
  modalPrice: number; // Rs per quintal
  minPrice?: number;
  maxPrice?: number;
  arrivalDate: string;
}

/** Agmarknet commodity names we care about -> our goods keys. */
export const MANDI_COMMODITIES: { goods: string; agmarknet: string[] }[] = [
  { goods: "paddy", agmarknet: ["Paddy(Dhan)(Common)", "Paddy(Dhan)(Basmati)", "Paddy"] },
  { goods: "maize", agmarknet: ["Maize"] },
  { goods: "banana", agmarknet: ["Banana", "Banana - Green"] },
  { goods: "coconut", agmarknet: ["Coconut"] },
  { goods: "chilli", agmarknet: ["Dry Chillies", "Chillies", "Green Chilli"] },
  { goods: "vegetables", agmarknet: ["Onion", "Tomato", "Potato", "Brinjal"] },
  { goods: "cotton", agmarknet: ["Cotton"] },
  { goods: "turmeric", agmarknet: ["Turmeric"] },
  { goods: "seafood", agmarknet: ["Fish", "Prawn", "Prawns", "Shrimp"] },
];

const WANTED = new Map<string, string>();
for (const c of MANDI_COMMODITIES) for (const a of c.agmarknet) WANTED.set(a.toLowerCase(), c.goods);

export type MandiResult =
  | { status: "ok"; rates: MandiRate[] }
  | { status: "no-key" }
  | { status: "empty"; count?: number }
  | { status: "error" };

/**
 * Fetch latest Krishna District mandi rates. Returns honest status when the
 * key is missing, the API fails, or no market reported — callers must show
 * an empty state, never invented prices, in real mode.
 */
export async function fetchKrishnaMandiRates(apiKey?: string): Promise<MandiResult> {
  if (!apiKey) return { status: "no-key" };
  const load = async (filter: Record<string, string>) => {
    const params = new URLSearchParams({ "api-key": apiKey, format: "json", limit: "1000", ...filter });
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 12000);
    const res = await fetch(`https://api.data.gov.in/resource/${MANDI_RESOURCE_ID}?${params}`, { signal: ctrl.signal });
    clearTimeout(t);
    if (!res.ok) throw new Error("http");
    const json: any = await res.json();
    return Array.isArray(json?.records) ? json.records : [];
  };
  try {
    // Krishna District only: no state-wide fallback, so the "Krishna
    // District" label is never shown over another district's prices.
    const records: any[] = await load({ "filters[district]": "Krishna" });
    const rates: MandiRate[] = [];
    for (const r of records) {
      const goods = WANTED.get(String(r.commodity ?? "").toLowerCase()) || String(r.commodity ?? "").trim();
      const modal = Number(r.modal_price);
      if (!goods || !Number.isFinite(modal) || modal <= 0) continue;
      rates.push({
        commodity: goods,
        market: String(r.market ?? ""),
        district: String(r.district ?? "Krishna"),
        modalPrice: Math.round(modal),
        minPrice: Number(r.min_price) || undefined,
        maxPrice: Number(r.max_price) || undefined,
        arrivalDate: String(r.arrival_date ?? ""),
      });
    }
    // One row per commodity: keep the most recent arrival date.
    const byGoods = new Map<string, MandiRate>();
    for (const rate of rates) {
      const prev = byGoods.get(rate.commodity);
      if (!prev || arrivalTime(rate.arrivalDate) > arrivalTime(prev.arrivalDate)) byGoods.set(rate.commodity, rate);
    }
    const known = MANDI_COMMODITIES.map(c => byGoods.get(c.goods)).filter(Boolean) as MandiRate[];
    const rest = [...byGoods.values()].filter(r => !known.includes(r)).slice(0, 8);
    const out = [...known, ...rest];
    return out.length ? { status: "ok", rates: out } : { status: "empty", count: records.length };
  } catch {
    return { status: "error" };
  }
}

/**
 * Agmarknet arrival dates arrive as DD/MM/YYYY (sometimes DD-MM-YYYY or
 * ISO). Parse explicitly — string comparison puts "02/01/2027" before
 * "28/12/2026" and Date.parse reads DD/MM as MM/DD.
 */
export function parseArrivalDate(value: string): Date | null {
  const s = String(value ?? "").trim();
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return null;
}
const arrivalTime = (value: string): number => parseArrivalDate(value)?.getTime() ?? 0;

/** Clearly-labelled sample rates for mock/demo mode only. */
export const SAMPLE_MANDI_RATES: MandiRate[] = [
  { commodity: "paddy", market: "Gudivada", district: "Krishna", modalPrice: 2203, arrivalDate: "sample" },
  { commodity: "maize", market: "Gudivada", district: "Krishna", modalPrice: 2090, arrivalDate: "sample" },
  { commodity: "banana", market: "Machilipatnam", district: "Krishna", modalPrice: 1450, arrivalDate: "sample" },
  { commodity: "coconut", market: "Kaikalur", district: "Krishna", modalPrice: 3100, arrivalDate: "sample" },
  { commodity: "chilli", market: "Gudivada", district: "Krishna", modalPrice: 8500, arrivalDate: "sample" },
  { commodity: "cotton", market: "Machilipatnam", district: "Krishna", modalPrice: 7200, arrivalDate: "sample" },
  { commodity: "turmeric", market: "Gudivada", district: "Krishna", modalPrice: 6800, arrivalDate: "sample" },
  { commodity: "seafood", market: "Machilipatnam", district: "Krishna", modalPrice: 25000, arrivalDate: "sample" },
];
