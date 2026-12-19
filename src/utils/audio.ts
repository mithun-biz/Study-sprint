import { AmbientSoundId } from '../types/fovea';

export type SoundEffectType =
  | 'tap'
  | 'toggle'
  | 'start'
  | 'pause'
  | 'success'
  | 'delete'
  | 'bot'
  | 'complete'
  | 'warning'
  | 'test';

export interface AmbientSoundMeta {
  id: AmbientSoundId;
  label: string;
  shortLabel: string;
  description: string;
}

export const AMBIENT_SOUNDS: AmbientSoundMeta[] = [
  { id: 'off', label: 'Silence', shortLabel: 'Off', description: 'No background soundscape' },
  { id: 'rain', label: 'Soft Rain', shortLabel: 'Rain', description: 'Gentle rainfall patter for steady focus' },
  { id: 'brown', label: 'Brown Noise', shortLabel: 'Brown', description: 'Deep velvety rumble that masks distractions' },
  { id: 'fireplace', label: 'Library Hearth', shortLabel: 'Hearth', description: 'Warm fireplace glow with soft crackles' },
  { id: 'waves', label: 'Ocean Waves', shortLabel: 'Waves', description: 'Slow rolling surf on a quiet shore' },
  { id: 'drone', label: 'Focus Drone', shortLabel: 'Calm', description: 'Warm harmonic hum for deep reading' },
];

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => undefined);
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

function playTone(
  ctx: AudioContext,
  freq: number,
  startOffset: number,
  duration: number,
  peakGain: number,
  oscType: OscillatorType = 'sine',
  freqEnd?: number
): void {
  const now = ctx.currentTime + startOffset;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = oscType;
  osc.frequency.setValueAtTime(freq, now);
  if (freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, peakGain), now + Math.min(0.025, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

let lastSoundEffectAt = 0;

export function getLastSoundEffectAt(): number {
  return lastSoundEffectAt;
}

export function playSoundEffect(type: SoundEffectType): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    lastSoundEffectAt = Date.now();

    switch (type) {
      case 'tap':
        // Ultra-subtle warm woody click
        playTone(ctx, 520, 0, 0.045, 0.035, 'sine', 340);
        break;
      case 'toggle':
        // Crisp two-tone soft switch
        playTone(ctx, 440, 0, 0.05, 0.04, 'triangle', 580);
        playTone(ctx, 660, 0.04, 0.06, 0.035, 'sine');
        break;
      case 'start':
        // Uplifting ascending focus chime (C5 -> G5)
        playTone(ctx, 523.25, 0, 0.24, 0.08, 'sine');
        playTone(ctx, 783.99, 0.11, 0.34, 0.09, 'sine');
        break;
      case 'pause':
        // Calm descending pause tone (G4 -> D4)
        playTone(ctx, 392.0, 0, 0.18, 0.065, 'sine');
        playTone(ctx, 293.66, 0.1, 0.26, 0.06, 'sine');
        break;
      case 'success':
        // Warm resonant major-9th arpeggio
        playTone(ctx, 523.25, 0, 0.28, 0.075, 'sine');
        playTone(ctx, 659.25, 0.08, 0.3, 0.075, 'sine');
        playTone(ctx, 783.99, 0.16, 0.36, 0.08, 'sine');
        playTone(ctx, 1046.5, 0.24, 0.44, 0.06, 'sine');
        break;
      case 'delete':
        // Gentle low muted thud
        playTone(ctx, 260, 0, 0.11, 0.06, 'triangle', 140);
        break;
      case 'bot':
        // Soft crystalline reply ping
        playTone(ctx, 698.46, 0, 0.12, 0.04, 'sine');
        playTone(ctx, 880.0, 0.07, 0.18, 0.045, 'sine');
        break;
      case 'warning':
        // Distinct alert double-tone
        playTone(ctx, 440, 0, 0.2, 0.11, 'triangle');
        playTone(ctx, 349.23, 0.16, 0.28, 0.11, 'triangle');
        break;
      case 'test':
        playTone(ctx, 523.25, 0, 0.24, 0.09, 'sine');
        playTone(ctx, 659.25, 0.12, 0.32, 0.09, 'sine');
        break;
      case 'complete':
      default:
        // Rich singing-bowl completion arpeggio
        playTone(ctx, 523.25, 0, 0.45, 0.11, 'sine');
        playTone(ctx, 659.25, 0.14, 0.48, 0.11, 'sine');
        playTone(ctx, 783.99, 0.28, 0.56, 0.12, 'sine');
        playTone(ctx, 1046.5, 0.42, 0.72, 0.08, 'sine');
        break;
    }
  } catch {
    // Gracefully ignore when autoplay is blocked or Web Audio is unavailable
  }
}

export function playChime(type: 'complete' | 'warning' | 'test' = 'complete'): void {
  playSoundEffect(type);
}

// ============================================================
// Procedural Offline Ambient Soundscape Engine (Web Audio API)
// ============================================================

function createPinkNoiseBuffer(ctx: AudioContext, durationSec = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
    }
  }
  return buffer;
}

function createBrownNoiseBuffer(ctx: AudioContext, durationSec = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lastOut = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.02 * white) / 1.02;
      data[i] = Math.max(-1, Math.min(1, lastOut * 2.6));
    }
  }
  return buffer;
}

function createCrackleBuffer(ctx: AudioContext, durationSec = 4): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      // Sparse soft ember pops
      const r = Math.random();
      if (r > 0.9992) {
        data[i] = (Math.random() * 2 - 1) * 0.55;
      } else if (r > 0.997) {
        data[i] = (Math.random() * 2 - 1) * 0.12;
      } else {
        data[i] = 0;
      }
    }
  }
  return buffer;
}

class AmbientSoundscapeEngine {
  private activeId: AmbientSoundId = 'off';
  private masterGain: GainNode | null = null;
  private stopFns: Array<() => void> = [];
  private currentVolume = 0.45;

  getActiveSound(): AmbientSoundId {
    return this.activeId;
  }

  setVolume(volume: number): void {
    const clamped = Math.max(0, Math.min(1, volume));
    this.currentVolume = clamped;
    if (this.masterGain && sharedAudioCtx) {
      const now = sharedAudioCtx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(clamped * 0.38, now, 0.08);
    }
  }

  stop(): void {
    this.activeId = 'off';
    const prevGain = this.masterGain;
    const prevStops = this.stopFns;
    this.masterGain = null;
    this.stopFns = [];

    if (prevGain && sharedAudioCtx) {
      try {
        const now = sharedAudioCtx.currentTime;
        prevGain.gain.cancelScheduledValues(now);
        prevGain.gain.setTargetAtTime(0.0001, now, 0.08);
      } catch {
        // Ignore teardown errors
      }
      window.setTimeout(() => {
        prevStops.forEach((fn) => {
          try {
            fn();
          } catch {
            // Ignore already-stopped nodes
          }
        });
        try {
          prevGain.disconnect();
        } catch {
          // Ignore
        }
      }, 260);
    } else {
      prevStops.forEach((fn) => {
        try {
          fn();
        } catch {
          // Ignore
        }
      });
    }
  }

  start(soundId: AmbientSoundId, volume: number): void {
    this.currentVolume = Math.max(0, Math.min(1, volume));
    if (soundId === 'off') {
      this.stop();
      return;
    }

    if (this.activeId === soundId && this.masterGain) {
      this.setVolume(this.currentVolume);
      return;
    }

    this.stop();

    const ctx = getAudioContext();
    if (!ctx) return;

    try {
      const master = ctx.createGain();
      const now = ctx.currentTime;
      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(
        Math.max(0.001, this.currentVolume * 0.38),
        now + 0.45
      );
      master.connect(ctx.destination);

      const stopFns: Array<() => void> = [];

      if (soundId === 'rain') {
        const src = ctx.createBufferSource();
        src.buffer = createPinkNoiseBuffer(ctx, 5);
        src.loop = true;

        const highpass = ctx.createBiquadFilter();
        highpass.type = 'highpass';
        highpass.frequency.value = 260;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 1850;
        lowpass.Q.value = 0.5;

        // Subtle rainfall intensity swell
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.09;
        lfoGain.gain.value = 340;
        lfo.connect(lfoGain);
        lfoGain.connect(lowpass.frequency);

        src.connect(highpass);
        highpass.connect(lowpass);
        lowpass.connect(master);

        src.start();
        lfo.start();
        stopFns.push(
          () => src.stop(),
          () => lfo.stop(),
          () => src.disconnect(),
          () => lowpass.disconnect()
        );
      } else if (soundId === 'brown') {
        const src = ctx.createBufferSource();
        src.buffer = createBrownNoiseBuffer(ctx, 5);
        src.loop = true;

        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 360;
        lowpass.Q.value = 0.7;

        const boost = ctx.createGain();
        boost.gain.value = 1.2;

        src.connect(lowpass);
        lowpass.connect(boost);
        boost.connect(master);

        src.start();
        stopFns.push(() => src.stop(), () => src.disconnect(), () => boost.disconnect());
      } else if (soundId === 'fireplace') {
        // Warm hearth rumble
        const rumble = ctx.createBufferSource();
        rumble.buffer = createBrownNoiseBuffer(ctx, 5);
        rumble.loop = true;
        const rumbleFilter = ctx.createBiquadFilter();
        rumbleFilter.type = 'lowpass';
        rumbleFilter.frequency.value = 175;
        const rumbleGain = ctx.createGain();
        rumbleGain.gain.value = 1.15;

        rumble.connect(rumbleFilter);
        rumbleFilter.connect(rumbleGain);
        rumbleGain.connect(master);

        // Gentle soft crackle layer
        const crackle = ctx.createBufferSource();
        crackle.buffer = createCrackleBuffer(ctx, 5);
        crackle.loop = true;
        const crackleFilter = ctx.createBiquadFilter();
        crackleFilter.type = 'bandpass';
        crackleFilter.frequency.value = 2400;
        crackleFilter.Q.value = 1.1;
        const crackleGain = ctx.createGain();
        crackleGain.gain.value = 0.45;

        crackle.connect(crackleFilter);
        crackleFilter.connect(crackleGain);
        crackleGain.connect(master);

        rumble.start();
        crackle.start();
        stopFns.push(
          () => rumble.stop(),
          () => crackle.stop(),
          () => rumble.disconnect(),
          () => crackle.disconnect()
        );
      } else if (soundId === 'waves') {
        const src = ctx.createBufferSource();
        src.buffer = createPinkNoiseBuffer(ctx, 6);
        src.loop = true;

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 540;
        filter.Q.value = 0.6;

        const surfGain = ctx.createGain();
        surfGain.gain.value = 0.7;

        // 8-second rolling tide LFO
        const lfo = ctx.createOscillator();
        lfo.frequency.value = 0.125;
        const freqMod = ctx.createGain();
        freqMod.gain.value = 340;
        const ampMod = ctx.createGain();
        ampMod.gain.value = 0.38;

        lfo.connect(freqMod);
        freqMod.connect(filter.frequency);
        lfo.connect(ampMod);
        ampMod.connect(surfGain.gain);

        src.connect(filter);
        filter.connect(surfGain);
        surfGain.connect(master);

        src.start();
        lfo.start();
        stopFns.push(
          () => src.stop(),
          () => lfo.stop(),
          () => src.disconnect(),
          () => surfGain.disconnect()
        );
      } else if (soundId === 'drone') {
        // Warm calm focus pad (F3 + C4 + A4 soft harmonic drone)
        const freqs = [174.61, 261.63, 349.23];
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 460;
        lowpass.connect(master);

        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          const oscGain = ctx.createGain();
          osc.type = idx === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          oscGain.gain.value = idx === 0 ? 0.22 : idx === 1 ? 0.12 : 0.06;

          osc.connect(oscGain);
          oscGain.connect(lowpass);
          osc.start();
          stopFns.push(() => osc.stop(), () => osc.disconnect());
        });

        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.11;
        lfoGain.gain.value = 120;
        lfo.connect(lfoGain);
        lfoGain.connect(lowpass.frequency);
        lfo.start();
        stopFns.push(() => lfo.stop(), () => lowpass.disconnect());
      }

      this.masterGain = master;
      this.stopFns = stopFns;
      this.activeId = soundId;
    } catch {
      this.stop();
    }
  }
}

export const ambientAudio = new AmbientSoundscapeEngine();

export type BrowserNotificationStatus = 'supported' | 'granted' | 'denied' | 'unsupported';

export function getBrowserNotificationStatus(): BrowserNotificationStatus {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  return 'supported';
}

export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationStatus> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') return 'granted';
    if (result === 'denied') return 'denied';
    return 'supported';
  } catch {
    return 'unsupported';
  }
}

export function triggerBrowserNotification(title: string, body: string): boolean {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;
  try {
    new Notification(title, { body });
    return true;
  } catch {
    return false;
  }
}
