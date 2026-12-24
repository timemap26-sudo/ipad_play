import { THREE, mat, shiny, flat, mesh, rand, clamp, pick, paint, Particles, Impact, Trail } from '../stage.js';

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), D = 12;
const LEVEL = [{ gap: 1.25, bomb: 0.08, max: 3 }, { gap: 1, bomb: 0.15, max: 4 }, { gap: 0.78, bomb: 0.24, max: 5 }];
const F = [
  { n: '西瓜', r: 0.95, skin: 0x2f8f3a, in: 0xf2384a, rim: 0xf3f7d8, core: 0xff8a90, seeds: 0x1c1410, p: 10, stripe: 0x1a5e26 }, { n: '柳橙', r: 0.66, skin: 0xff8c1a, in: 0xffb347, rim: 0xfff0d0, p: 15, seg: 1 }, { n: '蘋果', r: 0.66, skin: 0xd8202c, in: 0xfff3cf, rim: 0xfff3cf, seeds: 0x4a2a14, p: 15, stem: 1 },
  { n: '奇異果', r: 0.52, skin: 0x8a6237, in: 0x8ccf3c, rim: 0xe9f5b8, seeds: 0x1a1a10, p: 25, dense: 1, core: 0xf6ffd0 }, { n: '檸檬', r: 0.5, skin: 0xffdf2b, in: 0xfff29a, rim: 0xffffff, p: 25, seg: 1, long: 1.25 }, { n: '桃子', r: 0.62, skin: 0xff9f86, in: 0xffd58a, rim: 0xffe9c0, p: 20, stem: 1 },
];

// 果肉切面：放射狀的瓣、籽、果皮邊
const flesh = k => k.tex ??= paint(256, 256, g => {
  const css = c => `#${new THREE.Color(c).getHexString()}`, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); }; disc(128, css(k.skin)); disc(118, css(k.rim)); const l = g.createRadialGradient(128, 128, 0, 128, 128, 106); l.addColorStop(0, css(k.core ?? k.in)); l.addColorStop(0.3, css(k.in)); l.addColorStop(1, css(k.in)); disc(106, l);
  if (k.seg) { g.strokeStyle = css(k.rim); g.lineWidth = 6; for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 108, 128 + Math.sin(a) * 108); g.stroke(); } disc(9, css(k.rim)); }
  if (k.seeds) { g.fillStyle = css(k.seeds); const n = k.dense ? 22 : 9; for (let i = 0; i < n; i++) { const a = i / n * 6.283, R = k.dense ? 40 + (i % 2) * 7 : 62 + (i % 2) * 16; g.save(); g.translate(128 + Math.cos(a) * R, 128 + Math.sin(a) * R); g.rotate(a); g.beginPath(); g.ellipse(0, 0, k.dense ? 6 : 9, k.dense ? 2.6 : 5, 0, 0, 7); g.fill(); g.restore(); } }
});
const COL = [['#ff5a36', 0xff5a36, 0xffc2a8], ['#2f8bff', 0x2f8bff, 0xb0d6ff]], SIDE = ['左邊', '右邊'];

export default class Fruit {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; this.duo = c.players === 2; F.forEach(k => { delete k.tex; }); this.ar = m.mode === 'camera';
    if (!this.ar) { s.sky('#ff7fb0', '#ffd0a8'); s.scene.background = paint(1024, 1024, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = ['#b06a3c', '#a86236', '#b87344', '#a25c32'][i % 4]; g.fillRect(0, i * h / 8, w, h / 8); g.fillStyle = '#5e311a'; g.fillRect(0, i * h / 8, w, 5); for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(80,38,16,${rand(0.05, 0.2)})`; g.lineWidth = rand(1, 3); const y = i * h / 8 + rand(8, h / 8 - 4); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rand(-8, 8), w * 0.6, y + rand(-8, 8), w, y); g.stroke(); } } const v = g.createRadialGradient(w / 2, h / 2, w * 0.2, w / 2, h / 2, w * 0.75); v.addColorStop(0, 'rgba(255,220,150,.28)'); v.addColorStop(1, 'rgba(40,12,4,.5)'); g.fillStyle = v; g.fillRect(0, 0, w, h); }); } s.light({ amb: 2, sun: 2.2, dir: [-4, 8, 9] }); s.sun.castShadow = false; s.setFov(45); s.camera.position.set(0, 0, D); s.camera.lookAt(0, 0, 0);
    this.items = []; this.halves = []; this.fx = new Particles(sc, 260, 0.13); this.imp = new Impact(sc);
    this.pl = c.motions.map((m, i) => { m.touchStyle = 'both'; const C = this.duo ? [COL[i][1], COL[i][2]] : [0xffffff, 0x7ff6ff], h = {}; ['R', 'L'].forEach((k, j) => { const tip = mesh(new THREE.SphereGeometry(0.17, 16, 12), flat(C[j]), null, false); sc.add(tip); h[k] = { tip, tr: new Trail(sc, C[j], 0.17, 13, 0.95), prev: null }; }); return { i, m, h, pts: 0, cut: 0, best: 0, bomb: 0, chain: 0, chainT: 0 }; });
    this.t = 0; this.left = 60; this.nextAt = 0.5; this.last = 60; c.hud.hint('快速揮手切水果，避開黑色炸彈'); this.hud();
  }
  get points() { return this.pl[0].pts; }
  hud() { const time = { k: '時間', v: Math.ceil(Math.max(0, this.left)), s: '秒' }, [a, b] = this.pl; this.c.hud.score(this.duo ? [{ k: SIDE[0], v: a.pts }, time, { k: SIDE[1], v: b.pts }] : [{ k: '分數', v: a.pts }, time, { k: '最高連切', v: a.best }]); }
  say(p, t, s, tone) { this.c.hud.toast(this.duo ? `${SIDE[p.i]}${t}` : t, s, tone); }
  bounds() { const c = this.c.stage.camera, h = Math.tan(c.fov * Math.PI / 360) * D; return [h * c.aspect, h]; }
  whole(k) {
    const g = new THREE.Group(), b = mesh(new THREE.SphereGeometry(k.r, 34, 24), shiny(k.skin, k.seeds === 0x1a1a10 ? 0.9 : 0.28)); if (k.long) b.scale.x = k.long; g.add(b);
    if (k.stripe) for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(k.r * 1.0, k.r * 0.045, 5, 30), mat(k.stripe)); s.rotation.y = i * Math.PI / 6; g.add(s); }
    if (k.stem) { g.add(mesh(new THREE.CylinderGeometry(0.03, 0.045, 0.3, 6), mat(0x5b3a1e), [0, k.r + 0.06, 0])); const l = mesh(new THREE.SphereGeometry(0.16, 8, 6), mat(0x4aa63c), [0.16, k.r + 0.12, 0]); l.scale.set(1, 0.3, 0.5); g.add(l); } return g;
  }
  bomb() { const g = new THREE.Group(); g.add(mesh(new THREE.SphereGeometry(0.68, 32, 22), shiny(0x1b1b22, 0.2)), mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.2, 12), mat(0x3a3a46), [0, 0.7, 0])); const f = mesh(new THREE.TorusGeometry(0.2, 0.035, 6, 12, 2.2), mat(0xc9a878), [0.18, 0.82, 0]); g.add(f); for (const r of [0.6, -0.6]) { const x = mesh(new THREE.BoxGeometry(0.62, 0.12, 0.05), flat(0xff3b30), [0, 0, 0.66]); x.rotation.z = r * 1.3; g.add(x); } this.spark = mesh(new THREE.IcosahedronGeometry(0.13, 0), flat(0xffd21f), [0.1, 1.03, 0]); g.add(this.spark); return g; }
  half(k, s) { const g = new THREE.Group(), sh = mesh(new THREE.SphereGeometry(k.r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), shiny(k.skin, 0.3)); g.add(sh); const face = new THREE.Mesh(new THREE.CircleGeometry(k.r, 36), shiny(0xffffff, 0.35, { map: flesh(k), side: THREE.DoubleSide })); face.rotation.x = Math.PI / 2; g.add(face); if (k.long) g.scale.x = k.long; if (s < 0) g.scale.y = -1; const w = new THREE.Group(); w.add(g); return w; }
  toss() {
    const [W, Hh] = this.bounds(), n = Math.ceil(Math.random() * Math.min(this.lv.max, 1 + this.t / 12)) + (this.duo ? 1 : 0);
    for (let i = 0; i < n; i++) { const bomb = Math.random() < this.lv.bomb && this.t > 5, k = pick(F), g = bomb ? this.bomb() : this.whole(k), x = rand(-W * 0.62, W * 0.62), top = rand(0.15, 0.62) * Hh, v = Math.sqrt(2 * 7 * (top + Hh + 1)); g.position.set(x, -Hh - 1 - i * 0.7, rand(-0.5, 0.5)); this.c.stage.scene.add(g); this.items.push({ g, k, bomb, r: bomb ? 0.72 : k.r, v: V(-x * rand(0.05, 0.32), v), w: V(rand(-2, 2), rand(-2, 2), rand(-2, 2)) }); }
  }
  // 手在畫面上的位置 → 遊戲平面（和鏡頭畫面的裁切方式一致）
  point(h, i) {
    const [W, Hh] = this.bounds(); let x = !this.ar && this.duo ? (h.sx + i) / 2 : h.sx, y = h.sy;
    if (this.ar) { const v = this.c.motion.video, va = v.videoWidth / v.videoHeight, sa = innerWidth / innerHeight; if (va > sa) x = 0.5 + (x - 0.5) * va / sa; else y = 0.5 + (y - 0.5) * sa / va; }
    return V((x - 0.5) * 2 * W, (0.5 - y) * 2 * Hh, 0.6);
  }
  update(dt) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, sc = stage.scene, [W, Hh] = this.bounds(); this.left -= dt; if (t > 6 && t - dt <= 6) hud.hint('');
    if (this.left > 1 && t > this.nextAt) { this.toss(); this.nextAt = t + this.lv.gap * rand(0.75, 1.3) * (this.left < 15 ? 0.7 : 1); }
    if (Math.ceil(this.left) !== this.last) { this.last = Math.ceil(this.left); this.hud(); if (this.last <= 5 && this.last > 0) sfx.tick(); }
    for (const p of this.pl) {
      const m = p.m, touch = m.mode === 'touch'; if (p.chainT > 0 && (p.chainT -= dt) <= 0) { if (p.chain >= 3) { const b = p.chain * 10; p.pts += b; this.say(p, `${p.chain} 連切`, `+${b}`, 'good'); this.hud(); } p.chain = 0; }
      for (const k of ['R', 'L']) {
        const h = p.h[k], on = touch ? k === 'R' && m.ptr.down : m[k].vis > 0.3 && m.tracked; h.tip.visible = on; if (!on) { h.tr.clear(); h.prev = null; h.tr.update(stage.camera); continue; }
        const raw = this.point(m[k], p.i), a = h.prev || raw.clone(), q = a.clone().lerp(raw, 1 - Math.exp(-32 * dt)); h.prev = q; h.tip.position.copy(q); h.tr.push(q); h.tr.update(stage.camera); const seg = q.clone().sub(a), len = seg.length(), sp = len / dt; if (sp < 5 || len > W * 1.2) continue;
        for (const it of this.items) { if (it.cut) continue; const o = V(it.g.position.x, it.g.position.y, 0.6).sub(a), u = clamp(o.dot(seg) / (len * len), 0, 1), d = o.addScaledVector(seg, -u).length(); if (d < it.r + 0.12) this.cut(it, seg, p); }
      }
    }
    for (const it of this.items) { it.v.y -= 7 * dt; it.g.position.addScaledVector(it.v, dt); it.g.rotation.x += it.w.x * dt; it.g.rotation.z += it.w.z * dt; if (!it.bomb) it.g.rotation.y += it.w.y * dt; else { it.g.rotation.x = 0; if (Math.random() < dt * 30) this.fx.burst(it.g.localToWorld(V(0.1, 1.05, 0)), 1, [0xffd21f, 0xff7a1a], 2, { life: 0.3, size: 0.5 }); } if (it.g.position.y < -Hh - 2.5 && it.v.y < 0) it.cut = true; if (it.cut) sc.remove(it.g); }
    this.items = this.items.filter(i => !i.cut);
    for (const h of this.halves) { h.v.y -= 11 * dt; h.g.position.addScaledVector(h.v, dt); h.g.rotation.x += h.w * dt; h.g.rotation.z += h.w * 0.4 * dt; if (h.g.position.y < -Hh - 2) { sc.remove(h.g); h.dead = true; } } this.halves = this.halves.filter(h => !h.dead);
    this.fx.update(dt); this.imp.update(dt, stage.camera); stage.camera.position.set(0, 0, D);
    if (this.left <= -1.2 && !this.over) { this.over = true; const [s, o] = this.pl, rows = p => [['切到', `${p.cut} 顆`], ['最高連切', p.best], ['誤觸炸彈', `${p.bomb} 次`]]; this.c.finish(o ? { win: s.pts === o.pts ? -1 : s.pts > o.pts ? 0 : 1, duo: this.pl.map(p => ({ score: p.pts, stats: rows(p) })) } : { win: s.pts >= 400, title: s.pts >= 900 ? '刀法大師' : s.pts >= 400 ? '俐落刀工' : '水果逃走了', score: s.pts, stats: rows(s) }); }
  }
  cut(it, seg, s) {
    const { sfx, hud, stage } = this.c, p = it.g.position.clone(); it.cut = true;
    if (it.bomb) { s.bomb++; s.pts = Math.max(0, s.pts - 50); s.chain = 0; sfx.boom(); stage.shake = 2; hud.flash(); this.say(s, '碰到炸彈', '-50', 'bad'); this.fx.burst(p, 60, [0xff7a1a, 0xffd21f, 0x333333], 11, { life: 0.8, size: 1.6 }); this.hud(); return; }
    s.cut++; s.chain++; s.chainT = 0.55; s.best = Math.max(s.best, s.chain); this.imp.hit(p, it.k.in, 1.1); s.pts += it.k.p; sfx.slice(); this.fx.burst(p, 20, [it.k.in, it.k.in, it.k.rim], 6, { life: 0.8 }); const a = Math.atan2(seg.y, seg.x), n = V(-Math.sin(a), Math.cos(a));
    for (const d of [1, -1]) { const h = this.half(it.k, d); h.position.copy(p).addScaledVector(n, d * 0.1); h.rotation.set(0.5 * d, 0, a, 'ZXY'); stage.scene.add(h); this.halves.push({ g: h, v: it.v.clone().multiplyScalar(0.4).addScaledVector(n, d * 2.8), w: rand(1, 3) * d }); } this.hud();
  }
}
