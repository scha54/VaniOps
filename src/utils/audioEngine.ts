import { NoiseProfileId } from '../types/vaniops';

/**
 * Convert Float32 [-1, 1] mono samples into base64-encoded 16-bit little-endian PCM.
 */
export function float32ToPcm16Base64(samples: Float32Array): string {
  const buffer = new ArrayBuffer(samples.length * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

/**
 * Decode base64-encoded 16-bit little-endian PCM (24kHz from Gemini Live) into Float32Array.
 */
export function pcm16Base64ToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const byteLength = binary.length;
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(byteLength / 2);
  const out = new Float32Array(new ArrayBuffer(sampleCount * 4));
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 32768;
  }
  return out;
}

/**
 * Generate a realistic ambient field noise sample buffer for acoustic resilience testing.
 */
export function generateAmbientNoiseFrame(
  length: number,
  profile: NoiseProfileId,
  phaseOffset: number
): Float32Array {
  const out = new Float32Array(length);
  if (profile === 'quiet') return out;

  let b0 = 0;
  let b1 = 0;
  let b2 = 0;

  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    // Pink-ish low-pass filtering for realistic industrial/crowd floor
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    const pink = b0 + b1 + b2 + white * 0.015;

    const t = (phaseOffset + i) / 16000;
    if (profile === 'warehouse_forklift') {
      // Diesel hum + periodic reversing beep cadence
      const hum = Math.sin(2 * Math.PI * 92 * t) * 0.035;
      const beepGate = Math.sin(2 * Math.PI * 1.2 * t) > 0.72 ? 1 : 0;
      const beep = beepGate * Math.sin(2 * Math.PI * 1240 * t) * 0.022;
      out[i] = pink * 0.14 + hum + beep;
    } else if (profile === 'mandi_crowd') {
      // Mid-band modulated vocal hubbub + ambient chatter
      const chatterEnv = 0.6 + 0.4 * Math.sin(2 * Math.PI * 3.8 * t);
      const midTone = Math.sin(2 * Math.PI * 310 * t) * 0.018 * chatterEnv;
      out[i] = pink * 0.22 * chatterEnv + midTone;
    } else if (profile === 'loading_bay') {
      // Heavy truck idle rumble
      const idle = Math.sin(2 * Math.PI * 64 * t) * 0.045 + Math.sin(2 * Math.PI * 128 * t) * 0.02;
      out[i] = pink * 0.16 + idle;
    }
  }
  return out;
}

/**
 * Compute RMS level (0..1) and estimated dB SPL for UI telemetry.
 */
export function computeAudioMetrics(samples: Float32Array): { rms: number; dbSpl: number } {
  let sumSq = 0;
  for (let i = 0; i < samples.length; i++) {
    sumSq += samples[i] * samples[i];
  }
  const rms = Math.sqrt(sumSq / Math.max(1, samples.length));
  const dbFs = 20 * Math.log10(Math.max(rms, 1e-5));
  // Map dBFS (-80..0) roughly to realistic field SPL (36..94 dB)
  const dbSpl = Math.round(Math.max(36, Math.min(94, 96 + dbFs * 0.75)));
  return { rms, dbSpl };
}

/**
 * Gapless 24kHz PCM audio playback queue with instant barge-in interruption flush.
 */
export class LiveAudioPlayer {
  private ctx: AudioContext | null = null;
  private nextStartTime = 0;
  private activeSources: Set<AudioBufferSourceNode> = new Set();
  private onSpeakingChange?: (speaking: boolean) => void;

  constructor(onSpeakingChange?: (speaking: boolean) => void) {
    this.onSpeakingChange = onSpeakingChange;
  }

  private ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext({ sampleRate: 24000 });
      this.nextStartTime = 0;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  enqueuePcmBase64(base64: string) {
    const ctx = this.ensureContext();
    const float32 = pcm16Base64ToFloat32(base64);
    if (float32.length === 0) return;

    const buffer = ctx.createBuffer(1, float32.length, 24000);
    buffer.copyToChannel(float32, 0);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startTime = Math.max(now + 0.01, this.nextStartTime);
    this.nextStartTime = startTime + buffer.duration;

    this.activeSources.add(source);
    this.onSpeakingChange?.(true);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onSpeakingChange?.(false);
      }
    };

    source.start(startTime);
  }

  /**
   * Immediately cut off playback on barge-in / user interruption.
   */
  interrupt() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // already stopped
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.onSpeakingChange?.(false);
  }

  close() {
    this.interrupt();
    if (this.ctx && this.ctx.state !== 'closed') {
      void this.ctx.close();
    }
    this.ctx = null;
  }
}
