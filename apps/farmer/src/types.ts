import type { GoodsType, Place, ServiceType, VehicleType, WhenType } from "@vahanax/shared";
export interface BookingDraft {
  serviceType: ServiceType; pickup: Place; drop: Place; stop: Place | null;
  goodsType: GoodsType; weightKg: number; vehicleType: VehicleType;
  loadingHelp: boolean; paymentMethod: "cash" | "upi"; when: WhenType;
}
export type FarmerScreen = "splash"|"login"|"otp"|"home"|"route"|"load"|"vehicle"|"review"|"finding"|"assigned"|"tracking"|"complete"|"bookings"|"wallet"|"payments"|"account";
