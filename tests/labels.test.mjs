import { test } from "node:test";
import assert from "node:assert/strict";
import { projectLabel } from "../labels.js";

const W = 800;
const H = 600;
const camera = {
  position: [0, 0, 0],
  forward: [0, 0, -1],
  right: [1, 0, 0],
  up: [0, 1, 0],
  tanHalfFovY: 1,
  aspect: W / H,
};

test("point in front projects inside viewport", () => {
  assert.deepEqual(projectLabel([0, 0, -10], camera, W, H), { x: 400, y: 300 });

  const p = projectLabel([4, 2, -10], camera, W, H);
  assert.ok(p, "expected non-null projection");
  assert.ok(Math.abs(p.x - 520) < 1e-9, `x=${p.x}`);
  assert.ok(Math.abs(p.y - 240) < 1e-9, `y=${p.y}`);
  assert.ok(p.x >= 0 && p.x <= W && p.y >= 0 && p.y <= H);
});

test("point behind camera returns null", () => {
  assert.equal(projectLabel([0, 0, 10], camera, W, H), null);
  // On the camera plane: dot(point-position, forward) === 0.
  assert.equal(projectLabel([1, 0, 0], camera, W, H), null);
});

test("point outside frustum returns null", () => {
  assert.equal(projectLabel([100, 0, -10], camera, W, H), null);
  assert.equal(projectLabel([0, 100, -10], camera, W, H), null);
});
