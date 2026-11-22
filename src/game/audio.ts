import type { HeroId, TacticalPingKind } from './types';

export interface LevelUpNote {
  delaySec: number;
  startFreq: number;
  endFreq: number;
  durationSec: number;
  type: OscillatorType;
  volume: number;
}

export function buildLevelUpNotes(newLevel: 2 | 3): LevelUpNote[] {
  const notes: LevelUpNote[] = [
    { delaySec: 0, startFreq: 587.33, endFreq: 592, durationSec: 0.14, type: 'triangle', volume: 0.08 },
    { delaySec: 0.075, startFreq: 739.99, endFreq: 745, durationSec: 0.16, type: 'triangle', volume: 0.08 },
    { delaySec: 0.15, startFreq: 880, endFreq: 886, durationSec: 0.28, type: 'triangle', volume: 0.085 },
    { delaySec: 0.155, startFreq: 1174.66, endFreq: 1182, durationSec: 0.36, type: 'sine', volume: 0.06 },
  ];
  if (newLevel === 3) {
    notes.push(
      { delaySec: 0.23, startFreq: 1174.66, endFreq: 1188, durationSec: 0.38, type: 'triangle', volume: 0.085 },
      { delaySec: 0.235, startFreq: 1760, endFreq: 1775, durationSec: 0.44, type: 'sine', volume: 0.055 },
    );
  }
  return notes;
}

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private sfxEnabled = true;
  private lastAttackMs = 0;
  private lastCritMs = 0;
  private lastGoldMs = 0;
  private lastPingMs = 0;
  private lastLevelUpMs = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setSfxEnabled(enabled: boolean) {
    this.sfxEnabled = enabled;
  }

  public isSfxEnabled(): boolean {
    return this.sfxEnabled;
  }

  public getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): AudioContext | null {
    return this.getOrCreateContext();
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || !this.sfxEnabled) return null;
    return this.getOrCreateContext();
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const jitter = 0.94 + Math.random() * 0.12;
    osc.type = type;
    osc.frequency.setValueAtTime(freq * jitter, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * jitter), now + duration);

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public playHeroAttack(heroId: HeroId) {
    const nowMs = performance.now();
    if (nowMs - this.lastAttackMs < 55) return;
    this.lastAttackMs = nowMs;

    switch (heroId) {
      case 'storm_knight':
        this.playTone(185, 75, 0.11, 'sawtooth', 0.06);
        break;
      case 'flame_weaver':
        this.playTone(540, 220, 0.09, 'triangle', 0.05);
        break;
      case 'frost_ranger':
        this.playTone(760, 420, 0.08, 'sine', 0.045);
        break;
      case 'earthwarden':
        this.playTone(125, 48, 0.16, 'triangle', 0.085);
        break;
      case 'juggernaut':
        this.playTone(460, 170, 0.075, 'sawtooth', 0.05);
        break;
      case 'crystal_maiden':
        this.playTone(920, 560, 0.1, 'sine', 0.045);
        break;
      case 'sniper':
        this.playTone(680, 140, 0.08, 'square', 0.045);
        break;
      case 'zeus':
        this.playTone(1040, 320, 0.1, 'sawtooth', 0.055);
        break;
      case 'phantom_assassin':
        this.playTone(590, 260, 0.07, 'triangle', 0.048);
        break;
      case 'invoker':
        this.playTone(420, 210, 0.12, 'triangle', 0.06);
        break;
    }
  }

  public playCrit() {
    const nowMs = performance.now();
    if (nowMs - this.lastCritMs < 70) return;
    this.lastCritMs = nowMs;
    this.playTone(620, 960, 0.11, 'triangle', 0.07);
  }

  public playPlaceHero() {
    this.playTone(260, 520, 0.14, 'triangle', 0.08);
  }

  public playUpgrade() {
    this.playTone(392, 784, 0.18, 'sine', 0.08);
  }

  public playLevelUp(newLevel: 2 | 3 = 2) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastLevelUpMs < 75) return;
    this.lastLevelUpMs = nowMs;

    const ctx = this.ensureCtx();
    if (!ctx) return;
    const baseTime = ctx.currentTime;
    const notes = buildLevelUpNotes(newLevel);

    for (const note of notes) {
      const t0 = baseTime + note.delaySec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = note.type;
      osc.frequency.setValueAtTime(note.startFreq, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, note.endFreq), t0 + note.durationSec);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(note.volume, t0 + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + note.durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + note.durationSec + 0.015);
    }
  }

  public playGold() {
    const nowMs = performance.now();
    if (nowMs - this.lastGoldMs < 45) return;
    this.lastGoldMs = nowMs;
    this.playTone(880, 1320, 0.07, 'sine', 0.035);
  }

  public playWaveHorn() {
    this.playTone(146, 220, 0.35, 'sawtooth', 0.07);
  }

  public playPing(kind: TacticalPingKind) {
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastPingMs < 45) return;
    this.lastPingMs = nowMs;

    if (kind === 'danger') {
      this.playTone(987, 1318, 0.14, 'triangle', 0.085);
      setTimeout(() => this.playTone(880, 1175, 0.16, 'triangle', 0.075), 95);
    } else if (kind === 'build') {
      this.playTone(659, 988, 0.16, 'sine', 0.075);
    } else if (kind === 'defend') {
      this.playTone(523, 784, 0.18, 'sine', 0.075);
    } else {
      this.playTone(740, 1108, 0.16, 'sine', 0.075);
    }
  }

  public playSpell(spell: 'laguna' | 'frost_nova' | 'glyph') {
    if (spell === 'laguna') {
      this.playTone(980, 140, 0.28, 'sawtooth', 0.11);
    } else if (spell === 'frost_nova') {
      this.playTone(680, 180, 0.26, 'sine', 0.09);
    } else {
      this.playTone(330, 660, 0.32, 'triangle', 0.09);
    }
  }

  public playAncientHit() {
    this.playTone(140, 55, 0.24, 'sawtooth', 0.1);
  }

  public playVictory() {
    this.playTone(392, 523.25, 0.25, 'triangle', 0.09);
    setTimeout(() => this.playTone(523.25, 783.99, 0.35, 'triangle', 0.09), 150);
  }

  public playDefeat() {
    this.playTone(220, 110, 0.35, 'sawtooth', 0.09);
    setTimeout(() => this.playTone(165, 82, 0.45, 'sawtooth', 0.09), 180);
  }
}

export const gameAudio = new GameAudio();
