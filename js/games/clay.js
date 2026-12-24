import { THREE, mat, shiny, box, mesh, rand, clamp, sign, glow, Particles, Impact, Trail } from '../stage.js';
import { Aim } from '../aim.js';
import { Crosshair, gun, ray, meadow, flowers } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), FOV = 50, T = Math.tan(FOV * Math.PI / 360), TOTAL = 20, LEVEL = [{ lock: 0.34, r: 0.2, sp: 0.8 }, { lock: 0.3, r: 0.155, sp: 1 }, { lock: 0.24, r: 0.12, sp: 1.25 }];

export default class Clay {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'one';
    s.sky('#3a80cc', '#ffe9c8', 90, 300, { sunY: 0.2, sun: 0.2, cloud: '255,246,232' }); s.light({ color: 0xffd9a0, ground: 0x9a7a4a, sun: 2.5, dir: [-7, 8, 5], area: 9, center: [0, 0, -4] }); s.setFov(FOV); meadow(sc, { clear: 17, near: -14, far: -110, trees: 60, grass: '#9fb04a', autumn: true, hills: [0xc98a4a, 0xb58f7a, 0x9fa6b8] }); flowers(sc, 200, 14, -5, -40);
    for (const x of [-9, 9]) { const k = x < 0 ? 0xe8431f : 0x2f8bff; sc.add(box(2.2, 1.7, 2.2, 0xf2e6cf, [x, 0.85, -17]), mesh(new THREE.ConeGeometry(1.95, 1, 4).rotateY(Math.PI / 4), mat(k), [x, 2.2, -17]), box(0.9, 0.7, 0.1, 0x2a2230, [x, 1, -15.88], false)); }
    for (let i = 0; i < 13; i++) sc.add(box(0.12, 1, 0.12, 0xffffff, [(i - 6) * 1.7, 0.5, -8])); sc.add(box(21, 0.12, 0.08, 0xffffff, [0, 0.85, -8]), box(21, 0.12, 0.08, 0xffffff, [0, 0.45, -8])); const n = sign('飛靶場', 3.4, 0.8, { bg: '#e8431f' }); n.position.set(0, 0.68, -7.9); sc.add(n);
    this.cross = new Crosshair(sc); this.aim = new Aim(m, 'dom', { k: 7 }); this.gun = gun(true); this.gun.scale.setScalar(c.players > 1 ? 0.8 : 0.95); sc.add(this.gun); this.flash = glow(0xffd27a, 1.1, null, 0); sc.add(this.flash); this.fx = new Particles(sc, 260, 0.1); this.imp = new Impact(sc); this.live = []; this.lock = null; this.k = 0;
    this.t = 0; this.n = 0; this.pts = 0; this.kick = 0; this.combo = 0; this.stats = { hit: 0, best: 0, dbl: 0 }; this.at = 1.4; this.hud(); c.hud.hint('準星追著飛靶，圈滿自動開槍');
  }
  get points() { return this.pts; }
  hud() { this.c.hud.score([{ k: '剩餘', v: TOTAL - this.n, s: '個' }, { k: '打中', v: this.stats.hit }, { k: '分數', v: this.pts }]); }
  launch() {
    const R = (a, b) => a + this.c.rng() * (b - a), n = Math.min(TOTAL - this.n, this.n >= 5 && this.c.rng() < 0.5 ? 2 : 1), s0 = this.c.rng() < 0.5 ? -1 : 1, g0 = this.group = { n, hit: 0 };
    for (let i = 0; i < n; i++) { const s = i ? -s0 : s0, G = new THREE.Group(), o = mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.16, 28), shiny(0xff6a1a, 0.3, { emissive: 0x5a1c00 })), r = mesh(new THREE.TorusGeometry(0.4, 0.05, 8, 30), shiny(0xffffff, 0.3), [0, 0.09, 0]); r.rotation.x = Math.PI / 2; G.add(o, r); G.position.set(s * 9, 1.2, -16.5); this.c.stage.scene.add(G); this.live.push({ g: G, v: V(-s * R(4, 6.6), R(9.6, 12), R(-3.4, -0.6)), group: g0, tr: new Trail(this.c.stage.scene, 0xffffff, 0.1, 12, 0.4), t: 0 }); this.n++; } this.c.sfx.whoosh(); this.hud();
  }
  update(dt) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, cam = stage.camera, sc = stage.scene; cam.position.set(0, 1.7, 3.2); cam.lookAt(this.aim.x * 0.8, 4.6 + this.aim.y * 0.4, -14); cam.updateMatrixWorld(); this.aim.update(dt); const x = this.aim.x * 0.85, y = this.aim.y * 0.85;
    let near = null, nd = 9; for (const o of this.live) {
      const h = dt * this.lv.sp; o.t += dt; o.v.y -= 5.4 * h; o.g.position.addScaledVector(o.v, h); o.g.rotation.set(0.35, t * 9, 0.2); o.tr.push(o.g.position); o.tr.update(cam); const q = o.g.position.clone().applyMatrix4(cam.matrixWorldInverse), d = Math.hypot(q.x / -q.z / T - x, q.y / -q.z / T - y); if (d < this.lv.r && d < nd && o.t > 0.25) { nd = d; near = o; }
      if (o.g.position.y < 0) { o.dead = true; this.combo = 0; hud.toast('飛走了', '', 'bad'); }
    }
    if (near !== this.lock) { this.lock = near; this.k *= 0.3; } this.k = near ? Math.min(1, this.k + dt / this.lv.lock) : Math.max(0, this.k - dt * 5);
    if (near && this.k >= 1) {
      const p = near.g.position.clone(); near.dead = true; this.k = 0; this.lock = null; this.kick = 1; stage.shake = 0.4; sfx.gun(); sfx.shatter(); this.combo++; const s = this.stats, G = near.group; s.hit++; G.hit++; s.best = Math.max(s.best, this.combo); let pt = 100 + Math.min(this.combo - 1, 8) * 15 + Math.max(0, Math.round((2.2 - near.t) * 3) * 10); const dbl = G.n === 2 && G.hit === 2; if (dbl) { pt += 150; s.dbl++; } this.pts += pt;
      this.fx.burst(p, 46, [0xff6a1a, 0xffa04a, 0xffffff], 8, { life: 1 }); this.imp.hit(p, 0xffc27a, 3); hud.hint(''); hud.toast(dbl ? '雙靶全中' : this.combo > 2 ? `連中 ${this.combo} 個` : '打中了', `+${pt}`, 'good'); this.hud();
    }
    for (const o of this.live) if (o.dead) { sc.remove(o.g, o.tr.m); o.tr.g.dispose(); o.tr.m.material.dispose(); } const had = this.live.length; this.live = this.live.filter(o => !o.dead); if (had && !this.live.length) this.at = t + 0.9;
    if (!this.live.length && t > this.at) { if (this.n < TOTAL) this.launch(); else if (!this.over) { this.over = true; const s = this.stats; this.c.finish({ win: s.hit >= 12, title: s.hit === TOTAL ? '全部擊落' : s.hit >= 12 ? '飛靶高手' : '追快一點', score: this.pts, stats: [['打中', `${s.hit}/${TOTAL}`], ['最長連中', s.best], ['雙靶全中', `${s.dbl} 次`]] }); return; } }
    this.kick = Math.max(0, this.kick - dt * 5); this.cross.place(cam, x, y, T); this.cross.spread(this.lv.r * 2 / 0.16); this.cross.fill(this.k);
    const g = this.gun; g.position.set(m.side * 0.24 + x * 0.1, -0.36 + y * 0.05, -0.75 + this.kick * 0.12).applyQuaternion(cam.quaternion).add(cam.position); g.lookAt(g.position.clone().sub(ray(cam, x * 0.6, y * 0.8, T).multiplyScalar(5))); g.rotateX(this.kick * 0.16); g.updateMatrixWorld(); this.flash.position.copy(g.localToWorld(g.muzzle.clone())); this.flash.material.opacity = this.kick > 0.6 ? 1 : 0; this.fx.update(dt); this.imp.update(dt, cam);
  }
}
