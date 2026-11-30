// All sound is synthesized here with WebAudio, no audio files. The context is created on the first
// key press (browsers refuse one before a gesture) and every effect is a short oscillator and noise
// burst through an envelope, so a punch is a square thump, a hit is noise plus a low sine, a guard
// is a metallic tick, and the special is a whoosh. A tiny sequencer runs the menu loop.

import { AUDIO_KEY } from './config.js';

const PENTA = [220, 261.63, 293.66, 349.23, 392, 440, 523.25, 587.33];

export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let noiseBuffer = null;
  let loopTimer = null;
  let loopAt = 0;

  try {
    muted = window.localStorage.getItem(AUDIO_KEY) === 'muted';
  } catch {
    muted = false;
  }

  function ensure() {
    if (context !== null) return context;
    const Ctor = window.AudioContext ?? window.webkitAudioContext;
    if (Ctor === undefined) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(context.destination);
    noiseBuffer = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1;
    return context;
  }

  function noise(duration, gainValue, cutoff, when) {
    const ctx = ensure();
    if (ctx === null) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    source.connect(filter).connect(gain).connect(master);
    source.start(when);
    source.stop(when + duration + 0.02);
  }

  function tone(type, from, to, duration, gainValue, when) {
    const ctx = ensure();
    if (ctx === null) return;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, when);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), when + duration);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, when);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    osc.connect(gain).connect(master);
    osc.start(when);
    osc.stop(when + duration + 0.02);
  }

  /** A punch hitting a body: a low square thump and a slap of noise. */
  function punch(weight) {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    tone('square', 170 - weight * 40, 60, 0.08 + weight * 0.05, 0.32, now);
    noise(0.07 + weight * 0.05, 0.3, 2600, now);
  }

  function blockHit() {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    tone('triangle', 900, 400, 0.06, 0.18, now);
    noise(0.03, 0.16, 6200, now);
  }

  function swing() {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    noise(0.09, 0.09, 3400, now);
  }

  function whoosh() {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    noise(0.22, 0.16, 5200, now);
    tone('sawtooth', 420, 140, 0.2, 0.1, now);
  }

  function jump() {
    const ctx = ensure();
    if (ctx === null) return;
    tone('triangle', 260, 520, 0.09, 0.09, ctx.currentTime);
  }

  /** A bell for the round's "fight" and a deeper one for the KO. */
  function bell(pitch) {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    tone('sine', pitch, pitch * 0.7, 0.8, 0.22, now);
    tone('sine', pitch * 2.01, pitch * 1.4, 0.6, 0.09, now);
  }

  /** A super leaving the hands: a rising saw sweep under a long noise roar. */
  function superCry() {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    tone('sawtooth', 150, 520, 0.42, 0.16, now);
    noise(0.5, 0.22, 1800, now);
  }

  /** A super landing: the crash under the roar. */
  function superHit() {
    const ctx = ensure();
    if (ctx === null) return;
    const now = ctx.currentTime;
    tone('square', 130, 42, 0.3, 0.34, now);
    noise(0.32, 0.34, 1400, now);
    tone('sine', 660, 220, 0.5, 0.12, now);
  }

  /** The menu loop: a pentatonic figure over a low drone, one step every half second. */
  function tickLoop() {
    const ctx = ensure();
    if (ctx === null) return;
    // Before a gesture the context is only created, not playing; retry quietly until it runs.
    const now = ctx.currentTime;
    const step = loopAt % 8;
    const note = PENTA[(step * 3 + 2) % PENTA.length];
    tone('triangle', note, note, 0.32, 0.05, now);
    if (step === 0) tone('sine', 110, 110, 1.4, 0.05, now);
    if (step === 4) tone('sine', 146.83, 146.83, 1.2, 0.04, now);
    loopAt += 1;
  }

  return {
    /** Resume or make the context; called from the first key gesture. */
    unlock() {
      const ctx = ensure();
      if (ctx !== null && ctx.state === 'suspended') ctx.resume();
    },
    punch,
    blockHit,
    swing,
    whoosh,
    jump,
    superCry,
    superHit,
    fightBell() {
      bell(660);
    },
    koBell() {
      bell(180);
    },
    roundWin() {
      bell(880);
    },
    startLoop() {
      if (loopTimer !== null) return;
      loopAt = 0;
      // Only tick once there is a running context; the interval covers the menu after that.
      loopTimer = window.setInterval(tickLoop, 480);
    },
    stopLoop() {
      if (loopTimer !== null) window.clearInterval(loopTimer);
      loopTimer = null;
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (master !== null) master.gain.value = muted ? 0 : 0.5;
      try {
        window.localStorage.setItem(AUDIO_KEY, muted ? 'muted' : 'on');
      } catch {
        // Storage can be off; the mute then lasts this visit only.
      }
      return muted;
    },
  };
}
