import type { GoodsType, Place, SeafoodSubtype, Vehicle } from "./types";
export const SEAFOOD_SUBTYPES: SeafoodSubtype[] = ["fish","prawns","crab","mixed"];
export const GOODS_TYPES: GoodsType[] = ["paddy","maize","banana","coconut","chilli","vegetables","cotton","turmeric","seafood","other"];
/** Vehicles, capacities, ETAs and dimensions exactly as in the approved prototype. */
export const VEHICLES: Vehicle[] = [
  { type: "tractor_trolley", capacityKg: 3000, etaMins: 14, dimensionsFt: "8 x 5" },
  { type: "goods_auto", capacityKg: 500, etaMins: 5, dimensionsFt: "4.5 x 3.5" },
  { type: "mini_truck", capacityKg: 1000, etaMins: 6, dimensionsFt: "7 x 4.5" },
  { type: "pickup", capacityKg: 1500, etaMins: 8, dimensionsFt: "8 x 5" },
  { type: "medium_truck", capacityKg: 5000, etaMins: 12, dimensionsFt: "14 x 6" },
  { type: "large_truck", capacityKg: 16000, etaMins: 18, dimensionsFt: "20 x 7.5" },
];
/** Places exactly as in the prototype picker (names stay English script in Telugu mode). */
export const DEMO_PLACES: Place[] = [
  { id: "kaikalur", name: "Kaikalur", noteEn: "Paddy belt · Near the market yard", noteTe: "వరి ప్రాంతం · మార్కెట్ యార్డ్ దగ్గర", x: 0, y: 0, latitude: 16.55, longitude: 81.093 },
  { id: "gudivada", name: "Gudivada", noteEn: "Agriculture market yard", noteTe: "వ్యవసాయ మార్కెట్ యార్డ్", x: 23, y: 0, latitude: 16.4337, longitude: 80.995 },
  { id: "pedana", name: "Pedana", noteEn: "Handloom & coconut area", noteTe: "చేనేత & కొబ్బరి ప్రాంతం", x: 38, y: -9, latitude: 16.26, longitude: 81.15 },
  { id: "machilipatnam", name: "Machilipatnam", noteEn: "Port road · Cold storage", noteTe: "పోర్ట్ రోడ్ · కోల్డ్ స్టోరేజ్", x: 56, y: -24, latitude: 16.1875, longitude: 81.1389 },
  { id: "bantumilli", name: "Bantumilli", noteEn: "Coconut & paddy villages", noteTe: "కొబ్బరి & వరి గ్రామాలు", x: 44, y: -34, latitude: 16.33, longitude: 81.27 },
  { id: "avanigadda", name: "Avanigadda", noteEn: "Krishna river belt", noteTe: "కృష్ణా నది ప్రాంతం", x: 28, y: -38, latitude: 16.0167, longitude: 80.9167 },
  { id: "pamarru", name: "Pamarru", noteEn: "Turmeric & paddy", noteTe: "పసుపు & వరి", x: 11, y: -15, latitude: 16.3167, longitude: 80.9667 },
  { id: "vijayawada", name: "Vijayawada Outskirts", noteEn: "Godowns on the Gannavaram side", noteTe: "గన్నవరం వైపు గోదాములు", x: -20, y: 15, latitude: 16.5062, longitude: 80.648 },
];
export const placeById = (id: string): Place => DEMO_PLACES.find(p => p.id === id) ?? DEMO_PLACES[0];
/** Prototype distance: rounded euclidean distance of place coordinates, minimum 3 km. */
export function placeDistanceKm(a: Place, b: Place): number {
  return Math.max(3, Math.round(Math.hypot(a.x - b.x, a.y - b.y)));
}
