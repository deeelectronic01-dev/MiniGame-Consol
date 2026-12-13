const MUTE_KEY = 'dee_console_muted';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    try {
      localStorage.setItem(MUTE_KEY, String(mute));
    } catch {
      // ignore storage failure
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.playClick();
    }
    return this.muted;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume: number = 0.12,
    delay: number = 0,
    endFreq?: number
  ): void {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(580, 0.055, 'triangle', 0.08, 0, 420);
  }

  public playPop(): void {
    this.playTone(340, 0.07, 'sine', 0.1, 0, 620);
  }

  public playCoin(): void {
    this.playTone(987.77, 0.08, 'sine', 0.11, 0);
    this.playTone(1318.51, 0.16, 'sine', 0.11, 0.07);
  }

  public playScore(): void {
    this.playTone(523.25, 0.08, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.1, 'triangle', 0.09, 0.06);
  }

  public playHit(): void {
    this.playTone(170, 0.14, 'sawtooth', 0.12, 0, 65);
  }

  public playBounce(): void {
    this.playTone(440, 0.06, 'square', 0.06, 0, 520);
  }

  public playSpinTick(): void {
    this.playTone(720, 0.03, 'triangle', 0.06, 0, 500);
  }

  public playNote(freq: number, duration = 0.22): void {
    this.playTone(freq, duration, 'sine', 0.14, 0);
  }

  public playWin(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.16, 'triangle', 0.12, idx * 0.08);
    });
  }

  public playJackpot(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.22, 'triangle', 0.14, idx * 0.075);
    });
  }

  public playGameOver(): void {
    this.playTone(392, 0.14, 'sawtooth', 0.1, 0, 340);
    this.playTone(311.13, 0.16, 'sawtooth', 0.1, 0.14, 260);
    this.playTone(233.08, 0.32, 'sawtooth', 0.1, 0.28, 140);
  }
}

export const soundEngine = new SoundEngine();
