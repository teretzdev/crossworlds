// Short sound effects for Breachline.
// Uses the WebAudio API only. There are no audio files.
// Each sound is made from oscillators or a short noise buffer.
// All errors are caught, so sound never stops the game.

export type SfxName =
  | 'ui'
  | 'door'
  | 'job'
  | 'caperDone'
  | 'laugh'
  | 'vat'
  | 'wake'
  | 'key'
  | 'wrong'
  | 'raid'
  | 'raidWin'
  | 'raidLose'
  | 'coin'
  | 'bell'
  | 'ghost'
  | 'bride';

const MASTER_VOLUME = 0.22; // keep the game quiet

let audio: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;

// Make the AudioContext on first use. Return null if WebAudio is missing.
function getAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (audio) {
    if (audio.state === 'suspended') audio.resume().catch(() => {});
    return audio;
  }
  try {
    const w = window as unknown as {
      AudioContext?: typeof AudioContext;
      webkitAudioContext?: typeof AudioContext;
    };
    const Ctor = w.AudioContext ?? w.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
    master = audio.createGain();
    master.gain.value = MASTER_VOLUME;
    master.connect(audio.destination);
    return audio;
  } catch {
    audio = null;
    master = null;
    return null;
  }
}

interface ToneOpts {
  type?: OscillatorType;
  vol?: number;
  endFreq?: number;
}

// One short tone with a quick fade in and out.
function tone(c: AudioContext, freq: number, start: number, dur: number, opts: ToneOpts = {}): void {
  const t0 = c.currentTime + start;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(Math.max(1, freq), t0);
  if (opts.endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, opts.endFreq), t0 + dur);
  }
  const vol = opts.vol ?? 0.5;
  const attack = Math.min(0.02, dur * 0.3);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  gain.connect(master ?? c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// A short burst of filtered noise (air, whoosh, thump body).
function noise(c: AudioContext, start: number, dur: number, vol: number, filterFreq: number): void {
  const t0 = c.currentTime + start;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buffer = c.createBuffer(1, len, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t0);
  filter.Q.value = 0.9;
  const gain = c.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(master ?? c.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

// Play one named sound. Does nothing when muted or when WebAudio is missing.
export function playSfx(name: SfxName): void {
  if (muted) return;
  try {
    const c = getAudio();
    if (!c) return;
    switch (name) {
      case 'ui':
        tone(c, 720, 0, 0.06, { type: 'triangle', vol: 0.35, endFreq: 520 });
        break;
      case 'door':
        tone(c, 95, 0, 0.22, { type: 'sine', vol: 0.7, endFreq: 48 });
        noise(c, 0, 0.12, 0.25, 180);
        break;
      case 'job':
        tone(c, 523, 0, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 784, 0.14, 0.24, { type: 'triangle', vol: 0.45 });
        break;
      case 'caperDone':
        tone(c, 523, 0, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 659, 0.14, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 784, 0.28, 0.3, { type: 'triangle', vol: 0.5 });
        break;
      case 'laugh':
        // "ha-ha-ha": three descending pulses.
        tone(c, 340, 0, 0.11, { type: 'sawtooth', vol: 0.28, endFreq: 250 });
        tone(c, 310, 0.13, 0.11, { type: 'sawtooth', vol: 0.26, endFreq: 220 });
        tone(c, 270, 0.26, 0.18, { type: 'sawtooth', vol: 0.24, endFreq: 170 });
        break;
      case 'vat':
        tone(c, 130, 0, 0.5, { type: 'sine', vol: 0.5, endFreq: 90 });
        noise(c, 0.04, 0.12, 0.14, 420);
        noise(c, 0.2, 0.12, 0.12, 380);
        noise(c, 0.36, 0.12, 0.1, 440);
        break;
      case 'wake':
        tone(c, 180, 0, 0.55, { type: 'sawtooth', vol: 0.3, endFreq: 620 });
        tone(c, 360, 0.1, 0.45, { type: 'sine', vol: 0.35, endFreq: 900 });
        break;
      case 'key':
        tone(c, 1500, 0, 0.07, { type: 'square', vol: 0.22, endFreq: 980 });
        noise(c, 0, 0.05, 0.18, 3200);
        break;
      case 'wrong':
        tone(c, 110, 0, 0.28, { type: 'square', vol: 0.28, endFreq: 92 });
        tone(c, 104, 0, 0.28, { type: 'sawtooth', vol: 0.16 });
        break;
      case 'raid':
        tone(c, 620, 0, 0.25, { type: 'sawtooth', vol: 0.3, endFreq: 880 });
        tone(c, 880, 0.25, 0.25, { type: 'sawtooth', vol: 0.3, endFreq: 620 });
        break;
      case 'raidWin':
        tone(c, 523, 0, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 659, 0.13, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 784, 0.26, 0.16, { type: 'triangle', vol: 0.45 });
        tone(c, 1047, 0.39, 0.21, { type: 'triangle', vol: 0.5 });
        break;
      case 'raidLose':
        tone(c, 392, 0, 0.2, { type: 'sine', vol: 0.45 });
        tone(c, 330, 0.18, 0.2, { type: 'sine', vol: 0.45 });
        tone(c, 247, 0.36, 0.24, { type: 'sine', vol: 0.45, endFreq: 196 });
        break;
      case 'coin':
        tone(c, 1320, 0, 0.12, { type: 'sine', vol: 0.35, endFreq: 1760 });
        break;
      case 'bell':
        tone(c, 440, 0, 0.6, { type: 'sine', vol: 0.4 });
        tone(c, 880, 0, 0.45, { type: 'sine', vol: 0.2 });
        tone(c, 1320, 0, 0.3, { type: 'sine', vol: 0.1 });
        break;
      case 'ghost':
        noise(c, 0, 0.55, 0.25, 1200);
        tone(c, 520, 0, 0.5, { type: 'sine', vol: 0.14, endFreq: 260 });
        break;
      case 'bride':
        tone(c, 660, 0, 0.3, { type: 'sine', vol: 0.35 });
        tone(c, 1220, 0.12, 0.32, { type: 'sine', vol: 0.25 });
        break;
    }
  } catch {
    /* sound must never break the game */
  }
}

export function setMuted(m: boolean): void {
  muted = m;
}

export function isMuted(): boolean {
  return muted;
}

// Flip mute on or off. Return the new muted state.
export function toggleMute(): boolean {
  muted = !muted;
  return muted;
}

// Call after the first click or key press so the browser lets sound start.
export function unlockAudio(): void {
  try {
    const c = getAudio();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
  } catch {
    /* ignore */
  }
}
