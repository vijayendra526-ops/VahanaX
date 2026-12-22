import type { GoodsType, Place, SeafoodSubtype, ServiceType, VehicleType, WhenType } from "@vahanax/shared";
export interface BookingDraft {
  serviceType: ServiceType; pickup: Place; drop: Place; stop: Place | null;
  goodsType: GoodsType; goodsDetail?: SeafoodSubtype; weightKg: number; vehicleType: VehicleType;
  loadingHelp: boolean; paymentMethod: "cash" | "upi"; when: WhenType; scheduledAt?: string;
}
export type FarmerScreen = "splash"|"login"|"otp"|"profileSetup"|"editProfile"|"home"|"route"|"load"|"vehicle"|"review"|"finding"|"assigned"|"tracking"|"complete"|"bookings"|"wallet"|"payments"|"account";
