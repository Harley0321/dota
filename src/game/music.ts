import { gameAudio } from './audio';
import type { MusicTrackId } from './types';

export type ConcreteMusicTrackId = Exclude<MusicTrackId, 'auto'>;

export interface MusicTrackMeta {
  id: MusicTrackId;
  name: string;
  subtitle: string;
  mood: string;
  bpm: number | null;
}

export const MUSIC_TRACK_OPTIONS: MusicTrackMeta[] = [
  {
    id: 'auto',
    name: 'Adaptive Chronicle',
    subtitle: 'Shifts automatically with battle waves & Roshan bosses',
    mood: 'Dynamic',
    bpm: null,
  },
  {
    id: 'radiant_vigil',
    name: 'Radiant Vigil',
    subtitle: 'D Dorian · Warm shrine pads, mystic harp & distant drums',
    mood: 'Ambient Laning',
    bpm: 68,
  },
  {
    id: 'dire_approach',
    name: 'Dire Approach',
    subtitle: 'C Minor · Brooding war horns, cello swells & taiko pulse',
    mood: 'Siege Tension',
    bpm: 80,
  },
  {
    id: 'roshan_sanctum',
    name: "Roshan's Sanctum",
    subtitle: 'A Phrygian · Deep cavern resonance & arcane chimes',
    mood: 'Boss Sanctum',
    bpm: 62,
  },
];

interface ChordBar {
  padFreqs: number[];
  arpNotes: number[];
  hornNote?: number;
  hornDurationSteps?: number;
}

interface TrackPattern {
  id: ConcreteMusicTrackId;
  bpm: number; // quarter-note BPM; each step = eighth note
  filterCutoff: number;
  bars: [ChordBar, ChordBar, ChordBar, ChordBar];
  drumSteps: Set<number>; // 0..7 within each 8-step bar
  accentDrumSteps: Set<number>;
  arpPattern: Array<number | null>; // index into bar.arpNotes across 8 eighth-note steps
  hornStepInBar: number;
}

const TRACK_PATTERNS: Record<ConcreteMusicTrackId, TrackPattern> = {
  radiant_vigil: {
    id: 'radiant_vigil',
    bpm: 68,
    filterCutoff: 1950,
    // D Dorian: Dm9 -> Bbmaj7 -> C6 -> Am7
    bars: [
      {
        padFreqs: [73.42, 110.0, 174.61, 329.63], // D2, A2, F3, E4
        arpNotes: [293.66, 349.23, 440.0, 523.25, 659.25], // D4, F4, A4, C5, E5
        hornNote: 220.0, // A3
        hornDurationSteps: 5,
      },
      {
        padFreqs: [58.27, 87.31, 146.83, 220.0], // Bb1, F2, D3, A3
        arpNotes: [233.08, 293.66, 349.23, 440.0, 587.33], // Bb3, D4, F4, A4, D5
      },
      {
        padFreqs: [65.41, 98.0, 164.81, 220.0], // C2, G2, E3, A3
        arpNotes: [261.63, 329.63, 392.0, 440.0, 523.25], // C4, E4, G4, A4, C5
        hornNote: 196.0, // G3
        hornDurationSteps: 6,
      },
      {
        padFreqs: [55.0, 82.41, 130.81, 196.0], // A1, E2, C3, G3
        arpNotes: [220.0, 261.63, 329.63, 392.0, 493.88], // A3, C4, E4, G4, B4
      },
    ],
    drumSteps: new Set([0, 4]),
    accentDrumSteps: new Set([0]),
    arpPattern: [0, null, 2, 3, null, 4, 2, null],
    hornStepInBar: 1,
  },
  dire_approach: {
    id: 'dire_approach',
    bpm: 80,
    filterCutoff: 2200,
    // C Minor: Cm -> Abmaj7 -> Fm9 -> Gsus4
    bars: [
      {
        padFreqs: [65.41, 98.0, 155.56, 196.0], // C2, G2, Eb3, G3
        arpNotes: [261.63, 311.13, 392.0, 466.16, 523.25], // C4, Eb4, G4, Bb4, C5
        hornNote: 155.56, // Eb3
        hornDurationSteps: 5,
      },
      {
        padFreqs: [51.91, 77.78, 130.81, 196.0], // Ab1, Eb2, C3, G3
        arpNotes: [207.65, 261.63, 311.13, 392.0, 466.16], // Ab3, C4, Eb4, G4, Bb4
      },
      {
        padFreqs: [43.65, 65.41, 103.83, 196.0], // F1, C2, Ab2, G3
        arpNotes: [174.61, 207.65, 261.63, 349.23, 392.0], // F3, Ab3, C4, F4, G4
        hornNote: 174.61, // F3
        hornDurationSteps: 4,
      },
      {
        padFreqs: [49.0, 73.42, 130.81, 146.83], // G1, D2, C3, D3
        arpNotes: [196.0, 246.94, 293.66, 392.0, 493.88], // G3, B3, D4, G4, B4
        hornNote: 146.83, // D3
        hornDurationSteps: 6,
      },
    ],
    drumSteps: new Set([0, 3, 4, 6]),
    accentDrumSteps: new Set([0, 4]),
    arpPattern: [0, 2, null, 3, 1, null, 4, 2],
    hornStepInBar: 0,
  },
  roshan_sanctum: {
    id: 'roshan_sanctum',
    bpm: 62,
    filterCutoff: 1700,
    // A Phrygian: Am(add9) -> Bbmaj7 -> Gm7 -> Em7b5
    bars: [
      {
        padFreqs: [55.0, 82.41, 130.81, 246.94], // A1, E2, C3, B3
        arpNotes: [220.0, 261.63, 329.63, 440.0, 523.25], // A3, C4, E4, A4, C5
        hornNote: 164.81, // E3
        hornDurationSteps: 6,
      },
      {
        padFreqs: [58.27, 87.31, 146.83, 220.0], // Bb1, F2, D3, A3
        arpNotes: [233.08, 293.66, 349.23, 440.0, 587.33], // Bb3, D4, F4, A4, D5
      },
      {
        padFreqs: [49.0, 73.42, 116.54, 174.61], // G1, D2, Bb2, F3
        arpNotes: [196.0, 233.08, 293.66, 349.23, 466.16], // G3, Bb3, D4, F4, Bb4
        hornNote: 146.83, // D3
        hornDurationSteps: 5,
      },
      {
        padFreqs: [41.2, 58.27, 146.83, 196.0], // E1, Bb1, D3, G3
        arpNotes: [164.81, 233.08, 293.66, 392.0, 493.88], // E3, Bb3, D4, G4, B4
      },
    ],
    drumSteps: new Set([0, 5]),
    accentDrumSteps: new Set([0]),
    arpPattern: [0, null, 3, null, 2, 4, null, 1],
    hornStepInBar: 2,
  },
};

export function resolveMusicTrack(
  selected: MusicTrackId,
  wave: number,
  _waveActive: boolean,
): ConcreteMusicTrackId {
  if (selected !== 'auto') return selected;
  if (wave > 0 && (wave % 5 === 0 || wave >= 10)) {
    return 'roshan_sanctum';
  }
  if (wave >= 4) {
    return 'dire_approach';
  }
  return 'radiant_vigil';
}

export interface MusicSyncOptions {
  shouldPlay: boolean;
  ducked: boolean;
  trackId: MusicTrackId;
  volume: number;
  wave: number;
  waveActive: boolean;
}

class AmbientMusicEngine {
  private masterGain: GainNode | null = null;
  private toneFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private schedulerId: number | null = null;
  private isPlaying = false;
  private currentStep = 0; // 0..31 (4 bars x 8 eighth notes)
  private nextStepTime = 0;

  private activeConcreteTrack: ConcreteMusicTrackId = 'radiant_vigil';
  private desiredTrackSetting: MusicTrackId = 'auto';
  private desiredVolume = 0.65;
  private desiredDucked = false;
  private currentWave = 0;
  private currentWaveActive = false;

  private ensureGraph(ctx: AudioContext): boolean {
    if (this.masterGain && this.toneFilter) return true;
    try {
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.0001, ctx.currentTime);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1950, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(3.5, ctx.currentTime);
      compressor.attack.setValueAtTime(0.02, ctx.currentTime);
      compressor.release.setValueAtTime(0.25, ctx.currentTime);

      filter.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);

      this.toneFilter = filter;
      this.masterGain = master;
      return true;
    } catch {
      return false;
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
      return this.noiseBuffer;
    }
    const len = Math.floor(ctx.sampleRate * 0.45);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
    return buf;
  }

  private computeTargetGain(): number {
    const clampedVol = Math.min(1, Math.max(0, this.desiredVolume));
    const duckFactor = this.desiredDucked ? 0.42 : 1;
    // Balanced against SFX levels so ambient music sits comfortably underneath combat
    return Math.max(0.0001, clampedVol * 0.42 * duckFactor);
  }

  private updateGainSmooth(ctx: AudioContext, targetGain: number, rampSeconds: number) {
    if (!this.masterGain) return;
    const now = ctx.currentTime;
    const g = this.masterGain.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(Math.max(0.0001, g.value), now);
    g.linearRampToValueAtTime(targetGain, now + rampSeconds);
  }

  public sync(opts: MusicSyncOptions) {
    this.desiredTrackSetting = opts.trackId;
    this.desiredVolume = opts.volume;
    this.desiredDucked = opts.ducked;
    this.currentWave = opts.wave;
    this.currentWaveActive = opts.waveActive;

    const resolved = resolveMusicTrack(opts.trackId, opts.wave, opts.waveActive);

    if (!opts.shouldPlay) {
      this.stop();
      return;
    }

    const ctx = gameAudio.getOrCreateContext();
    if (!ctx || !this.ensureGraph(ctx)) return;

    // If user manually selected a specific track, switch immediately on next beat
    if (opts.trackId !== 'auto' && this.activeConcreteTrack !== resolved) {
      this.activeConcreteTrack = resolved;
      this.currentStep = 0;
      if (this.toneFilter) {
        this.toneFilter.frequency.setTargetAtTime(
          TRACK_PATTERNS[resolved].filterCutoff,
          ctx.currentTime,
          0.3,
        );
      }
    }

    if (!this.isPlaying) {
      this.activeConcreteTrack = resolved;
      this.isPlaying = true;
      this.currentStep = 0;
      this.nextStepTime = ctx.currentTime + 0.08;
      if (this.toneFilter) {
        this.toneFilter.frequency.setValueAtTime(
          TRACK_PATTERNS[resolved].filterCutoff,
          ctx.currentTime,
        );
      }
      this.updateGainSmooth(ctx, this.computeTargetGain(), 0.75);
      this.startScheduler();
    } else {
      this.updateGainSmooth(ctx, this.computeTargetGain(), 0.25);
    }
  }

  public stop() {
    if (!this.isPlaying) return;
    this.isPlaying = false;
    if (this.schedulerId !== null && typeof window !== 'undefined') {
      window.clearInterval(this.schedulerId);
      this.schedulerId = null;
    }
    const ctx = gameAudio.getOrCreateContext();
    if (ctx && this.masterGain) {
      this.updateGainSmooth(ctx, 0.0001, 0.35);
    }
  }

  public getCurrentTrackName(): string {
    const id = this.activeConcreteTrack;
    return MUSIC_TRACK_OPTIONS.find((t) => t.id === id)?.name ?? 'Radiant Vigil';
  }

  private startScheduler() {
    if (typeof window === 'undefined') return;
    if (this.schedulerId !== null) {
      window.clearInterval(this.schedulerId);
    }
    this.schedulerId = window.setInterval(() => {
      this.scheduleAhead();
    }, 100);
    this.scheduleAhead();
  }

  private scheduleAhead() {
    if (!this.isPlaying) return;
    const ctx = gameAudio.getOrCreateContext();
    if (!ctx || ctx.state !== 'running' || !this.toneFilter) return;

    const lookaheadSec = 0.32;
    while (this.nextStepTime < ctx.currentTime + lookaheadSec) {
      // Transition smoothly at bar boundaries when in Adaptive mode
      if (this.currentStep === 0 && this.desiredTrackSetting === 'auto') {
        const nextResolved = resolveMusicTrack(
          'auto',
          this.currentWave,
          this.currentWaveActive,
        );
        if (nextResolved !== this.activeConcreteTrack) {
          this.activeConcreteTrack = nextResolved;
          this.toneFilter.frequency.setTargetAtTime(
            TRACK_PATTERNS[nextResolved].filterCutoff,
            this.nextStepTime,
            0.45,
          );
        }
      }

      const pattern = TRACK_PATTERNS[this.activeConcreteTrack];
      const stepDuration = 60 / pattern.bpm / 2; // eighth-note step
      this.scheduleStep(ctx, pattern, this.currentStep, this.nextStepTime, stepDuration);

      this.nextStepTime += stepDuration;
      this.currentStep = (this.currentStep + 1) % 32;
    }
  }

  private scheduleStep(
    ctx: AudioContext,
    pattern: TrackPattern,
    step: number,
    time: number,
    stepDur: number,
  ) {
    const barIdx = Math.floor(step / 8);
    const stepInBar = step % 8;
    const bar = pattern.bars[barIdx];

    // 1. Warm orchestral string/brass pad on downbeat of each bar (loops seamlessly)
    if (stepInBar === 0) {
      const barDur = stepDur * 8;
      this.triggerPadChord(ctx, bar.padFreqs, time, barDur);
    }

    // 2. Haunting harp / arcane celesta arpeggio
    const arpIdx = pattern.arpPattern[stepInBar];
    if (arpIdx !== null && bar.arpNotes[arpIdx] !== undefined) {
      const pan = ((stepInBar % 4) - 1.5) * 0.22;
      this.triggerHarpNote(ctx, bar.arpNotes[arpIdx], time, stepDur * 3.1, pan);
    }

    // 3. Solemn Dota war horn motif on featured bars
    if (bar.hornNote && stepInBar === pattern.hornStepInBar) {
      const hornDur = (bar.hornDurationSteps ?? 4) * stepDur;
      this.triggerHornNote(ctx, bar.hornNote, time, hornDur);
    }

    // 4. Distant war drums / timpani pulse
    if (pattern.drumSteps.has(stepInBar)) {
      const accented = pattern.accentDrumSteps.has(stepInBar);
      this.triggerWarDrum(ctx, time, accented);
    }
  }

  private triggerPadChord(
    ctx: AudioContext,
    freqs: number[],
    time: number,
    duration: number,
  ) {
    if (!this.toneFilter) return;
    const chordGain = ctx.createGain();
    const chordFilter = ctx.createBiquadFilter();
    chordFilter.type = 'lowpass';
    chordFilter.frequency.setValueAtTime(340, time);
    chordFilter.frequency.linearRampToValueAtTime(640, time + duration * 0.48);
    chordFilter.frequency.linearRampToValueAtTime(320, time + duration);

    const attack = Math.min(1.15, duration * 0.3);
    const release = Math.min(1.2, duration * 0.32);
    chordGain.gain.setValueAtTime(0.0001, time);
    chordGain.gain.linearRampToValueAtTime(0.24, time + attack);
    chordGain.gain.setValueAtTime(0.22, Math.max(time + attack, time + duration - release));
    chordGain.gain.linearRampToValueAtTime(0.0001, time + duration + 0.12);

    chordFilter.connect(chordGain);
    chordGain.connect(this.toneFilter);

    for (let i = 0; i < freqs.length; i++) {
      const freq = freqs[i];
      const osc = ctx.createOscillator();
      osc.type = i < 2 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(i % 2 === 0 ? -4.5 : 4.5, time);

      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(i === 0 ? 0.32 : 0.22, time);
      osc.connect(voiceGain);
      voiceGain.connect(chordFilter);

      osc.start(time);
      osc.stop(time + duration + 0.16);
    }
  }

  private triggerHarpNote(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
    panValue: number,
  ) {
    if (!this.toneFilter) return;
    const oscMain = ctx.createOscillator();
    const oscOver = ctx.createOscillator();
    const noteGain = ctx.createGain();
    const overGain = ctx.createGain();

    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(freq, time);

    oscOver.type = 'triangle';
    oscOver.frequency.setValueAtTime(freq * 2, time);
    overGain.gain.setValueAtTime(0.14, time);

    noteGain.gain.setValueAtTime(0.0001, time);
    noteGain.gain.linearRampToValueAtTime(0.18, time + 0.025);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

    oscMain.connect(noteGain);
    oscOver.connect(overGain);
    overGain.connect(noteGain);

    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(panValue, time);
      noteGain.connect(panner);
      panner.connect(this.toneFilter);
    } else {
      noteGain.connect(this.toneFilter);
    }

    oscMain.start(time);
    oscOver.start(time);
    oscMain.stop(time + duration + 0.04);
    oscOver.stop(time + duration + 0.04);
  }

  private triggerHornNote(
    ctx: AudioContext,
    freq: number,
    time: number,
    duration: number,
  ) {
    if (!this.toneFilter) return;
    const osc = ctx.createOscillator();
    const hornFilter = ctx.createBiquadFilter();
    const hornGain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, time);

    hornFilter.type = 'lowpass';
    hornFilter.Q.setValueAtTime(1.6, time);
    hornFilter.frequency.setValueAtTime(260, time);
    hornFilter.frequency.linearRampToValueAtTime(840, time + duration * 0.38);
    hornFilter.frequency.linearRampToValueAtTime(340, time + duration);

    const swellIn = Math.min(0.55, duration * 0.35);
    hornGain.gain.setValueAtTime(0.0001, time);
    hornGain.gain.linearRampToValueAtTime(0.16, time + swellIn);
    hornGain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(hornFilter);
    hornFilter.connect(hornGain);
    hornGain.connect(this.toneFilter);

    osc.start(time);
    osc.stop(time + duration + 0.06);
  }

  private triggerWarDrum(ctx: AudioContext, time: number, accented: boolean) {
    if (!this.toneFilter) return;
    // Deep timpani / taiko body
    const osc = ctx.createOscillator();
    const drumGain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(accented ? 98 : 82, time);
    osc.frequency.exponentialRampToValueAtTime(41, time + 0.24);

    drumGain.gain.setValueAtTime(0.0001, time);
    drumGain.gain.linearRampToValueAtTime(accented ? 0.34 : 0.2, time + 0.012);
    drumGain.gain.exponentialRampToValueAtTime(0.001, time + 0.34);

    osc.connect(drumGain);
    drumGain.connect(this.toneFilter);
    osc.start(time);
    osc.stop(time + 0.36);

    // Subtle mallet skin transient
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);
    const nFilter = ctx.createBiquadFilter();
    nFilter.type = 'lowpass';
    nFilter.frequency.setValueAtTime(accented ? 310 : 210, time);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(accented ? 0.14 : 0.07, time);
    nGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);

    noise.connect(nFilter);
    nFilter.connect(nGain);
    nGain.connect(this.toneFilter);
    noise.start(time);
    noise.stop(time + 0.16);
  }
}

export const ambientMusic = new AmbientMusicEngine();
