import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, pick, crowd, paint, sign, Particles, bush, tree } from '../stage.js';
import { swimmer, perform, ease, Foam } from '../strokes.js';
import { seats, TEAM, fuse } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), LEN = 25, TOTAL = 100, LANE = 2.3, PI = Math.PI;
// 個人混合四式：每 25 公尺換一種
const STYLE = [
  { id: 'fly', n: '蝶式', both: 1, ideal: 1.02, w: 5, v: 1.85, how: '兩隻手一起舉高，一起往下划' },
  { id: 'back', n: '仰式', ideal: 0.66, w: 6, v: 1.75, how: '兩隻手輪流舉高再放下' },
  { id: 'breast', n: '蛙式', both: 1, ideal: 1.1, w: 4.7, v: 1.6, how: '雙手在胸前合起來，再往兩邊撥開' },
  { id: 'free', n: '自由式', ideal: 0.52, w: 7, v: 2.05, how: '兩隻手快速輪流往下划' },
];
const AI = [[1.18, 1.34], [1.42, 1.62], [1.66, 1.86]];

// 水面波紋與水底光紋：都用整數頻率，邊緣才能無縫重複
function waves(n, fn) { return paint(n, n, g => { const d = g.createImageData(n, n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const c = fn(x / n * PI * 2, y / n * PI * 2), i = (y * n + x) * 4; d.data[i] = c[0]; d.data[i + 1] = c[1]; d.data[i + 2] = c[2]; d.data[i + 3] = c[3] ?? 255; } g.putImageData(d, 0, 0); }, [1, 1]); }
const height = (x, y) => Math.sin(x * 2 + Math.sin(y * 3) * 0.9) + Math.sin(y * 3 - Math.sin(x * 2) * 1.2) * 0.8 + Math.sin(x * 5 + y * 4) * 0.35 + Math.sin(y * 7 - x * 3) * 0.25;

function pool(st, sc, N) {
  st.sky('#1f86e6', '#cdeefb', 60, 200, { clouds: 24, sun: 0.12, sunY: 0.4 }); st.light({ sky: 0xffffff, ground: 0x9fd8e8, amb: 1.6, sun: 2.5, dir: [-5, 11, 4], area: 8 });
  const W = LANE * N, mid = (N - 1) / 2, deck = new THREE.Group(), tile = paint(128, 128, g => { g.fillStyle = '#f3efe6'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#d9d2c2'; g.lineWidth = 3; g.strokeRect(0, 0, 128, 128); });
  const slab = (w, d, x, z) => { const t = tile.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.2, d / 1.2); const o = mesh(new THREE.BoxGeometry(w, 0.5, d), mat(0xffffff, { map: t }), [x, -0.1, z], false); o.receiveShadow = true; deck.add(o); };
  slab(60, 14, 0, 7.15); slab(60, 14, 0, -LEN - 7.15); for (const s of [-1, 1]) slab(30 - W / 2, LEN + 0.6, s * (W / 2 + (30 - W / 2) / 2 + 0.15), -LEN / 2);
  sc.add(deck); for (const [w, d, x, z] of [[400, 180, 0, 95], [400, 180, 0, -LEN - 95], [180, LEN + 12, 100, -LEN / 2], [180, LEN + 12, -100, -LEN / 2]]) sc.add(ground(w, d, 0x7ac463, [x, -0.36, z])); // 草地繞著池子鋪，不能蓋住池底
  // 池底：磁磚、泳道線、光紋
  const bt = paint(128, 128, g => { g.fillStyle = '#1fa4ee'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#5cc4f8'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128); }, [W / 0.8, LEN / 0.8]); const fl = ground(W + 0.3, LEN + 0.3, 0xffffff, [0, -1.9, -LEN / 2]); fl.material = flat(0xffffff, { map: bt, toneMapped: true }); sc.add(fl);
  for (let i = 0; i < N; i++) { const x = (i - mid) * LANE; sc.add(ground(0.25, LEN - 4, 0x11479c, [x, -1.88, -LEN / 2]), ground(1, 0.25, 0x11479c, [x, -1.88, -2]), ground(1, 0.25, 0x11479c, [x, -1.88, -LEN + 2])); }
  for (const s of [-1, 1]) { sc.add(box(0.1, 2, LEN, 0x4cc6e6, [s * W / 2, -0.9, -LEN / 2], false)); sc.add(box(W, 2, 0.1, 0x4cc6e6, [0, -0.9, s > 0 ? 0.05 : -LEN - 0.05], false)); }
  const ct = waves(256, (x, y) => { const h = Math.abs(height(x, y)) / 2.2, k = Math.max(0, 1 - h * 2.6) ** 2 * 255; return [k, k, k]; }); ct.wrapS = ct.wrapT = THREE.RepeatWrapping; ct.repeat.set(W / 5, LEN / 5);
  const caus = new THREE.Mesh(new THREE.PlaneGeometry(W, LEN), flat(0x9fdcff, { map: ct, transparent: true, opacity: 0.42, blending: THREE.AdditiveBlending, depthWrite: false })); caus.rotation.x = -PI / 2; caus.position.set(0, -1.86, -LEN / 2); sc.add(caus);
  const nt = waves(256, (x, y) => { const e = 0.03, a = (height(x + e, y) - height(x - e, y)) / e * 0.09, b = (height(x, y + e) - height(x, y - e)) / e * 0.09, l = Math.hypot(a, b, 1); return [(-a / l * 0.5 + 0.5) * 255, (-b / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255]; }); nt.colorSpace = THREE.NoColorSpace; nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(W / 4, LEN / 4);
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, LEN), shiny(0x0a86f0, 0.12, { transparent: true, opacity: 0.4, normalMap: nt, normalScale: new THREE.Vector2(0.55, 0.55), envMapIntensity: 0.9, depthWrite: false })); water.rotation.x = -PI / 2; water.position.set(0, 0, -LEN / 2); sc.add(water);
  // 水道繩
  const n = 84, rope = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.075, 0.075, 0.25, 10).rotateX(PI / 2), shiny(0xffffff, 0.35), n * (N - 1)), M = new THREE.Matrix4(), c = new THREE.Color(); for (let l = 0; l < N - 1; l++) for (let i = 0; i < n; i++) { const k = l * n + i, z = -(i + 0.5) / n * LEN; rope.setMatrixAt(k, M.makeTranslation((l - mid + 0.5) * LANE, 0.02, z)); rope.setColorAt(k, c.set(-z < 4 || -z > LEN - 4 ? 0xe8301f : (i >> 2) % 2 ? 0xffffff : [0xffd21f, 0x1c6fe0, 0x1f9a55][Math.floor(Math.abs(l - mid + 0.5))])); } sc.add(rope);
  // 出發台、仰泳旗
  const kit = new THREE.Group(); for (let i = 0; i < N; i++) for (const [z, r] of [[0.55, 0], [-LEN - 0.55, PI]]) { const g = new THREE.Group(), s = box(0.62, 0.1, 0.72, 0x1c6fe0, [0, 0.72, 0]); s.rotation.x = -0.12; g.add(box(0.5, 0.6, 0.5, 0xffffff, [0, 0.42, 0.08]), s); const k = sign(`${i + 1}`, 0.4, 0.4, { fg: '#1c6fe0' }); k.position.set(0, 0.42, 0.335); g.add(k); g.position.set((i - mid) * LANE, 0.05, z); g.rotation.y = r; kit.add(g); }
  for (const z of [-5, -LEN + 5]) { for (const s of [-1, 1]) kit.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.6, 10), shiny(0xffffff, 0.3), [s * (W / 2 + 0.5), 1.9, z])); for (let i = 0; i < 40; i++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.17, 3, -PI / 2), flat(pick([0xff5a36, 0xffd21f, 0x1c6fe0, 0xffffff]), { side: THREE.DoubleSide })); f.position.set((i / 39 - 0.5) * (W + 1), 3.6 - Math.sin(i / 39 * PI) * 0.18, z); kit.add(f); } }
  // 救生椅、傘、樹
  for (const s of [-1, 1]) { const x = s * (W / 2 + 2); for (const dz of [-0.4, 0.4]) kit.add(box(0.08, 1.9, 0.08, 0xffffff, [x, 1, -LEN / 2 + dz])); kit.add(box(0.7, 0.08, 0.9, 0xe8301f, [x, 1.9, -LEN / 2]), box(0.08, 0.8, 0.9, 0xe8301f, [x + s * 0.35, 2.3, -LEN / 2])); const u = mesh(new THREE.ConeGeometry(1, 0.42, 8), mat(0xffd21f, { flatShading: true }), [x, 3.4, -LEN / 2]); kit.add(u, box(0.05, 1.4, 0.05, 0xffffff, [x + s * 0.4, 2.8, -LEN / 2])); }
  for (const [z, r] of [[-LEN - 9, 0], [9.5, PI]]) { ['動動游泳賽', '四式混合', '衝到最後'].forEach((t, i) => { const k = sign(t, 6.4, 1, { bg: ['#e8431f', '#1c6fe0', '#1f9a55'][i] }); k.position.set((i - 1) * 7 * (r ? -1 : 1), 0.75, z); k.rotation.y = r; kit.add(k); }); }
  sc.add(fuse(kit)); for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2, t = i % 3 ? bush(rand(2.4, 4), pick([0x4f9a45, 0x6fae4a, 0x3c8a50])) : tree(rand(2.4, 3.6), 0x2f7347); t.position.set(Math.cos(a) * rand(34, 42), -0.3, -LEN / 2 + Math.sin(a) * rand(38, 46)); sc.add(t); }
  const cr = crowd(sc, [{ from: [-15, -LEN - 11], to: [15, -LEN - 11], y: 0.8, steps: 5, back: [0, -1] }, { from: [15, 11.5], to: [-15, 11.5], y: 0.8, steps: 5, back: [0, 1] }, ...[-1, 1].map(s => ({ from: [s * 13, s > 0 ? -1 : -LEN + 1], to: [s * 13, s > 0 ? -LEN + 1 : -1], y: 0.7, steps: 5, back: [s, 0] }))], { base: 0x2f8fd0 });
  return { cheer: v => cr.cheer(v), update(dt, t) { cr.update(dt, t); nt.offset.set(t * 0.03, t * 0.045); ct.offset.set(Math.sin(t * 0.3) * 0.08, t * 0.03); } };
}

// 划水判斷：手舉過肩再壓下去算一下；蛙式看兩手合起再撥開
class Stroke {
  constructor(m) { this.m = m; this.up = { L: false, R: false }; this.at = { L: -9, R: -9 }; this.last = -9; this.hand = ''; this.shut = false; }
  update(t, s) {
    const m = this.m; let hit = '';
    if (m.mode === 'touch') { const y = m.ptr.y; if (y < 0.42) this.up.R = true; if (this.up.R && y > 0.58) { this.up.R = false; hit = this.hand === 'R' ? 'L' : 'R'; } }
    else if (s.id === 'breast') { const w = m.R.x - m.L.x; if (w < 0.62) this.shut = true; else if (this.shut && w > 1.12) { this.shut = false; hit = 'B'; } }
    else { for (const k of ['L', 'R']) { const h = m[k]; if (h.vis > 0.2 && h.y > 0.16) this.up[k] = true; else if (this.up[k] && h.y < -0.14) { this.up[k] = false; this.at[k] = t; if (!s.both) hit = k; else if (Math.abs(this.at.L - this.at.R) < 0.35) { hit = 'B'; this.at.L = this.at.R = -9; } } } }
    if (!hit) return null; if (!s.both && hit === this.hand && t - this.last < s.ideal * 1.25) return null; // 要換手
    const gap = t - this.last; if (gap < 0.16) return null; this.last = t; this.hand = hit; return { gap, hand: hit };
  }
}

class Swim {
  constructor(c) {
    this.c = c; const S = seats(c), sc = this.sc = S.find(s => s.local).stage.scene; for (const s of S) s.stage.scene = sc; this.me = S.filter(s => s.local); const H = S.length, bots = c.bots ?? 0, N = this.N = H + bots > 6 ? 8 : 6, sim = !c.online || !c.online.me; this.place = pool(this.me[0].stage, sc, N);
    const wide = [0, 1, 2, 3, 4, 5, 6, 7].slice(0, N).sort((a, b) => Math.abs(a - N / 2 + 0.6) - Math.abs(b - N / 2 + 0.6)), lanes = c.bots === H ? S.map((_, i) => wide[i * 2]) : S.length === 1 ? [2] : [2, 3, 1, 4], free = [3, 1, 4, 0, 5]; this.all = S.map((s, i) => this.add({ ...s, lane: lanes[i], color: c.colors?.[i] ?? TEAM[i] }));
    const [lo, hi] = AI[c.level]; if (c.bots !== undefined) for (let k = 0; k < bots; k++) this.all.push(this.add({ bot: 1, ai: sim, lane: bots === H ? wide[k * 2 + 1] : wide[H + k], color: c.colors[H + k], base: lo + (hi - lo) * (k + 0.5) / bots + rand(-0.04, 0.04) }));
    else if (!c.online) { const n = S.length > 1 ? 2 : 3, used = this.all.map(a => a.lane); free.filter(l => !used.includes(l)).slice(0, n).forEach((l, k) => this.all.push(this.add({ bot: 1, ai: 1, lane: l, color: [0x1f9a55, 0xf0a01f, 0x9b3fd4][k], base: lo + (hi - lo) * (k + 0.5) / n + rand(-0.04, 0.04) }))); }
    this.me = this.all.filter(p => p.local); this.fx = new Particles(sc, 700, 0.03); this.wash = new Foam(sc); this.snd = c.sfx.water?.(); this.t = 0; this.state = 'mark'; this.at = 2.2; this.go = 3.8 + c.rng() * 1.1; this.done = 0;
    for (const p of this.me) { p.m.touchStyle = 'both'; p.stage.setFov(50); p.hud.hint('準備出發，聽到長哨聲就揮手跳水'); } for (const at of [0.3, 0.65, 1]) c.sfx.whistle(0.2, at); // 三聲短哨請選手上台，「各就各位」之後停一下，長哨出發
    const far = (p, d) => { if (!p || p.ai || p.local || !Array.isArray(d) || !d.every(Number.isFinite)) return; p.nd = d[0]; p.v = d[1]; p.want = Math.max(p.want, d[2]); p.sent = this.t; if (d[3] && !p.time) p.time = d[3]; if (!p.start && d[0] > 0) this.dive(p, 3); }; c.online?.on('st', (d, f) => far(S[f] && this.all[f], d)); c.online?.on('ai', (d, f) => { if (f === 0 && Array.isArray(d)) d.forEach((q, i) => far(this.all[H + i], q)); }); // 電腦選手由房主計算
    this.hud(true); this.all.forEach(p => this.move(p, 0)); this.me.forEach(p => this.cam(p, 1));
  }
  add(p) { const s = swimmer(p.i ?? 3, p.color); this.sc.add(s.W); return Object.assign(p, s, { x: (p.lane - (this.N - 1) / 2) * LANE, d: 0, v: 0, phase: 0, want: 0, leg: 0, head: 0, dip: 0, start: 0, time: 0, streak: 0, best: 0, count: 0, pv: 0, kick: rand(0, 6), beat: 0, y: 0, turnT: -9, key: p.local && new Stroke(p.m), splash: 0 }); }
  get points() { return this.all[0].d; }
  times() { return this.all.map(p => p.time || Math.max(0, this.t - this.go) + (TOTAL - p.d) / Math.max(1, p.v)); }
  rank(p) { return 1 + this.all.filter(o => o !== p && (o.time ? !p.time || o.time < p.time : !p.time && o.d > p.d)).length; }
  hud(force) { for (const p of this.me) { const T = p.time || Math.max(0, this.t - this.go); const k = `${this.rank(p)}|${Math.ceil(TOTAL - p.d)}|${T.toFixed(1)}`; if (k === p.hk && !force) continue; p.hk = k; p.hud.score([{ k: '名次', v: this.rank(p), s: `/${this.all.length}` }, { k: '剩下', v: Math.max(0, Math.ceil(TOTAL - p.d)), s: '公尺' }, { k: '時間', v: T.toFixed(1), s: '秒' }]); p.hud.progress(p.d / TOTAL); } }
  dive(p, v) { p.start = this.t; p.v = v; p.dip = 1; this.c.sfx.whoosh(); }
  pause() { this.snd?.set(0); }
  dispose() { this.snd?.stop(); this.snd = null; }
  /** 水花：往上噴的水滴，加上留在水面的白沫 */
  foam(p, n, s, x = p.x, z = p.W.position.z, size = 0.5 + n * 0.03, a = 0.7) { this.fx.burst(V(x, 0.04, z), n, [0xffffff, 0xe6faff, 0xbdeefc], s, { up: s * 1.1, life: 0.5, size: 1 }); this.wash.add(x, z, size, 0.8 + size * 0.3, a); }

  update(dt) {
    const { sfx } = this.c, t = this.t += dt;
    if (this.state === 'mark' && t > this.at) { this.state = 'set'; this.me.forEach(p => p.hud.toast('各就各位', '', '')); }
    if (this.state === 'set') for (const p of this.me) for (const e of p.m.events) if (e.type === 'swing' && !p.early && t < this.go) { p.early = true; p.hud.toast('偷跑', '晚半秒出發', 'bad'); }
    if (this.state === 'set' && t >= this.go) { this.state = 'race'; sfx.whistle(1.1); this.place.cheer(1.5); this.me.forEach(p => { p.hud.hint(p.m.mode === 'touch' ? '手指上下滑動划水' : STYLE[0].how); if (!p.early) p.hud.toast('出發', '', 'good'); }); }
    if (this.state === 'race' || this.state === 'end') for (const p of this.all) this.swim(p, dt, t);
    else this.all.forEach(p => this.move(p, dt));
    this.hud(); this.fx.update(dt); this.wash.update(dt); const me = this.me.filter(p => p.start && !p.time); this.snd?.set(me.length ? Math.max(...me.map(p => p.v)) / 2.4 : 0, me.some(p => p.dip > 0.4)); this.place.update(dt, t); this.me.forEach(p => this.cam(p, dt));
    const on = this.c.online; if (on && t > (this.tx || 0)) { this.tx = t + 0.08; const pack = p => [p.d, p.v, p.want, p.time].map(v => Math.round(v * 1000) / 1000), ai = this.all.filter(p => p.ai); on.send('st', pack(this.me[0])); if (ai.length) on.send('ai', ai.map(pack)); }
    const fin = this.me.every(p => p.time); if (fin && !this.at2) this.at2 = t + 2.4; if (this.at2 && t > this.at2 && this.state !== 'end') { this.state = 'end'; this.finish(); }
  }
  swim(p, dt, t) {
    const { sfx } = this.c, since = t - this.go, s = STYLE[Math.min(3, p.leg)];
    if (!p.start) { // 跳水
      if (p.ai) { if (since > 0.25 + p.lane * 0.05) this.dive(p, 2.6); }
      else if (p.local) { const e = p.m.events.find(e => e.type === 'swing'); if (e && since > (p.early ? 0.5 : 0)) { const r = Math.max(0.08, since - e.age - p.m.latency); p.react = r; this.dive(p, clamp(3.6 - r * 1.6, 2.4, 3.5)); p.hud.toast(r < 0.45 ? '起跳漂亮' : '起跳', `反應 ${r.toFixed(2)} 秒`, r < 0.45 ? 'good' : ''); } else if (since > 1.6) { p.react = 1.6; this.dive(p, 2.2); } }
      this.move(p, dt); return;
    }
    const drag = 1.05; let target = 0;
    if (p.ai) { const w = Math.sin(t * 0.7 + p.lane * 2) * 0.06; target = p.time ? 0 : p.base * (s.v / 1.8) + w; p.v += (target - p.v) * (1 - Math.exp(-1.2 * dt)); p.want += dt * PI / s.ideal * (p.base / 1.8) * (s.both ? 2 : 1); }
    else if (p.local) {
      const k = !p.time && p.key.update(t, s); p.v = Math.max(p.time ? 0 : 0.28, p.v - (p.v - 0.3) * drag * dt);
      if (k) {
        const r = k.gap / s.ideal, fast = r < 0.55, ok = r > 0.7 && r < 1.45; p.count++; p.streak = ok ? p.streak + 1 : fast ? 0 : Math.max(0, p.streak - 1); p.best = Math.max(p.best, p.streak); this.pull(p, s, k.hand);
        p.v += drag * (s.v - 0.3) * s.ideal * Math.min(1, r) * (fast ? 0.55 : 1) * (1 + Math.min(12, p.streak) * 0.018); p.v = Math.min(p.v, 3.4); sfx.stroke(s.both ? 0.8 : 0.45);
        if (p.streak > 0 && p.streak % 8 === 0) { p.hud.toast('節奏很好', `連續 ${p.streak} 下`, 'good'); sfx.gate(); } else if (fast) { p.rush = (p.rush || 0) + 1; if (p.rush === 4) { p.rush = 0; p.hud.toast('太急了', '划大一點，穩穩來', ''); } }
      }
    } else if (p.nd !== undefined) { p.nd += p.v * dt; p.d += (p.nd - p.d) * (1 - Math.exp(-8 * dt)); }
    if (p.local || p.ai) p.d += p.v * dt;
    // 轉身
    const wall = (p.leg + 1) * LEN, left = wall - p.d; if (p.local && p.leg < 3 && left < 3.2 && left > 0) { if (!p.warn) { p.warn = true; p.hud.toast('蹲下轉身', '', ''); sfx.tick(); } if (p.m.crouch > 0.4) p.duck = true; }
    if (p.d >= wall && p.leg < 3) { p.leg++; p.turnT = t; p.dip = 1.25; p.head += PI; p.want = Math.ceil(p.want / PI / 2 - 0.01) * PI * 2; this.foam(p, 26, 2.8); if (p.local) sfx.plunge(0.6); if (p.local || p.ai) p.v = p.duck || p.ai ? 3 : 2; if (p.local) { p.turns = (p.turns || 0) + (p.duck ? 1 : 0); const n = STYLE[p.leg]; p.hud.toast(n.n, p.duck ? '轉身漂亮' : '', p.duck ? 'good' : ''); p.hud.hint(p.m.mode === 'touch' ? '手指上下滑動划水' : n.how); p.warn = p.duck = false; p.key.hand = ''; p.key.shut = false; } }
    if (p.d >= TOTAL && !p.time && (p.local || p.ai)) { p.time = Math.max(0.1, since); p.v = 0; p.d = TOTAL; this.foam(p, 40, 3); if (p.local) { const r = this.rank(p); p.hud.hint(''); p.hud.toast(r === 1 ? '第一名' : `第 ${r} 名`, `${p.time.toFixed(2)} 秒`, r === 1 ? 'good' : ''); sfx.gate(); this.place.cheer(1.6); } }
    if (p.time && !p.end) { p.end = t; p.won = !this.all.some(o => o !== p && o.time && o.time < p.time); }
    p.d = Math.min(p.d, TOTAL); this.move(p, dt);
  }
  /** 划一下：輪流划的泳式讓畫面上划水的手跟玩家同一隻，兩手一起的划滿一圈 */
  pull(p, s, hand) { const n = Math.round(p.want / PI); if (s.both) p.want = (Math.floor(p.want / PI / 2 + 0.01) + 1) * PI * 2; else p.want = (n + (n % 2 === (hand === 'R' ? 0 : 1) ? 1 : 2)) * PI; }
  /** 畫面上離起點牆多遠：靠牆時留出手長，蹬牆時從腳貼牆開始 */
  along(p, t) { const u = p.d - p.leg * LEN, left = LEN - u, q = t - p.turnT; let x = left < 3 ? LEN - 0.97 - left * 0.677 : u; if (p.leg && u < 6) { const k = ease((q - 0.3) / 0.55); x = 0.97 - 0.5 * ease(q / 0.3); x += (Math.max(u, x) - x) * k; } return x; }
  // 位置與動作
  move(p, dt) {
    const t = this.t, W = p.W, s = STYLE[Math.min(3, p.leg)], q = p.start ? t - p.start : -1, side = p.leg % 2 ? 1 : -1; p.kick += dt * (p.time ? 9 : 9 + Math.min(3, p.v) * 4.5); W.position.x = p.x;
    if (q < 0) { const on = this.state === 'set' || this.state === 'race'; W.position.z = 0.62; perform(p, t, on ? 'set' : 'stand', [], 0.5); W.rotation.y = 0; return; }
    if (q < 0.62) { const j = q / 0.62; W.position.z = 0.6 - j * 1.6 - p.d * j; p.y = perform(p, t, 'leap', [0, 0, j], 0.24).lift; return; }
    if (!p.wet) { p.wet = true; p.dip = 1; const z = W.position.z; this.foam(p, 46, 3.6, p.x, z - 0.5, 1.7); this.foam(p, 24, 2.4, p.x, z + 0.3, 1.3); if (p.local) this.c.sfx.plunge(1); }
    // 划手的相位用彈簧追，划一下會先加速再慢慢滑行；水下時先不划
    p.dip = Math.max(0, p.dip - dt * 0.75); const under = p.dip > 0.35 && !p.time, tq = t - p.turnT; if (!under) { p.pv += (s.w * s.w * (p.want - p.phase) - 2 * s.w * p.pv) * dt; p.phase += p.pv * dt; } else { p.pv = 0; if (p.want - p.phase > PI * 2) p.phase += PI * 2; }
    let F; if (p.time) F = (t - p.end) < 0.45 ? perform(p, t, 'stream', [0, p.kick * 0.4, 0.05], 0.25) : perform(p, t, 'done', [0, p.kick, p.won], 0.45);
    else if (tq < 0.34) F = perform(p, t, 'tuck', [], 0.2);
    else if (under) F = perform(p, t, 'stream', [0, p.kick, Math.cos(Math.min(1, p.dip) * PI) * 0.26], 0.24);
    else F = perform(p, t, s.id, [p.phase, p.kick], 0.4);
    const deep = under ? Math.sin(Math.min(1, p.dip) * PI) * 0.5 : 0; p.y += (F.lift - deep + Math.sin(t * 2.3 + p.lane) * 0.012 - p.y) * (1 - Math.exp(-11 * dt)); W.position.y = p.y;
    const x = this.along(p, t); W.position.z = side < 0 ? -x : -LEN + x; if (!p.leg) W.position.z -= Math.max(0, 1 - (q - 0.62) * 0.7); // 跳水往前飛的一公尺慢慢還回去
    const spin = p.leg ? ease(tq / 0.42) : 1; p.wave = p.time ? ease(((t - p.end) - 0.4) / 0.7) : 0; W.rotation.y = p.head - PI * (1 - spin) + PI * p.wave;
    if (!p.time) this.wake(p, dt, s, under); p.last = p.phase;
  }
  /** 手入水、踢水、身體推水留下的水花 */
  wake(p, dt, s, under) {
    const o = V(0, 0, 0), beat = Math.floor((p.phase + 0.25) / PI); if (under) { p.beat = beat; return; }
    if (beat !== p.beat) { p.beat = beat; const even = beat % 2 === 0; if (s.id === 'breast') { if (!even) { this.foam(p, 6, 1, p.x, p.W.position.z, 0.9); } } else for (const h of s.id === 'fly' ? (even ? [15, 16] : []) : [even ? 16 : 15]) { p.av.world(h, o); this.foam(p, s.id === 'fly' ? 12 : 9, 1.5, o.x, o.z, 0.55); } }
    p.splash -= dt * Math.min(1.4, p.v); if (p.splash > 0) return; p.splash = 0.07; p.av.world(p.kick % 6.28 < 3.14 ? 27 : 28, o); const y = o.y, hard = s.id === 'free' || s.id === 'back';
    if (y > -0.22 && s.id !== 'breast') this.foam(p, hard ? 4 : 3, hard ? 1.25 : 0.9, o.x + rand(-0.05, 0.05), o.z, hard ? 0.42 : 0.34, 0.5); else this.wash.add(o.x, o.z, 0.4, 0.8, 0.22); p.av.world(12, o); this.wash.add(p.x + (Math.random() < 0.5 ? -1 : 1) * rand(0.24, 0.34), o.z, 0.34, 0.9, 0.3);
  }
  cam(p, dt) {
    const cam = p.stage.camera, h = p.ch = damp(p.ch ?? 0, p.head, 2.6, dt), W = p.W.position, dx = -Math.sin(h), dz = -Math.cos(h), pre = p.start ? 0 : 1; p.cz = p.cz === undefined ? W.z : damp(p.cz, W.z, 9, dt); p.zoom = damp(p.zoom ?? 1, pre, 2.2, dt);
    const back = 4.3 + p.zoom * 1.1; cam.position.set(p.x + 1.15 * Math.cos(h) - dx * back, 2.35 + p.zoom * 0.5, p.cz - dz * back); cam.lookAt(p.x + dx * 2.8, 0.15 + p.zoom * 0.9, p.cz + dz * 2.8);
  }
  finish() {
    const row = p => [['時間', `${p.time.toFixed(2)} 秒`], ['划水', `${p.count} 下`], ['最長節奏', `${p.best} 下`], ['漂亮轉身', `${p.turns || 0}/3`]], duo = this.all.filter(p => !p.bot), [a, b] = duo;
    if (this.c.online) { const p = this.me[0]; this.c.finish({ rank: -p.time, score: 0, show: `${p.time.toFixed(2)} 秒`, stats: row(p) }); }
    else if (b) this.c.finish({ win: a.time === b.time ? -1 : a.time < b.time ? 0 : 1, duo: duo.map(p => ({ score: 0, show: `${p.time.toFixed(2)} 秒`, stats: row(p) })) });
    else { const r = this.rank(a); this.c.finish({ win: r === 1, title: r === 1 ? '游出第一名' : `第 ${r} 名`, score: Math.max(50, Math.round((120 - a.time) * 40 + a.best * 15 + (a.turns || 0) * 100 + (r === 1 ? 500 : 0))), stats: row(a) }); }
  }
}
export { Swim as default, Swim as Versus };
