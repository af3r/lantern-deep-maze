// Small synthesised sounds: no audio files, nothing fetched. The context is
// only created after a key press or click, as browsers require.

let context = null;
let muted = false;

export function wakeAudio() {
  if (context) { context.resume(); return; }
  const Factory = window.AudioContext || window.webkitAudioContext;
  if (Factory) context = new Factory();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(freq, seconds, type = "sine", gain = 0.08, slideTo = null, delay = 0) {
  if (!context || muted) return;
  const start = context.currentTime + delay;
  const osc = context.createOscillator();
  const amp = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(amp).connect(context.destination);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

export function soundStep() { tone(180 + Math.random() * 40, 0.05, "triangle", 0.018); }
export function soundWall() { tone(92, 0.09, "square", 0.03, 64); }
export function soundKey() { tone(880, 0.16, "sine", 0.09); tone(1318, 0.24, "sine", 0.08, null, 0.09); }
export function soundFlask() { tone(420, 0.18, "sine", 0.07, 720); }
export function soundLocked() { tone(196, 0.16, "square", 0.045); tone(185, 0.2, "square", 0.045, null, 0.13); }
export function soundHurt() { tone(520, 0.34, "sawtooth", 0.06, 130); }
export function soundThread() { tone(660, 0.22, "sine", 0.05, 990); }
export function soundChalk() { tone(1200, 0.05, "triangle", 0.03, 900); }
export function soundDoor() {
  tone(392, 0.3, "sine", 0.09);
  tone(587, 0.34, "sine", 0.09, null, 0.14);
  tone(784, 0.55, "sine", 0.1, null, 0.3);
}
export function soundDark() { tone(330, 0.8, "sine", 0.08, 82); }
export function soundBell() {
  tone(1175, 0.7, "sine", 0.09);
  tone(1760, 0.55, "sine", 0.05, null, 0.05);
  tone(587, 0.9, "triangle", 0.06, null, 0.12);
}
