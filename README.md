# Gingerbread Village

An interactive 3D gingerbread village on a mountain peak, built for **Stop O** of Factory's [12 Days of Guildmas](https://factory.com/guildmas). Unofficial fan project.

**Live:** https://vibetraderman.github.io/guildmas-gingerbread-village/

## What's in the box

| Piece | Notes |
|---|---|
| `index.html` | Page shell, import map for Three.js |
| `app.js` | Renderer, camera, lights, snow, interaction, audio wiring |
| `world.js` | Mountain terrain, waterfall, stream, sky, aurora, clouds |
| `village.js` | Houses, props, lamps, NPC rigs and animation |
| `audio.js` | Procedural music and SFX (WebAudio, no samples) |
| `assets.js` | Textures, materials, geometry helpers, merge/bake |
| `models.js` | GLTF loader, normalisation and cloning for the vendored CC0 models |
| `assets/models/` | Pine trees, sheep, cow, pig, deer, horse, barrel, crate, log (CC0, see `CREDITS.md`) |
| `story.js` | Village charter, house copy, NPC lines |
| `STORY.md` | Story bible and content boundaries |

- Six gingerbread houses, a gumdrop arch, a snowman, a lit tree, a waterfall, a stream, falling snow
- Farm: barn, silo, two crop patches, scarecrow, fenced field, hay, coop, sheep, cows, pigs, chickens, horses
- Sports: ice rink with skaters and a hockey net, ice-ski loop with gates, snowman workshop, snowball forts, sledding ramp
- Festival: market stalls, bunting, brazier, stage, musician, dancers, vendor
- Christmas: eight decorated trees, garlands, wreaths, gift pile, sleigh ride with a horse, candy-cane path
- Travel: long bridge to a flat mesa on a far peak with carriage and rider traffic, watchtower, helipad with a clear approach
- Audio: ambient pads plus a public-domain carol ("Jingle Bells", 1857) played on soft bells
- Camps: two fires with tents, log seats and campers
- Eight human NPCs, two dogs, four cats, eight sheep, two cows, four pigs, ten chickens, eight birds, two deer and two rabbits, all doing small jobs
- Trees, livestock and a few props are CC0 GLTF models; everything else is procedural, with a procedural fallback if a model fails to load
- Click or tap any house for its story
- `The village` button opens the charter
- `Sound: on` starts procedural music and SFX (muted by default, gesture required)
- Orbit / drag camera, auto-rotate until you touch it
- `prefers-reduced-motion` respected, adaptive pixel ratio on slow devices

## Run locally

Any static server works; ES modules will not load over `file://`.

```bash
npx serve .
```

## Deploy

Pushes to `main` deploy via GitHub Pages (`Actions` source) using `.github/workflows/pages.yml`.

## Known TODOs

See [`TODO.md`](./TODO.md) and the open issues.
