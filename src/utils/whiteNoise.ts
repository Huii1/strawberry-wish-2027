export type NoiseType = 'off' | 'rain' | 'warm' | 'ocean';

/**
 * 纯前端 Web Audio API 合成温柔助学白噪音，零外部音频依赖、手机省流量不卡顿
 */
class WhiteNoiseEngine {
  private ctx: AudioContext | null = null;
  private source: AudioBufferSourceNode | null = null;
  private gainNode: GainNode | null = null;
  private currentType: NoiseType = 'off';
  private volume = 0.25;

  public start(type: NoiseType) {
    if (type === 'off') {
      this.stop();
      return;
    }
    this.stop();
    this.currentType = type;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const bufferSize = this.ctx.sampleRate * 3;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // 生成柔和粉红/布朗底噪
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'rain') {
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 0.55;
      } else if (type === 'ocean') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        const wave = 0.65 + 0.35 * Math.sin((i / this.ctx.sampleRate) * Math.PI * 0.66);
        data[i] = lastOut * 2.4 * wave;
      } else {
        // warm pink noise
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        data[i] = (b0 + b1 + b2) * 0.25;
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = type === 'rain' ? 1600 : type === 'ocean' ? 700 : 1050;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(this.volume, this.ctx.currentTime + 0.5);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();

    this.source = src;
    this.gainNode = gain;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0.05, Math.min(0.6, v));
    if (this.gainNode && this.ctx) {
      this.gainNode.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.1);
    }
  }

  public stop() {
    this.currentType = 'off';
    if (this.source) {
      try {
        this.source.stop();
        this.source.disconnect();
      } catch {
        // ignore
      }
      this.source = null;
    }
    if (this.gainNode) {
      try {
        this.gainNode.disconnect();
      } catch {
        // ignore
      }
      this.gainNode = null;
    }
  }

  public getCurrent(): NoiseType {
    return this.currentType;
  }
}

export const whiteNoiseEngine = new WhiteNoiseEngine();
