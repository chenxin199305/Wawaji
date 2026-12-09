/* Tiny WebAudio synth — every sound is generated, no files. */

let ctx = null;
let master = null;
let muted = false;
let motor = null;

function ensure() {
  if (muted) return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!ctx) {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq, endFreq = freq, type = "sine", vol = 0.12, attack = 0.005, decay = 0.18, delay = 0 }) {
  const c = ensure();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  const start = c.currentTime + delay;
  const end = start + attack + decay;
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), end);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(Math.max(vol, 0.0002), start + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);
  osc.connect(gain).connect(master);
  osc.start(start);
  osc.stop(end + 0.03);
}

function noise({ vol = 0.1, decay = 0.15, freq = 900, q = 0.7, delay = 0 }) {
  const c = ensure();
  if (!c) return;
  const length = Math.max(1, Math.floor(c.sampleRate * decay));
  const buffer = c.createBuffer(1, length, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
  const source = c.createBufferSource();
  source.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  filter.Q.value = q;
  const gain = c.createGain();
  const start = c.currentTime + delay;
  gain.gain.setValueAtTime(vol, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  source.connect(filter).connect(gain).connect(master);
  source.start(start);
}

export const audio = {
  unlock() {
    ensure();
  },

  state() {
    return ctx ? ctx.state : "none";
  },

  setMuted(value) {
    muted = value;
    if (!master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(muted ? 0 : 0.5, now, 0.03);
  },

  coin() {
    tone({ freq: 880, type: "triangle", vol: 0.12, decay: 0.1 });
    tone({ freq: 1318, type: "triangle", vol: 0.1, decay: 0.16, delay: 0.09 });
    noise({ vol: 0.05, decay: 0.06, freq: 2600, q: 1.4 });
  },

  motorStart() {
    const c = ensure();
    if (!c || motor) return;
    const osc = c.createOscillator();
    const whir = c.createOscillator();
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    const gain = c.createGain();
    const filter = c.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.value = 56;
    whir.type = "triangle";
    whir.frequency.value = 172;
    lfo.type = "sine";
    lfo.frequency.value = 11;
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain).connect(osc.frequency);
    filter.type = "lowpass";
    filter.frequency.value = 420;
    filter.Q.value = 2;
    gain.gain.value = 0.0001;
    gain.gain.exponentialRampToValueAtTime(0.055, c.currentTime + 0.08);
    osc.connect(filter);
    whir.connect(filter);
    filter.connect(gain).connect(master);
    osc.start();
    whir.start();
    lfo.start();
    motor = { osc, whir, lfo, gain };
  },

  motorStop() {
    if (!motor || !ctx) return;
    const { osc, whir, lfo, gain } = motor;
    const now = ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0.0001, now, 0.05);
    osc.stop(now + 0.22);
    whir.stop(now + 0.22);
    lfo.stop(now + 0.22);
    motor = null;
  },

  dropStart() {
    tone({ freq: 520, endFreq: 150, type: "sawtooth", vol: 0.05, decay: 0.42 });
    noise({ vol: 0.04, decay: 0.3, freq: 700, q: 0.5 });
  },

  thunk() {
    tone({ freq: 120, endFreq: 48, type: "sine", vol: 0.24, decay: 0.2 });
    noise({ vol: 0.1, decay: 0.1, freq: 320, q: 0.8 });
  },

  grab() {
    tone({ freq: 220, endFreq: 130, type: "square", vol: 0.06, decay: 0.09 });
    noise({ vol: 0.09, decay: 0.12, freq: 1400, q: 0.6 });
  },

  release() {
    tone({ freq: 300, endFreq: 210, type: "square", vol: 0.05, decay: 0.1 });
  },

  slip() {
    tone({ freq: 700, endFreq: 240, type: "triangle", vol: 0.09, decay: 0.25 });
  },

  chute() {
    tone({ freq: 150, endFreq: 60, type: "sine", vol: 0.2, decay: 0.22 });
    noise({ vol: 0.08, decay: 0.16, freq: 500, q: 0.6 });
  },

  win() {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
    notes.forEach((freq, i) => {
      tone({ freq, type: "triangle", vol: 0.11, decay: 0.2, delay: i * 0.085 });
    });
    noise({ vol: 0.04, decay: 0.5, freq: 3000, q: 0.5, delay: 0.05 });
  },

  fail() {
    tone({ freq: 300, endFreq: 250, type: "sawtooth", vol: 0.07, decay: 0.22 });
    tone({ freq: 250, endFreq: 165, type: "sawtooth", vol: 0.07, decay: 0.34, delay: 0.22 });
    tone({ freq: 165, endFreq: 98, type: "sawtooth", vol: 0.08, decay: 0.5, delay: 0.48 });
  },

  reset() {
    tone({ freq: 660, endFreq: 440, type: "triangle", vol: 0.08, decay: 0.18 });
    tone({ freq: 440, endFreq: 220, type: "triangle", vol: 0.08, decay: 0.22, delay: 0.16 });
  },
};
