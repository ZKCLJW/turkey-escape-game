// Tiny synthesized sound effects: no audio files, just short oscillator blips shaped in code.
// The context is created lazily on the first user gesture (browsers refuse sound before one).

let ctx = null;
let muted = false;

function ac() {
  if (ctx === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// One shaped tone: frequency glides from f0 to f1 over `dur` seconds.
function tone(f0, f1, dur, type, vol, when = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const t0 = a.currentTime + when;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f0, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  jump() { tone(300, 660, 0.16, "square", 0.05); },
  flap() { tone(500, 900, 0.12, "square", 0.04); },
  corn(streak = 0) {
    // The pickup blip climbs a semitone per streak step, so a long chain sounds like a run up a scale.
    const base = 880 * Math.pow(1.059, Math.min(streak, 10));
    tone(base, base, 0.07, "sine", 0.09);
    tone(base * 1.5, base * 1.5, 0.1, "sine", 0.09, 0.07);
  },
  nearMiss() { tone(1400, 300, 0.13, "sine", 0.06); },
  clean() { tone(660, 660, 0.09, "sine", 0.06); tone(990, 990, 0.13, "sine", 0.06, 0.08); },
  golden() {
    const notes = [1318, 1568, 2093];
    notes.forEach((f, i) => tone(f, f, 0.09, "sine", 0.07, i * 0.05));
  },
  milestone() { tone(523, 523, 0.1, "triangle", 0.09); tone(784, 784, 0.16, "triangle", 0.09, 0.09); },
  hit() { tone(220, 60, 0.28, "sawtooth", 0.12); },
  caught() {
    tone(392, 392, 0.16, "triangle", 0.1);
    tone(370, 370, 0.16, "triangle", 0.1, 0.17);
    tone(349, 349, 0.16, "triangle", 0.1, 0.34);
    tone(311, 240, 0.4, "triangle", 0.1, 0.51);
  },
  escaped() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => tone(f, f, 0.14, "triangle", 0.1, i * 0.11));
  },
  click() { tone(700, 500, 0.06, "square", 0.05); },
};
