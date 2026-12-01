// Ember Isle — all sound is synthesized with WebAudio, so the game needs no
// audio files at all. Sounds start only after the player's first gesture.
let ctx = null;
let muted = false;

function ensure() {
  if (ctx === null) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    } catch {
      ctx = false;
    }
  }
  if (ctx && ctx.state === 'suspended') void ctx.resume();
  return ctx || null;
}

function blip(freq, dur, type, vol, slideTo) {
  const ac = ensure();
  if (!ac || muted) return;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ac.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start();
  osc.stop(ac.currentTime + dur);
}

function noiseBurst(dur, vol) {
  const ac = ensure();
  if (!ac || muted) return;
  const len = Math.floor(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, ac.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
  src.connect(gain).connect(ac.destination);
  src.start();
}

export const sfx = {
  unlock() { ensure(); },
  toggleMute() { muted = !muted; return muted; },
  chop() { blip(190, 0.08, 'square', 0.12, 90); noiseBurst(0.05, 0.08); },
  mine() { blip(320, 0.07, 'square', 0.1, 140); },
  pickup() { blip(520, 0.09, 'sine', 0.14, 880); },
  eat() { blip(300, 0.12, 'sine', 0.14, 520); },
  build() { blip(140, 0.16, 'triangle', 0.16, 90); noiseBurst(0.1, 0.06); },
  hurt() { blip(220, 0.18, 'sawtooth', 0.14, 70); },
  wolfDie() { blip(400, 0.25, 'sawtooth', 0.12, 60); },
  howl() { blip(620, 0.7, 'sine', 0.05, 940); },
  win() { [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.22, 'sine', 0.14), i * 140)); },
  lose() { [392, 330, 262].forEach((f, i) => setTimeout(() => blip(f, 0.25, 'triangle', 0.14), i * 160)); },
};
