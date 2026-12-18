export type Language = "en" | "te";
export type ServiceType = "within_district" | "outstation";
export type GoodsType = "paddy"|"vegetables"|"fruits"|"coconut"|"fertilizer"|"seeds"|"cotton"|"turmeric"|"other";
export type VehicleType = "tractor_trolley"|"goods_auto"|"mini_truck"|"pickup"|"medium_truck"|"large_truck";
export type BookingStatus = "requested"|"accepted"|"arriving_pickup"|"loading"|"on_the_way"|"delivered"|"cancelled";
export interface Place { id: string; name: string; area: string; latitude: number; longitude: number; }
export interface Vehicle { type: VehicleType; capacityKg: number; etaMins: number; dimensionsFt: string; }
export interface RateConfig {
  commissionPercent: number | null; // OPEN decision - set in backend rate_config, do not hardcode a final value
  vehicles: Record<VehicleType, { baseFare: number; perKm: number; perHour?: number }>;
  loadingHelpFee: number; freeLoadingMins: number;
}
export interface FareBreakdown { baseFare: number; distanceFare: number; loadingHelpFee: number; discount: number; total: number; distanceKm: number; }
export interface Booking {
  id: string; farmerId: string; driverId?: string; serviceType: ServiceType;
  pickup: Place; drop: Place; goodsType: GoodsType; weightKg: number;
  vehicleType: VehicleType; fare: FareBreakdown; status: BookingStatus;
  paymentMethod: "cash"|"upi"; createdAt: string;
}
export interface DriverProfile { id: string; name: string; phone: string; vehicleType: VehicleType; vehicleNumber: string; rating: number; isOnline: boolean; }
