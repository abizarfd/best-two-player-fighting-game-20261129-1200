// Pasar Malam Brawl — sound.
// One job: every sound is synthesized with WebAudio at run time. No audio
// files, no network. All calls are safe before any user gesture: the
// context is created lazily and every play is a no-op until it exists.

let ctx = null;
let musicTimer = null;
let musicOn = false;

function ensureCtx() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch (err) {
    ctx = null;
  }
  return ctx;
}

// Unlock audio on the first gesture the page sees.
export function unlockAudio() {
  const c = ensureCtx();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

function tone(freq, dur, type, vol, slideTo) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch (err) { /* headless / muted: silence is fine */ }
}

function noiseBurst(dur, vol, filterFreq) {
  const c = ensureCtx();
  if (!c) return;
  try {
    const t = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buffer = c.createBuffer(1, len, c.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t);
  } catch (err) { /* silence is fine */ }
}

export const sfx = {
  jab() { noiseBurst(0.07, 0.5, 2400); tone(190, 0.08, 'square', 0.18, 90); },
  kick() { noiseBurst(0.1, 0.6, 1600); tone(140, 0.12, 'square', 0.22, 60); },
  heavy() { noiseBurst(0.16, 0.8, 900); tone(90, 0.22, 'sawtooth', 0.3, 40); },
  special() { noiseBurst(0.35, 0.7, 3200); tone(220, 0.4, 'sawtooth', 0.25, 880); tone(440, 0.3, 'sine', 0.15, 1760); },
  block() { tone(1200, 0.06, 'square', 0.12, 900); noiseBurst(0.04, 0.25, 5000); },
  jump() { tone(300, 0.12, 'sine', 0.12, 620); },
  dash() { noiseBurst(0.09, 0.3, 3000); },
  ko() {
    tone(60, 0.7, 'sine', 0.5, 28);
    noiseBurst(0.5, 0.7, 500);
    setTimeout(() => tone(523, 0.25, 'triangle', 0.2), 120);
    setTimeout(() => tone(659, 0.25, 'triangle', 0.2), 260);
    setTimeout(() => tone(784, 0.5, 'triangle', 0.25), 400);
  },
  round() { tone(660, 0.12, 'square', 0.18); setTimeout(() => tone(880, 0.25, 'square', 0.2), 130); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'triangle', 0.22), i * 140));
  },
};

// A tiny gamelan-flavoured loop: a low gong pulse and a pentatonic pluck.
// Runs on a look-ahead timer so it survives frame hiccups.
const PLUCK_NOTES = [262, 294, 330, 392, 440, 523, 587, 659];
let step = 0;

export function startMusic() {
  if (musicOn) return;
  const c = ensureCtx();
  if (!c) return;
  musicOn = true;
  musicTimer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    // Gong on bar starts, pluck on a sparse pentatonic pattern.
    if (step % 16 === 0) tone(98, 1.2, 'sine', 0.16, 49);
    if (step % 4 === 2) {
      const note = PLUCK_NOTES[(step * 7 + 3) % PLUCK_NOTES.length];
      tone(note, 0.28, 'triangle', 0.1);
    }
    if (step % 8 === 6) tone(196, 0.3, 'sine', 0.08, 130);
    step = (step + 1) % 64;
  }, 140);
}

export function stopMusic() {
  musicOn = false;
  if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}
