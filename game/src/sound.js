// sound.js — every Ember & Tide sound is synthesised live with WebAudio:
// card snaps, elemental whooshes, hits, heals and the win/loss stingers.
// No audio files, nothing loaded from anywhere.

let ctx = null;
let muted = false;

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

// One shaped oscillator note: frequency glide, envelope, optional detune pair.
function tone({ from, to = from, dur = 0.18, type = 'sine', gain = 0.16, delay = 0 }) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// Filtered noise burst for impacts and whooshes.
function noise({ dur = 0.2, gain = 0.14, from = 1800, to = 300, delay = 0, q = 0.8 }) {
  const ac = audio();
  if (!ac || muted) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(from, t0);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, to), t0 + dur);
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  draw() { noise({ dur: 0.12, gain: 0.06, from: 2600, to: 1400 }); },
  select() { tone({ from: 660, to: 880, dur: 0.07, type: 'triangle', gain: 0.07 }); },
  play() {
    noise({ dur: 0.16, gain: 0.12, from: 900, to: 2400 });
    tone({ from: 220, to: 440, dur: 0.16, type: 'triangle', gain: 0.12 });
  },
  spell() {
    tone({ from: 880, to: 1560, dur: 0.3, type: 'sine', gain: 0.1 });
    tone({ from: 1320, to: 2090, dur: 0.34, type: 'sine', gain: 0.06, delay: 0.06 });
    noise({ dur: 0.3, gain: 0.05, from: 3200, to: 5200 });
  },
  attack() { noise({ dur: 0.22, gain: 0.13, from: 700, to: 2600, q: 1.4 }); },
  hit() {
    tone({ from: 150, to: 55, dur: 0.22, type: 'sine', gain: 0.24 });
    noise({ dur: 0.16, gain: 0.16, from: 1200, to: 200 });
  },
  shield() { tone({ from: 1180, to: 1180, dur: 0.24, type: 'triangle', gain: 0.1 }); },
  heal() {
    tone({ from: 523, dur: 0.22, type: 'sine', gain: 0.09 });
    tone({ from: 784, dur: 0.3, type: 'sine', gain: 0.09, delay: 0.1 });
  },
  freeze() { noise({ dur: 0.35, gain: 0.08, from: 5200, to: 2400, q: 2.2 }); },
  death() {
    tone({ from: 320, to: 60, dur: 0.45, type: 'sawtooth', gain: 0.07 });
    noise({ dur: 0.4, gain: 0.09, from: 900, to: 120 });
  },
  turn() { tone({ from: 440, to: 660, dur: 0.14, type: 'triangle', gain: 0.09 }); },
  error() { tone({ from: 196, to: 147, dur: 0.16, type: 'square', gain: 0.05 }); },
  victory() {
    [523, 659, 784, 1046].forEach((f, i) =>
      tone({ from: f, dur: 0.5, type: 'triangle', gain: 0.14, delay: i * 0.14 }));
    noise({ dur: 0.7, gain: 0.04, from: 4000, to: 7000, delay: 0.3 });
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone({ from: f, to: f * 0.94, dur: 0.55, type: 'triangle', gain: 0.12, delay: i * 0.18 }));
  },
};
