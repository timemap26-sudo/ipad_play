import { THREE, mat, flat, mesh, rand, clamp, pick, Particles, Trail } from '../stage.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), D = 12;
const LEVEL = [{ gap: 1.25, bomb: 0.08, max: 3 }, { gap: 1, bomb: 0.15, max: 4 }, { gap: 0.78, bomb: 0.24, max: 5 }];
const F = [
  { n: '西瓜', r: 0.95, skin: 0x2f8f3a, in: 0xf2384a, rim: 0xf3f7d8, seeds: 0x1c1410, p: 10, stripe: 0x1a5e26 }, { n: '柳橙', r: 0.66, skin: 0xff8c1a, in: 0xffb347, rim: 0xfff0d0, p: 15 }, { n: '蘋果', r: 0.66, skin: 0xd8202c, in: 0xfff3cf, rim: 0xfff3cf, seeds: 0x4a2a14, p: 15, stem: 1 },
  { n: '奇異果', r: 0.52, skin: 0x8a6237, in: 0x8ccf3c, rim: 0xe9f5b8, seeds: 0x1a1a10, p: 25 }, { n: '檸檬', r: 0.5, skin: 0xffdf2b, in: 0xfff29a, rim: 0xffffff, p: 25, long: 1.25 }, { n: '桃子', r: 0.62, skin: 0xff9f86, in: 0xffd58a, rim: 0xffe9c0, p: 20, stem: 1 },
];

export default class Fruit {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; this.ar = m.mode === 'camera';
    if (!this.ar) s.sky('#ff7fb0', '#ffd0a8'); s.light({ amb: 2, sun: 2.2, dir: [-4, 8, 9] }); s.sun.castShadow = false; s.setFov(45); s.camera.position.set(0, 0, D); s.camera.lookAt(0, 0, 0);
    this.items = []; this.halves = []; this.fx = new Particles(sc, 260, 0.13); this.tr = { R: new Trail(sc, 0xffffff, 0.16, 12, 0.95), L: new Trail(sc, 0x7ff6ff, 0.16, 12, 0.95) }; this.prev = {}; this.tip = {};
    for (const k of ['R', 'L']) { const o = mesh(new THREE.SphereGeometry(0.16, 14, 10), flat(k === 'R' ? 0xffffff : 0x7ff6ff), null, false); sc.add(o); this.tip[k] = o; }
    this.t = 0; this.left = 60; this.nextAt = 0.5; this.stats = { pts: 0, cut: 0, best: 0, bomb: 0 }; this.chain = 0; this.chainT = 0; this.last = 60; c.hud.hint('快速揮手切水果，避開黑色炸彈'); this.hud();
  }
  hud() { this.c.hud.score([{ k: '分數', v: this.stats.pts }, { k: '時間', v: Math.ceil(Math.max(0, this.left)), s: '秒' }, { k: '最高連切', v: this.stats.best }]); }
  bounds() { const c = this.c.stage.camera, h = Math.tan(c.fov * Math.PI / 360) * D; return [h * c.aspect, h]; }
  whole(k) {
    const g = new THREE.Group(), b = mesh(new THREE.SphereGeometry(k.r, 26, 18), mat(k.skin)); if (k.long) b.scale.x = k.long; g.add(b);
    if (k.stripe) for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(k.r * 1.0, k.r * 0.045, 5, 30), mat(k.stripe)); s.rotation.y = i * Math.PI / 6; g.add(s); }
    if (k.stem) { g.add(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 6), mat(0x5b3a1e), [0, k.r + 0.06, 0])); const l = mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(0x4aa63c), [0.16, k.r + 0.12, 0]); l.scale.set(1, 0.3, 0.5); g.add(l); } return g;
  }
  bomb() { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(0.68, 24, 16), mat(0x1b1b22)), mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 12), mat(0x3a3a46), [0, 0.7, 0])); const f = mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 12, 2.2), mat(0xc9a878), [0.18, 0.82, 0]); g.add(f); for (const r of [0.6, -0.6]) { const x = mesh(new THREE.BoxGeometry(0.62, 0.12, 0.05), flat(0xff3b30), [0, 0, 0.66]); x.rotation.z = r * 1.3; g.add(x); } this.spark = mesh(new THREE.IcosahedronGeometry(0.13, 0), flat(0xffd21f), [0.1, 1.03, 0]); g.add(this.spark); return g; }
  half(k, s) { const g = new THREE.Group(), sh = mesh(new THREE.SphereGeometry(k.r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat(k.skin)); g.add(sh); const cap = (r, c, y) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat(c, { side: THREE.DoubleSide })); o.rotation.x = Math.PI / 2; o.position.y = y; g.add(o); }; cap(k.r, k.rim, 0); cap(k.r * 0.87, k.in, -0.012); if (k.seeds) for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28, o = new THREE.Mesh(new THREE.CircleGeometry(k.r * 0.05, 6), flat(k.seeds, { side: THREE.DoubleSide })); o.rotation.x = Math.PI / 2; o.position.set(Math.cos(a) * k.r * 0.5, -0.025, Math.sin(a) * k.r * 0.5); g.add(o); } if (s < 0) g.scale.y = -1; const w = new THREE.Group(); w.add(g); return w; }
  toss() {
    const [W, Hh] = this.bounds(), n = Math.ceil(Math.random() * Math.min(this.lv.max, 1 + this.t / 12));
    for (let i = 0; i < n; i++) { const bomb = Math.random() < this.lv.bomb && this.t > 5, k = pick(F), g = bomb ? this.bomb() : this.whole(k), x = rand(-W * 0.62, W * 0.62), top = rand(0.15, 0.62) * Hh, v = Math.sqrt(2 * 7 * (top + Hh + 1)); g.position.set(x, -Hh - 1 - i * 0.7, rand(-0.5, 0.5)); this.c.stage.scene.add(g); this.items.push({ g, k, bomb, r: bomb ? 0.72 : k.r, v: V(-x * rand(0.05, 0.32), v), w: V(rand(-2, 2), rand(-2, 2), rand(-2, 2)) }); }
  }
  // 手在畫面上的位置 → 遊戲平面（和鏡頭畫面的裁切方式一致）
  point(h) {
    const [W, Hh] = this.bounds(); let x = h.sx, y = h.sy;
    if (this.ar) { const v = this.c.motion.video, va = v.videoWidth / v.videoHeight, sa = innerWidth / innerHeight; if (va > sa) x = 0.5 + (x - 0.5) * va / sa; else y = 0.5 + (y - 0.5) * sa / va; }
    return V((x - 0.5) * 2 * W, (0.5 - y) * 2 * Hh, 0.6);
  }
  update(dt) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, sc = stage.scene, [W, Hh] = this.bounds(), s = this.stats; this.left -= dt; if (t > 6 && t - dt <= 6) hud.hint('');
    if (this.left > 1 && t > this.nextAt) { this.toss(); this.nextAt = t + this.lv.gap * rand(0.75, 1.3) * (this.left < 15 ? 0.7 : 1); }
    if (Math.ceil(this.left) !== this.last) { this.last = Math.ceil(this.left); this.hud(); if (this.last <= 5 && this.last > 0) sfx.tick(); }
    if (this.chainT > 0 && (this.chainT -= dt) <= 0) { if (this.chain >= 3) { const b = this.chain * 10; s.pts += b; hud.toast(`${this.chain} 連切`, `+${b}`, 'good'); this.hud(); } this.chain = 0; }
    for (const k of m.mode === 'touch' ? ['R'] : ['R', 'L']) {
      const h = m[k], raw = this.point(h), p = (this.tip[k].position.lengthSq() ? this.tip[k].position.clone() : raw).lerp(raw, 1 - Math.exp(-32 * dt)), a = this.prev[k] || p.clone(); this.prev[k] = p.clone(); this.tip[k].position.copy(p); this.tip[k].visible = h.vis > 0.3 || m.mode === 'touch'; if (m.mode === 'touch' && !m.ptr.down) { this.tr[k].clear(); this.tip[k].visible = false; continue; }
      if (!this.tip[k].visible) { this.tr[k].clear(); continue; } this.tr[k].push(p); const seg = p.clone().sub(a), len = seg.length(), sp = len / dt; if (sp < 5 || len > W * 1.2) continue;
      for (const it of this.items) { if (it.cut) continue; const q = V(it.g.position.x, it.g.position.y, 0.6).sub(a), u = clamp(q.dot(seg) / (len * len), 0, 1), d = q.addScaledVector(seg, -u).length(); if (d < it.r + 0.12) this.cut(it, seg); }
    }
    if (m.mode === 'touch') this.tip.L.visible = false;
    for (const it of this.items) { it.v.y -= 7 * dt; it.g.position.addScaledVector(it.v, dt); it.g.rotation.x += it.w.x * dt; it.g.rotation.z += it.w.z * dt; if (!it.bomb) it.g.rotation.y += it.w.y * dt; else { it.g.rotation.x = 0; if (Math.random() < dt * 30) this.fx.burst(it.g.localToWorld(V(0.1, 1.05, 0)), 1, [0xffd21f, 0xff7a1a], 2, { life: 0.3, size: 0.5 }); } if (it.g.position.y < -Hh - 2.5 && it.v.y < 0) it.cut = true; if (it.cut) sc.remove(it.g); }
    this.items = this.items.filter(i => !i.cut);
    for (const h of this.halves) { h.v.y -= 11 * dt; h.g.position.addScaledVector(h.v, dt); h.g.rotation.x += h.w * dt; h.g.rotation.z += h.w * 0.4 * dt; if (h.g.position.y < -Hh - 2) { sc.remove(h.g); h.dead = true; } } this.halves = this.halves.filter(h => !h.dead);
    this.fx.update(dt); stage.camera.position.set(0, 0, D); for (const k of ['R', 'L']) this.tr[k].update(stage.camera);
    if (this.left <= -1.2 && !this.over) { this.over = true; this.c.finish({ win: s.pts >= 400, title: s.pts >= 900 ? '刀法大師' : s.pts >= 400 ? '俐落刀工' : '水果逃走了', score: s.pts, stats: [['切到', `${s.cut} 顆`], ['最高連切', s.best], ['誤觸炸彈', `${s.bomb} 次`]] }); }
  }
  cut(it, seg) {
    const { sfx, hud, stage } = this.c, s = this.stats, p = it.g.position.clone(); it.cut = true;
    if (it.bomb) { s.bomb++; s.pts = Math.max(0, s.pts - 50); this.chain = 0; sfx.boom(); stage.shake = 2; hud.flash(); hud.toast('碰到炸彈', '-50', 'bad'); this.fx.burst(p, 60, [0xff7a1a, 0xffd21f, 0x333333], 11, { life: 0.8, size: 1.6 }); this.hud(); return; }
    s.cut++; this.chain++; this.chainT = 0.55; s.best = Math.max(s.best, this.chain); s.pts += it.k.p; sfx.slice(); this.fx.burst(p, 20, [it.k.in, it.k.in, it.k.rim], 6, { life: 0.8 }); const a = Math.atan2(seg.y, seg.x), n = V(-Math.sin(a), Math.cos(a));
    for (const d of [1, -1]) { const h = this.half(it.k, d); h.position.copy(p).addScaledVector(n, d * 0.1); h.rotation.set(0.5 * d, 0, a, 'ZXY'); stage.scene.add(h); this.halves.push({ g: h, v: it.v.clone().multiplyScalar(0.4).addScaledVector(n, d * 2.8), w: rand(1, 3) * d }); } this.hud();
  }
}
