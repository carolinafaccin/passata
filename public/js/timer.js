// The rules of the pomodoro cycle, with no screen and no timers. Times are in milliseconds and
// `now` always comes from the caller, as wall-clock time: a phone stops timers in the
// background, so the end of a period is a moment on the clock and not a count of ticks.
export const KINDS = ['focus', 'short', 'long'];
export const DEFAULTS = { focus: 25, short: 5, long: 15, rounds: 4 }; // minutes, and focus periods per set
export const MAX_MINUTES = 99, MAX_ROUNDS = 8;

const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export const validPlan = (p) => KINDS.every((k) => whole(p?.[k], 1, MAX_MINUTES)) && whole(p.rounds, 1, MAX_ROUNDS);

// The local day, to count what was done today.
export function dayOf(now) {
  const d = new Date(now);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

const ready = (t, kind) => Object.assign(t, { kind, phase: 'ready', total: t.plan[kind] * 60e3, left: t.plan[kind] * 60e3, endsAt: null });
export const newTimer = (plan, now) => ready({
  plan: { ...plan },
  round: 0, // focus periods finished in this set
  day: dayOf(now), today: 0, // focus periods finished today
  endedAt: null, // when the previous period ran out, until the next one starts
}, 'focus');

export const remaining = (t, now) => (t.phase === 'running' ? Math.min(t.total, Math.max(0, t.endsAt - now)) : t.left);

// A new day starts from zero. A period that is still open is kept, but not an old set of rounds.
export function checkDay(t, now) {
  if (t.phase === 'running' || t.day === dayOf(now)) return false;
  t.day = dayOf(now);
  t.today = 0;
  if (t.phase === 'ready') {
    t.round = 0;
    t.endedAt = null;
    ready(t, 'focus');
  }
  return true;
}

// Each step below changes the timer and returns true, or returns false when it does not apply.
export function start(t, now) {
  if (t.phase === 'running') return false;
  t.phase = 'running';
  t.endsAt = now + t.left;
  t.endedAt = null;
  return true;
}
export function pause(t, now) {
  if (t.phase !== 'running' || t.endsAt <= now) return false;
  t.left = remaining(t, now);
  t.endsAt = null;
  t.phase = 'paused';
  return true;
}
// Puts the current period back to its full length.
export function reset(t) {
  if (t.phase !== 'paused') return false;
  ready(t, t.kind);
  return true;
}
// Clears the set and goes back to the first focus period. What was done today still counts.
export function startOver(t) {
  if (!t.round) return false;
  t.round = 0;
  t.endedAt = null;
  ready(t, 'focus');
  return true;
}
function next(t) {
  if (t.kind === 'long') t.round = 0;
  ready(t, t.kind !== 'focus' ? 'focus' : t.round >= t.plan.rounds ? 'long' : 'short');
}
// Moves on without counting the current period.
export function skip(t) {
  if (t.phase === 'running') return false;
  t.endedAt = null;
  next(t);
  return true;
}
// Closes a period that has run out, even if that happened while the app was closed.
export function checkEnd(t, now) {
  if (t.phase !== 'running' || t.endsAt > now) return false;
  const endedAt = t.endsAt, day = dayOf(endedAt);
  if (t.day !== day) { t.day = day; t.today = 0; }
  if (t.kind === 'focus') { t.round++; t.today++; }
  next(t);
  t.endedAt = endedAt;
  return true;
}
// New lengths apply at once to a period that has not started, and otherwise to the next one.
export function setPlan(t, plan) {
  if (!validPlan(plan)) return false;
  t.plan = { ...plan };
  if (t.phase === 'ready') ready(t, t.kind);
  return true;
}

// Rebuilds a stored timer, or returns null if it is damaged.
export function restore(t) {
  const time = (n) => Number.isFinite(n) && n >= 0;
  if (!validPlan(t?.plan) || !KINDS.includes(t.kind) || !['ready', 'running', 'paused'].includes(t.phase)) return null;
  if (!time(t.total) || !time(t.left) || t.left > t.total || !whole(t.round, 0, 1e3) || !whole(t.today, 0, 1e4)) return null;
  if (typeof t.day !== 'string' || (t.phase === 'running' && !time(t.endsAt)) || !(t.endedAt === null || time(t.endedAt))) return null;
  const { plan, kind, phase, total, left, endsAt, round, day, today, endedAt } = t;
  return { plan, kind, phase, total, left, endsAt, round, day, today, endedAt };
}
