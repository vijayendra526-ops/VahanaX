import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateFare, recommendVehicle, haversineKm, DEFAULT_RATE_CONFIG } from "./pricing";
import { DEMO_PLACES } from "./catalog";

test("approved per-km rates", () => {
  assert.equal(estimateFare("goods_auto", 10).total, 160 + 180);
  assert.equal(estimateFare("mini_truck", 10).total, 249 + 240);
  assert.equal(estimateFare("pickup", 10).total, 300 + 280);
  assert.equal(estimateFare("medium_truck", 10).total, 625 + 350);
  assert.equal(estimateFare("large_truck", 10).total, 999 + 500);
});
test("tractor is hourly, not per-km", () => {
  assert.equal(estimateFare("tractor_trolley", 40, { hours: 3 }).total, 1950);
});
test("loading help and discount", () => {
  assert.equal(estimateFare("mini_truck", 10, { loadingHelp: true, discount: 100 }).total, 249 + 240 + 200 - 100);
});
test("recommendation by weight", () => {
  assert.equal(recommendVehicle(400), "goods_auto");
  assert.equal(recommendVehicle(700), "mini_truck");
  assert.equal(recommendVehicle(1200), "pickup");
  assert.equal(recommendVehicle(2000), "medium_truck");
  assert.equal(recommendVehicle(8000), "large_truck");
});
test("commission decision stays open (config, not hardcoded)", () => {
  assert.equal(DEFAULT_RATE_CONFIG.commissionPercent, null);
});
test("distance between demo places is sane", () => {
  const km = haversineKm(DEMO_PLACES[0], DEMO_PLACES[1]);
  assert.ok(km > 50 && km < 80, `got ${km}`);
});
