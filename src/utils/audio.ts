export type SoundEvent =
  | 'move'
  | 'capture'
  | 'check'
  | 'castle'
  | 'promotion'
  | 'game_start'
  | 'game_over'
  | 'puzzle_correct'
  | 'puzzle_wrong';

export type SoundPack = 'wood' | 'marble' | 'classic' | 'studio';

export const SOUND_PACK_META: { id: SoundPack; label: string; description: string }[] = [
  { id: 'wood', label: 'Grandmaster Wood', description: 'Warm rosewood & felt resonance' },
  { id: 'marble', label: 'Marble Clack', description: 'Crisp polished stone acoustic' },
  { id: 'classic', label: 'Tournament Classic', description: 'Weighted Staunton club knock' },
  { id: 'studio', label: 'Crisp Studio', description: 'Clean modern digital click' },
];

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  try {
    if (!audioCtx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      audioCtx = new Ctor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  } catch {
    return null;
  }
}

function getActivePack(override?: SoundPack): SoundPack {
  if (override) return override;
  try {
    const saved = localStorage.getItem('chessarena-soundPack');
    if (saved === 'wood' || saved === 'marble' || saved === 'classic' || saved === 'studio') {
      return saved;
    }
  } catch {
    // ignore
  }
  return 'wood';
}

function isAudioMuted(): boolean {
  try {
    return localStorage.getItem('chessarena-soundMuted') === 'true';
  } catch {
    return false;
  }
}

function playFilteredNoise(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  filterFreq: number,
  q: number,
  peakGain: number
) {
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    const decay = Math.exp((-i / sampleCount) * 7);
    data[i] = (Math.random() * 2 - 1) * decay;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, startTime);
  filter.Q.setValueAtTime(q, startTime);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(peakGain, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(startTime);
}

function playTone(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  peakGain: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startTime + duration);

  gain.gain.setValueAtTime(peakGain, startTime);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.01);
}

export const playSound = (type: SoundEvent, packOverride?: SoundPack) => {
  if (isAudioMuted() && !packOverride) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const pack = getActivePack(packOverride);
  const now = ctx.currentTime;

  try {
    if (type === 'move') {
      if (pack === 'wood') {
        // Warm hollow walnut thump + felt contact
        playTone(ctx, now, 0.09, 'triangle', 165, 58, 0.28);
        playFilteredNoise(ctx, now, 0.045, 720, 2.2, 0.22);
      } else if (pack === 'marble') {
        // Crisp polished marble tap
        playTone(ctx, now, 0.06, 'sine', 940, 420, 0.16);
        playFilteredNoise(ctx, now, 0.035, 2400, 3.5, 0.24);
      } else if (pack === 'classic') {
        // Weighted tournament piece knock
        playTone(ctx, now, 0.08, 'sine', 210, 75, 0.26);
        playFilteredNoise(ctx, now, 0.04, 1100, 1.8, 0.18);
      } else {
        // Crisp Studio
        playTone(ctx, now, 0.065, 'sine', 340, 150, 0.18);
      }
      return;
    }

    if (type === 'capture') {
      if (pack === 'wood') {
        playTone(ctx, now, 0.11, 'triangle', 230, 52, 0.34);
        playFilteredNoise(ctx, now, 0.09, 1250, 1.5, 0.34);
        playTone(ctx, now + 0.02, 0.06, 'sine', 120, 48, 0.22);
      } else if (pack === 'marble') {
        playTone(ctx, now, 0.08, 'triangle', 1350, 380, 0.24);
        playFilteredNoise(ctx, now, 0.075, 3100, 2.6, 0.32);
      } else if (pack === 'classic') {
        playTone(ctx, now, 0.12, 'square', 220, 55, 0.16);
        playFilteredNoise(ctx, now, 0.09, 1500, 1.4, 0.28);
      } else {
        playTone(ctx, now, 0.09, 'triangle', 460, 140, 0.24);
        playFilteredNoise(ctx, now, 0.06, 1900, 2.0, 0.22);
      }
      return;
    }

    if (type === 'castle') {
      // Double step: king then rook
      playSound('move', pack);
      setTimeout(() => {
        const c = getAudioContext();
        if (!c) return;
        const t = c.currentTime;
        playTone(c, t, 0.08, 'triangle', pack === 'marble' ? 880 : 185, pack === 'marble' ? 390 : 62, 0.24);
        playFilteredNoise(c, t, 0.04, pack === 'marble' ? 2200 : 850, 2.0, 0.2);
      }, 95);
      return;
    }

    if (type === 'check') {
      playTone(ctx, now, 0.14, 'triangle', 520, 390, 0.22);
      playTone(ctx, now + 0.09, 0.18, 'sine', 660, 495, 0.24);
      return;
    }

    if (type === 'promotion') {
      playTone(ctx, now, 0.12, 'sine', 440, 554.37, 0.18);
      playTone(ctx, now + 0.08, 0.18, 'sine', 554.37, 659.25, 0.2);
      playTone(ctx, now + 0.16, 0.24, 'triangle', 659.25, 880, 0.18);
      return;
    }

    if (type === 'game_start') {
      playTone(ctx, now, 0.14, 'sine', 330, 440, 0.16);
      playTone(ctx, now + 0.11, 0.22, 'triangle', 440, 523.25, 0.18);
      return;
    }

    if (type === 'game_over') {
      playTone(ctx, now, 0.18, 'triangle', 392, 329.63, 0.18);
      playTone(ctx, now + 0.16, 0.32, 'sine', 329.63, 261.63, 0.2);
      return;
    }

    if (type === 'puzzle_correct') {
      playTone(ctx, now, 0.13, 'sine', 523.25, 523.25, 0.18);
      playTone(ctx, now + 0.1, 0.16, 'sine', 659.25, 659.25, 0.2);
      playTone(ctx, now + 0.2, 0.26, 'triangle', 783.99, 783.99, 0.22);
      return;
    }

    if (type === 'puzzle_wrong') {
      playTone(ctx, now, 0.16, 'sawtooth', 195, 140, 0.14);
      playTone(ctx, now + 0.12, 0.2, 'triangle', 155, 115, 0.16);
    }
  } catch (e) {
    console.error('Audio playback failed:', e);
  }
};
