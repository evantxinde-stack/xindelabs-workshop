"use client";

import type { PetSpecies } from "./xindepet";

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  try {
    return new Ctx();
  } catch {
    return null;
  }
}

/**
 * Play a unique synthesized cyber-voice for each of the 12 Cyber Pet species.
 * Zero external audio files — instant playback on mobile & desktop.
 */
export function playPetVoice(species: PetSpecies, muted = false) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (
    type: OscillatorType,
    freqStart: number,
    freqEnd: number,
    delay: number,
    dur: number,
    vol = 0.12,
  ) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now + delay);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + delay + dur);
    }
    gain.gain.setValueAtTime(0.001, now + delay);
    gain.gain.exponentialRampToValueAtTime(vol, now + delay + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + delay + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + delay);
    osc.stop(now + delay + dur + 0.02);
  };

  switch (species) {
    case "tikus": // Rat: fast high cyber-squeak
      playTone("sine", 1180, 1650, 0, 0.07, 0.1);
      playTone("sine", 1320, 1850, 0.08, 0.08, 0.1);
      break;
    case "kerbau": // Ox: deep mechanical bass horn
      playTone("sawtooth", 125, 88, 0, 0.32, 0.11);
      playTone("triangle", 64, 55, 0, 0.34, 0.13);
      break;
    case "macan": // Tiger: metallic resonant growl
      playTone("sawtooth", 210, 115, 0, 0.26, 0.11);
      playTone("square", 155, 90, 0.04, 0.24, 0.06);
      break;
    case "kelinci": // Rabbit: playful bouncy double-chirp
      playTone("sine", 680, 1120, 0, 0.09, 0.12);
      playTone("sine", 820, 1340, 0.1, 0.11, 0.12);
      break;
    case "naga": // Dragon: epic resonant cyber roar
      playTone("sawtooth", 240, 72, 0, 0.42, 0.12);
      playTone("triangle", 480, 145, 0.03, 0.38, 0.09);
      playTone("sine", 880, 320, 0.06, 0.25, 0.05);
      break;
    case "ular": {
      // Snake: filtered white-noise cyber hiss + high ping
      const bufferSize = Math.floor(ctx.sampleRate * 0.26);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(3400, now);
      filter.Q.setValueAtTime(2.5, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.14, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + 0.27);
      playTone("sine", 1420, 980, 0.14, 0.12, 0.06);
      break;
    }
    case "kuda": // Horse: rising harmonic neigh
      playTone("triangle", 390, 760, 0, 0.14, 0.12);
      playTone("triangle", 720, 520, 0.13, 0.18, 0.11);
      break;
    case "kambing": // Goat: vibrato cyber bleat
      playTone("triangle", 420, 460, 0, 0.08, 0.11);
      playTone("triangle", 460, 390, 0.08, 0.08, 0.11);
      playTone("triangle", 430, 350, 0.16, 0.12, 0.1);
      break;
    case "monyet": // Monkey: bouncy 3-note chatter
      playTone("sine", 540, 860, 0, 0.07, 0.11);
      playTone("sine", 620, 960, 0.08, 0.07, 0.11);
      playTone("sine", 740, 1180, 0.16, 0.1, 0.11);
      break;
    case "ayam": // Rooster: bright ascending cyber crow
      playTone("triangle", 520, 780, 0, 0.09, 0.11);
      playTone("triangle", 780, 1040, 0.09, 0.1, 0.12);
      playTone("sine", 1040, 1320, 0.19, 0.16, 0.11);
      break;
    case "anjing": // Dog: crisp double-bark pulse
      playTone("sawtooth", 340, 210, 0, 0.09, 0.11);
      playTone("sawtooth", 380, 220, 0.13, 0.11, 0.12);
      break;
    case "babi": // Pig: cute low bouncy oink-boop
      playTone("triangle", 210, 310, 0, 0.09, 0.13);
      playTone("triangle", 190, 290, 0.11, 0.1, 0.12);
      break;
  }

  setTimeout(() => {
    ctx.close().catch(() => {});
  }, 850);
}

export function playStorySlideSound(muted = false) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(640, now + 0.11);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(0.07, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.14);
  setTimeout(() => ctx.close().catch(() => {}), 300);
}

/**
 * Suspenseful sci-fi cyberpunk BGM controller for the Webtoon Prolog.
 * Uses a dark pulsing sub-bass drone + minor tension synth arpeggio + heartbeat pulse.
 */
export class PrologBgmController {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private pulseTimer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  start() {
    if (this.running) return;
    const ctx = getAudioContext();
    if (!ctx) return;
    this.ctx = ctx;
    this.running = true;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 1.2);
    master.connect(ctx.destination);
    this.masterGain = master;

    // Deep dark sci-fi drone (D1 + A1 fifth)
    const drone1 = ctx.createOscillator();
    const drone2 = ctx.createOscillator();
    const droneFilter = ctx.createBiquadFilter();
    drone1.type = "sawtooth";
    drone2.type = "triangle";
    drone1.frequency.setValueAtTime(55, ctx.currentTime); // A1
    drone2.frequency.setValueAtTime(82.41, ctx.currentTime); // E2
    droneFilter.type = "lowpass";
    droneFilter.frequency.setValueAtTime(210, ctx.currentTime);

    const droneGain = ctx.createGain();
    droneGain.gain.setValueAtTime(0.35, ctx.currentTime);

    drone1.connect(droneFilter);
    drone2.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(master);
    drone1.start();
    drone2.start();

    // Suspenseful pulsing minor arpeggio + heartbeat every 420ms
    const arpNotes = [220, 261.63, 246.94, 196, 220, 293.66, 261.63, 164.81]; // Am dark tension
    let step = 0;

    const tick = () => {
      if (!this.ctx || !this.masterGain || !this.running) return;
      const now = this.ctx.currentTime;

      // Heartbeat sub-thump on beats 0 and 4
      if (step % 4 === 0) {
        const kick = this.ctx.createOscillator();
        const kGain = this.ctx.createGain();
        kick.type = "sine";
        kick.frequency.setValueAtTime(95, now);
        kick.frequency.exponentialRampToValueAtTime(34, now + 0.18);
        kGain.gain.setValueAtTime(0.001, now);
        kGain.gain.exponentialRampToValueAtTime(0.45, now + 0.015);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        kick.connect(kGain);
        kGain.connect(this.masterGain);
        kick.start(now);
        kick.stop(now + 0.24);
      }

      // Eerie sci-fi synth pluck
      const freq = arpNotes[step % arpNotes.length];
      const synth = this.ctx.createOscillator();
      const sFilter = this.ctx.createBiquadFilter();
      const sGain = this.ctx.createGain();
      synth.type = "triangle";
      synth.frequency.setValueAtTime(freq, now);
      sFilter.type = "lowpass";
      sFilter.frequency.setValueAtTime(950, now);
      sGain.gain.setValueAtTime(0.001, now);
      sGain.gain.exponentialRampToValueAtTime(0.22, now + 0.02);
      sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      synth.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(this.masterGain);
      synth.start(now);
      synth.stop(now + 0.36);

      step += 1;
    };

    tick();
    this.pulseTimer = setInterval(tick, 420);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    if (this.pulseTimer) {
      clearInterval(this.pulseTimer);
      this.pulseTimer = null;
    }
    if (this.ctx && this.masterGain) {
      try {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setValueAtTime(Math.max(0.001, this.masterGain.gain.value), now);
        this.masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
        const ctxRef = this.ctx;
        setTimeout(() => ctxRef.close().catch(() => {}), 300);
      } catch {
        this.ctx.close().catch(() => {});
      }
    }
    this.ctx = null;
    this.masterGain = null;
  }

  isRunning() {
    return this.running;
  }
}
