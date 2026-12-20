/**
 * Dependency-free mechanical keyboard sound synthesizer using the Web Audio API.
 * Audio context is initialized strictly after user interaction to honor autoplay policies.
 */
class MechanicalAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtor();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {
        // Ignore resume rejection if triggered outside a valid gesture
      });
    }

    if (!this.noiseBuffer && this.ctx) {
      const length = Math.floor(this.ctx.sampleRate * 0.025);
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        const decay = Math.exp(-i / (length * 0.25));
        data[i] = (Math.random() * 2 - 1) * decay;
      }
      this.noiseBuffer = buffer;
    }

    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public playKeyClick(isError = false, isBackspace = false): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;

    // Subtle crisp switch click (bandpass-filtered short noise burst)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      isBackspace ? 1150 : isError ? 900 : 2100 + Math.random() * 350,
      now,
    );
    filter.Q.setValueAtTime(isError ? 1.8 : 2.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(isError ? 0.06 : 0.045, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.022);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.024);

    // Subtle tactile body thud
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const startFreq = isBackspace ? 145 : isError ? 120 : 185 + Math.random() * 20;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.032);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(isError ? 0.05 : 0.03, now);
    oscGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.035);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.036);
  }
}

export const keyboardAudio = new MechanicalAudioEngine();
