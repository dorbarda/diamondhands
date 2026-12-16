"use client";

let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(
  freq: number,
  durationMs: number,
  type: OscillatorType = "sine",
  gainPeak = 0.08,
  delayMs = 0
) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const start = ctx.currentTime + delayMs / 1000;
  const end = start + durationMs / 1000;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, end);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(end + 0.02);
}

export function playSound(
  effect: "match" | "lock" | "tick" | "win" | "loss" | "draw" | "reaction",
  enabled: boolean
) {
  if (!enabled) return;
  try {
    switch (effect) {
      case "match":
        playTone(523.25, 110, "triangle", 0.09, 0);
        playTone(659.25, 160, "triangle", 0.09, 95);
        break;
      case "lock":
        playTone(440, 75, "sine", 0.07, 0);
        playTone(587.33, 95, "sine", 0.06, 55);
        break;
      case "tick":
        playTone(880, 45, "sine", 0.035, 0);
        break;
      case "win":
        playTone(523.25, 120, "triangle", 0.1, 0);
        playTone(659.25, 120, "triangle", 0.1, 90);
        playTone(783.99, 240, "triangle", 0.11, 180);
        break;
      case "loss":
        playTone(349.23, 140, "sine", 0.08, 0);
        playTone(261.63, 240, "sine", 0.07, 120);
        break;
      case "draw":
        playTone(440, 140, "sine", 0.06, 0);
        playTone(440, 140, "sine", 0.06, 150);
        break;
      case "reaction":
        playTone(698.46, 70, "sine", 0.04, 0);
        break;
    }
  } catch {
    // Ignore audio errors when autoplay is blocked
  }
}
