/**
 * Stamp Book UI for Gingerbread Village (docs/upgrade-design.md "Stamp Book UI").
 * Styled after the Guildmas boarding-pass seal: circular stamp with a
 * perforated SVG ring, a slight tilt, mono lettering, ink tint when earned.
 *
 * Each stamp states its own objective: house stamps name the house to click,
 * the two award stamps carry a live progress counter (stars / carol notes).
 *
 * Pure core `createStampCore` has no DOM access, so Node tests import safely.
 * `initStamps` is browser glue with audio injected by the caller.
 */

export const HOUSE_STAMPS = [
  { id: "0", initial: "B", label: "Bakery", caption: "Bakery", color: "#ff9a52", hint: "Click Mrs. Crumb's Bakery in the village" },
  { id: "1", initial: "W", label: "Workshop", caption: "Workshop", color: "#ffb35c", hint: "Click The Icing Workshop in the village" },
  { id: "2", initial: "C", label: "Cottage", caption: "Cottage", color: "#8fe0a8", hint: "Click Peppermint Cottage in the village" },
  { id: "3", initial: "P", label: "Post", caption: "Post", color: "#7cc7f5", hint: "Click Candy Cane Post in the village" },
  { id: "4", initial: "H", label: "Hall", caption: "Hall", color: "#e790c8", hint: "Click Gumdrop Hall in the village" },
  { id: "5", initial: "I", label: "Inn", caption: "Inn", color: "#f5d878", hint: "Click The Sugarplum Inn in the village" }
];

const AWARDS = [
  { id: "stars", initial: "★", label: "Star Hunter", color: "#ffd166", hint: "Find the 8 gold stars glowing around the village — look up and out to the edges" },
  { id: "carol", initial: "♪", label: "Carol Bells", color: "#8fd6ff", hint: "Tap the plaza lamps in Jingle Bells order — each lamp shows its note letter" }
];

export function createStampCore() {
  const visited = new Set();
  let starsDone = false;
  let carolDone = false;
  let starsFound = 0;
  let starsTotal = 8;
  let carolNotes = 0;
  let carolTotal = 11;
  let carolNext = "E";

  function getState() {
    const stamps = [
      ...HOUSE_STAMPS.map((s) => ({ ...s, kind: "house", earned: visited.has(s.id) })),
      {
        ...AWARDS[0],
        kind: "award",
        earned: starsDone,
        caption: `Stars ${starsFound}/${starsTotal}`
      },
      {
        ...AWARDS[1],
        kind: "award",
        earned: carolDone,
        caption: `Carol ${carolNotes}/${carolTotal}`,
        next: carolNext
      }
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
      starsTotal = total;
      starsFound = Math.max(0, Math.min(total, found));
      const earned = !starsDone && total > 0 && found >= total;
      if (earned) starsDone = true;
      return { state: getState(), earned };
    },
    setCarol(noteIndex, total, next) {
      carolTotal = total;
      carolNotes = Math.max(0, Math.min(total, noteIndex));
      if (typeof next === "string" && next) carolNext = next;
      const earned = !carolDone && total > 0 && noteIndex >= total;
      if (earned) carolDone = true;
      return { state: getState(), earned };
    },
    getState
  };
}

/* Perforated seal ring, reused for every stamp. */
const SEAL_SVG =
  `<svg viewBox="0 0 100 100" aria-hidden="true">` +
  `<circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="2.6" stroke-dasharray="2.4 3.4" opacity=".95"/>` +
  `<circle cx="50" cy="50" r="37" fill="none" stroke="currentColor" stroke-width="1.6" opacity=".5"/>` +
  `</svg>`;

const CSS = `
.stamp-book{position:fixed;left:16px;bottom:16px;z-index:6;display:flex;flex-direction:column;gap:7px;
 padding:11px 14px 9px;border-radius:18px;color:#fdf3e3;
 background:linear-gradient(180deg,rgba(38,23,17,.92),rgba(20,12,9,.95));
 border:1px solid rgba(253,243,227,.14);box-shadow:0 12px 30px rgba(0,0,0,.42);
 backdrop-filter:blur(10px);font:600 10px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace;
 letter-spacing:.14em;text-transform:uppercase}
.stamp-book .goal{display:flex;align-items:baseline;gap:7px;color:#ffb877;font-size:10px;letter-spacing:.1em;
 max-width:100%;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.stamp-book .goal b{color:#fdf3e3}
.stamp-book .rail{display:flex;align-items:flex-start;gap:9px}
.stamp-slot{display:grid;justify-items:center;gap:4px;width:56px}
.stamp-slot.award{width:64px}
.stamp-slot .seal{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:1;
 transform:rotate(var(--tilt,0deg));transition:transform .3s cubic-bezier(.2,.9,.3,1.25);cursor:help}
.stamp-slot .seal svg{position:absolute;inset:0;width:100%;height:100%;color:rgba(253,243,227,.34)}
.stamp-slot .seal .mark{position:relative;display:grid;place-items:center;
 font:700 23px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:0;
 color:rgba(253,243,227,.34);text-transform:none}
.stamp-slot.award .seal .mark{font-size:22px}
.stamp-slot.open .seal svg{color:rgba(255,154,82,.55);animation:seal-pulse 2.8s cubic-bezier(.16,1,.3,1) infinite}
.stamp-slot.open .seal .mark{color:rgba(255,154,82,.66)}
.stamp-slot.earned .seal{background:radial-gradient(circle at 50% 50%,
 color-mix(in srgb,var(--ink,#ff9a52) 34%,transparent) 0%,
 color-mix(in srgb,var(--ink,#ff9a52) 12%,transparent) 54%,transparent 72%);
 border-radius:50%}
.stamp-slot.earned .seal svg{color:var(--ink,#ff9a52)}
.stamp-slot.earned .seal .mark{color:var(--ink,#ff9a52);
 text-shadow:0 0 14px color-mix(in srgb,var(--ink,#ff9a52) 55%,transparent)}
.stamp-slot .cap{color:rgba(253,243,227,.44);font-size:8px;letter-spacing:.08em;text-align:center;
 max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.stamp-slot.earned .cap{color:var(--ink,#ff9a52)}
.stamp-slot.open .cap{color:rgba(255,184,119,.9)}
.stamp-slot.pop .seal{animation:seal-press .42s cubic-bezier(.2,.9,.3,1.25) both}
.stamp-slot.pop .seal:after{content:"";position:absolute;inset:4%;border-radius:50%;
 background:var(--ink,#ff9a52);opacity:0;animation:seal-flash .5s ease-out .24s both}
.stamp-book .count{color:#ffb877;font-size:11px;letter-spacing:.12em;align-self:center;padding-left:2px}
@keyframes seal-pulse{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes seal-press{0%{opacity:0;transform:rotate(calc(var(--tilt,0deg) - 12deg)) scale(1.45)}
 100%{opacity:1;transform:rotate(var(--tilt,0deg)) scale(1)}}
@keyframes seal-flash{0%{opacity:.32;transform:scale(.92)}100%{opacity:0;transform:scale(1.18)}}
@media(max-width:680px){.stamp-book{left:10px;bottom:10px;padding:8px 9px;gap:5px}
 .stamp-book .rail{gap:6px}.stamp-slot{width:40px}.stamp-slot.award{width:46px}
 .stamp-slot .seal .mark{font-size:16px}.stamp-slot.award .seal .mark{font-size:15px}
 .stamp-slot .cap{font-size:7px}.stamp-book .goal{display:none}}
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

  const goal = document.createElement("div");
  goal.className = "goal";
  book.appendChild(goal);

  const rail = document.createElement("div");
  rail.className = "rail";
  book.appendChild(rail);

  const initial = core.getState();
  const slots = new Map();
  initial.stamps.forEach((stamp, i) => {
    const slot = document.createElement("div");
    slot.className = "stamp-slot" + (stamp.kind === "award" ? " award" : "");
    if (stamp.color) slot.style.setProperty("--ink", stamp.color);

    const seal = document.createElement("div");
    seal.className = "seal";
    seal.style.setProperty("--tilt", `${TILTS[i % TILTS.length]}deg`);
    seal.title = stamp.hint || stamp.label;
    seal.innerHTML = SEAL_SVG + `<span class="mark">${stamp.initial}</span>`;

    const cap = document.createElement("div");
    cap.className = "cap";
    cap.textContent = stamp.caption || stamp.label;

    slot.append(seal, cap);
    rail.appendChild(slot);
    slots.set(stamp.id, { slot, cap, stamp });
  });

  const countEl = document.createElement("div");
  countEl.className = "count";
  rail.appendChild(countEl);
  document.body.appendChild(book);

  function render(state) {
    for (const stamp of state.stamps) {
      const entry = slots.get(stamp.id);
      if (!entry) continue;
      entry.slot.classList.toggle("earned", stamp.earned);
      entry.cap.textContent = stamp.caption || stamp.label;
      entry.slot.dataset.caption = stamp.caption || stamp.label;
    }
    const firstLocked = state.stamps.find((s) => !s.earned);
    for (const [id, entry] of slots) {
      entry.slot.classList.toggle("open", !!firstLocked && id === firstLocked.id);
    }

    const housesDone = state.stamps.filter((s) => s.kind === "house" && s.earned).length;
    const stampById = (id) => state.stamps.find((s) => s.id === id);
    let text;
    if (housesDone < 6) {
      text = `Explore: <b>click a house</b> to claim its stamp (${housesDone}/6)`;
    } else if (!stampById("stars").earned) {
      const stars = stampById("stars");
      text = `Hunt the <b>8 gold stars</b> (${stars.caption.replace("Stars ", "")}) · they glow gold`;
    } else if (!stampById("carol").earned) {
      const carol = stampById("carol");
      text = `Ring the <b>plaza lamps</b> in Jingle Bells order · next note <b>${carol.next || "E"}</b>`;
    } else {
      text = "<b>Every stamp earned</b> — merry Christmas!";
    }
    goal.innerHTML = text;
    countEl.textContent = `${state.earnedCount}/${state.total}`;
  }
  render(initial);

  let earnedIds = new Set(initial.stamps.filter((s) => s.earned).map((s) => s.id));

  function after(result) {
    const fresh = result.state.stamps.filter((s) => s.earned && !earnedIds.has(s.id));
    render(result.state);
    earnedIds = new Set(result.state.stamps.filter((s) => s.earned).map((s) => s.id));
    for (const stamp of fresh) {
      const entry = slots.get(stamp.id);
      if (!entry) continue;
      entry.slot.classList.remove("pop");
      void entry.slot.offsetWidth;
      entry.slot.classList.add("pop");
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
