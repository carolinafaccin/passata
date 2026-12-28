// Sound, vibration and keeping the screen on. All of them are optional: a browser that lacks
// one of these, or refuses it, still has a working timer.
let audio = null, lock = null, wanted = false, ringing = [];

export const canVibrate = Boolean(navigator.vibrate);
export const canRingOnSilent = Boolean(navigator.audioSession);

// Browsers only allow sound after a touch or a key, so this runs on every one of them. On an
// iPhone, sound of the type "playback" ignores the silent switch, but it can pause the music
// of other apps. The type has to be set before the audio starts.
export function allowSound(onSilent) {
  const Context = window.AudioContext ?? window.webkitAudioContext;
  if (!Context) return;
  const type = onSilent ? 'playback' : 'ambient';
  if (canRingOnSilent && navigator.audioSession.type !== type) {
    audio?.close().catch(() => {});
    audio = null;
    navigator.audioSession.type = type;
  }
  audio ??= new Context();
  if (audio.state !== 'running') audio.resume().catch(() => {});
}
function tone(frequency, delay, loudness) {
  const start = audio.currentTime + delay, wave = audio.createOscillator(), volume = audio.createGain();
  wave.type = 'triangle';
  wave.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(loudness, start + 0.01);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.9);
  wave.connect(volume).connect(audio.destination);
  wave.start(start);
  wave.stop(start + 0.9);
  ringing.push(wave);
}
// Rounds of chimes: rising when a break begins, falling when it is time to focus.
async function chime(kind, rounds) {
  const context = audio;
  if (!context) return;
  // A call or another app may have stopped the audio. If it cannot restart soon, stay quiet.
  if (context.state !== 'running') await Promise.race([context.resume().catch(() => {}), new Promise((done) => setTimeout(done, 1000))]);
  if (context !== audio || context.state !== 'running') return;
  const notes = kind === 'focus' ? [784, 659, 523] : [523, 659, 784];
  for (let i = 0; i < rounds; i++) notes.forEach((f, j) => { tone(f, i * 2 + j * 0.22, 0.55); tone(f * 2, i * 2 + j * 0.22, 0.2); });
}
export function ring(kind, { sound, vibration }, rounds = 6) {
  hush();
  if (sound) chime(kind, rounds);
  if (vibration) navigator.vibrate?.(Array.from({ length: rounds }, () => [250, 120, 250, 120, 500, 760]).flat());
}
export function hush() {
  for (const wave of ringing) wave.stop();
  ringing = [];
  if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(0);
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
