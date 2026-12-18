import type { FareBreakdown, Place, RateConfig, VehicleType } from "./types";
import { VEHICLES } from "./catalog";

/** Approved starter rates (2026-12-18). Commission is intentionally null: still open. */
export const DEFAULT_RATE_CONFIG: RateConfig = {
  commissionPercent: null,
  loadingHelpFee: 200,
  freeLoadingMins: 90,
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

export function estimateFare(vehicleType: VehicleType, distanceKm: number, opts: { loadingHelp?: boolean; discount?: number; hours?: number; config?: RateConfig } = {}): FareBreakdown {
  const config = opts.config ?? DEFAULT_RATE_CONFIG;
  const rate = config.vehicles[vehicleType];
  const baseFare = rate.perHour ? rate.perHour * Math.max(1, opts.hours ?? 1) : rate.baseFare;
  const distanceFare = rate.perHour ? 0 : Math.round(rate.perKm * Math.max(0, distanceKm));
  const loadingHelpFee = opts.loadingHelp ? config.loadingHelpFee : 0;
  const discount = opts.discount ?? 0;
  return { baseFare, distanceFare, loadingHelpFee, discount, distanceKm, total: Math.max(0, baseFare + distanceFare + loadingHelpFee - discount) };
}

/** Smallest vehicle that fits the load; tractor only when explicitly chosen or very heavy field work. */
export function recommendVehicle(weightKg: number): VehicleType {
  const road = VEHICLES.filter(v => v.type !== "tractor_trolley").sort((a,b) => a.capacityKg - b.capacityKg);
  return (road.find(v => weightKg <= v.capacityKg) ?? road[road.length-1]).type;
}

export function formatRupees(amount: number): string {
  return "₹" + amount.toLocaleString("en-IN");
}
