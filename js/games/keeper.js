import { THREE, mat, shiny, flat, grain, sign, glow, bush, Impact, box, ground, mesh, rand, clamp, damp, pick, crowd, Particles, Trail, TimingRing, Avatar } from '../stage.js';
import { newPose, makePose } from '../pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), GW = 5.2, GH = 2.35, SPOT = -11;
const LEVEL = [{ T: 1.25, r: 0.52, w: 0.78 }, { T: 0.98, r: 0.44, w: 0.9 }, { T: 0.78, r: 0.38, w: 1 }];

export default class Keeper {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both';
    s.sky('#2f8fe0', '#dff3fb', 70, 210, { sunY: 0.34 }); s.light({ dir: [7, 13, -3], area: 6, center: [0, 0, -2] }); s.setFov(50);
    const tf = [0, 1].map(k => grain(k ? '#49b044' : '#3a9a37', ['#2c7d2b', '#86d070', '#2a8a30'], [26, 1.4], { n: 3600 })); for (let i = 0; i < 14; i++) sc.add(ground(120, 6, 0xffffff, [0, -0.01, 6 - i * 6], tf[i % 2]));
    const ln = (w, d, x, z) => sc.add(ground(w, d, 0xffffff, [x, 0.012, z])); ln(30, 0.12, 0, 0); ln(9.6, 0.1, 0, -4.5); for (const x of [-4.8, 4.8]) ln(0.1, 4.5, x, -2.25); ln(22, 0.1, 0, -15.5); for (const x of [-11, 11]) ln(0.1, 15.5, x, -7.75); const sp = new THREE.Mesh(new THREE.CircleGeometry(0.14, 20), flat(0xffffff)); sp.rotation.x = -Math.PI / 2; sp.position.set(0, 0.014, SPOT); sc.add(sp);
    const post = (h, x, y, z, rz) => { const p = mesh(new THREE.CylinderGeometry(0.065, 0.065, h, 18), shiny(0xffffff, 0.25), [x, y, z]); p.rotation.z = rz; sc.add(p); }; for (const x of [-1, 1]) post(GH, x * GW / 2, GH / 2, 0, 0); post(GW + 0.13, 0, GH, 0, Math.PI / 2);
    // 側網（鏡頭在球門後方，因此只畫兩側）
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.strokeRect(0, 0, 32, 32); const net = (w, h, pos, rot) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w * 6, h * 6); const n = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(0xffffff, { map: t, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false })); n.position.set(...pos); n.rotation.set(...rot); sc.add(n); };
    for (const x of [-1, 1]) net(1.5, GH, [x * GW / 2, GH / 2, 0.75], [0, Math.PI / 2, 0]);
    this.crowd = crowd(sc, [{ from: [-26, -34], to: [26, -34], y: 1.2, steps: 8, back: [0, -1.1] }, { from: [-27, -30], to: [-27, -4], y: 1.2, steps: 5, back: [-1.1, 0] }, { from: [27, -4], to: [27, -30], y: 1.2, steps: 5, back: [1.1, 0] }], { base: 0x2f6fb5 });
    ['動動運動會', '加油', '守住球門', '衝啊', '動動運動會', '全民運動'].forEach((t, i) => { const k = sign(t, 8.8, 1.15, { fg: i % 2 ? '#14162b' : '#fff', bg: ['#1c62d6', '#ffd21f', '#e2342b'][i % 3] }); k.position.set((i - 2.5) * 9, 0.6, -31); sc.add(k); });
    for (const x of [-31, 31]) { sc.add(mesh(new THREE.CylinderGeometry(0.3, 0.5, 26, 8), mat(0xdfe6ea), [x, 13, -44], false), box(9, 5, 0.6, 0x39445c, [x, 26, -44], false), glow(0xfff6d0, 15, [x, 26, -43], 0.4)); for (let i = 0; i < 8; i++) sc.add(mesh(new THREE.CircleGeometry(0.85, 14), flat(0xfffbe6), [x + (i % 4 - 1.5) * 2.1, 25 + Math.floor(i / 4) * 2.1, -43.6], false)); }
    for (let i = 0; i < 20; i++) { const t = bush(rand(3, 5), pick([0x4f9a45, 0x6fae4a, 0x3c8a50])); t.position.set((i - 9.5) * 6, 0, -56 - rand(0, 6)); sc.add(t); }
    for (const x of [-11, 11]) { const f = box(0.04, 1.5, 0.04, 0xffffff, [x, 0.75, 0]); sc.add(f, box(0.5, 0.32, 0.02, 0xff5a36, [x + 0.27, 1.32, 0])); }
    this.me = new Avatar({ shirt: 0xff7a1a, pants: 0x1b1b1b, trim: 0x1b1b1b, gloves: 0xe9ff3b, number: { text: '1', color: '#1b1b1b' } }); this.me.g.position.set(0, 0, -0.25); sc.add(this.me.g);
    this.k = new Avatar({ shirt: 0x1c62d6, pants: 0xffffff, hair: 0x3b2415, shorts: true, socks: 0x1c62d6, shoes: 0xffd21f }); this.k.g.rotation.y = Math.PI; sc.add(this.k.g); this.kp = newPose();
    this.ball = mesh(new THREE.SphereGeometry(0.15, 28, 20), shiny(0xffffff, 0.35)); for (const d of [[1, 1, 1], [-1, 1, -1], [1, -1, -1], [-1, -1, 1], [0, 1.6, 0], [0, -1.6, 0], [1.6, 0, 0], [-1.6, 0, 0], [0, 0, 1.6], [0, 0, -1.6]]) { const v = V(...d).normalize(), p = new THREE.Mesh(new THREE.CircleGeometry(0.052, 5), flat(0x111111)); p.position.copy(v).multiplyScalar(0.1515); p.quaternion.setFromUnitVectors(V(0, 0, 1), v); this.ball.add(p); } sc.add(this.ball);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.17, 16), flat(0x000000, { transparent: true, opacity: 0.3 })); this.shadow.rotation.x = -Math.PI / 2; sc.add(this.shadow);
    this.trail = new Trail(sc, 0xffffff, 0.1, 14, 0.5); this.fx = new Particles(sc, 100, 0.06); this.ring = new TimingRing(sc, 0.3); this.v = V(0, 0, 0); this.imp = new Impact(sc);
    this.t = 0; this.n = 0; this.total = 12; this.stats = { save: 0, streak: 0, best: 0, pts: 0 }; this.x = 0; this.cx = 0; this.ready(1.2); this.hud(); c.hud.hint('用雙手擋球，可以左右移動');
  }
  get points() { return this.stats.pts; }
  hud() { const s = this.stats; this.c.hud.score([{ k: '撲救', v: s.save }, { k: '失球', v: this.n - s.save - (this.state === 'fly' || this.state === 'run' ? 1 : 0) }, { k: '剩餘', v: this.total - this.n, s: '球' }]); }
  ready(d) { this.state = 'wait'; this.at = this.t + d; this.ball.position.set(0, 0.15, SPOT); this.trail.clear(); this.v.set(0, 0, 0); this.k.g.position.set(-0.9, 0, SPOT - 2.6); }
  update(dt, ev) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, b = this.ball.position, cam = stage.camera;
    if (this.state === 'wait' && t > this.at) { this.state = 'run'; this.r0 = t; this.n++; this.hud(); if (this.n === 3) hud.hint(''); }
    const r = this.state === 'run' ? clamp((t - this.r0) / 0.8, 0, 1) : this.state === 'wait' ? 0 : 1, kg = this.k.g.position; if (this.state !== 'wait') { kg.x = -0.9 + r * 0.6; kg.z = SPOT - 2.6 + r * 2.35; }
    const ph = t * 14, run = this.state === 'run' ? 1 : 0, kick = this.state === 'fly' ? clamp(1 - (t - this.p0) / 0.5, 0, 1) : 0;
    makePose(this.kp, { hr: [0.35, 0.1, run * Math.sin(ph) * -0.3], hl: [-0.35, 0.15 + kick * 0.3, run * Math.sin(ph) * 0.3], stepL: run * Math.sin(ph) * 0.4, stepR: run * -Math.sin(ph) * 0.4 - kick * 0.75, stance: 0.14, crouch: 0.1, pitch: 0.15 }); this.k.pose(this.kp);
    if (this.state === 'run' && r >= 1) {
      const w = this.lv.w, R = (a, b) => a + this.c.rng() * (b - a); this.to = V(R(-1, 1) * (GW / 2 - 0.35) * w, R(0.3, 0.35 + (GH - 0.65) * w), -0.35); this.from = b.clone(); this.T = this.lv.T * R(0.88, 1.1) * (1 - this.n * 0.008); this.bend = [0, 0, 0.8, -0.8][Math.floor(R(0, 4))] * (this.c.level ? 1 : 0); this.p0 = t; this.state = 'fly'; this.minD = 9; sfx.kick(); this.fx.burst(b, 8, [0x6cc65f], 2);
    }
    // 守門員：左右跨步 + 往外伸手時撲出去
    const touch = m.mode === 'touch', want = clamp(m.bodyX * (touch ? 0.9 : 1.35) + m.lean * (touch ? 0 : 1.4), -1.7, 1.7), out = side => clamp((Math.abs(side.x) - 0.75) * 0.9, 0, 0.55) * Math.sign(side.x), dive = touch ? 0 : out(m.R) + out(m.L);
    this.x = damp(this.x, clamp(want + dive, -2.05, 2.05), 12, dt); this.me.pose(m.pose); const mg = this.me.g; mg.position.x = this.x; mg.scale.setScalar(1.12); mg.rotation.z = -clamp(dive, -0.5, 0.5) * 0.7; mg.updateMatrixWorld();
    if (this.state === 'fly') {
      const k = (t - this.p0) / this.T, kk = Math.min(k, 1.35); b.lerpVectors(this.from, this.to, kk); b.x += Math.sin(Math.min(kk, 1) * Math.PI) * this.bend; b.y = Math.max(0.15, b.y + Math.sin(Math.min(kk, 1) * Math.PI) * 0.4); this.ball.rotation.x += dt * 14; this.trail.push(b);
      this.ring.show(this.to, (1 - k) * this.T, this.T, cam);
      // 到達前後都算，並補償鏡頭延遲
      if (k > 1 - 0.1 / this.T) {
        let d = 9, at = null; for (const i of [15, 16]) { const w = this.me.world(i), q = Math.hypot(w.x - this.to.x, w.y - this.to.y); if (q < d) { d = q; at = w; } } const torso = this.me.world(11).add(this.me.world(24)).multiplyScalar(0.5), dt2 = Math.hypot(torso.x - this.to.x, (torso.y - this.to.y) * 0.6); this.minD = Math.min(this.minD, d);
        const tl = m.latency / this.T;
        if (d < this.lv.r || dt2 < 0.34) {
          const s = this.stats; s.save++; s.streak++; s.best = Math.max(s.best, s.streak); const pt = 100 + (s.streak - 1) * 25 + (d < 0.2 ? 50 : 0); s.pts += pt; sfx.mitt(); this.imp.hit(b, 0xe9ff3b, 1.2); this.crowd.cheer(1); stage.shake = 0.6; b.set(clamp(b.x, -2.4, 2.4), Math.min(b.y, 2.2), -0.5); this.v.set((this.to.x - this.x) * 3 + rand(-1, 1), rand(1.5, 4), -rand(5, 8)); this.fx.burst(b, 24, [0xe9ff3b, 0xffffff], 4); hud.toast(s.streak > 1 ? `連續撲救 ${s.streak} 球` : '撲救成功', `+${pt}`, 'good'); this.state = 'after'; this.at = t + 1.5; this.ring.hide(); this.hud();
        } else if (k > 1 + tl + 0.06 / this.T) { this.stats.streak = 0; sfx.aww(); hud.toast('失球', this.minD < this.lv.r + 0.3 ? '就差一點' : this.to.x > this.x ? '球在右邊' : '球在左邊', 'bad'); this.v.set(0, 0, 3); this.state = 'after'; this.at = t + 1.5; this.ring.hide(); this.hud(); }
      }
    } else if (this.state === 'after') {
      this.v.y -= 9.8 * dt; b.addScaledVector(this.v, dt); if (b.y < 0.15) { b.y = 0.15; this.v.y *= -0.5; this.v.x *= 0.8; this.v.z *= 0.8; } if (b.z > 1.3) { b.z = 1.3; this.v.z = 0; }
      if (t > this.at) { if (this.n >= this.total) { this.state = 'end'; const s = this.stats; this.c.finish({ win: s.save >= 7, title: s.save === this.total ? '一球不漏' : s.save >= 7 ? '守護神' : '再練練手感', score: s.pts, stats: [['撲救', `${s.save}/${this.total}`], ['失球', this.total - s.save], ['最長連續', `${s.best} 球`], ['撲救率', `${Math.round(s.save / this.total * 100)}%`]] }); return; } this.ready(0.5); }
    }
    this.shadow.position.set(b.x, 0.02, b.z); this.cx = damp(this.cx, this.x * 0.3, 4, dt); cam.position.set(this.cx, 3, 4.9); cam.lookAt(this.cx * 0.6, 0.75, -3); this.fx.update(dt); this.imp.update(dt, cam); this.trail.update(cam); this.crowd.update(dt, t);
  }
}
