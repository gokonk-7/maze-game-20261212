// Procedural gamelan-flavoured sound: soft metallophone plucks on a pelog-ish scale,
// a low gong for the gate, no audio files. Starts on first user gesture; M mutes.

const SCALE = [261.6, 293.7, 329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];
let ctx = null;
let muted = false;
let stepNote = 0;

export function ensureAudio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
}
export function toggleMute() { muted = !muted; return muted; }
export function isMuted() { return muted; }

function pluck(freq, dur = 0.5, gain = 0.12, type = 'sine') {
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type; osc.frequency.value = freq;
  osc2.type = 'sine'; osc2.frequency.value = freq * 2.76; // metallophone partial
  const g2 = ctx.createGain(); g2.gain.value = 0.25;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g); osc2.connect(g2); g2.connect(g); g.connect(ctx.destination);
  osc.start(t); osc2.start(t); osc.stop(t + dur); osc2.stop(t + dur);
}

export const sfx = {
  step() { pluck(SCALE[stepNote++ % 5], 0.18, 0.025, 'triangle'); },
  orb(n) { pluck(SCALE[4 + (n % 5)], 0.7, 0.14); setTimeout(() => pluck(SCALE[6 + (n % 3)], 0.8, 0.1), 70); },
  gate() { pluck(130.8, 1.4, 0.16); pluck(196, 1.2, 0.08); },
  hurt() { pluck(146.8, 0.5, 0.16, 'sawtooth'); },
  win() { [0, 2, 4, 6, 8].forEach((i, k) => setTimeout(() => pluck(SCALE[i], 1.1, 0.15), k * 130)); },
  lose() { [4, 3, 2, 0].forEach((i, k) => setTimeout(() => pluck(SCALE[i], 1.0, 0.13), k * 180)); },
  click() { pluck(523.3, 0.2, 0.06, 'triangle'); },
};
