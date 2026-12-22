import { THREE, mat, flat, box, ground, mesh, rand, clamp, damp, crowd, Particles, Avatar } from '../stage.js';
import { newPose, makePose } from '../pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LEVEL = [{ warn: 1.25, dmg: 9, hp: 200, open: 1.7, idle: [0.7, 1.3] }, { warn: 0.95, dmg: 13, hp: 280, open: 1.4, idle: [0.5, 1.1] }, { warn: 0.72, dmg: 17, hp: 360, open: 1.1, idle: [0.35, 0.8] }];
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

export default class Boxing {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'split';
    s.sky('#2a0a12', '#6d1523', 14, 42); s.light({ sky: 0xfff0e0, ground: 0x6b2a2a, amb: 1.5, sun: 2.6, dir: [2, 10, 5], area: 4, center: [0, 0, -1] }); s.setFov(52);
    sc.add(box(9, 1, 9, 0x8f1424, [0, -0.52, -1.4], false)); const fl = ground(8.4, 8.4, 0xf3e6d3, [0, 0, -1.4]); sc.add(fl);
    const logo = new THREE.Mesh(new THREE.RingGeometry(1.35, 1.6, 48), mat(0xd01f33)); logo.rotation.x = -Math.PI / 2; logo.position.set(0, 0.01, -1.4); sc.add(logo); sc.add(ground(60, 60, 0x2a0a12, [0, -1.05, -5]));
    const col = [0xffffff, 0xd01f33, 0x2456c7];
    for (const x of [-4, 4]) sc.add(box(0.24, 1.75, 0.24, x < 0 ? 0xd01f33 : 0x2456c7, [x, 0.85, -5.4]));
    col.forEach((k, i) => { const y = 0.55 + i * 0.42; const a = mesh(new THREE.CylinderGeometry(0.035, 0.035, 8, 8), mat(k), [0, y, -5.4], false); a.rotation.z = Math.PI / 2; sc.add(a); for (const x of [-4, 4]) { const b = mesh(new THREE.CylinderGeometry(0.035, 0.035, 8, 8), mat(k), [x, y, -1.4], false); b.rotation.x = Math.PI / 2; sc.add(b); } });
    this.crowd = crowd(sc, [{ from: [-11, -9], to: [11, -9], y: -0.4, steps: 6, back: [0, -1.1] }, { from: [-8, -7], to: [-8, 2], y: -0.4, steps: 4, back: [-1.1, 0] }, { from: [8, 2], to: [8, -7], y: -0.4, steps: 4, back: [1.1, 0] }], { base: 0x4a101c });
    for (const x of [-3, 0, 3]) { const l = mesh(new THREE.BoxGeometry(1.7, 0.12, 0.7), flat(0xfff6d8, { fog: false }), [x, 5.2, -6], false); sc.add(l); }
    this.op = new Avatar({ shirt: 0xd9a06f, skin: 0xd9a06f, pants: 0x2456c7, gloves: 0x2456c7, hair: 0x20140f, shoes: 0xffffff }); this.op.g.scale.setScalar(1.12); this.op.g.rotation.y = Math.PI; sc.add(this.op.g); this.pp = newPose();
    // 玩家拳套
    this.gl = ['L', 'R'].map((h, i) => { const g = new THREE.Group(), mt = mat(0xe2202e); const a = mesh(new THREE.SphereGeometry(0.13, 20, 16), mt); a.scale.set(1, 0.95, 1.2); const th = mesh(new THREE.SphereGeometry(0.052, 12, 10), mt, [i ? -0.105 : 0.105, 0.02, -0.03]); th.scale.z = 1.6; const cf = mesh(new THREE.CylinderGeometry(0.092, 0.1, 0.13, 18), mat(0xffffff), [0, 0, 0.17]); cf.rotation.x = Math.PI / 2; g.add(a, th, cf); g.scale.setScalar(0.78); sc.add(g); return { g, k: h, lunge: 0, pos: V(i ? 0.3 : -0.3, 1.2, 0.6) }; });
    this.mark = new THREE.Group(); const mm = flat(0x3dff7c, { transparent: true, depthTest: false, fog: false }); this.mark.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.235, 36), mm)); this.mark.visible = false; sc.add(this.mark); this.mm = mm;
    this.warn = [-1, 1].map(x => { const w = mesh(new THREE.SphereGeometry(0.21, 16, 12), flat(0xff3020, { transparent: true, opacity: 0.55, depthWrite: false }), null, false); w.visible = false; sc.add(w); return w; });
    this.fx = new Particles(sc, 120, 0.045); this.t = 0; this.left = 90; this.hp = 100; this.ohp = this.lv.hp; this.state = 'guard'; this.t0 = 0; this.dur = 1.6; this.side = 1; this.recoil = 0; this.recS = 1; this.camx = 0; this.camy = 1.55;
    this.stats = { hit: 0, dodge: 0, combo: 0, best: 0, dealt: 0 }; c.sfx.bell(); c.hud.hint('綠圈出現就出拳，紅拳來了往另一邊閃'); this.hud();
  }
  hud() { const h = this.c.hud; h.score([{ k: '你', v: Math.max(0, Math.ceil(this.hp)), bar: this.hp / 100 }, { k: '時間', v: Math.ceil(this.left) }, { k: '對手', v: Math.max(0, Math.ceil(this.ohp / this.lv.hp * 100)), bar: this.ohp / this.lv.hp }]); }
  go(st, dur) { this.state = st; this.t0 = this.t; this.dur = dur; }
  land(e) {
    const { sfx, hud, stage } = this.c, s = this.stats, open = this.state === 'open' || this.state === 'tired', gl = this.gl[e.hand === 'R' ? 1 : 0]; gl.lunge = 1;
    if (this.state === 'ko' || this.state === 'end') return;
    const pos = V(e.hand === 'R' ? 0.1 : -0.1, 1.62, -0.78);
    if (open) {
      const d = (4 + e.power * 6) * (1 + Math.min(s.combo, 6) * 0.08); this.ohp -= d; s.dealt += d; s.hit++; s.combo++; s.best = Math.max(s.best, s.combo); this.recoil = 1; this.recS = e.hand === 'R' ? -1 : 1;
      sfx.punch(e.power); stage.shake = 0.35 + e.power * 0.5; this.fx.burst(pos, 12 + e.power * 14, [0xffffff, 0xffe14a], 3.5, { life: 0.5 }); hud.toast(s.combo > 1 ? `${s.combo} 連擊` : '命中', '', 'good'); this.crowd.cheer(0.4 + e.power * 0.4);
    } else { this.ohp -= 0.8; sfx.block(); this.fx.burst(pos, 5, [0x9db8ff], 2, { life: 0.3 }); this.blocked = this.t; }
    this.hud(); if (this.ohp <= 0) { this.go('ko', 3); sfx.bell(); sfx.cheer(1.3); this.crowd.cheer(1.8); hud.toast('擊倒', '', 'good'); }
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
    this.gl.forEach((g, i) => { const h = m[g.k], s = i ? 1 : -1; g.lunge = Math.max(0, g.lunge - dt * 4.5); const L = Math.sin(Math.min(1, g.lunge) * Math.PI) ** 0.7; const x = clamp(h.x * 0.36 + s * 0.12, -0.7, 0.7), y = clamp(h.y * 0.32 - 0.36, -0.5, 0.18), z = -0.95 - clamp(h.ext - 0.5, 0, 0.6) * 0.25; const w = V(x * (1 - L * 0.8), y + L * (0.1 - y), z - L * 0.85); g.pos.lerp(w, 1 - Math.exp(-28 * dt)); g.g.position.copy(g.pos).applyQuaternion(cam.quaternion).add(cam.position); g.g.quaternion.copy(cam.quaternion); g.g.rotateY(s * -0.12 * -1); });
    this.fx.update(dt); this.crowd.update(dt, t);
  }
}
