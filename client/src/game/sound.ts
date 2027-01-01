import type { GameEvent } from "./game";

// All sound is made here from oscillators and noise, so there are no audio
// files to load or license. The tune is original.

const KEY = "muted";

function readMuted(): boolean {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return false;
  }
}

// One audio context for the whole visit: iPhones only start one from a tap, and
// the tap that opens a run comes before the run's own Sound exists.
let shared: AudioContext | null = null;

/** Starts audio. Call it from a tap or key press. */
export function primeSound(): AudioContext | null {
  const Context =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Context) return null;
  shared ??= new Context();
  if (shared.state !== "running") shared.resume().catch(() => {});
  return shared;
}

const note = (semitones: number) => 220 * 2 ** (semitones / 12);

// Four bars: C, G, Am, F, as steps above A3
const CHORDS = [
  [3, 7, 10],
  [-2, 2, 5],
  [0, 3, 7],
  [-4, 0, 3],
];
// One entry per half beat; null rests
const TUNE: (number | null)[] = [
  15, null, 19, 22, null, 19, 15, null,
  14, null, 17, 22, null, 17, 14, null,
  12, null, 15, 19, null, 24, 22, 19,
  20, null, 19, 15, null, 12, 14, null,
];

export class Sound {
  muted = readMuted();
  private context: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private filter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private beat = 0;
  private nextBeat = 0;
  private timer: number | undefined;
  private coinRun = 0;
  private lastCoin = 0;
  tempo = 126;

  /** Browsers only allow sound after a tap or key press; call this from one. */
  unlock() {
    const context = primeSound();
    if (context === null || this.context !== null) return;
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const limiter = context.createDynamicsCompressor();
    this.master.connect(limiter).connect(context.destination);
    this.filter = context.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 9000;
    this.music = context.createGain();
    this.music.gain.value = 0.34;
    this.music.connect(this.filter).connect(this.master);
    this.noise = context.createBuffer(1, context.sampleRate * 0.5, context.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.context) this.master.gain.setTargetAtTime(muted ? 0 : 0.8, this.context.currentTime, 0.02);
    try {
      localStorage.setItem(KEY, muted ? "1" : "0");
    } catch {
      // Not remembered next time; nothing else depends on it.
    }
  }

  startMusic() {
    if (this.context === null || this.timer !== undefined) return;
    this.nextBeat = this.context.currentTime + 0.06;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }

  stopMusic() {
    window.clearInterval(this.timer);
    this.timer = undefined;
  }

  /** Muffles the tune while the player thinks. */
  calm(calm: boolean) {
    if (!this.context) return;
    this.filter.frequency.setTargetAtTime(calm ? 520 : 9000, this.context.currentTime, 0.18);
  }

  pause() {
    this.stopMusic();
    void this.context?.suspend();
  }

  private schedule() {
    const context = this.context!;
    const step = 30 / this.tempo;
    // After a stall, pick up from now instead of playing a burst of old notes.
    if (this.nextBeat < context.currentTime - 0.2) this.nextBeat = context.currentTime;
    while (this.nextBeat < context.currentTime + 0.2) {
      const t = this.nextBeat;
      const i = this.beat % TUNE.length;
      const chord = CHORDS[Math.floor(i / 8)];
      if (i % 2 === 0) this.kickDrum(t);
      if (i % 4 === 2) this.hiss(t, 0.09, 0.32, 1800, this.music);
      this.hiss(t, 0.03, i % 2 ? 0.2 : 0.09, 7000, this.music);
      this.tone(note(chord[0] - 24 + (i % 4 === 3 ? 12 : 0)), t, step * 0.9, 0.42, "triangle", this.music);
      if (i % 2 === 1) for (const n of chord) this.tone(note(n), t, step * 0.5, 0.09, "sawtooth", this.music);
      const lead = TUNE[i];
      // The tune drops out every other round, so it doesn't wear thin.
      if (lead !== null && Math.floor(this.beat / TUNE.length) % 4 !== 3) {
        this.tone(note(lead), t, step * 0.85, 0.15, "square", this.music);
      }
      this.beat++;
      this.nextBeat += step;
    }
  }

  private tone(from: number, at: number, length: number, volume: number, type: OscillatorType, out: AudioNode, to = from) {
    const context = this.context!;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, at);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + length + 0.02);
  }

  private kickDrum(at: number) {
    this.tone(140, at, 0.16, 0.7, "sine", this.music, 42);
  }

  private hiss(at: number, length: number, volume: number, frequency: number, out: AudioNode) {
    const context = this.context!;
    const source = context.createBufferSource();
    source.buffer = this.noise;
    const filter = context.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0008, at + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(at, Math.random() * 0.3, length + 0.02);
  }

  play(event: GameEvent["type"] | "press") {
    // Sounds queued before audio starts would all play at once when it does.
    if (this.context?.state !== "running" || this.muted) return;
    const t = this.context.currentTime;
    const out = this.master;
    switch (event) {
      case "lane":
        return this.tone(420, t, 0.09, 0.1, "sine", out, 640);
      case "jump":
        return this.tone(280, t, 0.22, 0.2, "sine", out, 760);
      case "slide":
        return this.hiss(t, 0.3, 0.16, 1500, out);
      case "land":
        return this.tone(150, t, 0.09, 0.22, "sine", out, 70);
      case "coin": {
        // Coins picked up in a row climb a scale.
        this.coinRun = t - this.lastCoin < 0.7 ? Math.min(this.coinRun + 1, 8) : 0;
        this.lastCoin = t;
        const step = [0, 2, 4, 7, 9, 12, 14, 16, 19][this.coinRun];
        this.tone(note(27 + step), t, 0.07, 0.1, "square", out);
        return this.tone(note(34 + step), t + 0.05, 0.14, 0.09, "square", out);
      }
      case "crash":
        this.hiss(t, 0.35, 0.5, 300, out);
        return this.tone(190, t, 0.35, 0.4, "sawtooth", out, 45);
      case "gate":
        this.tone(note(15), t, 0.3, 0.14, "triangle", out);
        return this.tone(note(22), t + 0.1, 0.4, 0.14, "triangle", out);
      case "correct":
        [15, 19, 22, 27].forEach((n, i) => this.tone(note(n), t + i * 0.07, 0.32, 0.17, "triangle", out));
        return;
      case "wrong":
        this.tone(note(6), t, 0.22, 0.2, "triangle", out);
        return this.tone(note(1), t + 0.17, 0.42, 0.2, "triangle", out);
      case "tick":
        return this.tone(note(15), t, 0.1, 0.18, "square", out);
      case "go":
        return this.tone(note(27), t, 0.3, 0.18, "square", out);
      case "finished":
        [15, 15, 15, 19, 22, 27, 31].forEach((n, i) => this.tone(note(n), t + i * 0.11, 0.4, 0.2, "triangle", out));
        return;
      case "over":
        [12, 10, 7, 3].forEach((n, i) => this.tone(note(n), t + i * 0.16, 0.35, 0.18, "triangle", out));
        return;
      case "press":
        return this.tone(520, t, 0.06, 0.12, "sine", out, 780);
    }
  }

  dispose() {
    this.stopMusic();
    if (this.context === null) return;
    this.master.disconnect();
    this.context = null;
  }
}
