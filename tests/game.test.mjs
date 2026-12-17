import { test } from "node:test";
import assert from "node:assert/strict";
import { createGameCore } from "../game.js";

// mulberry32: small deterministic PRNG for seeded tests.
function seededRng(seed = 42) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get: (k) => (map.has(k) ? map.get(k) : null),
    set: (k, v) => map.set(k, String(v)),
    map,
  };
}

function makeCore(opts = {}) {
  return createGameCore({
    rng: seededRng(42),
    durationMs: 60000,
    candyLifeMs: 3500,
    storage: memoryStorage(),
    ...opts,
  });
}

/* ---------- positive ---------- */

test("positive: collect live candy increments score by delta 1", () => {
  const core = makeCore();
  core.start(1000);
  const candy = core.spawnCandy(1000);
  assert.ok(candy, "spawnCandy returns a candy");
  assert.equal(typeof candy.id, "number");
  assert.equal(candy.spawnedAt, 1000);
  assert.equal(candy.expiresAt, 1000 + 3500);
  assert.ok(Number.isFinite(candy.x) && Number.isFinite(candy.z));

  const delta = core.collect(candy.id, 1500);
  assert.equal(delta, 1);
  assert.equal(core.score, 1);
  // Collected candy is gone: a second collect of the same id scores 0.
  assert.equal(core.collect(candy.id, 1600), 0);
  assert.equal(core.score, 1);
});

test("positive: tick spawns candies while running", () => {
  const core = makeCore();
  core.start(0);
  const res = core.tick(0);
  assert.equal(res.state, "running");
  assert.equal(res.spawned.length, 1);
  assert.equal(res.candies.length, 1);
  assert.equal(core.collect(res.spawned[0].id, 100), 1);
});

test("positive: first visit advances quest to 1/6", () => {
  const core = makeCore();
  const quest = core.markVisited("bakery");
  assert.deepEqual(quest.visited, ["bakery"]);
  assert.equal(quest.total, 6);
  assert.equal(quest.visited.length, 1);
  assert.equal(quest.complete, false);
});

/* ---------- negative ---------- */

test("negative: expired candy scores 0", () => {
  const core = makeCore();
  core.start(0);
  const candy = core.spawnCandy(0);
  // At/after expiresAt the candy is no longer live.
  assert.equal(core.collect(candy.id, candy.expiresAt), 0);
  assert.equal(core.score, 0);
  assert.equal(core.getCandies().length, 0);
});

test("negative: repeat visit does not change quest progress", () => {
  const core = makeCore();
  core.markVisited("bakery");
  const again = core.markVisited("bakery");
  assert.deepEqual(again.visited, ["bakery"]);
  assert.equal(again.visited.length, 1);
  assert.equal(again.complete, false);
});

test("negative: collect after finish scores 0", () => {
  const core = makeCore({ durationMs: 5000 });
  core.start(0);
  const candy = core.spawnCandy(0);
  const res = core.tick(5000); // ends the game
  assert.equal(res.state, "finished");
  assert.equal(core.state, "finished");
  assert.equal(core.collect(candy.id, 5001), 0);
  assert.equal(core.score, 0);
  assert.equal(core.spawnCandy(5001), null);
});

/* ---------- quest completion + persistence ---------- */

test("quest completes after six distinct visits", () => {
  const core = makeCore();
  for (const id of ["bakery", "workshop", "cottage", "post", "hall", "inn"]) {
    core.markVisited(id);
  }
  const quest = core.markVisited("inn"); // repeat: no-op
  assert.equal(quest.visited.length, 6);
  assert.equal(quest.total, 6);
  assert.equal(quest.complete, true);
});

test("best score persists through injected storage adapter", () => {
  const storage = memoryStorage({ "gingerbread-village:candy-best": "3" });
  const core = makeCore({ storage });
  assert.equal(core.best, 3);
  core.start(0);
  const a = core.spawnCandy(0);
  const b = core.spawnCandy(100);
  core.collect(a.id, 200);
  core.collect(b.id, 300);
  assert.equal(core.score, 2);
  assert.equal(core.best, 3, "best unchanged until score beats it");
  const c = core.spawnCandy(400);
  const d = core.spawnCandy(500);
  core.collect(c.id, 600);
  assert.equal(core.best, 3);
  core.collect(d.id, 700);
  assert.equal(core.score, 4);
  assert.equal(core.best, 4);
  assert.equal(storage.map.get("gingerbread-village:candy-best"), "4");
});

test("expire(id) removes without scoring; unknown id collect is 0", () => {
  const core = makeCore();
  core.start(0);
  const candy = core.spawnCandy(0);
  assert.equal(core.expire(candy.id), true);
  assert.equal(core.expire(candy.id), false);
  assert.equal(core.collect(candy.id, 100), 0);
  assert.equal(core.collect(99999, 100), 0);
  assert.equal(core.score, 0);
});

test("seeded rng makes spawn positions deterministic", () => {
  const a = makeCore();
  const b = makeCore();
  a.start(0);
  b.start(0);
  assert.deepEqual(a.spawnCandy(0), b.spawnCandy(0));
});
