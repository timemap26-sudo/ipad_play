// 全部用 WebAudio 合成，不需要音檔
let ac, out, noiseBuf;
export const audio = { muted: localStorage.getItem('mute') === '1' };
export function unlock() {
  if (!ac) {
    ac = new (window.AudioContext || window.webkitAudioContext)();
    out = ac.createGain(); out.gain.value = audio.muted ? 0 : 0.8;
    const c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  crowdBuffer();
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

// ---------- 水聲 ----------
// 水聲聽起來像水，靠的是一大堆小氣泡：每顆是一個很快消失、音高微微往上飄的短音，越大顆越低沉。底下再鋪一層起伏的沙沙聲
const RATE = 24000, waters = {};
/** bubbles = 氣泡數、low..high = 音高範圍、hiss = 沙沙聲、thump = 入水的悶聲、env(0..1) = 整體起伏；loop 時頭尾相接 */
function waterBuffer(dur, { bubbles, low = 350, high = 2600, hiss = 0.5, thump = 0, env, loop = false }) {
  const n = Math.floor(RATE * dur), b = ac.createBuffer(1, n, RATE), d = b.getChannelData(0), R = Math.random;
  let a = 0, c = 0, g = 0.5, to = 0.5, x = 0; const pre = loop ? 2400 : 0, tail = new Float32Array(pre);
  for (let i = 0; i < n + pre; i++) { // 沙沙聲：帶通的雜訊，音量不停亂跳，像水花打在水面
    if (i % 180 === 0) to = R() ** 2; g += (to - g) * 0.012; const w = R() * 2 - 1; a += (w - a) * 0.42; c += (a - c) * 0.07; x = (a - c) * hiss * (0.25 + g * 1.5) * (loop ? 1 : env(i / n)); if (i < n) d[i] = x; else tail[i - n] = x;
  }
  for (let i = 0; i < pre; i++) { const k = i / pre; d[i] = d[i] * Math.sqrt(k) + tail[i] * Math.sqrt(1 - k); }
  for (let k = 0; k < bubbles; k++) {
    let u = R(); if (!loop) for (let j = 0; j < 8 && R() > env(u); j++) u = R(); const f = low * (high / low) ** (R() ** 1.4), damp = 0.043 * f + 0.0014 * f ** 1.5, amp = (0.1 + R() * 0.9) ** 2 * 0.5 * (low / f) ** 0.45 * (loop ? 1 : Math.sqrt(env(u))), len = Math.min(Math.floor(5 / damp * RATE), RATE * 0.25), st = Math.floor(u * n), rise = (0.01 + R() * 0.09) * damp; let ph = 0;
    for (let i = 0; i < len; i++) { const t = i / RATE; ph += 6.2832 * f * (1 + rise * t) / RATE; const j = st + i; if (j >= n && !loop) break; d[j % n] += Math.sin(ph) * amp * Math.exp(-damp * t) * Math.min(1, i / 24); }
  }
  if (thump) { let ph = 0; for (let i = 0; i < Math.min(n, RATE * 0.35); i++) { const t = i / RATE; ph += 6.2832 * (55 + 90 * Math.exp(-t * 16)) / RATE; d[i] += Math.sin(ph) * thump * Math.exp(-t * 11) * Math.min(1, i / 80); } }
  let m = 0; for (let i = 0; i < n; i++) m = Math.max(m, Math.abs(d[i])); if (!loop) for (let i = 0; i < 480; i++) d[n - 1 - i] *= i / 480; for (let i = 0; i < n; i++) d[i] *= 0.9 / m; return b;
}
const hump = (up, k) => u => (u < up ? u / up : Math.exp(-(u - up) * k)); // 很快變大、慢慢變小
function loadWater() {
  if (!ac || waters.flow) return;
  waters.stroke = [0, 1, 2, 3].map(() => waterBuffer(0.75, { bubbles: 90, low: 480, high: 3000, hiss: 1, env: hump(0.16, 5) })); // 手划過水
  waters.plunge = [0, 1].map(() => waterBuffer(1.7, { bubbles: 300, low: 240, high: 2600, hiss: 1.3, thump: 1.1, env: hump(0.03, 4.2) })); // 整個人跳進去，後面跟著一串氣泡
  waters.flow = waterBuffer(4, { bubbles: 620, low: 420, high: 2800, hiss: 0.9, loop: true }); // 水一直從身邊流過
}
function play(buf, vol, { rate = 1, at = 0 } = {}) { if (!ac || !buf) return null; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(out); s.start(ac.currentTime + at); return { s, g }; }
const any = a => a && a[Math.floor(Math.random() * a.length)];

// ---------- 歡呼 ----------
// 先在背景算好一段六秒的全場歡呼：三十幾個人喊「耶」和「喔」、拍手、口哨，加上看台的嗡嗡聲
let crowdBuf = null, crowdBusy = false, cheering = null;
async function crowdBuffer() {
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (crowdBuf || crowdBusy || !Off) return; crowdBusy = true;
  try {
    const T = 6, sr = ac.sampleRate, o = new Off(2, T * sr, sr), R = (a, b) => a + Math.random() * (b - a), mix = o.createGain(), pan = v => { const p = o.createStereoPanner ? o.createStereoPanner() : o.createGain(); if (p.pan) p.pan.value = v; p.connect(mix); return p; };
    const master = o.createGain(), G = master.gain; G.setValueAtTime(0, 0); G.linearRampToValueAtTime(1, 0.22); G.setValueAtTime(1, 2.9); G.setTargetAtTime(0, 2.9, 0.95); mix.connect(master); master.connect(o.destination);
    // 嘴型：每一種母音是三個共鳴頻率
    const mouths = [[760, 1250, 2700], [520, 1850, 2550], [460, 860, 2500]].map((v, k) => [-0.55, 0.55].map(side => { const i = o.createGain(), p = pan(side * (0.6 + k * 0.2)); v.forEach((f, j) => { const b = o.createBiquadFilter(), g = o.createGain(); b.type = 'bandpass'; b.frequency.value = f * R(0.95, 1.06); b.Q.value = 5 + j * 2; g.gain.value = [1, 0.65, 0.3][j]; i.connect(b); b.connect(g); g.connect(p); }); return i; })).flat();
    for (let i = 0; i < 34; i++) {
      const s = o.createOscillator(), g = o.createGain(), kid = i % 3 === 0, f = kid ? R(330, 520) : i % 3 === 1 ? R(230, 340) : R(140, 220), at = R(0, i < 20 ? 0.25 : 1.8), len = R(1.3, 3.2), v = R(0.05, 0.1) * (kid ? 0.8 : 1);
      s.type = 'sawtooth'; s.frequency.setValueAtTime(f * 0.8, at); s.frequency.linearRampToValueAtTime(f * R(1.15, 1.4), at + R(0.15, 0.4)); for (let t = at + 0.45; t < at + len; t += R(0.07, 0.13)) s.frequency.linearRampToValueAtTime(f * R(1.05, 1.3) * (1 - (t - at) / len * 0.15), t); s.frequency.linearRampToValueAtTime(f * 0.75, at + len + 0.3);
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.12); g.gain.setValueAtTime(v, at + len * 0.6); g.gain.linearRampToValueAtTime(0, at + len + 0.3); s.connect(g); g.connect(mouths[i % mouths.length]); s.start(at); s.stop(at + len + 0.35);
    }
    const src = (fill, f, q, vol) => { const b = o.createBuffer(2, T * sr, sr); for (const c of [0, 1]) fill(b.getChannelData(c)); const s = o.createBufferSource(), k = o.createBiquadFilter(), g = o.createGain(); s.buffer = b; k.type = 'bandpass'; k.frequency.value = f; k.Q.value = q; g.gain.value = vol; s.connect(k); k.connect(g); g.connect(mix); s.start(); };
    src(d => { let g = 0.6, to = 0.6; for (let i = 0; i < d.length; i++) { if (i % 2000 === 0) to = R(0.35, 1); g += (to - g) * 0.0006; d[i] = (Math.random() * 2 - 1) * g; } }, 950, 0.6, 0.34); // 看台的吵雜聲
    src(d => { for (let k = 0; k < 420; k++) { const st = Math.floor(R(0.1, T - 0.1) * sr), a = R(0.15, 0.9), fall = R(120, 260) / sr, n = Math.floor(0.03 * sr); for (let i = 0; i < n && st + i < d.length; i++) d[st + i] += (Math.random() * 2 - 1) * a * Math.exp(-i * fall); } }, 1700, 0.7, 0.75); // 拍手
    for (const [at, f] of [[0.55, 2300], [1.5, 2650], [2.35, 2100]]) { const s = o.createOscillator(), g = o.createGain(); s.frequency.setValueAtTime(f * 0.7, at); s.frequency.exponentialRampToValueAtTime(f * 1.25, at + 0.18); s.frequency.exponentialRampToValueAtTime(f * 0.95, at + 0.3); s.frequency.exponentialRampToValueAtTime(f * 1.35, at + 0.55); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.045, at + 0.05); g.gain.setValueAtTime(0.045, at + 0.45); g.gain.linearRampToValueAtTime(0, at + 0.6); s.connect(g); g.connect(pan(R(-0.8, 0.8))); s.start(at); s.stop(at + 0.62); } // 口哨
    const b = await new Promise((ok, no) => { o.oncomplete = e => ok(e.renderedBuffer); const p = o.startRendering(); p?.then?.(ok, no); }); let m = 0; for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); } for (const c of [0, 1]) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] *= 0.95 / m; } crowdBuf = b;
  } catch (e) { console.warn(e); } crowdBusy = false;
}

export const sfx = {
  tick: () => tone(880, 880, 0.08, { type: 'triangle', vol: 0.25 }),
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
  /** 裁判哨：兩個很近的高音打架，加上哨子裡的小球讓聲音快速抖動。dur = 吹多久，at = 幾秒後吹 */
  whistle(dur = 0.4, at = 0) {
    if (!ac) return; const t = ac.currentTime + at, g = ac.createGain(), pea = ac.createOscillator(), wob = ac.createGain(), amp = ac.createGain(), trem = ac.createGain(); pea.frequency.value = 38; wob.gain.value = 70; trem.gain.value = 0.35; amp.gain.value = 0.65; pea.connect(wob); pea.connect(trem); trem.connect(amp.gain);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.02); g.gain.setValueAtTime(1, t + dur - 0.05); g.gain.linearRampToValueAtTime(0, t + dur); amp.connect(g); g.connect(out);
    for (const [f, v] of [[2850, 0.13], [3080, 0.1], [5800, 0.025]]) { const o = ac.createOscillator(), k = ac.createGain(); o.frequency.setValueAtTime(f * 0.9, t); o.frequency.linearRampToValueAtTime(f, t + 0.04); o.frequency.setValueAtTime(f, t + dur - 0.05); o.frequency.linearRampToValueAtTime(f * 0.88, t + dur); k.gain.value = v; wob.connect(o.frequency); o.connect(k); k.connect(amp); o.start(t); o.stop(t + dur); }
    pea.start(t); pea.stop(t + dur); noise(dur, { f: 3200, q: 1.5, vol: 0.06, at, attack: 0.02 });
  },
  bell: () => [0, 0.28].forEach(at => { tone(1480, 1470, 0.7, { type: 'triangle', vol: 0.35, at }); tone(2210, 2200, 0.5, { vol: 0.15, at }); }),
  aww: () => tone(330, 200, 0.35, { type: 'triangle', vol: 0.2, attack: 0.02 }),
  gun: () => { noise(0.16, { type: 'lowpass', f: 3800, f1: 300, vol: 0.6 }); tone(170, 50, 0.12, { vol: 0.45 }); },
  bow: () => { tone(210, 90, 0.16, { type: 'triangle', vol: 0.5 }); noise(0.1, { f: 1500, f1: 3200, vol: 0.18 }); },
  thud: () => { tone(190, 85, 0.09, { type: 'triangle', vol: 0.6 }); noise(0.03, { f: 1600, vol: 0.3 }); },
  pins: (n = 5) => { for (let i = 0; i < Math.min(10, n + 1); i++) { const at = i * 0.035 + Math.random() * 0.03; tone(620 + Math.random() * 500, 420, 0.08, { type: 'triangle', vol: 0.32, at }); noise(0.03, { f: 2300, vol: 0.22, at }); } },
  shatter: () => { for (let i = 0; i < 5; i++) tone(1500 + Math.random() * 1600, 1100, 0.07, { type: 'triangle', vol: 0.14, at: i * 0.022 }); noise(0.07, { f: 4200, vol: 0.3 }); },
  /** 菜刀、滑板落地、油鍋 */
  chop: () => { noise(0.045, { f: 2400, q: 1.4, vol: 0.55 }); tone(260, 150, 0.07, { type: 'triangle', vol: 0.5 }); tone(620, 480, 0.04, { type: 'triangle', vol: 0.2 }); },
  clack: (p = 0.6) => { for (const at of [0, 0.045]) { noise(0.05, { f: 1500, q: 1, vol: 0.4 * p, at }); tone(330, 170, 0.08, { type: 'triangle', vol: 0.55 * p, at }); } noise(0.18, { type: 'lowpass', f: 700, f1: 200, vol: 0.4 * p }); },
  sizzle: (d = 0.7, v = 0.2) => { noise(d, { f: 5200, f1: 3800, q: 0.7, vol: v, attack: 0.03 }); for (let i = 0; i < 7; i++) noise(0.015, { f: 3000 + Math.random() * 3000, q: 3, vol: v * 1.3, at: Math.random() * d * 0.8 }); },
  /** 滑板輪子滾動的聲音：set(速度 0..1)，騰空時給 0；離開比賽時一定要 stop */
  wheels() {
    if (!ac) return { set() {}, stop() {} }; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noiseBuf; s.loop = true; f.type = 'lowpass'; f.Q.value = 1.5; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start();
    return { set(v) { const t = ac.currentTime; g.gain.setTargetAtTime(v * 0.22, t, 0.03); f.frequency.setTargetAtTime(180 + v * 900, t, 0.05); }, stop() { const t = ac.currentTime; g.gain.setTargetAtTime(0, t, 0.05); s.stop(t + 0.4); } };
  },
  bark: () => [0, 0.17].forEach(at => tone(430, 210, 0.1, { type: 'sawtooth', vol: 0.16, at })),
  pong: (p = 0.5) => { tone(1500 + p * 500, 1000, 0.045, { type: 'triangle', vol: 0.4 + p * 0.2 }); noise(0.025, { f: 2600, vol: 0.22 }); },
  pongTable: () => { tone(1150, 860, 0.05, { type: 'triangle', vol: 0.34 }); noise(0.02, { f: 1900, vol: 0.14 }); },
  shuttle: (p = 0.5) => { noise(0.06, { f: 2100 + p * 1500, q: 1.6, vol: 0.5 + p * 0.4 }); tone(620 + p * 200, 300, 0.05, { type: 'triangle', vol: 0.35 }); },
  volley: (p = 0.5) => { tone(230 + p * 60, 90, 0.12, { vol: 0.5 + p * 0.35 }); noise(0.05, { f: 700 + p * 900, vol: 0.25 + p * 0.45 }); },
  sand: () => noise(0.2, { f: 800, f1: 300, q: 0.7, vol: 0.4 }),
  stroke: (p = 0.5) => play(any(waters.stroke), 0.35 + p * 0.45, { rate: 1.18 - p * 0.3 + Math.random() * 0.14 }),
  plunge: (p = 1) => play(any(waters.plunge), 0.5 + p * 0.5, { rate: 1.3 - p * 0.32 }),
  /** 游泳時一直都在的水流聲：set(速度 0..1, 是不是在水下)；離開比賽時一定要 stop */
  water() {
    if (!ac) return { set() {}, stop() {} }; loadWater(); const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = waters.flow; s.loop = true; f.type = 'lowpass'; f.frequency.value = 3000; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start();
    return { set(v, under) { const t = ac.currentTime, k = Math.min(1, v); g.gain.setTargetAtTime(k ? 0.05 + k * 0.2 + (under ? 0.12 : 0) : 0, t, 0.12); f.frequency.setTargetAtTime(under ? 650 : 1600 + k * 3200, t, 0.08); }, stop() { const t = ac.currentTime; g.gain.setTargetAtTime(0, t, 0.08); s.stop(t + 0.6); } };
  },
  /** 全場歡呼：1 = 贏了，小一點用在平手 */
  cheer(v = 1) { sfx.hush(); if (crowdBuf) cheering = play(crowdBuf, v); else noise(2.6 * v + 0.6, { f: 700, f1: 1100, q: 0.6, vol: 0.6 * v, attack: 0.3 }); },
  hush() { if (!cheering) return; const { s, g } = cheering, t = ac.currentTime; cheering = null; g.gain.setTargetAtTime(0, t, 0.12); s.stop(t + 0.8); },
  dribble: () => { tone(130, 62, 0.11, { vol: 0.6 }); noise(0.03, { f: 500, vol: 0.2 }); },
  swish: () => { noise(0.28, { f: 3400, f1: 1500, q: 0.9, vol: 0.45, attack: 0.03 }); tone(990, 990, 0.1, { type: 'triangle', vol: 0.16, at: 0.1 }); },
  rim: () => { tone(520, 500, 0.28, { type: 'triangle', vol: 0.32 }); tone(1290, 1270, 0.16, { vol: 0.14 }); },
  /** 賽車燈號：每亮一個燈一聲短音配定音鼓，起跑時換成高八度的長音 */
  beep: go => { const f = go ? 1046 : 523, d = go ? 1.1 : 0.34; for (const [k, v] of [[1, 0.3], [2, 0.12], [3, 0.05]]) tone(f * k, f * k, d, { vol: v, attack: 0.008 }); tone(98, go ? 49 : 62, go ? 0.9 : 0.4, { vol: go ? 0.7 : 0.5 }); },
  kiai: () => { tone(420, 620, 0.16, { type: 'sawtooth', vol: 0.12, attack: 0.02 }); noise(0.12, { f: 1400, vol: 0.1 }); },
  fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, i === 5 ? 0.6 : 0.16, { type: 'triangle', vol: 0.3, at: i * 0.13 })),
};

/** 持續的引擎聲：set(轉速 0..1, 音量)；離開比賽時一定要 stop */
export function engine(type = 'car') {
  if (!ac) return { set() {}, stop() {} }; const t0 = ac.currentTime, g = ac.createGain(), f = ac.createBiquadFilter(), os = (type === 'car' ? [1, 1.5, 2.01] : [1, 2, 3.02]).map((k, i) => { const o = ac.createOscillator(), v = ac.createGain(); o.type = i ? 'square' : 'sawtooth'; v.gain.value = [0.5, 0.18, 0.12][i]; o.connect(v); v.connect(f); o.start(); return [o, k]; });
  f.type = 'lowpass'; f.Q.value = 2; g.gain.setValueAtTime(0, t0); f.connect(g); g.connect(out); const base = type === 'car' ? 62 : 80;
  return { set(r, v = 1) { const t = ac.currentTime; os.forEach(([o, k]) => o.frequency.setTargetAtTime(base * (1 + r * 3.2) * k, t, 0.05)); f.frequency.setTargetAtTime(400 + r * 1700, t, 0.08); g.gain.setTargetAtTime(0.075 * v, t, 0.08); }, stop() { const t = ac.currentTime; g.gain.setTargetAtTime(0, t, 0.06); os.forEach(([o]) => o.stop(t + 0.4)); } };
}
