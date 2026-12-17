#!/usr/bin/env node
// Structured, read-only view of the work tracker (r7-backlog). Zero dependencies.
// It answers "where does the work stand" with the same structure every time, so an agent reports
// from data instead of searching and interpreting the tracker itself.
//
// Usage:
//   node backlog.mjs <command> [ref] [--mode github|file|auto] [--file docs/backlog.md]
//                    [--repo OWNER/REPO] [--format text|json]
// Commands:
//   overview        every open epic: progress, blockers, next issue, questions waiting (the author's default view)
//   next            the deterministic selection: active epic, next eligible issue, why
//   epic <ref>      one epic and its issues in order, with state and blockers
//   issue <ref>     one issue card: acceptance, dependencies, attempts, question
//   blocked         questions waiting for the author, grouped by epic
//   check           structure problems (exit 1 on errors)
//   size            classify a request from facts about it: direct, issue, or epic (no tracker access needed)
//                   flags: --modules N --files N --acceptances N --sessions N --contract --schema --dependency
//                   --design --unknown [--user direct|issue|epic, only when the author said so]
// Global: --timeout SECONDS stops a slow tracker read with exit 2 (progress lines go to stderr).
//   plan <file>     validate a plan (epic + issues + dependencies, JSON) and show the structure; with --apply,
//                   create it in the tracker (GitHub: epic, sub-issues, blocked-by links; File: a new phase).
//                   An open epic with the same title is refused unless --allow-duplicate.
// <ref> is #12 or 12 (GitHub) or P1 / P1-T2 (file). Names in output are always
// "Epic <ref> - <title>" and "Issue <ref> - <title>"; JSON carries them as `label` and `line`.
// Exit codes: 0 ok, 1 `check` found errors, 2 bad usage or tracker unreachable.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const argv = process.argv.slice(2);
const die = (m) => { console.error(`error: ${m}`); process.exit(2); };
// bad input must end as a one-line error and exit 2, never a stack trace
process.on("uncaughtException", (e) => { console.error(`error: ${e?.message ?? e}`); process.exit(2); });
const VALUE = ["--mode", "--file", "--repo", "--format", "--modules", "--files", "--acceptances", "--sessions", "--user", "--timeout"];
const BOOL = ["--contract", "--schema", "--dependency", "--design", "--unknown", "--apply", "--allow-duplicate"];
const opts = new Map();
const pos = [];
for (let i = 0; i < argv.length; i++) {
  if (VALUE.includes(argv[i])) {
    if (i + 1 >= argv.length || argv[i + 1].startsWith("--")) die(`${argv[i]} needs a value`);
    opts.set(argv[i], argv[++i]);
  } else if (BOOL.includes(argv[i])) opts.set(argv[i], true);
  else if (argv[i].startsWith("--")) die(`unknown option: ${argv[i]}`);
  else pos.push(argv[i]);
}
const command = pos[0];
const ref = pos[1];
const COMMANDS = ["overview", "next", "epic", "issue", "blocked", "check", "size", "plan"];
if (!COMMANDS.includes(command)) die(`usage: backlog.mjs <${COMMANDS.join("|")}> [ref] [--mode github|file|auto] [--file path] [--repo O/R] [--format text|json]`);
if (["epic", "issue"].includes(command) && !ref) die(`${command} needs a reference (for example #12 or P1-T2)`);
if (command === "plan" && !ref) die("plan needs the path of a plan file (JSON)");
const format = opts.get("--format") ?? "text";
if (!["text", "json"].includes(format)) die(`--format must be text or json, got "${format}"`);

// ---------- text helpers ----------
const clip = (s, n = 110) => {
  const t = (s || "").replace(/\s+/g, " ").trim();
  if (t.length <= n) return t;
  const cut = t.slice(0, n - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 30))}…`;
};
const section = (body, name) => {
  const m = new RegExp(`^#{1,4}\\s*${name}\\s*$([\\s\\S]*?)(?=^#{1,4}\\s|(?![\\s\\S]))`, "im").exec(body || "");
  return m ? m[1].trim() : "";
};
const hasSection = (body, name) => new RegExp(`^#{1,4}\\s*${name}\\s*$`, "im").test(body || "");
const firstLine = (s) => (s || "").split("\n").map((l) => l.replace(/^[-*>\s]+/, "").trim()).find(Boolean) || "";
const isTbd = (s) => !s || /^\s*(tbd|todo)\b/i.test(s) || /^<.*>$/.test(s.trim());

// ---------- model ----------
// Epic:  { ref, title, summary, gate, state: open|closed, blockedBy: [ref], issues: [Issue], order }
// Issue: { ref, title, summary, state: open|closed, labels: [], status, deps: [ref], acceptance, attempts, question, epic }
function finish(epics, extra = {}) {
  const byRef = new Map();
  for (const s of extra.stubs ?? []) {
    Object.assign(s, { num: Number(String(s.ref).slice(1)), deps: [], openBlockers: [], labels: [], status: "todo", eligibility: "eligible", attempts: 0, acceptance: "", summary: s.title, line: `${s.label}: ${s.title}`, epic: null, question: "" });
    byRef.set(s.ref, s);
  }
  for (const o of extra.orphans ?? []) {
    Object.assign(o, { label: `Issue ${o.ref} - ${o.title}`, line: `Issue ${o.ref} - ${o.title}: ${o.summary}`, epic: null, openBlockers: [],
      eligibility: o.status === "needs-refinement" ? "needs-refinement" : o.status === "blocked" ? "blocked-on-author" : o.status === "doing" ? "in-progress" : "eligible" });
    byRef.set(o.ref, o);
  }
  for (const e of epics) { byRef.set(e.ref, e); for (const i of e.issues) byRef.set(i.ref, i); }
  const openEpics = epics.filter((e) => e.state === "open");
  // a row of a closed phase may be gone (the file keeps only the gate evidence): a dependency on it counts as done
  const gone = (d) => epics.some((e) => e.state === "closed" && String(d).toLowerCase().startsWith(`${e.ref.toLowerCase()}-`));
  for (const e of epics) {
    e.label = `Epic ${e.ref} - ${e.title}`;
    for (const i of e.issues) {
      i.epic = e.ref;
      i.label = `Issue ${i.ref} - ${i.title}`;
      i.line = `${i.label}: ${i.summary}`;
      i.openBlockers = i.deps.filter((d) => (!byRef.has(d) && !gone(d)) || byRef.get(d)?.state === "open"); // a dependency that does not exist cannot be treated as done
      i.eligibility = i.state !== "open" ? "closed"
        : i.status === "needs-refinement" ? "needs-refinement"
        : i.status === "blocked" ? "blocked-on-author"
        : i.openBlockers.length ? "blocked-by-issue"
        : i.status === "doing" ? "in-progress" : "eligible";
    }
    e.openBlockers = e.blockedBy.filter((d) => (!byRef.has(d) && !gone(d)) || byRef.get(d)?.state === "open");
    e.done = e.issues.filter((i) => i.state === "closed").length;
    e.total = e.issues.length;
  }
  const active = openEpics.filter((e) => !e.openBlockers.length).sort((a, b) => a.order - b.order)[0] ?? null;
  for (const e of epics) {
    e.status = e.state === "closed" ? "done"
      : e.openBlockers.length ? "waiting"
      : e === active ? (e.total && e.done === e.total ? "gate-pending" : "active")
      : "queued";
    const progress = `${e.done}/${e.total} issues done`;
    e.line = `${e.label} [${e.status}, ${progress}]${e.summary ? `: ${e.summary}` : ""}`;
  }
  return { epics, byRef, active, gone, ...extra };
}

// ---------- GitHub backend ----------
function sh(cmd, args, env, timeout) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024, ...(timeout ? { timeout } : {}) });
}
let ghEnv = {};
const FAKE = process.env.R7_BACKLOG_GH_FAKE; // test hook: a node script that stands in for gh
const TIMEOUT = opts.has("--timeout") ? Number(opts.get("--timeout")) : 0;
if (opts.has("--timeout") && !(Number.isInteger(TIMEOUT) && TIMEOUT > 0)) die("--timeout must be a whole number of seconds");
const started = Date.now();
const progress = (m) => console.error(`[${Math.round((Date.now() - started) / 1000)}s] ${m}`);
const gh = (args) => {
  let left;
  if (TIMEOUT) { left = TIMEOUT * 1000 - (Date.now() - started); if (left <= 0) die(`--timeout ${TIMEOUT}s reached while reading the tracker; raise it or run in the background`); }
  try { return FAKE ? sh(process.execPath, [FAKE, ...args], ghEnv, left) : sh("gh", args, ghEnv, left); }
  catch (e) { if (e.code === "ETIMEDOUT") die(`--timeout ${TIMEOUT}s reached while reading the tracker; raise it or run in the background`); throw e; }
};
const ghJson = (path) => JSON.parse(gh(["api", path]));
function ghList(path) {
  const sep = path.includes("?") ? "&" : "?";
  const out = gh(["api", `${path}${sep}per_page=100`, "--paginate", "--jq", ".[] | tojson"]);
  return out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
}
function repoFromRemote() {
  try {
    const url = sh("git", ["remote", "get-url", "origin"]).trim();
    const m = /github\.com[:/]([^/]+)\/([^/\s]+?)(?:\.git)?\/?$/.exec(url);
    return m ? `${m[1]}/${m[2]}` : null;
  } catch { return null; }
}
function preflight(repo) {
  // The active gh account is often the wrong one. Try it, then every logged-in account via GH_TOKEN
  // for this process only; the machine-wide login is never changed.
  const probe = () => { try { gh(["api", `repos/${repo}`, "--jq", ".full_name"]); return true; } catch { return false; } };
  if (probe()) return;
  if (FAKE) die(`cannot reach ${repo} through the test hook`);
  let accounts = [];
  try { accounts = [...new Set([...sh("gh", ["auth", "status"]).matchAll(/account (\S+)/g)].map((m) => m[1]))]; } catch (e) { accounts = [...String(e.stdout || "").matchAll(/account (\S+)/g)].map((m) => m[1]); }
  for (const a of accounts) {
    try {
      const token = sh("gh", ["auth", "token", "--user", a]).trim();
      ghEnv = { GH_TOKEN: token };
      if (probe()) { console.error(`note: using gh account ${a} through GH_TOKEN for this run; the machine-wide login is unchanged`); return; }
    } catch { /* try the next account */ }
  }
  ghEnv = {};
  die(`cannot reach ${repo} with any logged-in gh account (a "not found" here means the wrong account, not a missing repo)`);
}
function loadGithub(repoOpt) {
  const repo = repoOpt || repoFromRemote();
  if (!repo) die("cannot find the GitHub repo: pass --repo OWNER/REPO");
  preflight(repo);
  const names = (x) => (x.labels || []).map((l) => (typeof l === "string" ? l : l.name));
  progress(`reading issues of ${repo}`);
  const all = ghList(`repos/${repo}/issues?state=all`).filter((i) => !i.pull_request);
  const epicIssues = all.filter((i) => names(i).includes("epic"));
  const inEpic = new Set();
  const stubs = [];
  const toIssue = (x) => {
    const labels = names(x);
    const acceptance = section(x.body, "Acceptance");
    const status = labels.includes("doing") ? "doing" : labels.includes("blocked") ? "blocked"
      : labels.includes("needs-refinement") || isTbd(acceptance) ? "needs-refinement" : "todo";
    return { ref: `#${x.number}`, num: x.number, id: x.id, title: x.title, summary: clip(firstLine(section(x.body, "Task") || x.body)) || x.title,
      state: x.state === "open" ? "open" : "closed", labels, status: x.state === "open" ? status : "done", acceptance, attempts: 0, question: "", deps: [], url: x.html_url,
      missingSections: ["Task", "Acceptance", "Invariants", "Context"].filter((n) => !hasSection(x.body, n)), noDeps: x.issue_dependencies_summary?.total_blocked_by === 0 };
  };
  const epics = epicIssues.sort((a, b) => a.number - b.number).map((x, order) => {
    progress(`epic #${x.number} (${order + 1}/${epicIssues.length})`);
    const subs = ghList(`repos/${repo}/issues/${x.number}/sub_issues`).map((s) => { inEpic.add(s.number); return toIssue(s); });
    // only open blockers matter; one that is not an epic or a sub-issue here is kept as a stub so it still blocks
    const blockedBy = (n) => ghList(`repos/${repo}/issues/${n}/dependencies/blocked_by`).filter((b) => b.state === "open").map((b) => {
      stubs.push({ ref: `#${b.number}`, title: b.title, state: "open", label: `Issue #${b.number} - ${b.title}` });
      return `#${b.number}`;
    });
    for (const i of subs) if (i.state === "open" && !i.noDeps) i.deps = blockedBy(i.num); // the API says when an issue has no blockers: skip its call
    return { ref: `#${x.number}`, num: x.number, title: x.title, summary: clip(firstLine(section(x.body, "Goal") || x.body)),
      gate: section(x.body, "Epic gate"), scopeGuard: section(x.body, "Scope guard"), noDesignReason: section(x.body, "No design reason"), state: x.state === "open" ? "open" : "closed",
      blockedBy: x.state === "open" ? blockedBy(x.number) : [], issues: subs, order, url: x.html_url };
  });
  const orphans = all.filter((i) => i.state === "open" && !names(i).includes("epic") && !inEpic.has(i.number)).map(toIssue);
  const known = (r) => epics.some((e) => e.ref === r || e.issues.some((i) => i.ref === r)) || orphans.some((o) => o.ref === r);
  const model = finish(epics, { stubs: stubs.filter((s, k, a) => !known(s.ref) && a.findIndex((x) => x.ref === s.ref) === k), orphans });
  // questions and attempts only for issues that need them (one comments call each)
  const detail = (i) => {
    const cs = ghList(`repos/${repo}/issues/${i.num}/comments`).map((c) => c.body || "");
    i.detailed = true;
    i.attempts = cs.filter((b) => /^Attempt\b/.test(b)).length;
    const q = [...cs].reverse().find((b) => /^Question:/i.test(b));
    i.question = q ? clip(q.replace(/^Question:\s*/i, ""), 240) : "";
    i.answered = !!q && cs.slice(cs.lastIndexOf(q) + 1).some((b) => /^\[stated\]/.test(b));
  };
  for (const e of epics) for (const i of e.issues) if (i.state === "open" && (i.status === "blocked" || i.status === "doing")) detail(i);
  model.detail = detail;
  model.orphans = orphans;
  model.kind = "github";
  return model;
}

// ---------- File backend ----------
function loadFile(file) {
  const p = resolve(file);
  let text = "";
  if (existsSync(p)) {
    try { text = readFileSync(p, "utf8"); } catch (e) { die(`cannot read ${p}: ${e.message}`); }
  } else if (command !== "plan") die(`backlog file not found: ${p}`);
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const epics = [];
  const problems = [];
  const seenIds = new Map();
  let cur = null;
  let cols = null;
  // a cell may hold an escaped pipe (\\|); split on the others
  const cells = (l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, "|").trim());
  const refOf = (x) => (/^\d+$/.test(x) ? `P${x}` : x);
  for (const line of lines) {
    // only "## Phase <n> - title" and "## Epic <n> - title" headings are epics; any other heading is ignored
    const h = /^##\s+((?:phase|epic)\s+([\w.-]+)\s*[-—:–]\s*(.+?))\s*$/i.exec(line);
    if (h) {
      const closed = /\((done|closed)\)|✅/i.test(h[1]);
      cur = { ref: refOf(h[2]), title: h[3].replace(/\((done|closed)\)|✅/gi, "").trim(),
        summary: "", gate: "", scopeGuard: "", state: closed ? "closed" : "open", blockedBy: [], issues: [], order: epics.length, hasTable: false };
      if (epics.some((e) => e.ref === cur.ref)) problems.push({ severity: "error", ref: `Epic ${cur.ref} - ${cur.title}`, message: "duplicate phase reference" });
      epics.push(cur); cols = null; continue;
    }
    if (/^##\s/.test(line)) { cur = null; cols = null; continue; } // some other section: not part of any phase
    if (!cur) continue;
    const gate = /^\**\s*(?:phase dod|epic gate|gate)\s*:?\**\s*:?\s*(.+)$/i.exec(line);
    if (gate) { cur.gate = gate[1].replace(/\*+/g, "").trim(); continue; }
    const dep = /^\**\s*(?:depends on|blocked by)\s*:?\**\s*:?\s*(.+)$/i.exec(line);
    if (dep) { cur.blockedBy = dep[1].split(/[,;\s]+/).filter((x) => x && !/^([-—–]|none|n\/a)$/i.test(x)).map(refOf); cur.explicitDeps = true; continue; }
    if (line.startsWith("|")) {
      const c = cells(line);
      if (c.every((x) => /^:?-+:?$/.test(x))) continue;
      if (c.some((x) => /^id$/i.test(x)) && c.some((x) => /^status$/i.test(x))) { cols = c.map((x) => x.toLowerCase()); cur.hasTable = true; continue; }
      if (!cols) continue;
      const get = (n) => c[cols.indexOf(n)] ?? "";
      const id = get("id");
      if (!id) continue;
      const taskText = get("task");
      const accept = get("acceptance");
      const status = get("status").toLowerCase();
      const deps = get("deps").split(/[,;\s/]+/).filter((x) => x && !/^([-—–]|none|n\/a|and|&)$/i.test(x));
      // a question may sit in its own column, in a cell of its own, or at the end of the Task cell
      const inTask = /\s*\bQuestion:\s*(.+)$/i.exec(taskText);
      const qcell = get("question") || get("notes") || c.find((x) => /^question:/i.test(x)) || (inTask ? inTask[1] : "");
      const plainTask = inTask ? taskText.slice(0, inTask.index).trim() : taskText;
      const label = `Issue ${id} - ${clip(plainTask.split(/[.:;]\s/)[0].replace(/[.:;]+$/, ""), 70) || id}`;
      if (seenIds.has(id)) problems.push({ severity: "error", ref: label, message: `duplicate id ${id} (also in ${seenIds.get(id)})` });
      seenIds.set(id, cur.ref);
      if (!["todo", "doing", "done", "blocked"].includes(status)) problems.push({ severity: "warn", ref: label, message: `status "${status}" is not one of todo, doing, done, blocked; it is treated as todo` });
      cur.issues.push({ ref: id, title: clip(plainTask.split(/[.:;]\s/)[0].replace(/[.:;]+$/, ""), 70) || id, summary: clip(plainTask), state: status === "done" ? "closed" : "open",
        labels: [get("scope")].filter((x) => x && !/^[-—–]$/.test(x)), status: status === "done" ? "done" : isTbd(accept) && status !== "doing" ? "needs-refinement" : status === "blocked" ? "blocked" : status === "doing" ? "doing" : "todo",
        deps, acceptance: accept, attempts: Number(get("attempts")) || 0, question: clip(qcell.replace(/^question:\s*/i, "").replace(/\[stated\].*$/i, ""), 240), answered: /\[stated\]/i.test(qcell) });
    }
  }
  // references are matched case-insensitively
  const ids = new Map([...epics.map((e) => e.ref), ...epics.flatMap((e) => e.issues.map((i) => i.ref))].map((r) => [r.toLowerCase(), r]));
  for (const e of epics) { e.blockedBy = e.blockedBy.map((d) => ids.get(d.toLowerCase()) ?? d); for (const i of e.issues) i.deps = i.deps.map((d) => ids.get(d.toLowerCase()) ?? d); }
  // a phase heading with no table is closed (the file keeps only its gate evidence); phases are ordered
  for (let k = 0; k < epics.length; k++) {
    const e = epics[k];
    if (!e.hasTable && !e.issues.length) e.state = "closed";
    if (e.issues.length && e.issues.every((i) => i.state === "closed") && /pass|green|ok|evidence/i.test(e.gate)) e.state = "closed";
    if (!e.explicitDeps && k > 0) e.blockedBy = [epics[k - 1].ref];
    e.summary = "";
  }
  const model = finish(epics);
  model.detail = () => {};
  model.orphans = [];
  model.parseProblems = problems;
  model.kind = "file";
  return model;
}

// ---------- size: classify a request before any work starts ----------
function sizeWork() {
  const num = (k, d) => {
    const v = opts.get(k);
    if (v === undefined) return d;
    if (!/^\d+$/.test(String(v))) die(`${k} must be a non-negative integer`);
    return Number(v);
  };
  const s = { modules: num("--modules", 1), files: num("--files", 1), acceptances: num("--acceptances", 1), sessions: num("--sessions", 1),
    contract: !!opts.get("--contract"), schema: !!opts.get("--schema"), dependency: !!opts.get("--dependency"), design: !!opts.get("--design"), unknown: !!opts.get("--unknown") };
  const epic = [];
  const issue = [];
  if (s.modules >= 2) epic.push(`touches ${s.modules} modules or contexts`);
  if (s.contract) epic.push("changes a contract, port, or public interface");
  if (s.schema) epic.push("changes a data schema or migration");
  if (s.dependency) epic.push("adds a dependency or subsystem");
  if (s.design) epic.push("needs a design decision between real alternatives");
  if (s.acceptances >= 3) epic.push(`needs ${s.acceptances} independent acceptance checks`);
  if (s.sessions >= 2) epic.push("will take more than one session");
  if (s.files >= 12) epic.push(`about ${s.files} files change`);
  if (s.unknown && s.modules >= 2) epic.push("the cause or approach is unknown and spans modules");
  if (s.acceptances === 2) issue.push("two acceptance checks");
  if (s.files >= 4 && s.files < 12) issue.push(`about ${s.files} files change`);
  if (s.unknown && !epic.length) issue.push("the cause or approach is unknown: investigate as one tracked issue, then size again");
  let cls = epic.length ? "epic" : issue.length ? "issue" : "direct";
  const reasons = epic.length ? epic : issue.length ? issue : ["one acceptance, one module, a few files, no design decision, no contract or schema change"];
  const user = opts.get("--user");
  let overridden = null;
  if (user !== undefined) {
    if (!["direct", "issue", "epic"].includes(user)) die("--user must be direct, issue, or epic");
    if (user !== cls) overridden = { from: cls, to: user, ignoredSignals: reasons };
    cls = user;
  }
  const NEXT = {
    direct: ["Do it now in one r7-pdca loop: acceptance and baseline first, then check. No tracker item.", "If it grows past one loop or touches a second module, size it again."],
    issue: ["Create one issue (task, acceptance, invariants, context): under its epic if one exists, otherwise on its own.", "Do it in one r7-pdca loop and close it with the acceptance evidence."],
    epic: ["Do not start implementation.",
      "Write the plan file (epic goal, gate, scope guard; issues with acceptance and dependencies) and run: backlog.mjs plan <file>",
      s.design || s.unknown ? "Include a design issue (kind: design) first, and make the implementation issues wait on it." : "Include a design issue, or state in epic.noDesignReason why the approach is already settled.",
      "Fix every error it prints, then run it again with --apply. Report the new epic to the author by name, then start the first eligible issue."],
  };
  return { class: cls, reasons, signals: s, overridden, next: NEXT[cls] };
}
if (command === "size") {
  const r = sizeWork();
  if (format === "json") console.log(JSON.stringify(r, null, 2));
  else {
    console.log(`Sizing: ${r.class.toUpperCase()} - ${r.reasons.join("; ")}`);
    if (r.overridden) console.log(`  the author asked for ${r.overridden.to}; the signals said ${r.overridden.from}. Say so in the plan and keep to the author's choice.`);
    for (const n of r.next) console.log(`  - ${n}`);
  }
  process.exit(0);
}

// ---------- load ----------
const mode = opts.get("--mode") ?? "auto";
if (!["github", "file", "auto"].includes(mode)) die(`--mode must be github, file, or auto, got "${mode}"`);
const filePath = opts.get("--file") ?? "docs/backlog.md";
let model;
try {
  // auto: an explicit --file means file mode; otherwise GitHub when the repo has a GitHub remote, else the file
  const useFile = mode === "file" || (mode === "auto" && (opts.has("--file") || (!FAKE && !opts.get("--repo") && !repoFromRemote())));
  model = useFile ? loadFile(filePath) : loadGithub(opts.get("--repo"));
} catch (e) {
  if (e.status !== undefined || e.stderr) die(`tracker query failed: ${String(e.stderr || e.message).trim().split("\n")[0]}`);
  throw e;
}

// ---------- commands ----------
const q = (i) => ({ ref: i.ref, label: i.label, line: i.line, question: i.question, epic: i.epic, answered: !!i.answered });
const lookup = (r) => { const s = String(r).trim(); return model.byRef.get(s) ?? (/^\d+$/.test(s) ? model.byRef.get(`#${s}`) ?? model.byRef.get(`P${s}`) : undefined); };
const labelOf = (r) => model.byRef.get(r)?.label ?? `(missing) ${r}`;
const issueCard = (i) => {
  if (i.state === "open" && !i.detailed && model.kind === "github") model.detail(i);
  return { ref: i.ref, label: i.label, line: i.line, epic: i.epic, epicLabel: i.epic ? model.byRef.get(i.epic)?.label ?? i.epic : "none (not in an epic)", state: i.state, status: i.status, eligibility: i.eligibility, labels: i.labels,
    acceptance: i.acceptance || "TBD", blockedBy: i.openBlockers.map(labelOf), attempts: i.attempts, question: i.question, url: i.url };
};
// withIssues: the full list (epic command only). The epic-level views omit it, and its attempt counts are filled in on demand.
const epicCard = (e, withIssues = false) => ({ ref: e.ref, label: e.label, line: e.line, status: e.status, progress: { done: e.done, total: e.total }, summary: e.summary, gate: e.gate || "TBD",
  blockedBy: e.openBlockers.map(labelOf), url: e.url,
  ...(withIssues ? { issues: e.issues.map((i) => ({ ref: i.ref, label: i.label, line: i.line, state: i.state, status: i.status, eligibility: i.eligibility,
    blockedBy: i.openBlockers.map(labelOf), attempts: i.attempts })) } : {}) });
function select() {
  const e = model.active;
  if (!e) {
    const open = model.epics.filter((x) => x.state === "open");
    return { activeEpic: null, issue: null, why: open.length ? "every open epic is waiting on another open epic" : "no open epic", actions: open.length ? ["close or unblock the epic that blocks the others"] : ["plan the next epic, or stop"] };
  }
  const issues = e.issues.filter((i) => i.state === "open");
  const pick = issues.find((i) => i.eligibility === "in-progress") ?? issues.find((i) => i.eligibility === "eligible");
  if (pick) {
    const card = issueCard(pick);
    return { activeEpic: epicCard(e), issue: card, resume: pick.eligibility === "in-progress",
      why: `${e.label} is the first open epic with no open blocker; ${pick.label} is ${pick.eligibility === "in-progress" ? "already marked doing" : "the first open issue with no open blocker, acceptance defined, and not blocked"}` };
  }
  const refine = issues.filter((i) => i.eligibility === "needs-refinement").map((i) => i.label);
  const waiting = issues.filter((i) => i.eligibility === "blocked-on-author").map((i) => i.label);
  const actions = [];
  if (!issues.length) actions.push(`run the epic gate for ${e.label}: ${e.gate || "TBD"}`);
  if (refine.length) actions.push(`refine: ${refine.join("; ")}`);
  if (waiting.length) actions.push(`waiting for the author: ${waiting.join("; ")}`);
  const other = model.epics.find((x) => x.state === "open" && x !== e && !x.openBlockers.length && x.issues.some((i) => i.eligibility === "eligible"));
  if (other) actions.push(`${other.label} has eligible work; report it and move on`);
  return { activeEpic: epicCard(e), issue: null, why: `nothing is eligible in ${e.label}`, actions };
}
// A ready-to-fill decision request: the tool writes the identity, context, question, and what continues meanwhile;
// the agent fills Options and Recommendation (and must not leave the placeholders in).
const waiting = () => {
  const meanwhile = (e) => { const n = e.issues.find((i) => i.eligibility === "in-progress") ?? e.issues.find((i) => i.eligibility === "eligible"); return n ? n.label : "nothing else is eligible in this epic"; };
  return model.epics.flatMap((e) => e.issues.filter((i) => i.state === "open" && i.status === "blocked" && !i.answered).map((i) => ({ ...q(i),
    request: [`Decision needed - ${i.label}   (${e.label})`, `Context: ${i.summary}`, `Question: ${i.question || "<one specific, answerable sentence>"}`,
      "Options: A <...>  |  B <...>", "Recommendation: <A or B, and why in a few words>", `Meanwhile: ${meanwhile(e)}`].join("\n") })));
};
function check() {
  const out = [...(model.parseProblems ?? [])];
  const add = (severity, ref, msg) => out.push({ severity, ref, message: msg });
  for (const e of model.epics) {
    if (e.state === "open" && isTbd(e.gate)) add("warn", e.label, "epic has no machine-checkable gate");
    for (const d of e.blockedBy) if (!model.byRef.has(d)) add("error", e.label, `depends on unknown ${d}`);
    if (e.state === "open" && !e.issues.length) add("warn", e.label, "open epic with no issues");
    if (e.state === "closed" && e.issues.some((i) => i.state === "open")) add("error", e.label, "epic is closed but has open issues");
    if (e.state === "open" && e.total && e.done === e.total) add("info", e.label, "all issues are closed: run the epic gate, then close the epic");
    if (model.kind === "github" && e.state === "open") {
      const designs = e.issues.filter((i) => i.labels.includes("design"));
      if (e.total > 1 && !designs.length && !e.noDesignReason) add("error", e.label, "epic has more than one issue but no design issue (label design) and no \"## No design reason\" section; create epics with backlog.mjs plan <file> --apply, not gh issue create");
      const openDesign = designs.find((i) => i.state === "open");
      if (openDesign) for (const i of e.issues) if (i.state === "open" && !i.labels.includes("design") && (i.status === "doing" || i.attempts > 0)) add("warn", i.label, `started while the design issue ${openDesign.ref} is still open; the author approves the design before implementation starts`);
    }
    const doing = e.issues.filter((i) => i.status === "doing");
    if (doing.length > 1) add("warn", e.label, `${doing.length} issues marked doing; one issue per loop (${doing.map((i) => i.ref).join(", ")})`);
    for (const i of e.issues) {
      if (i.state === "closed" && i.deps.some((d) => model.byRef.get(d)?.state === "open")) add("warn", i.label, "is done but depends on an issue that is still open");
      if (i.state !== "open") continue;
      if (i.missingSections?.length) add("warn", i.label, `body lacks ${i.missingSections.map((n) => `## ${n}`).join(", ")}; plan --apply writes these sections`);
      if (isTbd(i.acceptance) && !i.labels.includes("needs-refinement") && model.kind === "github") add("error", i.label, "acceptance is missing or TBD and the issue is not labeled needs-refinement");
      if (i.status === "blocked" && !i.question) add("error", i.label, "blocked without a recorded question");
      for (const d of i.deps) if (!model.byRef.has(d) && !model.gone(d)) add("error", i.label, `depends on unknown ${d}`);
    }
  }
  for (const o of model.orphans) add("warn", o.label, "open issue with no epic");
  if (!existsSync(resolve("tools/backlog.mjs")) && !/[\\/]tools[\\/]backlog\.mjs$/.test(process.argv[1] ?? "")) add("warn", "setup", "tools/backlog.mjs is missing in this repo: copy it from the r7-backlog skill's scripts/ (first use)");
  const agents = existsSync(resolve("AGENTS.md")) ? readFileSync(resolve("AGENTS.md"), "utf8") : null;
  if (agents === null) add("warn", "setup", "AGENTS.md is missing: add the r7-backlog tracker rule");
  else if (!/backlog\.mjs/.test(agents)) add("warn", "setup", "AGENTS.md has no r7-backlog tracker rule (it should name backlog.mjs and say to create epics only with plan --apply)");
  else if (!/plan\b[^\n]*--apply/.test(agents)) add("warn", "setup", "AGENTS.md tracker rule is out of date: add that epics and issues are created only with backlog.mjs plan <file> --apply, never raw gh issue create (see the r7-backlog skill)");
  // dependency cycles (issues and epics)
  const edges = (r) => (model.byRef.get(r)?.deps ?? model.byRef.get(r)?.blockedBy ?? []);
  const seen = new Set(), stack = new Set();
  const visit = (r, path) => {
    if (stack.has(r)) { add("error", model.byRef.get(r)?.label ?? r, `dependency cycle: ${[...path, r].join(" -> ")}`); return; }
    if (seen.has(r)) return;
    seen.add(r); stack.add(r);
    for (const d of edges(r)) if (model.byRef.has(d)) visit(d, [...path, r]);
    stack.delete(r);
  };
  for (const e of model.epics) { visit(e.ref, []); for (const i of e.issues) visit(i.ref, []); }
  return out;
}

// ---------- plan: validate, show, and create an epic with its issues ----------
const cell = (s) => String(s ?? "").replace(/\s+/g, " ").replace(/\|/g, "\\|").trim();
function planCommand() {
  let plan;
  try { plan = JSON.parse(readFileSync(resolve(ref), "utf8").replace(/^\uFEFF/, "")); } catch (e) { die(`cannot read plan ${ref}: ${e.message}`); }
  const errors = [];
  const warnings = [];
  const err = (m) => errors.push(m);
  const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);
  const str = (v) => typeof v === "string" && v.trim() !== "";
  const strArr = (v) => v === undefined || (Array.isArray(v) && v.every((x) => typeof x === "string"));
  const oneLine = (v) => typeof v === "string" && !/[\r\n]/.test(v);
  if (!isObj(plan)) die("the plan must be a JSON object with \"epic\" and \"issues\"");
  if (!isObj(plan.epic)) err("epic must be an object");
  const E = isObj(plan.epic) ? plan.epic : {};
  if (!Array.isArray(plan.issues)) err("issues must be an array");
  const issues = (Array.isArray(plan.issues) ? plan.issues : []).filter((i, k) => isObj(i) || (err(`issues[${k}] must be an object`), false));
  const deps = (i) => (Array.isArray(i.blockedBy) ? i.blockedBy.filter((x) => typeof x === "string") : []);
  const edeps = Array.isArray(E.blockedBy) ? E.blockedBy.filter((x) => typeof x === "string") : [];
  if (!str(E.title)) err("epic.title is required");
  else if (!oneLine(E.title)) err("epic.title must be a single line");
  if (!str(E.goal)) err("epic.goal is required");
  if (!str(E.gate) || isTbd(E.gate)) err("epic.gate must be a machine-checkable condition (a command and its expected result), not TBD");
  else if (!oneLine(E.gate)) err("epic.gate must be a single line");
  for (const k of ["scopeGuard", "noDesignReason"]) if (E[k] !== undefined && typeof E[k] !== "string") err(`epic.${k} must be a string`);
  if (!strArr(E.blockedBy)) err("epic.blockedBy must be an array of strings");
  if (!strArr(E.labels)) err("epic.labels must be an array of strings");
  for (const l of Array.isArray(E.labels) ? E.labels : []) if (/[,\n]/.test(String(l))) err(`epic label "${l}" must not contain a comma or newline`);
  if (!issues.length) err("a plan needs at least one issue");
  const keys = new Set();
  for (const [k, i] of issues.entries()) {
    const where = `issues[${k}]${str(i.key) ? ` (${i.key})` : ""}`;
    if (!str(i.key)) err(`${where}: key is required`);
    else if (keys.has(i.key)) err(`${where}: duplicate key`);
    keys.add(i.key);
    if (!str(i.title)) err(`${where}: title is required`);
    else if (!oneLine(i.title)) err(`${where}: title must be a single line`);
    if (!str(i.task)) err(`${where}: task is required`);
    if (!str(i.acceptance)) err(`${where}: acceptance is required (write TBD - <what is missing> if it cannot be defined yet)`);
    for (const f of ["invariants", "context"]) if (i[f] !== undefined && typeof i[f] !== "string") err(`${where}: ${f} must be a string`);
    if (!strArr(i.blockedBy)) err(`${where}: blockedBy must be an array of strings`);
    if (!strArr(i.labels)) err(`${where}: labels must be an array of strings`);
    for (const l of Array.isArray(i.labels) ? i.labels : []) if (/[,\n]/.test(String(l))) err(`${where}: label "${l}" must not contain a comma or newline`);
    if (i.kind === "design" && isTbd(i.acceptance)) err(`${where}: a design issue needs a real acceptance (for example: the ADR or spec exists, docs checks pass, and the author approves; name the owner and the cue)`);
    if (i.kind !== undefined && i.kind !== "design") err(`${where}: kind must be "design" or omitted`);
  }
  const keyed = new Map(issues.filter((i) => str(i.key)).map((i) => [i.key, i]));
  const existing = (r) => !!lookup(r);
  for (const i of issues) for (const d of deps(i)) if (!keyed.has(d) && !existing(d)) err(`issue ${i.key}: blockedBy "${d}" is neither a key in this plan nor an existing issue or epic`);
  for (const d of edeps) if (!existing(d)) err(`epic.blockedBy "${d}" is not an existing epic`);
  if (str(E.title) && !opts.get("--allow-duplicate")) {
    const dup = model.epics.find((e) => e.state === "open" && e.title.trim().toLowerCase() === E.title.trim().toLowerCase());
    if (dup) err(`${dup.label} is already open with this title; pick a different title, or pass --allow-duplicate`);
  }
  // cycles among plan issues
  const state = new Map();
  const walk = (k, path) => {
    if (state.get(k) === 1) { err(`dependency cycle: ${[...path, k].join(" -> ")}`); return; }
    if (state.get(k) === 2) return;
    state.set(k, 1);
    for (const d of deps(keyed.get(k))) if (keyed.has(d)) walk(d, [...path, k]);
    state.set(k, 2);
  };
  for (const k of keyed.keys()) walk(k, []);
  // an epic has a design issue, or says why not; an issue whose acceptance is TBD must wait on a design issue
  const designKeys = issues.filter((i) => i.kind === "design").map((i) => i.key);
  if (issues.length > 1 && !designKeys.length && !str(E.noDesignReason)) err("the epic has no design issue (kind: design) and no epic.noDesignReason; add the design issue, or say why the approach is already settled");
  const reaches = (k, target, seen = new Set()) => deps(keyed.get(k) ?? {}).some((d) => d === target || (!seen.has(d) && (seen.add(d), reaches(d, target, seen))));
  for (const i of issues) if (i.kind !== "design" && isTbd(i.acceptance) && !designKeys.some((d) => reaches(i.key, d))) err(`issue ${i.key}: acceptance is TBD, so it must wait on a design issue that will define it (blockedBy)`);
  if (issues.length > 12) warnings.push(`${issues.length} issues in one epic: split it into two epics linked by a dependency`);
  if (issues.length === 1) warnings.push("an epic of one issue is a plain issue: size the work again");
  const out = [`Epic (new) - ${E.title ?? "?"}: ${clip(E.goal)}`, `  gate: ${E.gate ?? "?"}`];
  if (edeps.length) out.push(`  waiting on: ${edeps.map((d) => lookup(d)?.label ?? d).join("; ")}`);
  for (const i of issues) {
    const after = deps(i).map((d) => keyed.get(d)?.title ?? lookup(d)?.label ?? d);
    out.push(`  Issue (new)${i.kind === "design" ? " [design]" : ""} - ${i.title}: ${clip(i.task)}${isTbd(i.acceptance) ? "  [needs-refinement]" : ""}${after.length ? `  (after: ${after.join("; ")})` : ""}`);
  }
  const summary = { valid: !errors.length, errors, warnings, structure: out };
  if (errors.length || !opts.get("--apply")) {
    if (format === "json") console.log(JSON.stringify(summary, null, 2));
    else {
      console.log(out.join("\n"));
      for (const w of warnings) console.log(`WARN  ${w}`);
      for (const e of errors) console.log(`ERROR ${e}`);
      console.log(errors.length ? "plan is not valid: fix the errors and run again" : "plan is valid: run again with --apply to create it");
    }
    process.exit(errors.length ? 1 : 0);
  }
  return { plan, E: { ...E, blockedBy: edeps, labels: Array.isArray(E.labels) ? E.labels : [] }, issues: issues.map((i) => ({ ...i, blockedBy: deps(i), labels: Array.isArray(i.labels) ? i.labels : [] })), out };
}
function printCreated(created, next) {
  if (format === "json") { console.log(JSON.stringify({ created }, null, 2)); return; }
  console.log(`${created.epic.label}: created${created.where ? ` in ${created.where}` : ""}`);
  for (const i of created.issues) console.log(`  ${i.label}`);
  if (next) console.log(next);
}
function applyPlan({ E, issues }) {
  const made = [];
  const failWith = (m, notDone = []) => {
    console.error(`error: ${m}`);
    if (made.length) console.error(`created before the failure:\n${made.map((x) => `  ${x}`).join("\n")}`);
    if (notDone.length) console.error(`not done (finish by hand, or close what was created):\n${notDone.map((x) => `  ${x}`).join("\n")}`);
    process.exit(2);
  };
  const body = (i) => `## Task\n${i.task}\n## Acceptance\n${i.acceptance}\n## Invariants\n${i.invariants || "none"}\n## Context\n${i.context || ""}\n`;
  if (model.kind === "file") {
    const nums = model.epics.map((e) => Number(/^P(\d+)$/.exec(e.ref)?.[1] ?? 0));
    const n = Math.max(0, ...nums) + 1;
    const ids = new Map(issues.map((i, k) => [i.key, `P${n}-T${k + 1}`]));
    const flat = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
    const lines = ["", `## Phase ${n} - ${flat(E.title)}`, `**Phase DoD:** ${flat(E.gate)}`];
    if (E.blockedBy.length) lines.push(`Depends on: ${E.blockedBy.join(", ")}`);
    lines.push("", "| ID | Status | Scope | Deps | Task | Acceptance | Attempts |", "|----|--------|-------|------|------|------------|----------|");
    for (const i of issues) {
      const d = i.blockedBy.map((x) => ids.get(x) ?? x).join(", ") || "—";
      lines.push(`| ${ids.get(i.key)} | todo | ${cell(i.labels.find((l) => /^(app|module|lib):/.test(l)) ?? "—")} | ${d} | ${cell(`${i.title}. ${i.task}`)} | ${cell(i.acceptance)} | 0 |`);
    }
    const p = resolve(filePath);
    const raw = existsSync(p) ? readFileSync(p, "utf8") : "# Backlog\n";
    const eol = raw.includes("\r\n") ? "\r\n" : "\n";
    const cur = raw.replace(/(\r?\n)*$/, "") + eol;
    try { writeFileSync(p, cur + lines.join(eol) + eol); } catch (e) { failWith(`cannot write ${p}: ${e.message}`); }
    printCreated({ epic: { ref: `P${n}`, label: `Epic P${n} - ${E.title}` }, issues: issues.map((i) => ({ key: i.key, ref: ids.get(i.key), label: `Issue ${ids.get(i.key)} - ${i.title}` })), where: filePath }, "next: backlog.mjs check, then backlog.mjs next");
    return;
  }
  const repo = opts.get("--repo") || repoFromRemote();
  const make = (title, text, labels) => {
    const args = ["issue", "create", "--repo", repo, "--title", title, "--body-file", "-", ...labels.flatMap((l) => ["--label", l])];
    const out = FAKE ? execFileSync(process.execPath, [FAKE, ...args], { input: text, encoding: "utf8", env: { ...process.env, ...ghEnv } }) : execFileSync("gh", args, { input: text, encoding: "utf8", env: { ...process.env, ...ghEnv } });
    const m = /\/(\d+)\s*$/.exec(out.trim());
    if (!m) failWith(`could not read the new issue number from: ${out.trim()}`);
    return Number(m[1]);
  };
  const steps = [];
  let epicNum, nums;
  try {
    // create only the labels that are missing; an existing label is never overwritten
    const want = new Set(["epic", "needs-refinement", ...issues.flatMap((i) => [...i.labels, ...(i.kind === "design" ? ["design"] : [])]), ...E.labels]);
    let have = new Set();
    try { have = new Set(ghList(`repos/${repo}/labels`).map((l) => l.name)); } catch { /* fall back to creating each one */ }
    for (const l of want) if (!have.has(l)) { try { gh(["label", "create", l, "--repo", repo]); } catch (e) { if (!/already exists/i.test(String(e.stderr || e.message))) throw e; } }
    epicNum = make(E.title, `## Goal\n${E.goal}\n## Epic gate\n${E.gate}\n## Scope guard\n${E.scopeGuard || "none"}\n${String(E.noDesignReason ?? "").trim() ? `## No design reason\n${E.noDesignReason}\n` : ""}`, ["epic", ...E.labels]);
    made.push(`Epic #${epicNum} - ${E.title}`);
    nums = new Map();
    for (const i of issues) {
      const ls = [...i.labels, ...(i.kind === "design" ? ["design"] : []), ...(isTbd(i.acceptance) ? ["needs-refinement"] : [])];
      const n = make(i.title, body(i), ls);
      nums.set(i.key, n);
      made.push(`Issue #${n} - ${i.title}`);
    }
  } catch (e) {
    failWith(String(e.stderr || e.message).trim().split("\n")[0], ["every remaining issue, then every sub-issue and blocked-by link"]);
  }
  const idOf = (n) => ghJson(`repos/${repo}/issues/${n}`).id;
  const num = (d) => Number(String(d).replace(/^#/, ""));
  for (const i of issues) steps.push({ desc: `attach Issue #${nums.get(i.key)} to Epic #${epicNum} as a sub-issue`, run: () => gh(["api", "-X", "POST", `repos/${repo}/issues/${epicNum}/sub_issues`, "-F", `sub_issue_id=${idOf(nums.get(i.key))}`]) });
  for (const i of issues) for (const d of i.blockedBy) {
    const blocker = nums.get(d) ?? num(lookup(d)?.ref ?? d);
    steps.push({ desc: `make Issue #${nums.get(i.key)} wait on #${blocker}`, run: () => gh(["api", "-X", "POST", `repos/${repo}/issues/${nums.get(i.key)}/dependencies/blocked_by`, "-F", `issue_id=${idOf(blocker)}`]) });
  }
  for (const d of E.blockedBy) steps.push({ desc: `make Epic #${epicNum} wait on ${d}`, run: () => gh(["api", "-X", "POST", `repos/${repo}/issues/${epicNum}/dependencies/blocked_by`, "-F", `issue_id=${idOf(num(lookup(d)?.ref ?? d))}`]) });
  let k = 0;
  try { for (; k < steps.length; k++) steps[k].run(); } catch (e) { failWith(String(e.stderr || e.message).trim().split("\n")[0], steps.slice(k).map((s) => s.desc)); }
  printCreated({ epic: { ref: `#${epicNum}`, label: `Epic #${epicNum} - ${E.title}` }, issues: issues.map((i) => ({ key: i.key, ref: `#${nums.get(i.key)}`, label: `Issue #${nums.get(i.key)} - ${i.title}` })) }, `next: backlog.mjs check, then backlog.mjs epic #${epicNum}`);
}
if (command === "plan") { applyPlan(planCommand()); process.exit(0); }

let result;
if (command === "overview") {
  result = { kind: model.kind, active: model.active?.label ?? null, epics: model.epics.filter((e) => e.state === "open").map((e) => {
    const nextIssue = e === model.active ? e.issues.find((i) => i.eligibility === "in-progress") ?? e.issues.find((i) => i.eligibility === "eligible") : null;
    return { ...epicCard(e), next: nextIssue ? { label: nextIssue.label, line: nextIssue.line } : null,
      waitingForAuthor: e.issues.filter((i) => i.state === "open" && i.status === "blocked" && !i.answered).map(q) };
  }), recentlyClosed: model.epics.filter((e) => e.state === "closed").slice(-3).map((e) => e.label), unparented: model.orphans.map((o) => ({ label: o.label, line: o.line })) };
} else if (command === "next") result = select();
else if (command === "epic") {
  const e = lookup(ref);
  if (!e || !e.issues) die(`no epic ${ref}`);
  if (model.kind === "github") for (const i of e.issues) if (i.state === "open" && !i.detailed) model.detail(i); // attempt counts
  result = epicCard(e, true);
} else if (command === "issue") {
  const i = lookup(ref);
  if (!i || i.issues) die(`no issue ${ref}`);
  result = issueCard(i);
} else if (command === "blocked") result = { questions: waiting() };
else result = { problems: check() };

if (format === "json") {
  console.log(JSON.stringify(result, null, 2));
} else {
  const L = [];
  const epicBlock = (e) => {
    L.push(e.line);
    if (e.blockedBy?.length) L.push(`  waiting on: ${e.blockedBy.join("; ")}`);
    if (e.gate && e.gate !== "TBD") L.push(`  gate: ${e.gate}`);
    if (e.next) L.push(`  next: ${e.next.line}`);
    for (const w of e.waitingForAuthor ?? []) L.push(`  question for you (${w.label}): ${w.question || "(not recorded)"}`);
  };
  if (command === "overview") {
    if (!result.epics.length) L.push("no open epics");
    for (const e of result.epics) epicBlock(e);
    for (const o of result.unparented.slice(0, 10)) L.push(`unparented: ${o.line}`);
    if (result.unparented.length > 10) L.push(`unparented: ... and ${result.unparented.length - 10} more issues with no epic`);
    if (result.recentlyClosed.length) L.push(`recently closed: ${result.recentlyClosed.join("; ")}`);
  } else if (command === "next") {
    if (result.issue) { L.push(`Selected: ${result.issue.label}  (${result.activeEpic.label})`); L.push(`Why: ${result.why}`); L.push(`Acceptance: ${result.issue.acceptance}`); L.push(`Attempts so far: ${result.issue.attempts}`); if (result.resume) L.push("Already marked doing: resume it"); }
    else { L.push(`Nothing selected: ${result.why}`); for (const a of result.actions) L.push(`  - ${a}`); }
  } else if (command === "epic") {
    epicBlock(result);
    for (const i of result.issues) L.push(`  ${i.line}  [${i.eligibility}${i.blockedBy.length ? `, after ${i.blockedBy.join(", ")}` : ""}${i.attempts ? `, ${i.attempts} attempt(s)` : ""}]`);
  } else if (command === "issue") {
    L.push(result.line, `  epic: ${result.epicLabel}  status: ${result.eligibility}`, `  acceptance: ${result.acceptance}`);
    if (result.blockedBy.length) L.push(`  waiting on: ${result.blockedBy.join("; ")}`);
    L.push(`  attempts: ${result.attempts}`);
    if (result.question) L.push(`  question for you: ${result.question}`);
  } else if (command === "blocked") {
    if (!result.questions.length) L.push("no questions waiting for the author");
    const by = new Map();
    for (const x of result.questions) { const e = model.byRef.get(x.epic); (by.get(e.label) ?? by.set(e.label, []).get(e.label)).push(x); }
    for (const [e, qs] of by) { L.push(e); for (const x of qs) L.push(...x.request.split("\n").map((l) => `  ${l}`), ""); }
    if (result.questions.length) L.push("Fill Options and Recommendation for each request, then send all of them in one message grouped by epic.");
  } else {
    if (!result.problems.length) L.push("tracker structure ok");
    for (const p of result.problems) L.push(`${p.severity.toUpperCase().padEnd(5)} ${p.ref}: ${p.message}`);
  }
  console.log(L.join("\n"));
}
if (command === "check" && result.problems.some((p) => p.severity === "error")) process.exit(1);
