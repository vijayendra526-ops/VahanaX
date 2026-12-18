import type { GoodsType, Place, Vehicle } from "./types";
export const GOODS_TYPES: GoodsType[] = ["paddy","vegetables","fruits","coconut","fertilizer","seeds","cotton","turmeric","other"];
export const VEHICLES: Vehicle[] = [
  { type: "tractor_trolley", capacityKg: 3000, etaMins: 25, dimensionsFt: "10 x 6 x 3" },
  { type: "goods_auto", capacityKg: 500, etaMins: 6, dimensionsFt: "5.5 x 4.5 x 4.5" },
  { type: "mini_truck", capacityKg: 750, etaMins: 8, dimensionsFt: "7 x 4.5 x 4.5" },
  { type: "pickup", capacityKg: 1500, etaMins: 10, dimensionsFt: "8 x 5 x 5" },
  { type: "medium_truck", capacityKg: 4000, etaMins: 18, dimensionsFt: "12 x 6.5 x 6" },
  { type: "large_truck", capacityKg: 9000, etaMins: 30, dimensionsFt: "17 x 7.5 x 7" },
];
/** Demo places in Krishna District for the mock flow. Replaced by Places API later. */
export const DEMO_PLACES: Place[] = [
  { id: "p1", name: "Machilipatnam Market Yard", area: "Machilipatnam", latitude: 16.1875, longitude: 81.1389 },
  { id: "p2", name: "Vijayawada Rythu Bazaar", area: "Vijayawada", latitude: 16.5062, longitude: 80.6480 },
  { id: "p3", name: "Gudivada Agricultural Market", area: "Gudivada", latitude: 16.4337, longitude: 80.9950 },
  { id: "p4", name: "Avanigadda", area: "Krishna District", latitude: 16.0167, longitude: 80.9167 },
  { id: "p5", name: "Kaikaluru", area: "Krishna District", latitude: 16.5500, longitude: 81.2167 },
  { id: "p6", name: "Pamarru", area: "Krishna District", latitude: 16.3167, longitude: 80.9667 },
];
