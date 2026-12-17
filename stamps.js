/**
 * Stamp Book UI for Gingerbread Village (docs/upgrade-design.md "Stamp Book UI").
 * Mirrors the Guildmas boarding-pass seal: circular stamp with a perforated
 * SVG ring, a slight per-stamp tilt, pixel-ish lettering, an accent tint when
 * earned, a press animation and an idle pulse on the next open slot.
 *
 * Pure core `createStampCore` has no DOM access, so Node tests import safely.
 * `initStamps` is browser glue with audio injected by the caller.
 *
 * Core API:
 *   visitHouse(id)       -> { state, earned }
 *   setStars(found,total)-> { state, earned }
 *   setCarol(idx,total)  -> { state, earned }
 *   getState()           -> { stamps: [...], earnedCount, total: 8 }
 */

export const HOUSE_STAMPS = [
  { id: "0", initial: "B", label: "Bakery", color: "#ff9a52" },
  { id: "1", initial: "W", label: "Workshop", color: "#ffb35c" },
  { id: "2", initial: "C", label: "Cottage", color: "#8fe0a8" },
  { id: "3", initial: "P", label: "Post", color: "#7cc7f5" },
  { id: "4", initial: "H", label: "Hall", color: "#e790c8" },
  { id: "5", initial: "I", label: "Inn", color: "#f5d878" }
];

const AWARDS = [
  { id: "stars", initial: "★", label: "Star Hunter" },
  { id: "carol", initial: "♪", label: "Carol Bells" }
];

export function createStampCore() {
  const visited = new Set();
  let starsDone = false;
  let carolDone = false;

  function getState() {
    const stamps = [
      ...HOUSE_STAMPS.map((s) => ({ ...s, kind: "house", earned: visited.has(s.id) })),
      { ...AWARDS[0], kind: "award", earned: starsDone },
      { ...AWARDS[1], kind: "award", earned: carolDone }
    ];
    return { stamps, earnedCount: stamps.filter((s) => s.earned).length, total: stamps.length };
  }

  return {
    visitHouse(id) {
      const key = String(id);
      const isHouse = HOUSE_STAMPS.some((s) => s.id === key);
      const earned = isHouse && !visited.has(key);
      if (earned) visited.add(key);
      return { state: getState(), earned };
    },
    setStars(found, total) {
      const earned = !starsDone && total > 0 && found >= total;
      if (earned) starsDone = true;
      return { state: getState(), earned };
    },
    setCarol(noteIndex, total) {
      const earned = !carolDone && total > 0 && noteIndex >= total;
      if (earned) carolDone = true;
      return { state: getState(), earned };
    },
    getState
  };
}

/* Perforated seal ring, drawn once and reused for every stamp. */
const SEAL_SVG =
  `<svg viewBox="0 0 100 100" aria-hidden="true">` +
  `<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="2.4 3.4" opacity=".95"/>` +
  `<circle cx="50" cy="50" r="37" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/>` +
  `</svg>`;

const CSS = `
.stamp-book{position:fixed;left:16px;bottom:16px;z-index:6;display:flex;align-items:center;gap:10px;
 padding:11px 14px;border-radius:18px;color:#fdf3e3;
 background:linear-gradient(180deg,rgba(38,23,17,.9),rgba(20,12,9,.94));
 border:1px solid rgba(253,243,227,.14);box-shadow:0 12px 30px rgba(0,0,0,.42);
 backdrop-filter:blur(10px);font:600 10px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;
 letter-spacing:.16em;text-transform:uppercase}
.stamp-book .slot{position:relative;display:grid;place-items:center;width:56px;aspect-ratio:1;
 transform:rotate(var(--tilt,0deg));transition:transform .3s cubic-bezier(.2,.9,.3,1.25)}
.stamp-book .slot.award{width:64px}
.stamp-book .slot svg{position:absolute;inset:0;width:100%;height:100%;color:rgba(253,243,227,.34)}
.stamp-book .slot .mark{position:relative;display:grid;place-items:center;
 font:700 23px/1 ui-monospace,SFMono-Regular,Menlo,monospace;
 letter-spacing:0;color:rgba(253,243,227,.34);text-transform:none}
.stamp-book .slot.award .mark{font-size:25px}
.stamp-book .slot.open svg{color:rgba(255,154,82,.55);animation:seal-pulse 2.8s cubic-bezier(.16,1,.3,1) infinite}
.stamp-book .slot.open .mark{color:rgba(255,154,82,.62)}
.stamp-book .slot.earned{transform:rotate(var(--tilt,0deg)) scale(1);
 background:radial-gradient(circle at 50% 50%,color-mix(in srgb,var(--ink,#ff9a52) 34%,transparent) 0%,color-mix(in srgb,var(--ink,#ff9a52) 12%,transparent) 54%,transparent 72%);
 border-radius:50%}
.stamp-book .slot.earned svg{color:var(--ink,#ff9a52)}
.stamp-book .slot.earned .mark{color:var(--ink,#ff9a52);
 text-shadow:0 0 14px color-mix(in srgb,var(--ink,#ff9a52) 55%,transparent)}
.stamp-book .slot.pop{animation:seal-press .42s cubic-bezier(.2,.9,.3,1.25) both}
.stamp-book .slot.pop:after{content:"";position:absolute;inset:4%;border-radius:50%;
 background:var(--ink,#ff9a52);opacity:0;animation:seal-flash .5s ease-out .24s both}
.stamp-book .count{color:#ffb877;font-size:11px;letter-spacing:.12em;padding-left:4px}
@keyframes seal-pulse{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes seal-press{0%{opacity:0;transform:rotate(calc(var(--tilt,0deg) - 12deg)) scale(1.45)}
 100%{opacity:1;transform:rotate(var(--tilt,0deg)) scale(1)}}
@keyframes seal-flash{0%{opacity:.32;transform:scale(.92)}100%{opacity:0;transform:scale(1.18)}}
@media(max-width:680px){.stamp-book{left:10px;bottom:10px;gap:7px;padding:9px 10px}
 .stamp-book .slot{width:42px}.stamp-book .slot.award{width:48px}
 .stamp-book .slot .mark{font-size:17px}.stamp-book .slot.award .mark{font-size:19px}}
`;

const TILTS = [-7, 5, -5, 7, -6, 6, -9, 9];

export function initStamps(options = {}) {
  const { audio, onProgress } = options;
  const core = options.core || createStampCore();

  function ringBell() {
    if (!audio || typeof audio.bell !== "function") return;
    try {
      if (audio.ctx) audio.bell(audio.ctx.currentTime, 1174.66, 0.9);
      else audio.bell(1174.66, 0.8);
    } catch { /* audio must never break stamping */ }
  }

  if (typeof document === "undefined") {
    return {
      core,
      visitHouse: (id) => core.visitHouse(id),
      setStars: (f, t) => core.setStars(f, t),
      setCarol: (i, t) => core.setCarol(i, t),
      destroy: () => {}
    };
  }

  const style = document.createElement("style");
  style.id = "stamp-book-style";
  style.textContent = CSS;
  document.head.appendChild(style);

  const book = document.createElement("aside");
  book.className = "stamp-book";
  book.setAttribute("aria-label", "Stamp book");

  const initialState = core.getState();
  const slots = new Map();
  initialState.stamps.forEach((stamp, i) => {
    const slot = document.createElement("div");
    slot.className = "slot" + (stamp.kind === "award" ? " award" : "");
    slot.style.setProperty("--tilt", `${TILTS[i % TILTS.length]}deg`);
    if (stamp.color) slot.style.setProperty("--ink", stamp.color);
    slot.title = stamp.label;
    slot.setAttribute("role", "img");
    slot.setAttribute("aria-label", stamp.label);
    slot.innerHTML = SEAL_SVG + `<span class="mark">${stamp.initial}</span>`;
    book.appendChild(slot);
    slots.set(stamp.id, slot);
  });

  const countEl = document.createElement("div");
  countEl.className = "count";
  book.appendChild(countEl);
  document.body.appendChild(book);

  function showNextOpen(state) {
    const firstLocked = state.stamps.find((s) => !s.earned);
    for (const [id, el] of slots) {
      el.classList.toggle("open", !!firstLocked && id === firstLocked.id);
    }
  }

  function render(state) {
    for (const stamp of state.stamps) {
      const el = slots.get(stamp.id);
      if (!el) continue;
      el.classList.toggle("earned", stamp.earned);
    }
    showNextOpen(state);
    countEl.textContent = `${state.earnedCount}/${state.total}`;
  }
  render(initialState);

  let earnedIds = new Set(initialState.stamps.filter((s) => s.earned).map((s) => s.id));

  function after(result) {
    const fresh = result.state.stamps.filter((s) => s.earned && !earnedIds.has(s.id));
    render(result.state);
    earnedIds = new Set(result.state.stamps.filter((s) => s.earned).map((s) => s.id));
    for (const stamp of fresh) {
      const el = slots.get(stamp.id);
      if (!el) continue;
      el.classList.remove("pop");
      void el.offsetWidth;
      el.classList.add("pop");
    }
    if (fresh.length) {
      ringBell();
      if (typeof onProgress === "function") onProgress(result.state);
    }
    return result;
  }

  return {
    core,
    visitHouse: (id) => after(core.visitHouse(id)),
    setStars: (found, total) => after(core.setStars(found, total)),
    setCarol: (idx, total) => after(core.setCarol(idx, total)),
    destroy() {
      book.remove();
      style.remove();
    }
  };
}
