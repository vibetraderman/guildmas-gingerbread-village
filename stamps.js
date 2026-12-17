/**
 * Stamp Book UI for Gingerbread Village (docs/upgrade-design.md "Stamp Book UI").
 * Styled after the Guildmas boarding-pass seal: circular stamp with a
 * perforated SVG ring, a slight tilt, mono lettering, ink tint when earned.
 *
 * Readability and discoverability are part of the feature, not decoration:
 * every caption is legible at a glance, clicking a stamp opens a persistent
 * description of its objective, the Carol Bells objective shows the whole note
 * sequence, and earning a stamp fires both a chime and a banner.
 *
 * Pure core `createStampCore` has no DOM access, so Node tests import safely.
 * `initStamps` is browser glue with audio injected by the caller.
 */

export const HOUSE_STAMPS = [
  { id: "0", initial: "B", label: "Bakery", caption: "Bakery", color: "#ff9a52", hint: "Click Mrs. Crumb's Bakery in the village", detail: "Find Mrs. Crumb's Bakery among the houses and click it. Its story card opens and the stamp is yours." },
  { id: "1", initial: "W", label: "Workshop", caption: "Workshop", color: "#ffb35c", hint: "Click The Icing Workshop in the village", detail: "The Icing Workshop sits on the right side of the village. Click it to claim the W stamp." },
  { id: "2", initial: "C", label: "Cottage", caption: "Cottage", color: "#8fe0a8", hint: "Click Peppermint Cottage in the village", detail: "Peppermint Cottage is the little house at the left edge. Click it for the C stamp." },
  { id: "3", initial: "P", label: "Post", caption: "Post", color: "#7cc7f5", hint: "Click Candy Cane Post in the village", detail: "Candy Cane Post stands at the far right. Click it to stamp your P." },
  { id: "4", initial: "H", label: "Hall", caption: "Hall", color: "#e790c8", hint: "Click Gumdrop Hall in the village", detail: "Gumdrop Hall is up the hill behind the plaza. Click it for the H stamp." },
  { id: "5", initial: "I", label: "Inn", caption: "Inn", color: "#f5d878", hint: "Click The Sugarplum Inn in the village", detail: "The Sugarplum Inn is next to Gumdrop Hall. Click it to claim the I stamp." }
];

const AWARDS = [
  {
    id: "stars",
    initial: "\u2605",
    label: "Star Hunter",
    color: "#ffd166",
    hint: "Collect the 8 gold stars around the village",
    detail: "Eight gold stars bob in the air around the village: the centre tree, the bakery, the watchtower, the helipad, the bridge, the far peak, the waterfall and the campsite. They glow and pulse — click each one. Drag the view to look around; some sit near the edges."
  },
  {
    id: "carol",
    initial: "\u266A",
    label: "Carol Bells",
    color: "#8fd6ff",
    hint: "Play the Jingle Bells opening on the 7 plaza lamps",
    detail: "Each plaza lamp carries a note letter. Tap them in the order in the note strip at the top of the screen — seven E notes, then G, C, D and one last E. A wrong tap costs nothing: your progress stays."
  }
];

export const CAROL_MELODY = ["E", "E", "E", "E", "E", "E", "E", "G", "C", "D", "E"];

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
        next: carolNext,
        doneCount: carolNotes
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
.stamp-book{position:fixed;left:16px;bottom:16px;z-index:6;
 width:min(680px,calc(100vw - 32px));display:flex;flex-direction:column;gap:9px;
 padding:13px 16px 14px;border-radius:18px;color:#fdf3e3;
 background:linear-gradient(180deg,rgba(38,23,17,.94),rgba(20,12,9,.97));
 border:1px solid rgba(253,243,227,.16);box-shadow:0 12px 30px rgba(0,0,0,.42);
 backdrop-filter:blur(10px);font:600 12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
.stamp-book .book-head{display:flex;align-items:baseline;justify-content:space-between;gap:12px}
.stamp-book .book-title{font-size:11px;letter-spacing:.18em;text-transform:uppercase;color:#ffb877}
.stamp-book .book-hint{font-size:11.5px;font-weight:500;color:rgba(253,243,227,.55);letter-spacing:.02em}
.stamp-book .goal{font-size:13.5px;line-height:1.45;letter-spacing:.01em;color:rgba(253,243,227,.86);text-transform:none}
.stamp-book .goal b{color:#fff7e8;font-weight:700}
.stamp-book .rail{display:flex;align-items:flex-start;gap:10px}
.stamp-slot{display:grid;justify-items:center;gap:5px;width:62px;
 background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;cursor:pointer;
 border-radius:10px}
.stamp-slot:focus-visible{outline:2px solid #ffb877;outline-offset:3px}
.stamp-slot.award{width:70px}
.stamp-slot .seal{position:relative;display:grid;place-items:center;width:100%;aspect-ratio:1;
 transform:rotate(var(--tilt,0deg));transition:transform .22s cubic-bezier(.2,.9,.3,1.25)}
.stamp-slot:hover .seal{transform:rotate(var(--tilt,0deg)) scale(1.08)}
.stamp-slot .seal svg{position:absolute;inset:0;width:100%;height:100%;color:rgba(253,243,227,.4)}
.stamp-slot .seal .mark{position:relative;display:grid;place-items:center;
 font:700 26px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:0;
 color:rgba(253,243,227,.42);text-transform:none}
.stamp-slot.award .seal .mark{font-size:24px}
.stamp-slot.open .seal svg{color:rgba(255,154,82,.62);animation:seal-pulse 2.6s cubic-bezier(.16,1,.3,1) infinite}
.stamp-slot.open .seal .mark{color:rgba(255,154,82,.78)}
.stamp-slot.earned .seal{background:radial-gradient(circle at 50% 50%,
 color-mix(in srgb,var(--ink,#ff9a52) 36%,transparent) 0%,
 color-mix(in srgb,var(--ink,#ff9a52) 14%,transparent) 54%,transparent 72%);
 border-radius:50%}
.stamp-slot.earned .seal svg{color:var(--ink,#ff9a52)}
.stamp-slot.earned .seal .mark{color:var(--ink,#ff9a52);
 text-shadow:0 0 14px color-mix(in srgb,var(--ink,#ff9a52) 55%,transparent)}
.stamp-slot .cap{color:rgba(253,243,227,.62);font-size:11.5px;letter-spacing:.03em;
 text-align:center;white-space:nowrap}
.stamp-slot.earned .cap{color:var(--ink,#ff9a52);font-weight:700}
.stamp-slot.open .cap{color:#ffd7a8}
.stamp-slot[aria-pressed="true"] .seal{outline:2px solid rgba(255,184,119,.5);outline-offset:3px;border-radius:50%}
.stamp-slot[aria-pressed="true"] .cap{color:#ffe6c4}
.stamp-slot.pop .seal{animation:seal-press .42s cubic-bezier(.2,.9,.3,1.25) both}
.stamp-slot.pop .seal:after{content:"";position:absolute;inset:4%;border-radius:50%;
 background:var(--ink,#ff9a52);opacity:0;animation:seal-flash .5s ease-out .24s both}
.stamp-book .count{color:#ffb877;font-size:15px;letter-spacing:.06em;align-self:center;padding-left:2px}
.stamp-tip{display:none;flex-direction:column;gap:7px;position:fixed;left:16px;bottom:120px;z-index:7;
 width:min(440px,calc(100vw - 32px));padding:13px 15px 14px;border-radius:14px;color:#fdf3e3;
 background:linear-gradient(180deg,rgba(48,29,20,.97),rgba(24,14,10,.98));
 border:1px solid rgba(255,184,119,.38);box-shadow:0 16px 40px rgba(0,0,0,.5);
 font:600 12px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace;
 transform-origin:bottom left;pointer-events:auto}
.stamp-tip.show{display:flex;animation:tip-in .2s cubic-bezier(.2,.9,.3,1.15) both}
.stamp-tip:after{content:"";position:absolute;left:26px;bottom:-7px;width:12px;height:12px;
 background:rgba(26,15,11,.98);border-right:1px solid rgba(255,184,119,.38);
 border-bottom:1px solid rgba(255,184,119,.38);transform:rotate(45deg)}
.stamp-tip .tip-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.stamp-tip .tip-title{font-size:15px;font-weight:700;color:#ffe6c4;letter-spacing:.02em;text-transform:none}
.stamp-tip .tip-state{font-size:12px;letter-spacing:.04em;color:rgba(253,243,227,.65);margin-left:auto}
.stamp-tip .tip-close{flex:none;width:26px;height:26px;border-radius:50%;border:1px solid rgba(253,243,227,.22);
 background:rgba(255,255,255,.06);color:#fdf3e3;font:700 14px/1 system-ui,sans-serif;cursor:pointer;
 display:grid;place-items:center;padding:0;align-self:flex-start}
.stamp-tip .tip-close:hover{background:rgba(255,255,255,.14)}
.stamp-tip .tip-body{margin:0;font-size:14px;line-height:1.5;font-weight:500;
 color:rgba(253,243,227,.92);text-transform:none;letter-spacing:.01em}
@keyframes tip-in{0%{opacity:0;transform:translateY(8px) scale(.97)}100%{opacity:1;transform:none}}
.stamp-seq{display:none;position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:6;
 align-items:center;gap:6px;padding:21px 16px 9px;border-radius:22px;color:#fdf3e3;
 background:linear-gradient(180deg,rgba(38,23,17,.95),rgba(20,12,9,.98));
 border:1px solid rgba(143,214,255,.5);box-shadow:0 10px 28px rgba(0,0,0,.48);
 backdrop-filter:blur(10px);font:700 14px/1.2 ui-monospace,SFMono-Regular,Menlo,monospace}
.stamp-seq .seq-label{font-size:13px;color:#8fd6ff;letter-spacing:.08em;text-transform:uppercase;margin-right:4px}
.stamp-seq .n{position:relative;display:grid;place-items:center;width:30px;height:30px;border-radius:8px;
 font-size:16px;font-weight:700;background:rgba(253,243,227,.1);color:rgba(253,243,227,.62);
 transition:transform .15s ease}
.stamp-seq .n.done{background:rgba(143,214,255,.22);color:#a9e2ff}
.stamp-seq .n.now{background:#ff9a52;color:#231409;box-shadow:0 0 14px rgba(255,154,82,.7);
 transform:scale(1.14);animation:seq-beat 1.1s ease-in-out infinite}
.stamp-seq .n.now:before{content:"";position:absolute;top:-13px;left:50%;margin-left:-6px;
 border-left:6px solid transparent;border-right:6px solid transparent;border-top:9px solid #ffb877;
 filter:drop-shadow(0 0 6px rgba(255,154,82,.95));animation:seq-point 0.9s ease-in-out infinite}
.stamp-seq .seq-left{margin-left:8px;font-size:13px;font-weight:700;color:#ffd7a8;letter-spacing:.03em;white-space:nowrap}
.stamp-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%) translateY(-14px);
 z-index:7;pointer-events:none;opacity:0;transition:opacity .25s ease,transform .3s cubic-bezier(.2,.9,.3,1.25);
 padding:12px 22px;border-radius:999px;color:#fff7e8;
 background:linear-gradient(180deg,rgba(56,30,18,.96),rgba(28,16,10,.98));
 border:1px solid rgba(255,184,119,.5);box-shadow:0 14px 40px rgba(0,0,0,.5);
 font:700 15px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em;white-space:nowrap}
.stamp-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}
@keyframes seal-pulse{0%,100%{opacity:.45}50%{opacity:1}}
@keyframes seal-press{0%{opacity:0;transform:rotate(calc(var(--tilt,0deg) - 12deg)) scale(1.45)}
 100%{opacity:1;transform:rotate(var(--tilt,0deg)) scale(1)}}
@keyframes seal-flash{0%{opacity:.32;transform:scale(.92)}100%{opacity:0;transform:scale(1.18)}}
@keyframes seq-beat{0%,100%{transform:scale(1.14)}50%{transform:scale(1.04)}}
@keyframes seq-point{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@media(max-width:760px){
 .stamp-book{left:10px;bottom:10px;width:calc(100vw - 20px);padding:10px 11px;gap:7px}
 .stamp-book .book-hint{display:none}
 .stamp-book .goal{font-size:12px}
 .stamp-book .rail{gap:6px}
 .stamp-slot{width:44px}.stamp-slot.award{width:50px}
 .stamp-slot .seal .mark{font-size:19px}.stamp-slot.award .seal .mark{font-size:18px}
 .stamp-slot .cap{font-size:9px}
 .stamp-book .count{font-size:13px}
 .stamp-tip{width:calc(100vw - 20px);padding:11px 12px}
 .stamp-tip .tip-body{font-size:13px}
 .stamp-tip:after{left:20px}
 .stamp-seq{top:62px;gap:4px;padding:13px 10px 7px}
 .stamp-seq .seq-label{display:none}
 .stamp-seq .n{width:24px;height:24px;font-size:13px}
 .stamp-seq .seq-left{font-size:11.5px;margin-left:4px}
 .stamp-toast{top:126px}
 .stamp-toast{font-size:13px;padding:10px 16px;white-space:normal;text-align:center;max-width:92vw}
}
`;

const TILTS = [-7, 5, -5, 7, -6, 6, -9, 9];

export function initStamps(options = {}) {
  const { audio, onProgress } = options;
  const core = options.core || createStampCore();
  const melody = Array.isArray(options.melody) && options.melody.length ? options.melody : CAROL_MELODY;

  function playBell(freq, velocity, delay = 0) {
    if (!audio || typeof audio.bell !== "function") return;
    try {
      if (audio.ctx) audio.bell(audio.ctx.currentTime + delay, freq, velocity);
      else audio.bell(freq, velocity);
    } catch { /* audio must never break stamping */ }
  }

  function ringBell() {
    playBell(1174.66, 0.8);
  }

  /* A short rising fanfare for the two big award stamps. */
  function ringFanfare() {
    playBell(783.99, 1, 0);
    playBell(1046.5, 1, 0.14);
    playBell(1318.5, 1.1, 0.28);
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

  const head = document.createElement("div");
  head.className = "book-head";
  const title = document.createElement("span");
  title.className = "book-title";
  title.textContent = "Stamp book";
  const hint = document.createElement("span");
  hint.className = "book-hint";
  hint.textContent = "click a stamp for its guide";
  head.append(title, hint);
  book.appendChild(head);

  const goal = document.createElement("div");
  goal.className = "goal";
  book.appendChild(goal);

  const tip = document.createElement("div");
  tip.className = "stamp-tip";
  tip.setAttribute("role", "status");
  document.body.appendChild(tip);

  const rail = document.createElement("div");
  rail.className = "rail";
  book.appendChild(rail);

  const seq = document.createElement("div");
  seq.className = "stamp-seq";
  seq.setAttribute("aria-label", "Jingle Bells note order");
  document.body.appendChild(seq);

  const initial = core.getState();
  const slots = new Map();
  initial.stamps.forEach((stamp, i) => {
    const slot = document.createElement("button");
    slot.type = "button";
    slot.className = "stamp-slot" + (stamp.kind === "award" ? " award" : "");
    if (stamp.color) slot.style.setProperty("--ink", stamp.color);
    slot.setAttribute("aria-pressed", "false");
    slot.setAttribute("aria-label", stamp.label);

    const seal = document.createElement("div");
    seal.className = "seal";
    seal.style.setProperty("--tilt", `${TILTS[i % TILTS.length]}deg`);
    seal.innerHTML = SEAL_SVG + `<span class="mark">${stamp.initial}</span>`;

    const cap = document.createElement("div");
    cap.className = "cap";
    cap.textContent = stamp.caption || stamp.label;

    slot.append(seal, cap);
    slot.addEventListener("click", () => toggleTip(stamp.id));
    rail.appendChild(slot);
    slots.set(stamp.id, { slot, cap, seal });
  });

  const countEl = document.createElement("div");
  countEl.className = "count";
  rail.appendChild(countEl);
  document.body.appendChild(book);

  const toast = document.createElement("div");
  toast.className = "stamp-toast";
  toast.setAttribute("role", "status");
  toast.setAttribute("aria-live", "polite");
  document.body.appendChild(toast);
  let toastTimer = 0;

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 3600);
  }

  let state = initial;
  let selectedId = null;

  function stampOf(id) {
    return state.stamps.find((s) => s.id === id);
  }

  function renderTip() {
    if (!selectedId) {
      tip.classList.remove("show");
      tip.textContent = "";
      return;
    }
    const stamp = stampOf(selectedId);
    if (!stamp) { selectedId = null; renderTip(); return; }
    const earnedText = stamp.earned ? "earned \u2713" : "not yet earned";
    const progress = stamp.kind === "award" && !stamp.earned && stamp.caption
      ? ` \u00b7 ${stamp.caption}` : "";

    tip.textContent = "";
    const headRow = document.createElement("div");
    headRow.className = "tip-head";
    const tipTitle = document.createElement("span");
    tipTitle.className = "tip-title";
    tipTitle.textContent = stamp.label;
    const tipState = document.createElement("span");
    tipState.className = "tip-state";
    tipState.textContent = earnedText + progress;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "tip-close";
    close.setAttribute("aria-label", "Close stamp guide");
    close.textContent = "\u00d7";
    close.addEventListener("click", () => toggleTip(selectedId));
    headRow.append(tipTitle, tipState, close);

    const body = document.createElement("p");
    body.className = "tip-body";
    body.textContent = stamp.detail || stamp.hint || "";

    tip.append(headRow, body);

    /* Float just above the book, aligned to its left edge. */
    const r = book.getBoundingClientRect();
    tip.style.left = `${Math.max(10, r.left)}px`;
    tip.style.bottom = `${Math.max(10, innerHeight - r.top + 10)}px`;
    tip.classList.add("show");
  }

  function toggleTip(id) {
    selectedId = selectedId === id ? null : id;
    for (const [slotId, entry] of slots) {
      entry.slot.setAttribute("aria-pressed", slotId === selectedId ? "true" : "false");
    }
    renderTip();
  }

  function renderSeq() {
    const carol = stampOf("carol");
    const housesDone = state.stamps.filter((s) => s.kind === "house" && s.earned).length;
    const noteIndex = typeof carol.doneCount === "number" ? Math.min(carol.doneCount, melody.length) : 0;
    const show = !!carol && !carol.earned && (housesDone >= 6 || noteIndex > 0);
    seq.textContent = "";
    if (!show) { seq.style.display = "none"; return; }
    seq.style.display = "flex";
    const label = document.createElement("span");
    label.className = "seq-label";
    label.textContent = "Jingle Bells:";
    seq.appendChild(label);
    melody.forEach((note, i) => {
      const chip = document.createElement("span");
      chip.className = "n" + (i < noteIndex ? " done" : i === noteIndex ? " now" : "");
      chip.textContent = note;
      seq.appendChild(chip);
    });
    const left = document.createElement("span");
    left.className = "seq-left";
    const remaining = melody.length - noteIndex;
    left.textContent = remaining === 1 ? "1 to go" : `${remaining} to go`;
    seq.appendChild(left);
  }

  function render(next) {
    state = next;
    for (const stamp of state.stamps) {
      const entry = slots.get(stamp.id);
      if (!entry) continue;
      entry.slot.classList.toggle("earned", stamp.earned);
      entry.cap.textContent = stamp.caption || stamp.label;
    }
    const nextOpen = state.stamps.find((s) => !s.earned);
    for (const [id, entry] of slots) {
      entry.slot.classList.toggle("open", !!nextOpen && id === nextOpen.id);
    }

    const housesDone = state.stamps.filter((s) => s.kind === "house" && s.earned).length;
    const stars = stampOf("stars");
    const carol = stampOf("carol");
    let text;
    if (housesDone < 6) {
      text = `Explore: <b>click a house</b> to claim its stamp (${housesDone}/6)`;
    } else if (!stars.earned) {
      text = `Hunt the <b>8 gold stars</b> (${stars.caption.replace("Stars ", "")}) \u00b7 they glow gold`;
    } else if (!carol.earned) {
      text = `Ring the <b>plaza lamps</b> in the order below \u00b7 next note <b>${carol.next || "E"}</b>`;
    } else {
      text = "<b>Every stamp earned</b> \u2014 merry Christmas!";
    }
    goal.innerHTML = text;
    countEl.textContent = `${state.earnedCount}/${state.total}`;
    renderSeq();
    renderTip();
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
      const stamp = fresh[fresh.length - 1];
      if (stamp.kind === "award") {
        ringFanfare();
        showToast(`\u2728 ${stamp.label} stamp earned \u2014 ${stamp.initial}`);
      } else {
        ringBell();
        showToast(`${stamp.initial} \u00b7 ${stamp.label} stamp earned`);
      }
      if (typeof onProgress === "function") onProgress(result.state);
    }
    return result;
  }

  return {
    core,
    visitHouse: (id) => after(core.visitHouse(id)),
    setStars: (found, total) => after(core.setStars(found, total)),
    setCarol: (idx, total, next) => after(core.setCarol(idx, total, next)),
    destroy() {
      book.remove();
      tip.remove();
      seq.remove();
      toast.remove();
      style.remove();
    }
  };
}
