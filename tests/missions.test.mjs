import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createMissionsCore, MELODY, LAMP_NOTES, NOTE_FREQS,
} from "../missions.js";

// Lamp index carrying a given note name.
const lampFor = (note) => LAMP_NOTES.indexOf(note);

/* ---------- positive ---------- */

test("positive: first star collect -> 1/8", () => {
  const core = createMissionsCore();
  const res = core.collectStar("centre-tree");
  assert.deepEqual(res.found, ["centre-tree"]);
  assert.equal(res.found.length, 1);
  assert.equal(res.total, 8);
  assert.equal(res.complete, false);
  const state = core.getState();
  assert.equal(state.stars.foundCount, 1);
  assert.equal(state.stars.total, 8);
  assert.equal(state.stars.complete, false);
});

test("positive: collecting all 8 stars completes", () => {
  const core = createMissionsCore();
  let res;
  for (let i = 0; i < 8; i++) res = core.collectStar(`star-${i}`);
  assert.equal(res.found.length, 8);
  assert.equal(res.complete, true);
  assert.equal(core.getState().stars.complete, true);
});

test("positive: correct lamp sequence advances notes and completes melody", () => {
  const core = createMissionsCore();
  assert.deepEqual(MELODY, ["E", "E", "E", "E", "E", "E", "E", "G", "C", "D", "E"]);
  let res;
  MELODY.forEach((note, i) => {
    res = core.pressLamp(lampFor(note));
    assert.equal(res.advanced, true, `note ${i} (${note}) should advance`);
    assert.equal(res.noteIndex, i + 1);
    assert.equal(res.total, 11);
    assert.equal(res.freq, NOTE_FREQS[note]);
    assert.equal(res.complete, i === MELODY.length - 1);
  });
  assert.equal(res.complete, true);
  assert.deepEqual(core.getState().lamps, { noteIndex: 11, total: 11, complete: true, next: null });
});

test("positive: state exposes the next expected note", () => {
  const core = createMissionsCore();
  assert.equal(core.getState().lamps.next, "E");
  core.pressLamp(lampFor("E"));
  assert.equal(core.getState().lamps.next, "E");
  for (let i = 0; i < 6; i++) core.pressLamp(lampFor("E"));
  assert.equal(core.getState().lamps.next, "G");
});

test("positive: initial state is empty", () => {
  const state = createMissionsCore().getState();
  assert.deepEqual(state.stars.found, []);
  assert.equal(state.stars.foundCount, 0);
  assert.equal(state.stars.total, 8);
  assert.equal(state.stars.complete, false);
  assert.deepEqual(state.lamps, { noteIndex: 0, total: 11, complete: false, next: "E" });
});

/* ---------- negative ---------- */

test("negative: re-collecting same star is a no-op", () => {
  const core = createMissionsCore();
  core.collectStar("bakery");
  const res = core.collectStar("bakery");
  assert.deepEqual(res.found, ["bakery"]);
  assert.equal(core.getState().stars.foundCount, 1);
  assert.equal(core.getState().stars.complete, false);
});

test("negative: wrong lamp keeps progress and still sounds its own freq", () => {
  const core = createMissionsCore();
  // Advance two E notes, then press the G lamp (wrong: E expected).
  assert.equal(core.pressLamp(lampFor("E")).advanced, true);
  assert.equal(core.pressLamp(lampFor("E")).advanced, true);
  assert.equal(core.getState().lamps.noteIndex, 2);
  const res = core.pressLamp(lampFor("G"));
  assert.equal(res.advanced, false);
  assert.equal(res.noteIndex, 2);
  assert.equal(res.complete, false);
  assert.equal(res.freq, NOTE_FREQS.G);
  assert.equal(core.getState().lamps.noteIndex, 2);
  // Progress is kept: the third E completes the phrase.
  assert.equal(core.pressLamp(lampFor("E")).advanced, true);
  assert.equal(core.getState().lamps.noteIndex, 3);
});

test("negative: wrong first lamp keeps noteIndex at 0", () => {
  const core = createMissionsCore();
  const res = core.pressLamp(lampFor("C"));
  assert.equal(res.advanced, false);
  assert.equal(res.noteIndex, 0);
  assert.equal(res.freq, NOTE_FREQS.C);
});