import { THREE, mat, shiny, flat, box, mesh, rand, clamp, damp, grain, Particles, Impact, Trail, Avatar, bush } from '../stage.js';
import { newPose, ik } from '../pose.js';
import { meadow, flowers } from '../props.js';
import { windText } from '../aim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), G = 9.8, EL = 0.84, HOLES = 6, CUP = 0.42;
const LEVEL = [{ k: 0.4, wind: 2 }, { k: 0.65, wind: 3.5 }, { k: 0.95, wind: 5 }];
const disc = (r, m, y, sx = 1, sz = 1) => { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 48), m); o.rotation.x = -Math.PI / 2; o.position.y = y; o.scale.set(sx, sz, 1); o.receiveShadow = true; return o; };

export default class Golf {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; this.side = m.side;
    s.sky('#2f8fe0', '#d8f1f7', 130, 420, { sunY: 0.34 }); s.light({ dir: [8, 13, 5], area: 9 }); s.setFov(44); meadow(sc, { clear: 27, near: -20, far: -230, trees: 74, grass: '#57b350' }); flowers(sc, 260, 26, -8, -70);
    const fw = grain('#7ccc62', ['#4fa844', '#a5e284'], [4, 26], { stripes: '#6fc058' }), f = new THREE.Mesh(new THREE.PlaneGeometry(24, 220), mat(0xffffff, { map: fw })); f.rotation.x = -Math.PI / 2; f.position.set(0, -0.03, -100); f.receiveShadow = true; sc.add(f);
    const tee = box(4.4, 0.1, 3.6, 0x6fc65a, [0, -0.045, 0], false); tee.receiveShadow = true; sc.add(tee); for (const x of [-1.7, 1.7]) sc.add(mesh(new THREE.SphereGeometry(0.09, 16, 12), shiny(0xe8431f, 0.3), [x, 0.09, -1.2]));
    this.me = new Avatar({ shirt: c.i ? 0x1c6fe0 : 0xe8431f, pants: 0xf2efe6, cap: 0xffffff, shoes: 0xffffff, trim: 0xffffff, long: !!c.i }); this.me.g.position.set(-this.side * 0.72, 0, 0.12); this.me.g.rotation.y = -this.side * 0.5; sc.add(this.me.g); this.me.arm = J => { const p = this.grip; if (!p) return; ik(J[11], p, 0.28, 0.26, V(-0.4, -1, 0.3), J[13], J[15]); ik(J[12], p, 0.28, 0.26, V(0.4, -1, 0.3), J[14], J[16]); };
    const k = this.club = new THREE.Group(), st = shiny(0xd9dde6, 0.2, { metalness: 0.7 }); k.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.86, 10), st, [0, 0.43, 0]), mesh(new THREE.CylinderGeometry(0.017, 0.013, 0.26, 10), shiny(0x1c1f2a, 0.7), [0, 0.02, 0])); const hd = mesh(new THREE.BoxGeometry(0.12, 0.05, 0.05), st, [0.03, 0.87, 0]); hd.rotation.z = 0.25; k.add(hd); sc.add(k); this.dir = V(0, -1, 0); this.swingT = -9;
    this.bm = mesh(new THREE.SphereGeometry(0.05, 20, 14), shiny(0xffffff, 0.35, { emissive: 0x444444 })); sc.add(this.bm); this.v = V(0, 0, 0); this.trail = new Trail(sc, 0xffffff, 0.07, 40, 0.6); this.fx = new Particles(sc, 160, 0.07); this.imp = new Impact(sc);
    this.dots = Array.from({ length: 16 }, () => { const o = disc(0.16, flat(0xffd21f, { transparent: true, opacity: 0.95 }), 0.03); sc.add(o); return o; });
    this.hole = new THREE.Group(); sc.add(this.hole); this.t = 0; this.n = 0; this.pts = 0; this.stats = { ace: 0, best: 999, on: 0 }; this.aim = 0; this.cp = V(0, 2, 5); this.look = V(0, 1, -20); this.setup();
  }
  get points() { return this.pts; }
  hud() { this.c.hud.score([{ k: '洞', v: `${Math.min(HOLES, this.n)}/${HOLES}` }, { k: '距離', v: this.dist, s: '公尺' }, { k: '風', v: windText(this.wind) }, { k: '分數', v: this.pts }]); }
  // 換一洞：果嶺、沙坑、水池的位置由種子決定，兩邊一樣
  setup() {
    const R = (a, b) => a + this.c.rng() * (b - a), H = this.hole; this.n++; this.dist = Math.round(R(75, 105) + this.n * 9); this.wind = Math.abs(this.wind = R(-1, 1) * this.lv.wind) < 0.4 ? 0 : this.wind; this.kind = this.n % 3; this.gr = [11, 10, 9][this.c.level]; const z = -this.dist; this.pin = V(R(-3, 3), 0, z + R(-3, 3));
    H.traverse(o => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); H.clear(); const water = shiny(0x2a9fd8, 0.06, { transparent: true, opacity: 0.94 }), sand = mat(0xffffff, { map: grain('#f1dca6', ['#d9bd7c', '#fff3cf'], [3, 3]) }), add = (o, x, zz) => { o.position.x = x; o.position.z = zz; H.add(o); };
    this.wet = this.kind === 0 ? [{ x: 0, z, rx: 26, rz: 24 }] : this.kind === 2 ? [{ x: 0, z: z + 24, rx: 15, rz: 9 }] : []; this.wet.forEach(w => { add(disc(1, sand, -0.016, w.rx + 0.9, w.rz + 0.9), w.x, w.z); add(disc(1, water, -0.006, w.rx, w.rz), w.x, w.z); });
    add(disc(this.gr + 1.4, mat(0x63bb52), 0.004), 0, z); add(disc(this.gr, mat(0xffffff, { map: grain('#93e27a', ['#76cc60', '#b6f29c'], [3, 3], { stripes: '#86d86f' }) }), 0.012), 0, z);
    this.traps = this.kind === 0 ? [] : [[-1, 0.3], [1, 0.1], [0.25, 1]].map(([x, d]) => ({ x: x * (this.gr + 3), z: z + d * (this.gr + 3) - 1, r: 2.7 })); this.traps.forEach(s => add(disc(s.r, sand, 0.008, 1.25, 0.85), s.x, s.z)); if (this.kind === 0) for (const x of [-1, 1]) { const b = bush(1.5, 0x4f9a45); add(b, x * (this.gr - 0.6), z - this.gr * 0.5); }
    add(disc(CUP * 0.7, flat(0x14162b), 0.02), this.pin.x, this.pin.z); add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 4, 10), shiny(0xffffff, 0.3), [0, 2, 0]), this.pin.x, this.pin.z); this.flag = mesh(new THREE.PlaneGeometry(1.5, 0.9, 8, 1), mat(0xe8301f, { side: THREE.DoubleSide }), [0, 3.5, 0]); add(this.flag, this.pin.x, this.pin.z); this.flag.position.y = 3.5; this.flag.geometry.translate(0.75, 0, 0); if (this.wind < 0) this.flag.rotation.y = Math.PI;
    for (const r of [2, 5]) { const o = new THREE.Mesh(new THREE.RingGeometry(r - 0.05, r + 0.05, 56), flat(0xffffff, { transparent: true, opacity: 0.55 })); o.rotation.x = -Math.PI / 2; o.position.y = 0.022; add(o, this.pin.x, this.pin.z); }
    this.state = 'aim'; this.t0 = this.t; this.bm.position.set(0, 0.1, 0); this.trail.clear(); this.hud(); this.c.hud.hint(this.n === 1 ? '左右傾斜對準，舉高後往下揮，六分力剛剛好' : this.wind ? `風${windText(this.wind)}，往反方向瞄一點` : '沒有風，直直打');
  }
  shoot(e) {
    const raw = 0.71 + e.power * 0.54, pct = 1 + (raw - 1) * this.lv.k, to = Math.hypot(this.pin.x, this.pin.z) - 4, v = Math.sqrt(to * pct * G / Math.sin(2 * EL)), a = this.aim; this.v.set(Math.sin(a) * Math.cos(EL) * v, Math.sin(EL) * v, -Math.cos(a) * Math.cos(EL) * v); this.state = 'fly'; this.t0 = this.t; this.bounces = 0; this.swingT = this.t; this.trail.clear();
    const { sfx, hud, stage } = this.c, near = Math.abs(pct - 1) < 0.04; sfx.bat(0.7); stage.shake = 0.3; this.imp.hit(this.bm.position, 0xffffff, 0.5); this.fx.burst(this.bm.position, 12, [0x6fc65a, 0xffffff], 2.5); hud.hint(''); hud.toast(near ? '力道剛好' : pct > 1 ? '力道偏大' : '力道偏小', `${Math.round(pct * 100)}%`, near ? 'good' : '');
  }
  settle(why) {
    const p = this.bm.position, d = Math.hypot(p.x - this.pin.x, p.z - this.pin.z), s = this.stats, { hud, sfx } = this.c; let pt = 0; if (why === 'in') { pt = 1000; s.ace++; s.best = 0; s.on++; hud.toast('一桿進洞', '+1000', 'good'); sfx.fanfare(); for (let i = 0; i < 4; i++) this.fx.burst(V(this.pin.x, 1.5, this.pin.z), 30, [0xffd21f, 0xe8431f, 0x19c8ff, 0xffffff], 6, { size: 2 }); }
    else if (why === 'water') { hud.toast('落水了', '', 'bad'); sfx.aww(); } else { s.best = Math.min(s.best, d); const on = Math.hypot(p.x, p.z + this.dist) < this.gr; if (on) s.on++; pt = Math.max(0, Math.round((500 - d * 22) / 10) * 10) + (on ? 50 : 0); hud.toast(d < 100 ? `離洞 ${d.toFixed(1)} 公尺` : '太遠了', `+${pt}`, on ? 'good' : ''); on ? sfx.gate() : sfx.aww(); }
    this.pts += pt; this.hud(); this.state = 'after'; this.at = this.t + 2.3;
  }
  update(dt, events) {
    const { motion: m, stage, sfx } = this.c, t = this.t += dt, b = this.bm.position, cam = stage.camera, touch = m.mode === 'touch';
    if (this.state === 'aim') {
      const steer = touch ? clamp((m.ptr.x - 0.5) * 2, -1, 1) : clamp(m.lean * 1.7 + m.bodyX * 0.5, -1, 1), swinging = Math.max(m.R.speed, m.L.speed) > 1.6; if (!swinging) this.aim = damp(this.aim, steer * 0.26, 4, dt); (this.log ??= []).push({ t, a: this.aim }); while (this.log[0].t < t - 0.6) this.log.shift();
      this.dots.forEach((o, i) => { const r = 3 + (i + t * 1.4 % 1) * (this.dist / 16); o.visible = true; o.position.x = Math.sin(this.aim) * r; o.position.z = -Math.cos(this.aim) * r; o.scale.setScalar(1 + r * 0.035); });
      if (t - this.t0 > 0.7) for (const e of events) if (e.type === 'swing' && this.state === 'aim' && (touch || (e.high > 0 && e.vy < 0.1 * e.speed))) { this.aim = this.log[0].a; this.shoot(e); }
    } else if (this.state === 'fly') {
      for (let i = 0; i < 4; i++) { // 稍微加快時間，等待不會太久
        const h = dt * 1.7 / 4, air = b.y > 0.06 || this.v.y > 0.5; if (air) { this.v.y -= G * h; this.v.x += this.wind * 0.22 * h; } b.addScaledVector(this.v, h);
        const px = b.x - this.pin.x, pz = b.z - this.pin.z, d = Math.hypot(px, pz), on = Math.hypot(b.x, b.z + this.dist) < this.gr;
        if (b.y <= 0.05) {
          b.y = 0.05; const wet = !on && Math.hypot(b.x, b.z + this.dist) > this.gr + 1.4 && this.wet.some(w => ((b.x - w.x) / w.rx) ** 2 + ((b.z - w.z) / w.rz) ** 2 < 1), trap = this.traps.some(s => Math.hypot((b.x - s.x) / 1.25, (b.z - s.z) / 0.85) < s.r);
          if (wet) { this.fx.burst(b, 50, [0xffffff, 0x8fdcff], 6, { up: 5, size: 1.8 }); this.bm.visible = false; this.settle('water'); break; }
          if (this.v.y < -1.5) { sfx.bounce(); this.fx.burst(b, 8, trap ? [0xf1dca6] : [0x8fe07a], 2); const k = trap ? 0.1 : on ? 0.27 : 0.3; this.v.x *= k; this.v.z *= k; this.v.y *= -(trap ? 0.05 : 0.34); } else {
            this.v.y = 0; const f = Math.exp(-(trap ? 9 : on ? 1.25 : 2.6) * h); this.v.x *= f; this.v.z *= f; if (on && d < 4.5) { this.v.x -= px / d * 1.3 * h; this.v.z -= pz / d * 1.3 * h; } // 果嶺微微往洞口傾斜
            const sp = Math.hypot(this.v.x, this.v.z); if (d < CUP && sp < 7) { this.bm.visible = false; b.set(this.pin.x, 0.05, this.pin.z); this.settle('in'); break; } if (sp < 0.3 || t - this.t0 > 12) { this.settle('stop'); break; }
          }
        }
      } this.trail.push(b); this.dots.forEach(o => { o.visible = false; });
    } else if (this.state === 'after' && t > this.at) {
      this.bm.visible = true; if (this.n >= HOLES) { this.state = 'end'; const s = this.stats; this.c.finish({ win: this.pts >= 1500, title: s.ace ? '一桿進洞' : this.pts >= 2200 ? '果嶺高手' : this.pts >= 1500 ? '打得漂亮' : '多抓抓力道', score: this.pts, stats: [['上果嶺', `${s.on}/${HOLES}`], ['一桿進洞', `${s.ace} 次`], ['最近', s.best > 900 ? '–' : `${s.best.toFixed(1)} 公尺`]] }); return; } this.setup();
    }
    this.bm.scale.setScalar(clamp(b.distanceTo(cam.position) / 9, 1, 5)); this.trail.w = 0.05 * this.bm.scale.x; this.flag.geometry.attributes.position.array.forEach((_, i, a) => { if (i % 3 === 2) a[i] = Math.sin(t * 6 - a[i - 2] * 4) * 0.1 * a[i - 2] * (0.4 + Math.abs(this.wind) * 0.3); }); this.flag.geometry.attributes.position.needsUpdate = true;
    // 角色與球桿
    const sw = clamp((t - this.swingT) / 0.42, 0, 1), on = t - this.swingT < 1.1, s = this.side, J = m.pose, cx = (J[15].x + J[16].x) / 2, cy = (J[15].y + J[16].y) / 2, an = on ? -2.4 + sw * 4.9 : 0, up = clamp((cy - 0.1) / 0.6, 0, 1);
    const grip = on ? V(-s * Math.sin(-an) * -0.34, 0.1 + (1 - Math.cos(an)) * 0.24, -0.32) : V(clamp(cx, -0.35, 0.35), clamp(cy, 0.02, 0.65), -0.3); this.grip = this.grip ? this.grip.lerp(grip, 1 - Math.exp(-24 * dt)) : grip; this.me.pose(m.pose); this.me.g.updateMatrixWorld(); this.me.world(s > 0 ? 16 : 15, this.club.position);
    const want = on ? V(s * Math.sin(an) * -0.9, -Math.cos(an), -0.25) : V(s * (0.25 + up * 0.8), -0.95 + up * 1.7, -0.45 + up * 0.7); this.dir.lerp(want.normalize(), 1 - Math.exp(-(on ? 40 : 14) * dt)).normalize(); this.club.quaternion.setFromUnitVectors(V(0, 1, 0), this.dir);
    // 鏡頭：擊球後跟著球，落地時停在果嶺旁
    const far = this.state === 'fly' && t - this.t0 > 0.35 || this.state === 'after', close = far && (-b.z > this.dist * 0.62 || this.state === 'after'), a = this.aim, cp = close ? V(this.pin.x * 0.5, 5.6, this.pin.z + 15) : far ? V(b.x * 0.75, b.y * 0.7 + 3, b.z + 11) : V(-Math.sin(a) * 4.4 + s * 0.55, 2.05, 4.7), lk = close ? V((b.x + this.pin.x) / 2, Math.min(b.y, 6) * 0.6, (b.z + this.pin.z) / 2) : far ? b : V(Math.sin(a) * 30, 1.6, -30);
    this.cp.lerp(cp, 1 - Math.exp(-(far ? 3.4 : 5) * dt)); this.look.lerp(lk, 1 - Math.exp(-6 * dt)); cam.position.copy(this.cp); cam.lookAt(this.look); this.trail.update(cam); this.fx.update(dt); this.imp.update(dt, cam);
  }
}
