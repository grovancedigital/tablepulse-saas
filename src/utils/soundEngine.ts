let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  startOffset: number,
  duration: number,
  type: OscillatorType = 'sine',
  volume = 0.16
): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const now = ctx.currentTime + startOffset;

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export function playBellChime(): void {
  playTone(880, 0, 0.35, 'triangle', 0.22);
  playTone(1318.5, 0.12, 0.55, 'sine', 0.18);
}

export function playOrderAlert(): void {
  playTone(587.33, 0, 0.22, 'triangle', 0.2);
  playTone(783.99, 0.13, 0.22, 'triangle', 0.2);
  playTone(1046.5, 0.26, 0.45, 'sine', 0.22);
}

export function playPaymentSuccess(): void {
  playTone(523.25, 0, 0.25, 'sine', 0.16);
  playTone(659.25, 0.08, 0.28, 'sine', 0.16);
  playTone(783.99, 0.16, 0.45, 'sine', 0.18);
}

export function playTapClick(): void {
  playTone(620, 0, 0.06, 'sine', 0.05);
}
