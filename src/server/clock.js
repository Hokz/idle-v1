// The world's day (C3). The only place that turns real time into a game day;
// the engine never reads a clock.
// [WIKI Server_Save] the server save is at 10:00 CET/CEST (Europe/Berlin); the
// game day runs from 10:00:00 to 09:59:59 of the next day, Berlin time.
export const SERVER_SAVE_HOUR = 10; // [WIKI Server_Save]
const DAY_MS = 86400000;
const berlin = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });

// Days since 1970-01-01 of the Berlin calendar, a day starting at 10:00 (DST included).
export function worldDay(nowMs) {
  const p = Object.fromEntries(berlin.formatToParts(new Date(nowMs)).map((x) => [x.type, x.value]));
  const day = Math.floor(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day)) / DAY_MS);
  return Number(p.hour) < SERVER_SAVE_HOUR ? day - 1 : day;
}

// Real time (ms) of the first server save after nowMs.
export function nextServerSave(nowMs) {
  const d = worldDay(nowMs);
  let lo = nowMs, hi = nowMs + 26 * 3600000; // a Berlin day is at most 25 h
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (worldDay(mid) > d) hi = mid; else lo = mid;
  }
  return hi;
}

// Server saves between fromMs (exclusive) and toMs (inclusive):
// [{ atMs: ms after fromMs, day }], what offline() needs to cross days.
export function serverSavesBetween(fromMs, toMs) {
  const out = [];
  for (let t = nextServerSave(fromMs); t <= toMs; t = nextServerSave(t)) out.push({ atMs: t - fromMs, day: worldDay(t) });
  return out;
}
