import { THREE, mat, shiny, flat, box, mesh, rand, clamp, glow, FONT, Particles, Impact, Trail, Avatar } from '../stage.js';
import { Aim, Throw } from '../aim.js';
import { stadium, makeBaseball } from './baseball.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), S = 0.92, GAP = 0.05, CY = 1.85, BZ = -7.4, STEP = S + GAP;
const LEVEL = [{ balls: 15, sc: 0.05 }, { balls: 12, sc: 0.11 }, { balls: 12, sc: 0.18 }];
const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];

export default class Pitching {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'aim'; this.side = m.side;
    s.sky('#0b1440', '#4a5fae', 110, 420, { night: true, clouds: 8, cloud: '120,140,210', sun: 0.21, sunY: 0.42 }); s.light({ sky: 0xcfd9ff, ground: 0x4a5a44, amb: 1.7, sun: 2.1, dir: [-6, 12, 8], area: 7, center: [0, 0, -2] }); this.crowd = stadium(sc, { night: true });
    s.setFov(38); this.camP = V(this.side * (c.players > 1 ? 0.1 : 0.45), 2.15, c.players > 1 ? 6.8 : 6.2);
    // 九宮格
    const W = STEP * 3 + 0.05, fr = 0xf4f1e6, F = this.frame = new THREE.Group(); F.position.set(0, CY, BZ); sc.add(F);
    for (const i of [-1.5, -0.5, 0.5, 1.5]) { F.add(box(0.07, W, 0.12, fr, [i * STEP, 0, 0]), box(W, 0.07, 0.12, fr, [0, i * STEP, 0])); }
    for (const x of [-1, 1]) { F.add(box(0.26, W + 0.5, 0.2, 0xd8232a, [x * (W / 2 + 0.14), 0, -0.02]), ...Array.from({ length: 8 }, (_, i) => mesh(new THREE.SphereGeometry(0.05, 12, 8), flat(i % 2 ? 0xfff3b0 : 0xffd21f), [x * (W / 2 + 0.14), (i - 3.5) * 0.44, 0.1], false)), box(0.14, CY + 0.1, 0.14, 0x9aa3ad, [x * (W / 2 + 0.14), -CY / 2 - W / 4, -0.12])); }
    F.add(box(W + 0.55, 0.42, 0.2, 0xd8232a, [0, W / 2 + 0.24, -0.02]), box(W + 0.55, 0.26, 0.2, 0xd8232a, [0, -W / 2 - 0.13, -0.02]));
    F.add(box(W, W, 0.05, 0x1a2347, [0, 0, -0.75]));
    const label = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.4), flat(0xffffff, { map: this.text('投球九宮格', 720, 96, '#ffffff', null, 74), transparent: true })); label.position.set(0, W / 2 + 0.24, 0.09); F.add(label);
    this.panels = Array.from({ length: 9 }, (_, i) => {
      const p = mesh(new THREE.BoxGeometry(S, S, 0.05), [mat(0xeeeeee), mat(0xeeeeee), mat(0xeeeeee), mat(0xeeeeee), flat(0xffffff, { map: this.text(i + 1, 256, 256, '#14204a', '#ffd21f', 190) }), mat(0xdddddd)]);
      p.position.set((i % 3 - 1) * STEP, (1 - Math.floor(i / 3)) * STEP, 0); F.add(p); return { m: p, up: true, v: null };
    });
    F.add(glow(0xff6a4a, 7, [0, 0, -0.9], 0.35));
    this.aimG = new THREE.Group(); const ringM = flat(0xff3b30, { depthTest: false, transparent: true, fog: false });
    this.aimG.add(new THREE.Mesh(new THREE.RingGeometry(0.2, 0.25, 32), ringM), new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), ringM)); this.aimG.renderOrder = 8; this.aimG.children.forEach(o => { o.renderOrder = 8; }); sc.add(this.aimG);
    this.me = new Avatar({ shirt: 0xf6f6f2, pants: 0xf6f6f2, cap: c.i === 0 && c.players > 1 ? 0xe8431f : 0x1d3f8f, shoes: 0x1a1a1a, trim: 0x1d3f8f, number: { text: '18', color: '#1d3f8f' } }); this.me.g.position.set(-this.side * 1.05, 0.24, 1.5); sc.add(this.me.g);
    const mound = mesh(new THREE.CylinderGeometry(1.5, 2.8, 0.28, 24), mat(0xc58a55), [-this.side * 1.05, 0.1, 1.5], false); mound.receiveShadow = true; sc.add(mound);
    this.glove = mesh(new THREE.SphereGeometry(0.14, 14, 10), shiny(0x8a4b22, 0.6)); this.glove.scale.set(1, 1.15, 0.6); sc.add(this.glove);
    this.ball = makeBaseball(); sc.add(this.ball); this.trail = new Trail(sc, 0xffffff, 0.06, 16); this.fx = new Particles(sc, 140, 0.07);
    this.aimer = new Aim(m, 'off', { reach: 0.36, cy: 0.02, k: 4 }); this.arm = new Throw(m); this.aim = V(0, 0, 0); this.imp = new Impact(sc); this.t = 0; this.left = this.lv.balls; this.state = 'ready'; this.readyAt = 0.6; this.stats = { hit: 0, lines: 0, top: 0, pts: 0, dbl: 0 }; this.done = new Set();
    this.hud(); c.hud.hint('手套手指向目標，投球手舉高後往前甩');
  }
  text(tx, w, h, fg, bg, size) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); x.strokeStyle = '#fff'; x.lineWidth = 14; x.strokeRect(7, 7, w - 14, h - 14); }
    x.fillStyle = fg; x.font = `900 ${size}px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(tx, w / 2, h / 2 + size * 0.04);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  get points() { return this.stats.pts; }
  hud() { this.c.hud.score([...(this.c.players > 1 ? [{ k: '分數', v: this.stats.pts }] : []), { k: '擊落', v: `${this.stats.hit}/9` }, { k: '連線', v: this.stats.lines }, { k: '剩餘', v: this.left, s: '球' }]); }
  throw(e) {
    const { sfx, hud } = this.c; hud.hint('');
    const a = this.lock, weak = e.power < 0.1 ? 0.12 : 0, sc = this.lv.sc;
    const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75;
    this.to = V(a.x + g() * sc, CY + a.y + g() * sc - weak, BZ + 0.08); this.T = 0.62 - e.power * 0.22; this.kmh = Math.round(82 + e.power * 72); this.stats.top = Math.max(this.stats.top, this.kmh);
    this.from = this.ball.position.clone(); this.p0 = this.t; this.state = 'fly'; this.left--; this.trail.clear(); sfx.whoosh(); this.hud();
  }
  land() {
    const { sfx, hud, stage } = this.c, x = this.to.x, y = this.to.y - CY, s = this.stats, H = STEP / 2, near = 0.13, hits = [];
    this.panels.forEach((p, i) => { if (!p.up) return; const px = (i % 3 - 1) * STEP, py = (1 - Math.floor(i / 3)) * STEP; if (Math.abs(x - px) < H + near - 0.03 && Math.abs(y - py) < H + near - 0.03) hits.push([i, Math.hypot(x - px, y - py)]); });
    hits.sort((a, b) => a[1] - b[1]); const got = hits.slice(0, 2);
    const inside = Math.abs(x) < STEP * 1.5 && Math.abs(y) < STEP * 1.5; this.state = 'after'; this.at = this.t + 1.15;
    if (got.length) {
      for (const [i] of got) { const p = this.panels[i]; p.up = false; p.v = { y: 1.2, r: rand(-1, 1), z: -3.2 }; s.hit++; s.pts += 100; this.fx.burst(p.m.getWorldPosition(V(0, 0, 0)), 18, [0xffd21f, 0xffffff, 0xd8232a], 4); }
      let ln = 0; LINES.forEach((l, i) => { if (!this.done.has(i) && l.every(k => !this.panels[k].up)) { this.done.add(i); ln++; } }); s.lines += ln; s.pts += ln * 300;
      if (got.length === 2) { s.dbl++; s.pts += 200; }
      sfx.panel(); this.imp.hit(this.to, 0xffd21f, 1.6); stage.shake = 0.6; this.crowd.cheer(0.8 + ln * 0.5);
      hud.toast(ln ? `連成 ${ln} 線` : got.length === 2 ? '一球兩片' : `擊落 ${got[0][0] + 1} 號`, `${this.kmh} km/h`, 'good'); this.v = V(0, -1, -3);
    } else if (inside) { hud.toast('那格已經空了', `${this.kmh} km/h`, ''); this.v = V(0, -1, -8); }
    else { sfx.aww(); if (Math.abs(x) < STEP * 1.5 + 0.3 && Math.abs(y) < STEP * 1.5 + 0.4) { sfx.metal(); hud.toast('打到邊框', `${this.kmh} km/h`, 'bad'); this.v = V(rand(-2, 2), 2, 5); } else { hud.toast('偏掉了', `${this.kmh} km/h`, 'bad'); this.v = V(0, 0, -12); } }
    this.hud();
  }
  update(dt, events) {
    const { motion: m, stage } = this.c, t = this.t += dt, b = this.ball.position, cam = stage.camera;
    // 瞄準：手套手相對肩膀的位置。甩手時凍結，並取甩手前最穩的那一點；靠近某格就往格子中心吸
    const touch = m.mode === 'touch', L = STEP * 1.5 + 0.1, ready = this.state === 'ready', shot = ready ? this.arm.update(dt, t > this.readyAt ? events : []) : null; this.aimer.update(dt, this.arm.moving);
    const spot = q => { let x = q.x * L, y = q.y * L; const near = this.panels.map((k, i) => k.up && [(i % 3 - 1) * STEP, (1 - Math.floor(i / 3)) * STEP]).filter(Boolean).sort((a, b) => Math.hypot(a[0] - x, a[1] - y) - Math.hypot(b[0] - x, b[1] - y))[0]; if (near && Math.hypot(near[0] - x, near[1] - y) < STEP * 0.62) { x += (near[0] - x) * 0.55; y += (near[1] - y) * 0.55; } return V(x, y, 0); };
    this.aim.copy(spot(this.arm.moving ? this.aimer.at(0.28) : this.aimer));
    const armed = ready && (touch || this.arm.ready); this.aimG.children.forEach(o => o.material.color.set(armed ? 0x3dff7c : 0xff3b30));
    this.aimG.position.set(this.aim.x, CY + this.aim.y, BZ + 0.12); this.aimG.visible = ready; this.aimG.scale.setScalar((armed ? 0.85 : 1.1) + Math.sin(t * 6) * 0.05);
    const cell = [Math.round(this.aim.x / STEP) + 1, 1 - Math.round(this.aim.y / STEP)], ci = cell[0] + cell[1] * 3;
    this.panels.forEach((p, i) => { if (p.up) p.m.material[4].color.set(this.state === 'ready' && i === ci ? 0xff9a80 : 0xffffff); });

    this.me.pose(m.pose); this.me.g.updateMatrixWorld();
    const dw = m.hand === 'R' ? 16 : 15; this.me.world(dw === 16 ? 15 : 16, this.glove.position);
    if (this.state === 'ready') {
      this.me.world(dw, b); b.y += 0.08;
      if (shot && t > this.readyAt) { this.lock = spot(this.aimer.at(touch ? 0.25 : 0.3)); this.throw(shot); }
    } else if (this.state === 'fly') {
      const k = Math.min(1, (t - this.p0) / this.T); b.lerpVectors(this.from, this.to, k); b.y += Math.sin(k * Math.PI) * 0.28; this.trail.push(b); if (k >= 1) this.land();
    } else if (this.state === 'after') {
      this.v.y -= 9.8 * dt; b.addScaledVector(this.v, dt); if (b.y < 0.08) { b.y = 0.08; this.v.multiplyScalar(0.5); this.v.y *= -1; }
      if (t > this.at) {
        const s = this.stats;
        if (s.hit === 9 || this.left <= 0) {
          this.state = 'end'; const all = s.hit === 9; if (all) s.pts += 1000 + this.left * 200;
          this.c.finish({ win: all || s.lines > 0, title: all ? '九格全破' : s.lines ? `連成 ${s.lines} 線` : '差一點點', score: s.pts, stats: [['擊落', `${s.hit} 片`], ['連線', s.lines], ['一球兩片', `${s.dbl} 次`], ['最快球速', `${s.top} km/h`]] }); return;
        }
        this.state = 'ready'; this.readyAt = t + 0.25; this.trail.clear();
      }
    }
    for (const p of this.panels) if (p.v) { p.v.y -= 9.8 * dt; p.m.position.y += p.v.y * dt; p.m.position.z = Math.max(-0.6, p.m.position.z + p.v.z * dt); p.m.rotation.x -= 5 * dt; p.m.rotation.z += p.v.r * dt; if (p.m.position.y < -5) { p.m.visible = false; p.v = null; } }
    cam.position.copy(this.camP); cam.lookAt(this.side * 0.12, 1.65, BZ); this.fx.update(dt); this.imp.update(dt, cam); this.trail.update(cam); this.crowd.update(dt, t);
  }
}
