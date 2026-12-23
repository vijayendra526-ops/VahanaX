export type Language = "en" | "te";
export type ServiceType = "within_district" | "outstation";
/** Crop / load types exactly as in the approved prototype. */
export type GoodsType = "paddy"|"maize"|"banana"|"coconut"|"chilli"|"vegetables"|"cotton"|"turmeric"|"seafood"|"household"|"shop_goods"|"construction"|"furniture"|"other";
export type SeafoodSubtype = "fish"|"prawns"|"crab"|"mixed";
export type VehicleType = "tractor_trolley"|"goods_auto"|"mini_truck"|"pickup"|"medium_truck"|"large_truck";
export type BookingStatus = "requested"|"accepted"|"arriving_pickup"|"loading"|"on_the_way"|"delivered"|"cancelled"|"expired";
export type WhenType = "now"|"today"|"tomorrow"|"scheduled";
export interface Place {
  id: string; name: string; noteEn: string; noteTe: string;
  /** Hidden map coordinates from the prototype; distance = rounded euclidean, min 3 km. */
  x: number; y: number;
  latitude: number; longitude: number;
}
export interface Vehicle { type: VehicleType; capacityKg: number; etaMins: number; dimensionsFt: string; }
export interface RateConfig {
  commissionPercent: number | null; // OPEN decision - set in backend rate_config, do not hardcode a final value
  vehicles: Record<VehicleType, { baseFare: number; perKm: number; perHour?: number }>;
  loadingHelpFee: number; freeLoadingMins: number; launchDiscount: number;
}
export interface FareBreakdown { baseFare: number; distanceFare: number; loadingHelpFee: number; discount: number; total: number; distanceKm: number; hours?: number; }
export interface Booking {
  id: string; farmerId: string; driverId?: string; serviceType: ServiceType;
  pickup: Place; drop: Place; goodsType: GoodsType; goodsDetail?: SeafoodSubtype; weightKg: number;
  vehicleType: VehicleType; fare: FareBreakdown; status: BookingStatus;
  paymentMethod: "cash"|"upi"; paymentStatus?: "pending"|"paid"|"failed"|"refunded";
  loadingHelp: boolean; when: WhenType; createdAt: string; pickupOtp?: string; scheduledAt?: string;
  /** Open-request deadline; after this drivers no longer see it. */
  expiresAt?: string;
  cancelledBy?: "farmer"|"driver"|"admin"; cancelReason?: string;
}
export interface DriverProfile { id: string; name: string; phone: string; vehicleType: VehicleType; vehicleNumber: string; rating: number; isOnline: boolean; }

/** Driver verification documents (RC, licence, insurance) + review state. */
export type DriverDocumentType = "rc" | "licence" | "insurance";
export type DocumentStatus = "not_uploaded" | "pending" | "approved" | "rejected";
export interface DriverDocumentState {
  /** Overall review status; rides need "approved". */
  status: DocumentStatus;
  /** Why admin rejected (shown to driver); null otherwise. */
  rejectReason?: string | null;
  documents: Record<DriverDocumentType, {
    path: string | null; status: DocumentStatus;
    /** YYYY-MM-DD; past date blocks going online (migration 0012). */
    expiryDate?: string | null;
  }>;
}
/** True when any document expiry date is in the past. */
export function hasExpiredDocument(docs: DriverDocumentState | null | undefined): boolean {
  if (!docs) return false;
  const today = new Date(); today.setHours(0, 0, 0, 0);
  return Object.values(docs.documents).some(d =>
    d.expiryDate ? new Date(d.expiryDate + "T00:00:00").getTime() < today.getTime() : false);
}

/** Live driver GPS position (driver_locations row). */
export interface DriverLocation {
  driverId: string; latitude: number; longitude: number;
  heading?: number | null; updatedAt: string;
}
