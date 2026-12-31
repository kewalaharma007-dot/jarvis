// Web Audio API procedural sound effects for JARVIS HUD (zero external files)

class JarvisAudioEngine {
  private ctx: AudioContext | null = null;
  private ringTimer: number | null = null;
  private enabled = true;

  public setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (!enabled) {
      this.stopRing();
    }
  }

  private getContext(): AudioContext | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this.ctx) {
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  public playWake() {
    this.playTone(520, 880, 0.14, 'sine', 0.07, 0);
    this.playTone(780, 1180, 0.18, 'triangle', 0.05, 0.1);
  }

  public playConfirm() {
    this.playTone(620, 920, 0.11, 'sine', 0.07, 0);
    this.playTone(920, 1240, 0.16, 'sine', 0.07, 0.09);
  }

  public playCancel() {
    this.playTone(420, 240, 0.2, 'sawtooth', 0.04, 0);
  }

  public playConnected() {
    this.playTone(540, 720, 0.12, 'sine', 0.06, 0);
    this.playTone(720, 1080, 0.18, 'sine', 0.05, 0.1);
  }

  public playCallEnd() {
    this.playTone(480, 320, 0.18, 'sine', 0.06, 0);
    this.playTone(320, 180, 0.25, 'sine', 0.05, 0.16);
  }

  public playNotify() {
    this.playTone(880, 1046, 0.14, 'sine', 0.06, 0);
    this.playTone(1046, 1320, 0.2, 'triangle', 0.05, 0.12);
  }

  public playMessageSent() {
    this.playTone(700, 1020, 0.09, 'sine', 0.05, 0);
  }

  public startRing(durationMs = 3000) {
    this.stopRing();
    const pulse = () => {
      // Soft WhatsApp-style dual-tone ring pulse
      this.playTone(440, 440, 0.55, 'sine', 0.05, 0);
      this.playTone(480, 480, 0.55, 'sine', 0.04, 0);
      this.playTone(440, 440, 0.55, 'sine', 0.04, 0.7);
      this.playTone(480, 480, 0.55, 'sine', 0.035, 0.7);
    };
    pulse();
    this.ringTimer = window.setInterval(pulse, 1800);
    window.setTimeout(() => {
      this.stopRing();
    }, durationMs);
  }

  public stopRing() {
    if (this.ringTimer !== null) {
      window.clearInterval(this.ringTimer);
      this.ringTimer = null;
    }
  }
}

export const jarvisAudio = new JarvisAudioEngine();
