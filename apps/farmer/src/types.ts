import type { GoodsType, Place, ServiceType, VehicleType } from "@vahanax/shared";
export interface BookingDraft {
  serviceType: ServiceType; pickup: Place; drop: Place | null;
  goodsType: GoodsType; weightKg: number; vehicleType: VehicleType;
  loadingHelp: boolean; paymentMethod: "cash" | "upi";
}
export type FarmerScreen = "splash"|"login"|"otp"|"home"|"route"|"load"|"vehicle"|"review"|"finding"|"tracking"|"bookings"|"wallet"|"payments"|"account";
