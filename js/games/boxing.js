import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, crowd, grain, glow, beam, sign, only, Particles, Impact, Avatar } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEVEL = [{ warn: 1.25, dmg: 9, hp: 200, open: 1.7, idle: [0.7, 1.3] }, { warn: 0.95, dmg: 13, hp: 280, open: 1.4, idle: [0.5, 1.1] }, { warn: 0.72, dmg: 17, hp: 360, open: 1.1, idle: [0.35, 0.8] }];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

const dark = s => s.sky('#12060f', '#4a1024', 16, 60, { night: true, sun: null, clouds: 0 });
const fighter = i => new Avatar({ bare: true, shirt: i ? 0xd9a06f : 0xf0b98d, skin: i ? 0xd9a06f : 0xf0b98d, pants: i ? 0x1c55d0 : 0xe0301f, trim: 0xffffff, shorts: true, gloves: i ? 0x1c55d0 : 0xe0301f, hair: i ? 0x20140f : 0x3a2016, shoes: 0xffffff, socks: i ? 0x1c55d0 : 0xe0301f });
// 擂台：cz = 中心；full = 四面都有觀眾與繩圈（對戰時兩個人面對面看）
function arena(sc, cz, full) {
  const G = new THREE.Group(); sc.add(G); G.position.z = cz; const put = (...o) => G.add(...o);
  put(box(9, 1, 9, 0x8f1424, [0, -0.52, 0], false), ground(8.4, 8.4, 0xffffff, [0, 0, 0], grain('#efe2cf', ['#d8c4a8', '#fffaf0', '#c9b090'], [3, 3], { n: 1500 })), ground(90, 90, 0x22080f, [0, -1.05, 0]));
  for (const [r0, r1, c] of [[1.42, 1.62, 0xd01f33], [1.28, 1.34, 0x1c55d0]]) { const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 56), mat(c)); o.rotation.x = -Math.PI / 2; o.position.y = 0.01; put(o); }
  const tx = sign('動動', 1.9, 0.9, { fg: '#d01f33', size: 0.85 }); tx.rotation.x = -Math.PI / 2; tx.position.y = 0.012; put(tx);
  const ends = full ? [-1, 1] : [-1];
  for (const z of ends) { for (const x of [-4, 4]) { const c = x * z > 0 ? 0xd01f33 : 0x1c55d0; put(mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.8, 16), shiny(0xc9d0da, 0.25), [x, 0.85, z * 4]), mesh(new THREE.BoxGeometry(0.34, 1.35, 0.34), shiny(c, 0.35), [x * 0.95, 1, z * 3.8])); } const k = sign('動動運動會', 7, 0.7, { bg: '#d01f33' }); k.position.set(0, -0.5, z * 4.52); if (z > 0) k.rotation.y = Math.PI; put(k); }
  [0xffffff, 0xe0301f, 0x1c55d0].forEach((k, i) => { const y = 0.55 + i * 0.42, rope = (p, side) => { const a = mesh(new THREE.CylinderGeometry(0.035, 0.035, 8, 10), shiny(k, 0.4), p, false); if (side) a.rotation.x = Math.PI / 2; else a.rotation.z = Math.PI / 2; put(a); }; ends.forEach(z => rope([0, y, z * 4], 0)); rope([-4, y, 0], 1); rope([4, y, 0], 1); });
  // 燈架、光柱、大螢幕
  for (const z of ends) {
    put(box(12, 0.14, 0.14, 0x3a3f4c, [0, 6.2, z * 4.6], false), box(12, 0.14, 0.14, 0x3a3f4c, [0, 5.8, z * 4.6], false));
    [-4.5, -1.5, 1.5, 4.5].forEach((x, i) => { const c = [0xff5a6a, 0xfff0c8, 0xfff0c8, 0x5a9aff][i]; put(mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.45, 14), mat(0x222631), [x, 5.6, z * 4.6], false), glow(c, 2.4, [x, 5.35, z * 4.5], 0.95), beam(c, 1.7, 7, [x, 5.4, z * 4.6], [x * 0.25, 0, z * 0.5], 0.2)); });
    const b = box(8.6, 3, 0.2, 0x14101c, [0, 5.6, z * 13], false), s = sign('決勝之夜', 8, 2.5, { fg: '#ffd21f', glow: true }); s.position.set(0, 5.6, z * 12.85); if (z > 0) s.rotation.y = Math.PI; b.material.fog = s.material.fog = false; put(b, s);
  }
  const rows = ends.map(z => ({ from: [-11, cz + z * 7.6], to: [11, cz + z * 7.6], y: -0.4, steps: 6, back: [0, z * 1.1] })); for (const x of [-1, 1]) rows.push({ from: [x * 8, cz - x * 5.5], to: [x * 8, cz + x * 5.5], y: -0.4, steps: 4, back: [x * 1.1, 0] }); return crowd(sc, rows, { base: 0x4a101c });
}
// 第一人稱拳套
function makeGloves(sc, color, layer = 0) {
  return ['L', 'R'].map((h, i) => {
    const g = new THREE.Group(), mt = shiny(color, 0.25), a = mesh(new THREE.SphereGeometry(0.13, 28, 20), mt); a.scale.set(1, 0.95, 1.2); const th = mesh(new THREE.SphereGeometry(0.052, 16, 12), mt, [i ? -0.105 : 0.105, 0.02, -0.03]); th.scale.z = 1.6;
    const cf = mesh(new THREE.CapsuleGeometry(0.084, 0.07, 10, 22), mt, [0, -0.01, 0.13]), st = mesh(new THREE.TorusGeometry(0.088, 0.013, 8, 28), shiny(0xffffff, 0.4), [0, -0.01, 0.15]); cf.rotation.x = Math.PI / 2; g.add(a, th, cf, st); g.scale.setScalar(0.78); if (layer) only(g, layer); sc.add(g); return { g, k: h, lunge: 0, pos: V(i ? 0.3 : -0.3, -0.35, -0.95) };
  });
}
function moveGloves(gl, m, cam, dt) {
  gl.forEach((g, i) => {
    const h = m[g.k], s = i ? 1 : -1; g.lunge = Math.max(0, g.lunge - dt * 4.5); const L = Math.sin(Math.min(1, g.lunge) * Math.PI) ** 0.7, wide = Math.min(1, cam.aspect * Math.tan(cam.fov * Math.PI / 360) * 1.15);
    const x = clamp(h.x * 0.36 + s * 0.12, -0.7, 0.7) * wide, y = clamp(h.y * 0.32 - 0.36, -0.5, 0.18), z = -0.95 - clamp(h.ext - 0.5, 0, 0.6) * 0.25;
    g.pos.lerp(V(x * (1 - L * 0.8), y + L * (0.1 - y), z - L * 0.85), 1 - Math.exp(-28 * dt)); g.g.position.copy(g.pos).applyQuaternion(cam.quaternion).add(cam.position); g.g.quaternion.copy(cam.quaternion); g.g.rotateY(s * 0.12);
  });
}

export default class Boxing {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'split';
    dark(s); s.light({ sky: 0xfff0e0, ground: 0x7a3040, amb: 1.25, sun: 2.9, dir: [2, 10, 5], area: 4, center: [0, 0, -1] }); s.setFov(52);
    this.crowd = arena(sc, -1.4, false);
    this.op = fighter(1); this.op.g.scale.setScalar(1.12); this.op.g.rotation.y = Math.PI; sc.add(this.op.g); this.pp = newPose();
    // 玩家拳套
    this.gl = makeGloves(sc, 0xe2202e);
    this.mark = new THREE.Group(); const mm = flat(0x3dff7c, { transparent: true, depthTest: false, fog: false }); this.mark.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 36), mm)); this.mark.visible = false; sc.add(this.mark); this.mm = mm;
    this.warn = [-1, 1].map(x => { const w = mesh(new THREE.SphereGeometry(0.21, 16, 12), flat(0xff3020, { transparent: true, opacity: 0.55, depthWrite: false }), null, false); w.visible = false; sc.add(w); return w; });
    this.fx = new Particles(sc, 160, 0.045); this.imp = new Impact(sc); this.t = 0; this.left = 90; this.hp = 100; this.ohp = this.lv.hp; this.state = 'guard'; this.t0 = 0; this.dur = 1.6; this.side = 1; this.recoil = 0; this.recS = 1; this.camx = 0; this.camy = 1.55;
    this.stats = { hit: 0, dodge: 0, combo: 0, best: 0, dealt: 0 }; c.sfx.bell(); c.hud.hint('綠圈出現就出拳，紅拳來了往另一邊閃'); this.hud();
  }
  get pair() { return [this.hp, this.ohp / this.lv.hp * 100].map(v => Math.max(0, Math.ceil(v))); }
  hud() { const h = this.c.hud; h.score([{ k: '你', v: Math.max(0, Math.ceil(this.hp)), bar: this.hp / 100 }, { k: '時間', v: Math.ceil(this.left) }, { k: '對手', v: Math.max(0, Math.ceil(this.ohp / this.lv.hp * 100)), bar: this.ohp / this.lv.hp }]); }
  go(st, dur) { this.state = st; this.t0 = this.t; this.dur = dur; }
  land(e) {
    const { sfx, hud, stage } = this.c, s = this.stats, open = this.state === 'open' || this.state === 'tired', gl = this.gl[e.hand === 'R' ? 1 : 0]; gl.lunge = 1;
    if (this.state === 'ko' || this.state === 'end') return;
    const pos = V(e.hand === 'R' ? 0.1 : -0.1, 1.62, -0.78);
    if (open) {
      const d = (4 + e.power * 6) * (1 + Math.min(s.combo, 6) * 0.08); this.ohp -= d; s.dealt += d; s.hit++; s.combo++; s.best = Math.max(s.best, s.combo); this.recoil = 1; this.recS = e.hand === 'R' ? -1 : 1;
      sfx.punch(e.power); this.imp.hit(pos, 0xffe14a, 0.5 + e.power * 0.4); stage.shake = 0.35 + e.power * 0.5; this.fx.burst(pos, 12 + e.power * 14, [0xffffff, 0xffe14a], 3.5, { life: 0.5 }); hud.toast(s.combo > 1 ? `${s.combo} 連擊` : '命中', '', 'good'); this.crowd.cheer(0.4 + e.power * 0.4);
    } else { this.ohp -= 0.8; sfx.block(); this.fx.burst(pos, 5, [0x9db8ff], 2, { life: 0.3 }); this.blocked = this.t; }
    this.hud(); if (this.ohp <= 0) { this.go('ko', 3); sfx.bell(); this.crowd.cheer(1.8); hud.toast('擊倒', '', 'good'); }
  }
  strike() { // 對手出拳命中判定；side=1 代表從螢幕右側打來
    const { motion: m, sfx, hud, stage } = this.c, steer = this.steer, s = this.stats;
    const guard = m.R.y > -0.25 && m.L.y > -0.25 && Math.abs(m.R.x) < 0.62 && Math.abs(m.L.x) < 0.62;
    if (steer * this.side < -0.24 || m.crouch > 0.5) { s.dodge++; sfx.whoosh(); hud.toast('閃過了', '快反擊', 'good'); this.go('tired', this.lv.open + 0.35); }
    else if (guard && m.mode === 'camera') { this.hp -= this.lv.dmg * 0.25; sfx.block(); hud.toast('擋下', '', ''); stage.shake = 0.3; this.go('tired', this.lv.open * 0.6); }
    else { this.hp -= this.lv.dmg; s.combo = 0; sfx.punch(1); stage.shake = 1.4; hud.flash(); hud.toast('被打中', this.side > 0 ? '要往左閃' : '要往右閃', 'bad'); this.go('guard', rand(...this.lv.idle)); }
    this.hud(); if (this.hp <= 0) { this.go('ko', 2.5); this.lost = true; sfx.bell(); hud.toast('你被擊倒了', '', 'bad'); }
  }
  update(dt, events) {
    const { motion: m, stage, hud } = this.c, t = this.t += dt; const k = (t - this.t0) / this.dur;
    this.steer = m.mode === 'touch' ? clamp(m.lean * 1.8, -1, 1) : clamp(m.lean * 2.2 + m.bodyX * 0.6, -1, 1);
    if (t > 8 && t - dt <= 8) hud.hint('');
    if (this.state !== 'ko' && this.state !== 'end') { const b = Math.ceil(this.left); this.left -= dt; if (Math.ceil(this.left) !== b) this.hud(); if (this.left <= 0) { this.go('ko', 2); this.lost = this.hp / 100 < this.ohp / this.lv.hp; this.time = true; this.c.sfx.bell(); hud.toast('時間到', '', ''); } }
    for (const e of events) if (e.type === 'punch') this.land(e);
    if (k >= 1) {
      if (this.state === 'guard') { if (Math.random() < 0.42) this.go('open', this.lv.open); else { this.side = Math.random() < 0.5 ? -1 : 1; this.go('windup', this.lv.warn); this.c.sfx.tick(); } }
      else if (this.state === 'open' || this.state === 'tired') this.go('guard', rand(...this.lv.idle));
      else if (this.state === 'windup') this.go('strike', 0.16);
      else if (this.state === 'strike') this.strike();
      else if (this.state === 'ko') { this.state = 'end'; const s = this.stats, w = !this.lost; this.c.finish({ win: w, title: w ? (this.time ? '判定勝' : '擊倒勝') : '下次再戰', score: Math.round(s.dealt * 4 + s.dodge * 60 + s.best * 25 + (w ? 500 + this.left * 10 : 0)), stats: [['命中', `${s.hit} 拳`], ['閃避', `${s.dodge} 次`], ['最長連擊', s.best], ['剩餘體力', Math.max(0, Math.ceil(this.hp))]] }); return; }
    }
    // 對手姿勢（自己的右手在螢幕左邊）
    const G1 = [0.13, 0.62, -0.26], G2 = [-0.13, 0.62, -0.26], bob = Math.sin(t * 5) * 0.03; let hr = [...G1], hl = [...G2], lean = Math.sin(t * 2.1) * 0.12, pitch = 0.1, crouch = 0.3 + bob, twist = 0;
    const st = this.state, open = st === 'open' || st === 'tired';
    if (open) { hr = [0.4, 0.15 + bob, -0.12]; hl = [-0.4, 0.15 - bob, -0.12]; pitch = st === 'tired' ? 0.45 : 0; }
    if (st === 'windup' || st === 'strike') { const q = st === 'windup' ? -Math.min(1, k * 2.5) : 1, arm = this.side < 0 ? 1 : -1, back = [arm * 0.45, 0.45, 0.3], out = [arm * 0.05, 0.62, -0.75], base = this.side < 0 ? G1 : G2, h = q < 0 ? mix(base, back, -q) : mix(back, out, clamp(k, 0, 1)); if (this.side < 0) hr = h; else hl = h; twist = arm * (q < 0 ? q * -0.7 : -0.5 * k); }
    if (t - (this.blocked || -9) < 0.15) pitch = -0.15;
    this.recoil = Math.max(0, this.recoil - dt * 4); lean += this.recoil * this.recS * 0.5; pitch -= this.recoil * 0.5;
    makePose(this.pp, { hr, hl, lean, pitch, crouch, twist, stance: 0.25, stepL: -0.15, stepR: 0.15 }); this.op.pose(this.pp);
    const og = this.op.g; const down = st === 'ko' && !this.lost && !this.time ? clamp(k * 2.6, 0, 1) : 0; og.rotation.x = down * down * 1.5; og.position.set(Math.sin(t * 1.3) * 0.12 * (1 - down), down * 0.12, -1.2 - down * 0.5 + (st === 'strike' ? k * 0.35 : 0));
    og.updateMatrixWorld(); this.warn.forEach((w, i) => { w.visible = (st === 'windup' || st === 'strike') && (i ? 1 : -1) === this.side; if (w.visible) { this.op.world(this.side < 0 ? 16 : 15, w.position); w.scale.setScalar(1 + Math.sin(t * 22) * 0.18); } });
    this.mark.visible = open; if (open) { this.op.head.getWorldPosition(this.mark.position); this.mark.position.z += 0.2; this.mark.quaternion.copy(stage.camera.quaternion); this.mark.scale.setScalar(1 + (1 - k) * 0.35 + Math.sin(t * 12) * 0.05); this.mm.opacity = clamp((1 - k) * 3, 0, 1); }
    // 鏡頭與拳套
    const ko = this.lost && st === 'ko' && !this.time ? clamp(k * 2, 0, 1) : 0; this.camx = damp(this.camx, this.steer * 0.55, 8, dt); this.camy = damp(this.camy, 1.58 - m.crouch * 0.4 - ko * 1.1, 8, dt); const cam = stage.camera; cam.position.set(this.camx, this.camy, 0.95); cam.lookAt(this.camx * 0.35, 1.42 + ko * 1.5, -1.4); cam.rotateZ(-this.camx * 0.22 + ko * 0.5);
    moveGloves(this.gl, m, cam, dt);
    this.fx.update(dt); this.imp.update(dt, stage.camera); this.crowd.update(dt, t);
  }
}

/** 雙人對打：站在擂台兩側，看到的對手就是另一個人的動作。
 *  出拳要體力，連續亂揮會沒力；側身閃過後短時間內反擊加倍；護臉擋拳也耗體力，體力見底就擋不住 */
export class Versus {
  constructor(c) {
    this.c = c; const [a, b] = c.stages, sc = a.scene; b.scene = sc; dark(a); a.light({ sky: 0xfff0e0, ground: 0x7a3040, amb: 1.3, sun: 2.6, dir: [3, 10, 0], area: 5 }); this.crowd = arena(sc, 0, true); this.dmg = [0.8, 1, 1.25][c.level];
    // 圖層：第 1+i 層只有玩家 i 的鏡頭看得到
    this.pl = [0, 1].map(i => {
      const d = i ? -1 : 1, stage = c.stages[i], m = c.motions[i], av = fighter(i), mine = 1 + i, theirs = 2 - i; m.touchStyle = 'split'; stage.setFov(52); stage.camera.layers.enable(mine);
      av.g.scale.setScalar(1.12); av.g.rotation.y = i ? Math.PI : 0; only(av.g, theirs); sc.add(av.g);
      const warn = mesh(new THREE.SphereGeometry(0.2, 16, 12), flat(0xff3020, { transparent: true, opacity: 0.6, depthWrite: false }), null, false); warn.visible = false; warn.layers.set(theirs); sc.add(warn);
      const p = { i, d, m, stage, av, warn, hud: c.huds[i], gl: makeGloves(sc, i ? 0x1c55d0 : 0xe0301f, mine), imp: new Impact(sc, mine), fx: new Particles(sc, 90, 0.045), hp: 100, st: 1, steer: 0, dodgeT: -9, idle: 0, counter: -9, x: 0, y: 1.58, rec: 0, punch: null, hit: 0, dodge: 0, block: 0, thrown: 0, down: 0 };
      p.fx.m.layers.set(mine); av.arm = J => { const q = p.punch; if (!q) return; const k = clamp((this.t - q.t0) / 0.2, 0, 1), out = this.t > q.at ? clamp(1 - (this.t - q.at) / 0.18, 0, 1) : k, R = q.hand === 'R', to = V(R ? 0.05 : -0.05, 0.62, -0.75), w = J[R ? 16 : 15].clone().lerp(to, out); ik(J[R ? 12 : 11], w, 0.28, 0.26, V(R ? 0.6 : -0.6, -1, 0.3), J[R ? 14 : 13], J[R ? 16 : 15]); };
      return p;
    });
    const on = this.on = c.online; this.mine = p => !on || p.i === on.me; on?.on('act', (d, f) => { const p = this.pl[f]; if (p && this.state === 'fight') this.jab(p, d.h === 'L' ? 'L' : 'R', clamp(+d.w || 0, 0, 1), !!d.k); }); on?.on('res', (d, f) => { const o = this.pl[f]; if (o && ['miss', 'block', 'hit'].includes(d.r)) { o.hp = clamp(+d.hp || 0, 0, 100); this.outcome(this.pl[1 - f], d.r, +d.d || 0, !!d.b, d.h === 'L' ? 'L' : 'R', clamp(+d.w || 0, 0, 1)); } });
    this.t = 0; this.left = 60; this.state = 'fight'; c.sfx.bell(); this.pl.forEach(p => p.hud.hint('出拳進攻，看到紅拳就側身或護臉')); this.hud();
  }
  get pair() { const k = this.on?.me ?? 0, v = p => Math.max(0, Math.ceil(p.hp)); return [v(this.pl[k]), v(this.pl[1 - k])]; }
  hud() { this.pl.forEach((p, i) => { const o = this.pl[1 - i]; p.hud.score([{ k: '你', v: Math.max(0, Math.ceil(p.hp)), bar: p.hp / 100, bar2: p.st }, { k: '時間', v: Math.max(0, Math.ceil(this.left)) }, { k: '對手', v: Math.max(0, Math.ceil(o.hp)), bar: o.hp / 100 }]); p.hud.lead(p.hp > o.hp); }); }
  guard(p) { const m = p.m; return m.mode === 'touch' ? p.idle > 0.4 : m.R.y > -0.25 && m.L.y > -0.25 && Math.abs(m.R.x) < 0.62 && Math.abs(m.L.x) < 0.62; }
  throw(p, e) {
    if (p.punch && this.t < p.punch.at + 0.1) return; const weak = p.st < 0.2; this.jab(p, e.hand, e.power * (weak ? 0.3 : 1), weak); this.on?.send('act', { h: e.hand, w: e.power * (weak ? 0.3 : 1), k: weak }); if (weak) p.hud.toast('沒力了', '休息一下再出拳', 'bad');
  }
  jab(p, hand, power, weak) { p.thrown++; p.punch = { hand, t0: this.t, at: this.t + 0.3, power, weak }; p.st = Math.max(0, p.st - 0.2); p.gl[hand === 'R' ? 1 : 0].lunge = 1; this.c.sfx.whoosh(); }
  // 由被打的那一方判定；連線時另一台只等結果
  land(p) {
    const o = this.pl[1 - p.i], q = p.punch, t = this.t; q.done = true; if (!this.mine(o)) return; let r = 'hit', d = 0, back = false;
    if (t - o.dodgeT < 0.7 || o.m.crouch > 0.5) r = 'miss'; else if (this.guard(o) && o.st > 0.12) { r = 'block'; d = (1 + q.power) * this.dmg; } else { back = t - p.counter < 1.3; d = (3.5 + q.power * 6) * (back ? 1.8 : 1) * (q.weak ? 0.4 : 1) * this.dmg; }
    o.hp = Math.max(0, o.hp - d); this.on?.send('res', { r, d, b: back, hp: o.hp, h: q.hand, w: q.power }); this.outcome(p, r, d, back, q.hand, q.power);
  }
  outcome(p, r, d, back, hand, power) {
    const { sfx } = this.c, o = this.pl[1 - p.i], pos = V(0, 1.62, -0.72 * p.d).setX(o.av.g.position.x), t = this.t; if (this.state !== 'fight') return;
    if (r === 'miss') { o.dodge++; o.counter = t; o.st = Math.min(1, o.st + 0.2); p.hud.toast('被閃過', '', ''); o.hud.toast('閃過了', '快反擊', 'good'); return; }
    if (r === 'block') { o.block++; o.st -= 0.16; sfx.block(); p.fx.burst(pos, 6, [0x9db8ff, 0xffffff], 2, { life: 0.3 }); p.hud.toast('被擋下', '', ''); o.hud.toast('擋下', '', 'good'); o.stage.shake = 0.3; if (o.hp <= 0) this.end(p.i, '擊倒'); return; }
    p.hit++; o.rec = 1; o.recS = hand === 'R' ? 1 : -1; if (back) p.counter = -9;
    sfx.punch(back ? 1 : power); p.imp.hit(pos, back ? 0xff8a3c : 0xffe14a, back ? 1 : 0.6); p.fx.burst(pos, back ? 30 : 14, [0xffffff, 0xffe14a], 3.5, { life: 0.5 }); p.stage.shake = 0.5; o.stage.shake = 1.1; o.hud.flash(); p.hud.toast(back ? '反擊命中' : '命中', `-${Math.round(d)}`, 'good'); this.crowd.cheer(back ? 1.2 : 0.6);
    if (o.hp <= 0) this.end(p.i, '擊倒');
  }
  end(w, why) { this.state = 'ko'; this.win = w; this.at = this.t + 2.8; this.why = why; this.c.sfx.bell(); this.crowd.cheer(1.8); this.pl.forEach(p => p.hud.toast(w < 0 ? '平手' : p.i === w ? (why === '擊倒' ? '擊倒對手' : '判定勝') : why === '擊倒' ? '你被擊倒了' : '判定敗', '', w === p.i ? 'good' : 'bad')); }
  update(dt) {
    const t = this.t += dt, sec = Math.ceil(this.left); if (t > 7 && t - dt <= 7) this.pl.forEach(p => p.hud.hint(''));
    if (this.state === 'fight') { this.left -= dt; if (this.left <= 0) { const [a, b] = this.pl.map(p => Math.ceil(p.hp)); this.end(a === b ? -1 : a > b ? 0 : 1, '時間到'); } }
    else if (this.state === 'ko' && t > this.at) { this.state = 'end'; this.c.finish({ win: this.win, duo: this.pl.map(p => ({ score: Math.max(0, Math.ceil(p.hp)), stats: [['命中', `${p.hit} 拳`], ['出拳', `${p.thrown} 拳`], ['閃避', `${p.dodge} 次`], ['擋下', `${p.block} 次`]] })) }); return; }
    for (const p of this.pl) {
      const m = p.m, was = Math.abs(p.steer) > 0.24; p.steer = m.mode === 'touch' ? (m.ptr.down ? clamp(m.lean * 1.8, -1, 1) : damp(p.steer, 0, 10, dt)) : clamp(m.lean * 2.2 + m.bodyX * 0.6, -1, 1); if (!was && Math.abs(p.steer) > 0.24) p.dodgeT = t; p.idle = m.ptr.down ? 0 : p.idle + dt; p.st = Math.min(1, p.st + dt * 0.26);
      if (this.state === 'fight') { for (const e of m.events) if (e.type === 'punch') this.throw(p, e); if (p.punch && !p.punch.done && t >= p.punch.at + (this.pl[1 - p.i].m.latency || 0)) this.land(p); }
      if (p.punch && t > p.punch.at + 0.35) p.punch = null;
    }
    for (const p of this.pl) {
      const m = p.m, out = this.state !== 'fight' && this.win === 1 - p.i && this.why === '擊倒' ? clamp((t - this.at + 2.8) * 1.4, 0, 1) : 0, cam = p.stage.camera, g = p.av.g; p.rec = Math.max(0, p.rec - dt * 4); p.x = damp(p.x, p.steer * 0.55, 9, dt); p.y = damp(p.y, 1.58 - m.crouch * 0.4 - out * 1.1, 8, dt);
      p.av.pose(m.pose); g.rotation.set(p.rec * 0.3 + out * out * 1.5, p.i ? Math.PI : 0, -p.x * 0.35 + p.rec * (p.recS || 0) * 0.2, 'YXZ'); g.position.set(p.x * p.d, out * 0.12 - m.crouch * 0.12, p.d * (1.08 + p.rec * 0.12 + out * 0.4)); g.updateMatrixWorld();
      p.warn.visible = !!p.punch && !p.punch.done; if (p.warn.visible) { p.av.world(p.punch.hand === 'R' ? 16 : 15, p.warn.position); p.warn.scale.setScalar(1 + Math.sin(t * 22) * 0.18); }
      cam.position.set(p.x * p.d, p.y, p.d * 1.08); cam.lookAt(p.x * p.d * 0.35, 1.42 + out * 1.5, -p.d * 1.3); cam.rotateZ(-p.x * 0.22 + out * 0.5); moveGloves(p.gl, m, cam, dt); p.imp.update(dt, cam); p.fx.update(dt);
    }
    if (Math.ceil(this.left) !== sec || t > (this.hudAt || 0)) { this.hudAt = t + 0.12; this.hud(); } this.crowd.update(dt, t);
  }
}
