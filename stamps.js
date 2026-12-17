/**
 * Stamp Book UI for Gingerbread Village (docs/upgrade-design.md "Stamp Book UI").
 * Replaces Candy Catch: mission progress shows as Guildmas-style stamps —
 * six house stamps plus Star Hunter and Carol award stamps.
 *
 * Pure core `createStampCore` has no DOM access, so Node tests import safely.
 * `initStamps` is browser glue with audio injected by the caller.
 *
 * Core API:
 *   visitHouse(id)      -> { state, earned }  earned=true only on first visit
 *   setStars(found,total) -> { state, earned } earned=true once when the star stamp unlocks
 *   setCarol(idx,total)   -> { state, earned } earned=true once when the carol stamp unlocks
 *   getState()          -> { stamps: [{id, kind, initial, label, earned}], earnedCount, total: 8 }
 */

export const HOUSE_STAMPS = [
  { id: "0", initial: "B", label: "Bakery", color: "#e14b4b" },
  { id: "1", initial: "W", label: "Workshop", color: "#f2a65a" },
  { id: "2", initial: "C", label: "Cottage", color: "#7bc47f" },
  { id: "3", initial: "P", label: "Post", color: "#6bb8e8" },
  { id: "4", initial: "H", label: "Hall", color: "#c77fb8" },
  { id: "5", initial: "I", label: "Inn", color: "#f2d16b" }
];

const AWARDS = [
  { id: "stars", initial: "⭐", label: "Star Hunter" },
  { id: "carol", initial: "🔔", label: "Carol Bells" }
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

const CSS = `
.stamp-book{position:fixed;left:14px;top:50%;transform:translateY(-50%);z-index:5;
 display:flex;flex-direction:column;gap:8px;align-items:center;
 padding:10px 8px;border-radius:16px;color:#fdf3e3;background:rgba(24,14,10,.72);
 border:1px solid rgba(253,243,227,.16);backdrop-filter:blur(8px);
 font:600 9px/1 system-ui,sans-serif;letter-spacing:.12em}
.stamp-book .stamp{width:44px;height:44px;border-radius:50%;display:flex;align-items:center;justify-content:center;
 border:2px dashed rgba(253,243,227,.35);color:rgba(253,243,227,.4);font:700 17px Georgia,serif;
 background:rgba(253,243,227,.06);transition:transform .25s}
.stamp-book .stamp.award{width:52px;height:52px;font-size:22px}
.stamp-book .stamp.earned{border-style:solid;color:#241a16;transform:rotate(-8deg);animation:stamp-pop .35s ease}
.stamp-book .stamp-count{color:#f2c879;font-size:11px;letter-spacing:.08em}
@keyframes stamp-pop{0%{transform:rotate(-8deg) scale(1.7)}100%{transform:rotate(-8deg) scale(1)}}
@media(max-width:640px){.stamp-book{left:8px;padding:7px 6px;gap:6px}
 .stamp-book .stamp{width:36px;height:36px;font-size:14px}
 .stamp-book .stamp.award{width:42px;height:42px;font-size:18px}}
`;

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
  const slots = new Map();
  for (const stamp of core.getState().stamps) {
    const el = document.createElement("div");
    el.className = "stamp" + (stamp.kind === "award" ? " award" : "");
    el.textContent = stamp.initial;
    el.title = stamp.label;
    if (stamp.kind === "house") el.style.setProperty("--stamp-color", stamp.color);
    book.appendChild(el);
    slots.set(stamp.id, el);
  }
  const countEl = document.createElement("div");
  countEl.className = "stamp-count";
  book.appendChild(countEl);
  document.body.appendChild(book);

  function render(state) {
    for (const stamp of state.stamps) {
      const el = slots.get(stamp.id);
      if (!el) continue;
      el.classList.toggle("earned", stamp.earned);
      if (stamp.earned && stamp.color) {
        el.style.background = stamp.color;
        el.style.borderColor = stamp.color;
      }
    }
    countEl.textContent = `${state.earnedCount}/${state.total}`;
  }
  render(core.getState());

  function after(result) {
    render(result.state);
    if (result.earned) {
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
