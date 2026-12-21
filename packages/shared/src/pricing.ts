import type { FareBreakdown, GoodsType, Place, RateConfig, VehicleType } from "./types";

/** Approved starter rates (2026-12-18). Commission is intentionally null: still open. */
export const DEFAULT_RATE_CONFIG: RateConfig = {
  commissionPercent: null,
  loadingHelpFee: 300,
  freeLoadingMins: 30,
  launchDiscount: 100,
  vehicles: {
    tractor_trolley: { baseFare: 0, perKm: 0, perHour: 650 },
    goods_auto: { baseFare: 160, perKm: 18 },
    mini_truck: { baseFare: 249, perKm: 24 },
    pickup: { baseFare: 300, perKm: 28 },
    medium_truck: { baseFare: 625, perKm: 35 },
    large_truck: { baseFare: 999, perKm: 50 },
  },
};

export function haversineKm(a: Place, b: Place): number {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude), dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat/2)**2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng/2)**2;
  return Math.round(R * 2 * Math.asin(Math.sqrt(h)) * 10) / 10;
}

/** Tractor hours in the prototype: max(1, ceil(distance / 14)). */
export function tractorHours(distanceKm: number): number {
  return Math.max(1, Math.ceil(distanceKm / 14));
}

export function estimateFare(vehicleType: VehicleType, distanceKm: number, opts: { loadingHelp?: boolean; discount?: number; hours?: number; config?: RateConfig } = {}): FareBreakdown {
  const config = opts.config ?? DEFAULT_RATE_CONFIG;
  const rate = config.vehicles[vehicleType];
  const hours = rate.perHour ? (opts.hours ?? tractorHours(distanceKm)) : undefined;
  const baseFare = rate.perHour ? rate.perHour * Math.max(1, hours ?? 1) : rate.baseFare;
  const distanceFare = rate.perHour ? 0 : Math.round(rate.perKm * Math.max(0, distanceKm));
  const loadingHelpFee = opts.loadingHelp ? config.loadingHelpFee : 0;
  const discount = opts.discount ?? 0;
  return { baseFare, distanceFare, loadingHelpFee, discount, distanceKm, hours, total: Math.max(0, baseFare + distanceFare + loadingHelpFee - discount) };
}

/** Recommendation logic exactly as in the prototype. Sea food is perishable
 * (fish/prawns in ice boxes): never a slow open tractor trolley, minimum a
 * mini truck so it reaches the market/cold storage fast. */
export function recommendVehicle(weightKg: number, distanceKm = 23, goodsType?: GoodsType): VehicleType {
  if (goodsType === "seafood") {
    if (weightKg <= 1000) return "mini_truck";
    if (weightKg <= 1500) return "pickup";
    if (weightKg <= 5000) return "medium_truck";
    return "large_truck";
  }
  if (weightKg <= 500) return "goods_auto";
  if (weightKg <= 1000) return "mini_truck";
  if (weightKg <= 1500) return "pickup";
  if (weightKg <= 3000 && distanceKm <= 16) return "tractor_trolley";
  if (weightKg <= 5000) return "medium_truck";
  return "large_truck";
}

export function formatRupees(amount: number): string {
  return "₹" + amount.toLocaleString("en-IN");
}
