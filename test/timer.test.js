import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../public/js/timer.js';
import { agoText, clockText } from '../public/js/format.js';

const MIN = 60e3, NOON = new Date(2026, 0, 15, 12).getTime();
// Starts the current period and lets it run out; returns the moment it ends.
function finish(t, now) {
  T.start(t, now);
  const end = t.endsAt;
  assert.ok(T.checkEnd(t, end));
  return end;
}

test('a full set: four focus periods, three short breaks and a long one', () => {
  const t = T.newTimer(T.DEFAULTS, NOON), kinds = [];
  let now = NOON;
  for (let i = 0; i < 8; i++) { kinds.push(t.kind); now = finish(t, now); }
  assert.deepEqual(kinds, ['focus', 'short', 'focus', 'short', 'focus', 'short', 'focus', 'long']);
  assert.deepEqual([t.kind, t.round, t.today], ['focus', 0, 4]);
  assert.equal(now - NOON, (4 * 25 + 3 * 5 + 15) * MIN);
});
test('pausing keeps the time that is left', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  T.start(t, NOON);
  assert.ok(T.pause(t, NOON + 10 * MIN));
  assert.equal(T.remaining(t, NOON + 50 * MIN), 15 * MIN);
  T.start(t, NOON + 60 * MIN);
  assert.equal(t.endsAt, NOON + 75 * MIN);
});
test('a period that ran out while the app was closed ends at the right moment', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  T.start(t, NOON);
  const back = T.restore(JSON.parse(JSON.stringify(t)));
  assert.equal(T.remaining(back, NOON + 40 * MIN), 0);
  assert.equal(T.pause(back, NOON + 40 * MIN), false);
  assert.ok(T.checkEnd(back, NOON + 40 * MIN));
  assert.deepEqual([back.kind, back.phase, back.endedAt, back.today], ['short', 'ready', NOON + 25 * MIN, 1]);
  assert.equal(T.checkEnd(back, NOON + 41 * MIN), false);
});
test('skipping does not count the period, and reset restores its length', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  T.start(t, NOON);
  assert.equal(T.skip(t), false);
  assert.equal(T.reset(t), false);
  T.pause(t, NOON + MIN);
  assert.ok(T.reset(t));
  assert.equal(t.left, 25 * MIN);
  assert.ok(T.skip(t));
  assert.deepEqual([t.kind, t.round, t.today], ['short', 0, 0]);
});
test('skipping the long break starts a new set', () => {
  const t = T.newTimer({ ...T.DEFAULTS, rounds: 1 }, NOON);
  finish(t, NOON);
  assert.equal(t.kind, 'long');
  T.skip(t);
  assert.deepEqual([t.kind, t.round], ['focus', 0]);
});
test('starting over clears the set, even while running, and keeps the count of the day', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  assert.equal(T.startOver(t), false);
  const now = finish(t, NOON);
  T.start(t, now);
  assert.ok(T.startOver(t));
  assert.deepEqual([t.kind, t.phase, t.left, t.round, t.today, t.endsAt, t.endedAt], ['focus', 'ready', 25 * MIN, 0, 1, null, null]);
});
test('a new day starts from zero, but not in the middle of a period', () => {
  const t = T.newTimer(T.DEFAULTS, NOON), tomorrow = NOON + 24 * 60 * MIN;
  finish(t, NOON);
  T.start(t, NOON + 30 * MIN);
  assert.equal(T.checkDay(t, tomorrow), false);
  T.pause(t, NOON + 31 * MIN);
  assert.ok(T.checkDay(t, tomorrow));
  assert.deepEqual([t.kind, t.phase, t.today], ['short', 'paused', 0]);
  T.reset(t);
  assert.ok(T.checkDay(t, tomorrow + 24 * 60 * MIN));
  assert.deepEqual([t.kind, t.round], ['focus', 0]);
});
test('new lengths apply at once only to a period that has not started', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  assert.ok(T.setPlan(t, { focus: 50, short: 10, long: 20, rounds: 2 }));
  assert.equal(t.left, 50 * MIN);
  T.start(t, NOON);
  T.setPlan(t, T.DEFAULTS);
  assert.equal(T.remaining(t, NOON), 50 * MIN);
  for (const bad of [{ focus: 0 }, { short: 1.5 }, { long: 100 }, { rounds: 9 }, { focus: NaN }]) assert.equal(T.setPlan(t, { ...T.DEFAULTS, ...bad }), false);
});
test('damaged storage is refused, and a clock set back never shows more than the full time', () => {
  const t = T.newTimer(T.DEFAULTS, NOON);
  for (const bad of [null, {}, { ...t, kind: 'nap' }, { ...t, left: -1 }, { ...t, phase: 'running', endsAt: null }, { ...t, plan: {} }]) assert.equal(T.restore(bad), null);
  T.start(t, NOON);
  assert.equal(T.remaining(t, NOON - 60 * MIN), 25 * MIN);
});
test('times as text', () => {
  assert.deepEqual([25 * MIN, 59001, 1, 0].map(clockText), ['25:00', '01:00', '00:01', '00:00']);
  assert.deepEqual([10e3, 3 * MIN, 130 * MIN].map(agoText), ['just now', '3 min ago', '2 h ago']);
});
