# Village upgrade design

Origin: 2026-12-17 audit. Default framing left the village at ~40% of frame width
with empty snow and the dark cliff underside filling the foreground. Competitors
(gusdndhdld123: named houses + catch game; tuboshu321: labelled houses + progress
UI) read instantly. This spec fixes contracts so camera/labels/game/og issues run
in parallel on disjoint files.

## Camera (Issue #10, app.js only)

Goal in a 1200x800 screenshot: built-up village spans 65-75% of frame width,
cliff underside <=15% of frame height, aurora still visible in the top quarter.

- Desktop: position (2, 15, 54), target (2, 2.5, -4)
- Tablet: position (3, 19, 68), target (3, 2.5, -4)
- Mobile (portrait is narrower): position (4, 24, 86), target (4, 3, -4)

Tune exposure down slightly (snow texture, window glow) after framing.
Keep OrbitControls damping and limits unchanged.

## Labels (Issue #11, labels.js + tests/labels.test.mjs only)

Pure core, no DOM/THREE at import time:

- `projectLabel(point, camera, width, height)` where point/camera are plain
  arrays: point [x,y,z]; camera {position, forward, right, up, tanHalfFovY, aspect}.
  Returns `{x, y}` in pixels, or `null` when the point is behind the camera
  (dot(point-position, forward) <= 0) or outside the frustum.
- `createLabels(items)` (browser only): items `[{id, title, y}]` where y is a
  world-space Y offset above the anchor. Builds one absolutely-positioned div
  per item inside a container the module creates; exposes
  `update(cameraLike, width, height)`, `setVisible(id, bool)`, `destroy()`.
  Caller (integration) extracts camera basis arrays from THREE each frame.
- Styles are injected by the module as a `<style>` tag (no styles.css edits).

## Game (Issue #12, game.js + tests/game.test.mjs only)

Pure core first, three.js glue injected:

- `createGameCore({rng, durationMs=60000})`: state machine
  idle -> running -> finished. `collect(id, now)` scores only live candies;
  `expire(id)` removes without scoring; `tick(now)` spawns/ends by clock.
  Quest: `markVisited(id)` returns `{visited, total, complete}`; repeats are
  no-ops. Best score persists through an injected storage adapter
  (`{get(k), set(k,v)}`, default localStorage in browser).
- `initGame({scene, THREE, camera, renderer, domElement, audio, onScore})`:
  browser glue only, called by integration. Spawns falling gumdrop meshes over
  the plaza, raycast click/tap collection, score/timer HUD created by the
  module, sound callback `audio.bell(freq)` on collect.
- No imports at module top level (THREE injected), so Node tests import safely.

## OG image (Issue #13, index.html head + assets/og.jpg)

- `og:image`, `og:title`, `og:description`, `twitter:card=summary_large_image`
  in `<head>` only.
- `assets/og.jpg`: 1200x630 crop of the village in the new framing, <300 KB.

## Integration (Issue #14)

Single writer for app.js: import labels/game modules, call label update in the
render loop with extracted camera basis, forward house clicks to
`markVisited`, add HUD buttons (Candy Catch start, quest progress), then
verify + deploy. Audio bell hookup: `audio.bell(1174.66, volume)` shape per
audio.js.

## File ownership (parallel safety)

| Issue | Owns | Must not touch |
|---|---|---|
| camera | app.js camera/exposure lines | village.js, index.html |
| labels | labels.js, tests/labels.test.mjs | app.js, index.html, styles.css |
| game | game.js, tests/game.test.mjs | app.js, index.html, styles.css |
| og | index.html head, assets/og.jpg | body of index.html, app.js |
| integration | app.js wiring, index.html body HUD | module internals |

## Landscape planting (discovered 2026-12-17, separate epic)

Audit basis: scatter placement excludes everything at z > 18 (south foreground
facing the default camera), so the nearest third of the frame is empty snow.
All green cones (treeGroup) read flat at distance. Rules carried over:
helipad exclusion radius 17 at (-17, 24), bridge corridor 9 units, farm and
rink exclusions from the scatter pass. Budget: <+40 draw calls, <+50k tris,
merged/baked groups only, shared geometries/materials.

Plant types (procedural variants in village.js, gingerbread palette):
blossom tree (pink/white/red canopy spheres + snow dusting), maple tree
(orange/red/gold), willow (teal drooping layers), lollipop tree (candy
sphere canopy on a striped trunk), flowerbed (soil disc + blossom dots),
shrub balls in gumdrop colours.

Zones:
- **Foreground Winter Garden** (south slope, z 18-38, the empty frame):
  contour flowerbed arcs, blossom/maple framing trees at the two front
  corners only (centre sightline to the plaza stays open), candy-lamp row
  along a diagonal path, meadow clusters. Low elements only near centre.
- **Plaza Ring Garden**: ring of flowerbeds and gumdrop shrubs around the
  centre tree/plaza, gift-box planters at the four entries.
- **House Front Gardens**: per house, two blossom shrubs flanking the door,
  a flower strip, small gumdrop border — ties into the labels issue.
- **Autumn Grove** (east/north-east, outside bridge corridor and farm):
  maple trees orange/red/gold against the green pine rim.
- **Stream Bank Garden** (west, along the carved channel): willows, reed
  and flower clusters on the banks, rocks at the plunge pool.
- **Summit Garden** (far mesa): blossom shrubs and a flower ring at the
  edges, landing centre kept clear.

Acceptance for the planting pass: node --check village.js exits 0, draw calls
<550, no plant inside helipad/bridge exclusions (scripted placement check via
the same distance guards), author approves the dev-server screenshot.

## Missions (discovered 2026-12-17, separate epic)

Casual collectibles reusing the game's click/collect pattern; no timers, no
fail state. Author instructed 2026-12-17 to build everything first and review
once at the end, so approvals for the design and the final screenshot are
recorded at that single review.

- **Hidden Stars**: 8 gold stars (octahedrons, slow spin/bob) at landmarks —
  centre tree top, bakery roof, watchtower, helipad edge, bridge midpoint,
  far-peak hut, waterfall rim, campsite. Click to collect: bell + sparkle
  scale-pop, counter x/8. Completion banner via the hint line.
- **Carol Lamps**: 7 lamp orbs around the plaza ring, each bound to a note of
  the Jingle Bells chorus opening (E E E | E E E | E G C D E — 11 notes,
  lamps reuse pitches). Click lamps in melody order; correct note plays its
  bell and lights the lamp, wrong lamp soft-resets the sequence. Counter
  notes x/11.
- Pure core `createMissionsCore` (collect/star + lamp sequence state) fully
  testable in Node; browser glue `initMissions({scene, THREE, camera,
  domElement, audio, onProgress})` injected like game.js. HUD pill injected
  by the module (bottom-right), own styles, no styles.css edits.
- Integration: app.js pointerup tries star/lamp collect before house picking;
  exposes `missions` on window.__village and dataset.missions="stars/8,notes/11".

## Stamp Book UI (2026-12-17 revision, replaces Candy Catch)

Author feedback: Candy Catch falling cones are plain and hard to play; remove
the game entirely (initGame, its HUD, game.js). Replace with a stamp album
mirroring the Guildmas boarding pass: a rail of 8 circular stamps on the left
edge — six house stamps (initials B/W/C/P/H/I in house colours) plus two big
award stamps (Hidden Stars complete ⭐, Carol complete 🔔). Locked stamps are
dashed/grey; earned stamps pop in rotated with a bell. Awards: visit a house
(house stamp), find all 8 stars, finish the Carol melody. Pure core
`createStampCore` (visitHouse/setStars/setCarol/getState) + DOM glue
`initStamps({audio, onProgress})` in stamps.js, Node-testable like missions.



