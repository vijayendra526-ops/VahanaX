import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateFare, recommendVehicle, tractorHours, DEFAULT_RATE_CONFIG } from "./pricing";
import { DEMO_PLACES, placeDistanceKm } from "./catalog";

test("approved per-km rates", () => {
  assert.equal(estimateFare("goods_auto", 10).total, 160 + 180);
  assert.equal(estimateFare("mini_truck", 10).total, 249 + 240);
  assert.equal(estimateFare("pickup", 10).total, 300 + 280);
  assert.equal(estimateFare("medium_truck", 10).total, 625 + 350);
  assert.equal(estimateFare("large_truck", 10).total, 999 + 500);
});
test("prototype default trip: Kaikalur to Gudivada 23 km, 1 tonne, mini truck", () => {
  assert.equal(placeDistanceKm(DEMO_PLACES[0], DEMO_PLACES[1]), 23);
  assert.equal(estimateFare("mini_truck", 23).total, 801);
  assert.equal(estimateFare("mini_truck", 23, { loadingHelp: true, discount: 100 }).total, 1001);
});
test("tractor is hourly, hours = ceil(km/14)", () => {
  assert.equal(tractorHours(23), 2);
  assert.equal(estimateFare("tractor_trolley", 23).total, 1300);
  assert.equal(estimateFare("tractor_trolley", 40, { hours: 3 }).total, 1950);
});
test("loading help is 300 and launch discount 100", () => {
  assert.equal(DEFAULT_RATE_CONFIG.loadingHelpFee, 300);
  assert.equal(DEFAULT_RATE_CONFIG.launchDiscount, 100);
  assert.equal(DEFAULT_RATE_CONFIG.freeLoadingMins, 30);
});
test("recommendation bands as in prototype", () => {
  assert.equal(recommendVehicle(400, 23), "goods_auto");
  assert.equal(recommendVehicle(1000, 23), "mini_truck");
  assert.equal(recommendVehicle(1200, 23), "pickup");
  assert.equal(recommendVehicle(2000, 10), "tractor_trolley");
  assert.equal(recommendVehicle(2000, 23), "medium_truck");
  assert.equal(recommendVehicle(8000, 23), "large_truck");
});
test("sea food never gets tractor/auto: mini truck or pickup", () => {
  assert.equal(recommendVehicle(300, 10, "seafood"), "mini_truck");
  assert.equal(recommendVehicle(1000, 23, "seafood"), "mini_truck");
  assert.equal(recommendVehicle(1200, 23, "seafood"), "pickup");
  assert.equal(recommendVehicle(2000, 10, "seafood"), "medium_truck");
});
test("commission decision stays open (config, not hardcoded)", () => {
  assert.equal(DEFAULT_RATE_CONFIG.commissionPercent, null);
});
