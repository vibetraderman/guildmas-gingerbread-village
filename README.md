# Gingerbread Village

A small interactive 3D gingerbread village, built for **Stop O** of Factory's [12 Days of Guildmas](https://factory.com/guildmas).

**Live:** https://vibetraderman.github.io/guildmas-gingerbread-village/

## What's in the box

| Piece | Notes |
|---|---|
| `index.html` | Page shell, import map for Three.js |
| `app.js` | Scene: houses, candy canes, snowman, tree, snow, click-to-read labels |
| `styles.css` | HUD, story card, responsive layout |

- Six gingerbread houses, a gumdrop arch, a snowman, a lit tree, falling snow
- Click or tap any house for its story
- Orbit / drag camera, auto-rotate until you touch it
- `prefers-reduced-motion` respected, no audio

## Run locally

Any static server works; ES modules will not load over `file://`.

```bash
npx serve .
```

## Deploy

Pushes to `main` deploy via GitHub Pages (`Actions` source) using `.github/workflows/pages.yml`.

## Known TODOs

See [`TODO.md`](./TODO.md) and the open issues.
