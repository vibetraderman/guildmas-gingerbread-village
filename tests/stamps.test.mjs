import assert from "node:assert/strict";
import { test } from "node:test";
import { createStampCore, initStamps } from "../stamps.js";

test("first house visit earns its stamp", () => {
  const core = createStampCore();
  const { state, earned } = core.visitHouse("0");
  assert.equal(earned, true);
  assert.equal(state.earnedCount, 1);
  assert.equal(state.stamps[0].earned, true);
});

test("repeat visit is a no-op", () => {
  const core = createStampCore();
  core.visitHouse("2");
  const again = core.visitHouse("2");
  assert.equal(again.earned, false);
  assert.equal(again.state.earnedCount, 1);
});

test("unknown house id earns nothing", () => {
  const core = createStampCore();
  const { state, earned } = core.visitHouse("snowman");
  assert.equal(earned, false);
  assert.equal(state.earnedCount, 0);
});

test("partial stars earn no stamp, complete stars earn Star Hunter once", () => {
  const core = createStampCore();
  assert.equal(core.setStars(7, 8).earned, false);
  assert.equal(core.setStars(8, 8).earned, true);
  assert.equal(core.setStars(8, 8).earned, false);
  assert.equal(core.getState().stamps.find((s) => s.id === "stars").earned, true);
});

test("partial carol earns no stamp, complete carol earns Carol Bells once", () => {
  const core = createStampCore();
  assert.equal(core.setCarol(10, 11).earned, false);
  assert.equal(core.setCarol(11, 11).earned, true);
  assert.equal(core.getState().earnedCount, 1);
});

test("initStamps without DOM returns a safe handle", () => {
  const stamps = initStamps({});
  assert.equal(stamps.visitHouse("1").earned, true);
  stamps.destroy();
});
