// 全部用 WebAudio 合成，不需要音檔
let ac, out, noiseBuf, wind;
export const audio = { muted: localStorage.getItem('mute') === '1' };
export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = audio.muted ? 0 : 0.8;
    const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setMute(m) { audio.muted = m; localStorage.setItem('mute', m ? '1' : '0'); if (out) out.gain.value = m ? 0 : 0.8; }
function tone(f0, f1, dur, { type = 'sine', vol = 0.3, at = 0, attack = 0.004 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, { f = 1000, f1 = f, q = 1, type = 'bandpass', vol = 0.3, at = 0, attack = 0.004 } = {}) {
  if (!ac) return; const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random()); s.stop(t + dur + 0.02);
}
export const sfx = {
  tick: () => tone(880, 880, 0.08, { type: 'triangle', vol: 0.25 }),
  go: () => { tone(1320, 1320, 0.35, { type: 'triangle', vol: 0.35 }); },
  select: () => { tone(620, 930, 0.12, { type: 'triangle', vol: 0.3 }); },
  racket: (p = 0.5) => { tone(420 + p * 160, 170, 0.11, { type: 'triangle', vol: 0.6 }); noise(0.05, { f: 1800, vol: 0.35 }); },
  bounce: () => { tone(230, 110, 0.09, { vol: 0.35 }); noise(0.03, { f: 900, vol: 0.12 }); },
  bat: (p = 0.5) => { noise(0.07, { f: 2600, q: 2, vol: 0.9 }); tone(900 + p * 500, 380, 0.09, { type: 'square', vol: 0.22 }); tone(190, 90, 0.12, { vol: 0.5 }); },
  mitt: () => { noise(0.08, { f: 700, vol: 0.7 }); tone(150, 70, 0.09, { vol: 0.4 }); },
  whoosh: () => noise(0.22, { f: 500, f1: 2200, q: 1.2, vol: 0.28, attack: 0.07 }),
  punch: (p = 0.5) => { tone(160, 45, 0.16, { vol: 0.8 }); noise(0.07, { f: 900 + p * 900, vol: 0.6 }); },
  block: () => { noise(0.06, { f: 500, vol: 0.45 }); tone(220, 140, 0.07, { vol: 0.25 }); },
  slice: () => { noise(0.13, { f: 5200, f1: 1800, q: 2, vol: 0.4 }); noise(0.16, { f: 600, vol: 0.25, at: 0.03 }); },
  boom: () => { noise(0.7, { type: 'lowpass', f: 900, f1: 60, vol: 1 }); tone(110, 28, 0.6, { vol: 0.8 }); },
  panel: () => { tone(700, 520, 0.12, { type: 'square', vol: 0.2 }); noise(0.1, { f: 2200, vol: 0.5 }); tone(1050, 1050, 0.4, { type: 'triangle', vol: 0.25, at: 0.05 }); },
  metal: () => { tone(1900, 1850, 0.5, { type: 'triangle', vol: 0.25 }); tone(2870, 2800, 0.35, { vol: 0.12 }); },
  kick: () => { tone(140, 60, 0.13, { vol: 0.8 }); noise(0.05, { f: 700, vol: 0.4 }); },
  hoop: (n = 1) => { noise(0.12, { f: 900 + n * 160, f1: 1700 + n * 200, q: 3, vol: 0.13, attack: 0.04 }); tone(300 + n * 70, 340 + n * 70, 0.07, { type: 'triangle', vol: 0.09 }); },
  gate: () => { tone(880, 880, 0.08, { type: 'triangle', vol: 0.25 }); tone(1320, 1320, 0.14, { type: 'triangle', vol: 0.25, at: 0.07 }); },
  bad: () => tone(260, 120, 0.3, { type: 'sawtooth', vol: 0.16 }),
  crash: () => { noise(0.45, { type: 'lowpass', f: 1600, f1: 200, vol: 0.7 }); tone(120, 50, 0.25, { vol: 0.5 }); },
  whistle: () => { for (let i = 0; i < 6; i++) tone(2300 + (i % 2) * 160, 2300, 0.07, { type: 'square', vol: 0.07, at: i * 0.05 }); },
  bell: () => [0, 0.28].forEach(at => { tone(1480, 1470, 0.7, { type: 'triangle', vol: 0.35, at }); tone(2210, 2200, 0.5, { vol: 0.15, at }); }),
  cheer: (v = 1) => { noise(1.6 * v + 0.6, { f: 900, f1: 1300, q: 0.7, vol: 0.32 * v, attack: 0.25 }); noise(1.2 * v + 0.4, { f: 2100, q: 1, vol: 0.12 * v, attack: 0.3 }); },
  aww: () => noise(0.9, { f: 620, f1: 330, q: 1.6, vol: 0.28, attack: 0.15 }),
  fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.6 : 0.16, { type: 'triangle', vol: 0.3, at: i * 0.13 })),
  wind(v) {
    if (!ac) return;
    if (!wind) {
      const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; b.type = 'bandpass'; b.Q.value = 0.8; g.gain.value = 0;
      s.connect(b); b.connect(g); g.connect(out); s.start(); wind = { b, g };
    }
    wind.g.gain.setTargetAtTime(v * 0.28, ac.currentTime, 0.1); wind.b.frequency.setTargetAtTime(350 + v * 1100, ac.currentTime, 0.1);
  },
};
