import type { HeroId } from './types';

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastAttackMs = 0;
  private lastCritMs = 0;
  private lastGoldMs = 0;

  public setMuted(muted: boolean) {
    this.muted = muted;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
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

  public playGold() {
    const nowMs = performance.now();
    if (nowMs - this.lastGoldMs < 45) return;
    this.lastGoldMs = nowMs;
    this.playTone(880, 1320, 0.07, 'sine', 0.035);
  }

  public playWaveHorn() {
    this.playTone(146, 220, 0.35, 'sawtooth', 0.07);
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
