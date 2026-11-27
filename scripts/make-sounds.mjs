// Synthesizes the app's UI sounds into assets/sounds/*.wav (16-bit mono). Run: node scripts/make-sounds.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const RATE = 44100;

/** A note: start/duration in seconds, frequency in Hz. `bend` glides the pitch by that ratio over the note. */
function render(notes, total, { peak = 0.5 } = {}) {
  const out = new Float32Array(Math.ceil(total * RATE));
  for (const { start, dur, freq, timbre = "bell", gain = 1, bend = 1 } of notes) {
    const s0 = Math.floor(start * RATE);
    const n = Math.floor(dur * RATE);
    let phase = 0;
    for (let i = 0; i < n && s0 + i < out.length; i++) {
      const t = i / RATE;
      const f = freq * Math.pow(bend, i / n);
      phase += (2 * Math.PI * f) / RATE;
      const attack = Math.min(1, t / 0.006);
      const decay = Math.exp((-t * (timbre === "soft" ? 9 : timbre === "pure" ? 7 : 6)) / dur);
      const tail = Math.min(1, (n - i) / (0.01 * RATE)); // click-free end
      const wave =
        timbre === "pure"
          ? Math.sin(phase) + 0.08 * Math.sin(2 * phase) // airy, almost a sine
          : timbre === "bell"
          ? Math.sin(phase) + 0.35 * Math.sin(2 * phase) + 0.12 * Math.sin(3 * phase)
          : Math.sin(phase) + 0.25 * Math.sin(3 * phase) + 0.1 * Math.sin(5 * phase); // soft square-ish
      out[s0 + i] += wave * attack * decay * tail * gain;
    }
  }
  const max = out.reduce((m, x) => Math.max(m, Math.abs(x)), 0) || 1;
  return out.map((x) => (x / max) * peak);
}

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write("RIFF", 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write("WAVEfmt ", 8);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write("data", 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((x, i) => buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, x)) * 32767), 44 + i * 2));
  return buf;
}

const sounds = {
  // A light "pling": two quick, high, nearly pure notes, quieter than the other sounds.
  correct: render([{ start: 0, dur: 0.09, freq: 1318.5, timbre: "pure", gain: 0.7 }, { start: 0.07, dur: 0.22, freq: 1975.5, timbre: "pure" }], 0.3, { peak: 0.3 }),
  // A soft, low, falling "bwomp".
  wrong: render([{ start: 0, dur: 0.16, freq: 311, timbre: "soft", bend: 0.97 }, { start: 0.14, dur: 0.3, freq: 233, timbre: "soft", bend: 0.92 }], 0.48, { peak: 0.45 }),
  // Rising arpeggio, last note rings.
  complete: render(
    [523.25, 659.25, 783.99].map((freq, i) => ({ start: i * 0.11, dur: 0.22, freq })).concat({ start: 0.33, dur: 0.6, freq: 1046.5 }),
    1.0,
  ),
  // Tiny tick for letter tiles.
  tap: render([{ start: 0, dur: 0.035, freq: 1760, gain: 1 }], 0.05, { peak: 0.3 }),
};

mkdirSync(new URL("../assets/sounds/", import.meta.url), { recursive: true });
for (const [name, samples] of Object.entries(sounds)) {
  assert(samples.every(Number.isFinite), `${name} has invalid samples`);
  assert(Math.max(...samples.map(Math.abs)) <= 0.5 + 1e-9, `${name} clips`);
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), wav(samples));
  console.log(`${name}.wav  ${(samples.length / RATE).toFixed(2)}s`);
}
