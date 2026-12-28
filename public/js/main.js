// The screen: draws the timer, listens to the buttons and keeps everything on the device.
import * as T from './timer.js';
import { agoText, clockText, hourText } from './format.js';
import { allowSound, canRingOnSilent, canVibrate, hush, keepAwake, ring } from './feedback.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const NAMES = { focus: 'Focus', short: 'Short break', long: 'Long break' };
const LATE = 5e3; // a period that ended longer ago than this is shown, but no longer rings

// ---- storage ----
function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function store(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private mode or full: the timer still runs */ }
}
const options = { sound: true, silent: true, vibration: true, awake: true, ...load('options') };
const timer = T.restore(load('timer')) ?? T.newTimer(T.DEFAULTS, Date.now());

// ---- drawing ----
function put(element, text) { if (element.textContent !== text) element.textContent = text; }
function noteText(now) {
  if (timer.phase === 'running') return `Ends at ${hourText(timer.endsAt)}`;
  if (timer.phase === 'paused') return 'Paused';
  if (timer.endedAt !== null) return `${timer.kind === 'focus' ? 'Break' : 'Focus'} ended ${agoText(now - timer.endedAt)}`;
  return timer.today ? `${timer.today} done today` : 'Ready when you are';
}
function drawTime(now) {
  const left = T.remaining(timer, now), text = clockText(left);
  put($('time'), text);
  put($('note'), noteText(now));
  root.style.setProperty('--passed', 1 - left / timer.total);
  document.title = timer.phase === 'running' ? `${text} ${NAMES[timer.kind]}` : 'Passata';
}
function draw(now) {
  const { kind, phase, plan, round, today } = timer, running = phase === 'running';
  root.dataset.kind = kind;
  root.dataset.phase = phase;
  root.toggleAttribute('data-ended', timer.endedAt !== null);
  put($('kind'), NAMES[kind]);
  put($('toggle'), running ? 'Pause' : phase === 'paused' ? 'Resume' : `Start ${kind === 'focus' ? 'focus' : 'break'}`);
  $('reset').disabled = phase !== 'paused';
  $('skip').disabled = running;
  $('set').replaceChildren(...Array.from({ length: plan.rounds }, (_, i) => {
    const mark = document.createElement('span');
    mark.classList.toggle('done', i < round);
    return mark;
  }));
  $('set').setAttribute('aria-label', `${Math.min(round, plan.rounds)} of ${plan.rounds} focus periods in this set, ${today} today`);
  $('over').hidden = round === 0;
  askOver(false);
  drawTime(now);
}
// After every change: store, redraw, and hold the screen on only while the time is running.
function changed(now) {
  store('timer', timer);
  draw(now);
  keepAwake(options.awake && timer.phase === 'running');
}

// ---- the passing of time ----
function tick() {
  const now = Date.now();
  if (T.checkEnd(timer, now)) {
    if (now - timer.endedAt < LATE) ring(timer.kind, options);
    put($('announce'), `Time is up. Next: ${NAMES[timer.kind]}.`);
    T.checkDay(timer, now);
    return changed(now);
  }
  if (T.checkDay(timer, now)) return changed(now);
  return drawTime(now);
}
setInterval(tick, 250);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return;
  tick();
  keepAwake(options.awake && timer.phase === 'running');
});

// ---- input ----
for (const type of ['pointerup', 'touchend', 'keydown']) document.addEventListener(type, () => { hush(); if (options.sound) allowSound(options.silent); });
function act(step) {
  const now = Date.now();
  if (step(timer, now)) changed(now);
}
$('toggle').addEventListener('click', () => act(timer.phase === 'running' ? T.pause : T.start));
$('reset').addEventListener('click', () => act(T.reset));
$('skip').addEventListener('click', () => act(T.skip));

// Starting over clears the dots, so it asks for a second tap.
let askTimer = 0;
function askOver(on) {
  clearTimeout(askTimer);
  $('rounds').classList.toggle('asking', on);
  $('over-ask').hidden = !on;
  $('over').setAttribute('aria-label', on ? 'Tap again to start over' : 'Start over from the first focus period');
  if (on) askTimer = setTimeout(askOver, 3000, false);
}
$('over').addEventListener('click', () => {
  if ($('over-ask').hidden) askOver(true); else act(T.startOver);
});

// ---- settings ----
const settings = $('settings'), FIELDS = [...T.KINDS, 'rounds'];
$('open-settings').addEventListener('click', () => {
  for (const name of FIELDS) $(name).value = timer.plan[name];
  $('plan-note').hidden = timer.phase === 'ready';
  put($('problem'), '');
  settings.showModal();
});
$('plan').addEventListener('submit', (e) => {
  e.preventDefault();
  const plan = Object.fromEntries(FIELDS.map((name) => [name, Number($(name).value)]));
  if (!T.setPlan(timer, plan)) {
    put($('problem'), `Use whole numbers: 1 to ${T.MAX_MINUTES} minutes, and 1 to ${T.MAX_ROUNDS} focus periods.`);
    return;
  }
  settings.close();
  changed(Date.now());
});
$('silent-line').hidden = !canRingOnSilent;
$('silent-note').hidden = !canRingOnSilent;
$('vibration-line').hidden = !canVibrate;
$('try').addEventListener('click', () => ring('short', options, 1));
for (const name of ['sound', 'silent', 'vibration', 'awake']) {
  $(name).checked = options[name];
  $(name).addEventListener('change', () => {
    options[name] = $(name).checked;
    store('options', options);
    if (options.sound) allowSound(options.silent);
    keepAwake(options.awake && timer.phase === 'running');
  });
}

tick();
changed(Date.now());
navigator.serviceWorker?.register('/sw.js').catch(() => {});
