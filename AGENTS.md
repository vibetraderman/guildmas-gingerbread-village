# Gingerbread Village

- Tracker: report to the author by epic first, and name work as `Epic #12 - title` and `Issue #34 - title` (File mode: `Epic P2 - title`, `Issue P2-T3 - title`) with a one-line summary, even in a short answer; never a bare number or "the next task". Take state from `node tools/backlog.mjs overview|next|epic|issue|blocked|check` (if `tools/backlog.mjs` is missing, copy it from the r7-backlog skill's `scripts/` first), not from searching the tracker. Park issue-level questions as `blocked` and keep working; ask at epic level, in the shape `backlog.mjs blocked` prints (r7-backlog). Create epics and issues only with `node tools/backlog.mjs plan <file> --apply`, never with raw `gh issue create`; an epic or goal-mode approval applies after the design issue is approved, not instead of it.

## Local Servers

- Run mode: PM2 for every local server (agreed with the user). Ports come from the machine port registry (`r7-local-web-port-policy`); never start a server directly, on a default port, or leave one running unannounced (servers the test harness starts and stops itself are exempt).
- `dev`: `pm2 start ecosystem.config.cjs` -> `http://127.0.0.1:18003/` (`guildmas-village-18003`)
- Status / logs: `pm2 status guildmas-village-18003`, `pm2 logs guildmas-village-18003 --nostream --lines 80`
- Stop: `pm2 stop guildmas-village-18003`

