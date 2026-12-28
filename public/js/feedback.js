// Sound and keeping the screen on. Both are optional: a browser that lacks one of these, or
// refuses it, still has a working timer.
let audio = null, lock = null, wanted = false, ringing = [];

// Browsers only allow sound after a touch or a key.
export function allowSound() {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  audio ??= new Context();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
function tone(frequency, delay) {
  const start = audio.currentTime + delay, wave = audio.createOscillator(), volume = audio.createGain();
  wave.type = 'triangle';
  wave.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(0.5, start + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
  wave.connect(volume).connect(audio.destination);
  wave.start(start);
  wave.stop(start + 0.9);
  ringing.push(wave);
}
// Four rounds of chimes: rising when a break begins, falling when it is time to focus.
export function ring(kind) {
  hush();
  if (audio?.state !== 'running') return;
  const notes = kind === 'focus' ? [784, 659, 523] : [523, 659, 784];
  for (let i = 0; i < 4; i++) notes.forEach((f, j) => tone(f, i * 2 + j * 0.22));
}
export function hush() {
  for (const wave of ringing) wave.stop();
  ringing = [];
}

// The system drops the lock whenever the page is hidden, so this is called again on return.
export async function keepAwake(on) {
  wanted = on;
  if (!on) { lock?.release().catch(() => {}); lock = null; return; }
  if (lock && !lock.released) return;
  try {
    const got = await navigator.wakeLock.request('screen');
    if (wanted) lock = got; else got.release().catch(() => {});
  } catch { /* not supported, or refused to save battery */ }
}
