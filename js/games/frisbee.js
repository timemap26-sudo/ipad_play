import { THREE, mat, shiny, flat, mesh, rand, clamp, damp, glow, Particles, Impact, Trail, Avatar } from '../stage.js';
import { meadow, flowers } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TOTAL = 8, DOG = -44, LEVEL = [{ r: 1.55, sp: 10.5, off: 2.6 }, { r: 1.25, sp: 12.5, off: 3.4 }, { r: 1, sp: 14.5, off: 4.2 }];

function dog() {
  const g = new THREE.Group(), fur = shiny(0xe0953f, 0.8), wht = shiny(0xfff4e2, 0.8), dark = shiny(0x2a1a12, 0.3), S = (r, m, p, s = [1, 1, 1]) => { const o = mesh(new THREE.SphereGeometry(r, 22, 16), m, p); o.scale.set(...s); return o; };
  const body = mesh(new THREE.CapsuleGeometry(0.2, 0.46, 6, 18), fur, [0, 0.55, 0]); body.rotation.x = Math.PI / 2; g.add(body, S(0.17, wht, [0, 0.49, 0.26], [0.95, 1, 0.8]));
  const h = g.head = new THREE.Group(); h.position.set(0, 0.86, 0.42); h.add(S(0.2, fur, [0, 0, 0]), S(0.115, wht, [0, -0.045, 0.16], [1, 0.8, 1.15]), S(0.04, dark, [0, 0.005, 0.285]), S(0.05, shiny(0xff7d8a, 0.4), [0, -0.12, 0.2], [0.8, 0.35, 1.2])); for (const x of [-1, 1]) { h.add(S(0.028, dark, [x * 0.085, 0.055, 0.165]), S(0.009, flat(0xffffff), [x * 0.085 + 0.01, 0.066, 0.19])); const e = S(0.095, shiny(0xb56f28, 0.8), [x * 0.185, 0.02, -0.01], [0.45, 1.35, 0.8]); e.rotation.z = x * 0.35; h.add(e); } g.add(h);
  const col = mesh(new THREE.TorusGeometry(0.15, 0.028, 10, 26), shiny(0xe8301f, 0.3), [0, 0.73, 0.33]); col.rotation.x = 1.1; g.add(col); g.tail = new THREE.Group(); g.tail.position.set(0, 0.66, -0.36); const tl = mesh(new THREE.CapsuleGeometry(0.045, 0.24, 4, 10), fur, [0, 0.15, -0.06]); tl.rotation.x = -0.4; g.tail.add(tl); g.add(g.tail);
  g.legs = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([x, z]) => { const l = new THREE.Group(); l.position.set(x * 0.12, 0.45, z * 0.25); l.add(mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 10), fur, [0, -0.2, 0]), S(0.062, wht, [0, -0.4, 0.02], [1, 0.7, 1.25])); g.add(l); return l; }); g.scale.setScalar(1.5); return g;
}
const saucer = color => { const g = new THREE.Group(), pts = [[0, 0.03], [0.1, 0.03], [0.17, 0.02], [0.2, 0], [0.205, -0.02], [0.19, -0.02], [0.17, 0]].map(p => new THREE.Vector2(...p)); g.add(mesh(new THREE.LatheGeometry(pts, 40), shiny(color, 0.25, { side: THREE.DoubleSide }))); for (const r of [0.07, 0.13]) { const o = mesh(new THREE.TorusGeometry(r, 0.006, 6, 36), shiny(0xffffff, 0.3), [0, 0.031, 0], false); o.rotation.x = Math.PI / 2; g.add(o); } return g; };

export default class Frisbee {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'one';
    s.sky('#2a9be8', '#dff5f2', 70, 210, { sunY: 0.36 }); s.light({ dir: [6, 12, 6], area: 9 }); s.setFov(48); meadow(sc, { clear: 11, near: 2, far: -90, trees: 46, grass: '#63bf52' }); flowers(sc, 420, 13, 0, -60);
    // 野餐墊與汽球
    for (const [x, z, k] of [[-6.5, -7, 0xff5a36], [6.8, -18, 0x2f8bff], [-7, -30, 0xffd21f]]) { const o = mesh(new THREE.BoxGeometry(2, 0.03, 1.5), mat(k), [x, 0, z], false); o.rotation.y = x; o.receiveShadow = true; sc.add(o, mesh(new THREE.BoxGeometry(0.5, 0.32, 0.36), mat(0xb5793f), [x + 0.3, 0.17, z])); for (let i = 0; i < 3; i++) { const p = [x - 0.6 + i * 0.35, 2.3 + (i % 2) * 0.4, z]; sc.add(mesh(new THREE.SphereGeometry(0.22, 18, 14), shiny([0xff6fa8, 0xffd21f, 0x7ad7ff][i], 0.15), p), mesh(new THREE.CylinderGeometry(0.006, 0.006, p[1], 4), mat(0xffffff), [p[0], p[1] / 2, z], false)); } }
    this.me = new Avatar({ shirt: c.i ? 0x1c6fe0 : 0xe8431f, pants: 0x2f3a5c, shorts: true, long: !!c.i, trim: 0xffffff, cap: c.i ? null : 0xffd21f }); this.me.g.position.set(-m.side * 0.3, 0, 0); sc.add(this.me.g);
    this.disc = saucer(c.i ? 0xffd21f : 0xff3d6e); sc.add(this.disc); this.dog = dog(); sc.add(this.dog); this.rings = [0, 1, 2].map(() => { const g = new THREE.Group(), o = mesh(new THREE.TorusGeometry(1, 0.07, 14, 60), shiny(0xffd21f, 0.2, { emissive: 0x6a4a00 })), f = new THREE.Mesh(new THREE.CircleGeometry(1, 48), flat(0xfff3b0, { transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })); g.add(o, f); g.o = o; sc.add(g); return g; });
    this.mark = glow(0xffffff, 1.2, [0, 0, 0], 0.5); sc.add(this.mark); this.sh = new THREE.Mesh(new THREE.CircleGeometry(0.24, 20), flat(0, { transparent: true, opacity: 0.3 })); this.sh.rotation.x = -Math.PI / 2; sc.add(this.sh);
    this.trail = new Trail(sc, 0xffffff, 0.12, 26, 0.55); this.fx = new Particles(sc, 160, 0.07); this.imp = new Impact(sc); this.t = 0; this.n = 0; this.pts = 0; this.stats = { ring: 0, dog: 0, all: 0 }; this.cp = V(0, 2.4, 5); this.p = V(0, 1, 0); this.setup(); c.hud.hint('往外一甩丟出去，再左右傾斜控制方向');
  }
  get points() { return this.pts; }
  hud() { this.c.hud.score([{ k: '剩餘', v: TOTAL - this.n, s: '次' }, { k: '穿圈', v: this.stats.ring }, { k: '分數', v: this.pts }]); }
  setup() { const R = (a, b) => a + this.c.rng() * (b - a); let x = 0; this.rings.forEach((g, i) => { x = clamp(x + (this.c.rng() < 0.5 ? -1 : 1) * R(this.lv.off * 0.5, this.lv.off), -5.2, 5.2); g.position.set(x, R(1.7, 2.5), -13 - i * 10); g.scale.setScalar(this.lv.r); g.o.material.color.set(0xffd21f); g.ok = false; g.passed = false; g.visible = true; }); this.dx = clamp(x + R(-3, 3), -4.5, 4.5); this.dog.position.set(this.dx, 0, DOG); this.state = 'ready'; this.r0 = this.t; this.got = 0; this.trail.clear(); this.hud(); }
  update(dt, events) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, p = this.p, cam = stage.camera, d = this.dog, touch = m.mode === 'touch'; this.me.pose(m.pose); this.me.g.updateMatrixWorld();
    const steer = touch ? clamp((m.ptr.x - 0.5) * 2.4, -1, 1) : clamp(m.lean * 2.4 + m.bodyX * 0.5, -1, 1);
    if (this.state === 'ready') {
      this.me.world(m.hand === 'R' ? 16 : 15, p); this.disc.position.copy(p); this.disc.rotation.set(0, 0, 0); if (t - this.r0 > 0.5) for (const e of events) if (e.type === 'swing' && e.hand === m.hand && (touch || e.vx * m.side > 0.2 * e.speed) && this.state === 'ready') { this.n++; this.state = 'fly'; this.v = V(0, 0, -(this.lv.sp + e.power * 2.5)); this.t0 = t; p.y = 1.5; sfx.whoosh(); hud.hint(''); hud.toast('出手', `${Math.round(-this.v.z * 3.6)} km/h`, ''); this.hud(); }
    } else if (this.state === 'fly') {
      const oz = p.z; this.v.x = damp(this.v.x, steer * 7.5, 3.2, dt); p.x = clamp(p.x + this.v.x * dt, -8, 8); p.z += this.v.z * dt; const nx = this.rings.find(g => !g.passed), hy = nx ? nx.position.y : 1.3; p.y = damp(p.y, hy, 1.7, dt); this.disc.position.copy(p); this.disc.rotation.set(0.08, t * 18, -this.v.x * 0.07, 'ZXY'); this.trail.push(p);
      for (const g of this.rings) if (!g.passed && p.z <= g.position.z && oz > g.position.z) { g.passed = true; if (Math.hypot(p.x - g.position.x, p.y - g.position.y) < this.lv.r) { g.ok = true; this.got++; this.stats.ring++; const pt = 100 * this.got; this.pts += pt; g.o.material.color.set(0x3dff7c); this.imp.hit(g.position, 0x9dffbd, 2.2); this.fx.burst(g.position, 24, [0xffd21f, 0xffffff, 0x3dff7c], 5); sfx.gate(); hud.toast(this.got > 1 ? `連穿 ${this.got} 圈` : '穿過了', `+${pt}`, 'good'); this.hud(); } else sfx.bad(); }
      // 狗狗追過去跳起來接
      const near = clamp((p.z - DOG) / 16, 0, 1), sp = (1 - near) * 6.5; d.position.x += clamp(p.x - d.position.x, -sp * dt, sp * dt); d.position.y = near < 0.16 ? Math.sin(clamp(1 - near / 0.16, 0, 1) * 1.6) * 0.45 : 0;
      if (p.z < DOG + 0.8) { const ok = Math.abs(p.x - d.position.x) < 1.35; this.state = 'after'; this.at = t + 1.9; this.ok = ok; if (ok) { this.stats.dog++; this.pts += 150; if (this.got === 3) { this.stats.all++; this.pts += 200; } sfx.bark(); this.imp.hit(p, 0xffffff, 1.5); this.fx.burst(p, 26, [0xff6fa8, 0xffffff, 0xffd21f], 4); hud.toast(this.got === 3 ? '完美一擲' : '接到了', this.got === 3 ? '+350' : '+150', 'good'); if (this.got === 3) sfx.fanfare(); } else { sfx.aww(); hud.toast('沒接到', '再靠近狗狗一點', 'bad'); } this.hud(); }
    } else if (this.state === 'after') {
      d.position.y = this.ok ? Math.abs(Math.sin(t * 8)) * 0.25 : damp(d.position.y, 0, 8, dt); if (this.ok) { this.disc.position.set(0, 0.8, 0.95).applyMatrix4(d.matrixWorld); this.disc.rotation.set(0, 0, 0); } else { p.y = Math.max(0.05, p.y - dt * 2.5); p.z += this.v.z * dt * 0.35; this.disc.position.copy(p); }
      if (t > this.at) { if (this.n >= TOTAL) { this.state = 'end'; const s = this.stats; this.c.finish({ win: this.pts >= 1800, title: s.all >= 4 ? '飛盤大師' : this.pts >= 1800 ? '狗狗好開心' : '狗狗還想玩', score: this.pts, stats: [['穿圈', `${s.ring}/${TOTAL * 3}`], ['接到', `${s.dog} 次`], ['完美一擲', `${s.all} 次`]] }); return; } this.setup(); }
    }
    const run = this.state === 'fly' ? 1 : this.state === 'after' && this.ok ? 0.5 : 0.1; d.legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 15 + (i % 3 ? 0 : 3.1)) * 0.75 * run; }); d.tail.rotation.z = Math.sin(t * 16) * 0.6; d.head.rotation.z = Math.sin(t * 2) * 0.12; d.rotation.y = this.state === 'fly' ? clamp((p.x - d.position.x) * 0.4, -0.7, 0.7) : 0;
    this.rings.forEach((g, i) => { g.rotation.z = t * 0.4; g.children[1].material.opacity = g.passed ? 0.04 : 0.16 + Math.sin(t * 4 - i) * 0.05; }); this.mark.position.set(d.position.x, 0.2, DOG); this.sh.position.set(this.disc.position.x, 0.02, this.disc.position.z);
    const go = this.state !== 'ready', cp = go ? V(p.x * 0.8, p.y + 1.5, Math.max(DOG + 6.5, p.z + 5)) : V(0, 2.5, 5.2); this.cp.lerp(cp, 1 - Math.exp(-7 * dt)); cam.position.copy(this.cp); cam.lookAt(go ? p.x * 0.8 : 0, 1.35, this.cp.z - 12); cam.rotateZ(go ? -(this.v?.x || 0) * 0.012 : 0); stage.sun.position.set(6, 12, p.z + 6); stage.sun.target.position.set(0, 0, p.z); if (this.state === 'after') { stage.sun.position.z = DOG + 6; stage.sun.target.position.z = DOG; }
    this.trail.update(cam); this.fx.update(dt); this.imp.update(dt, cam);
  }
}
