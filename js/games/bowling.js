import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, paint, glow, sign, Particles, Impact, Avatar } from '../stage.js';
import { Underarm } from '../aim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), L = 14, HW = 0.53, BR = 0.115, PR = 0.06, N = 5;
const LEVEL = [{ err: 0.02, bumper: true }, { err: 0.05 }, { err: 0.09 }];
const SPOTS = [0, 1, 2, 3].flatMap(r => Array.from({ length: r + 1 }, (_, i) => [(i - r / 2) * 0.305, -L - r * 0.264]));

/** 計分：前幾局全倒加後兩球、補中加後一球；最後一局有補球 */
export function tally(rolls, n = N) {
  let s = 0, i = 0; const at = k => rolls[k] || 0;
  for (let f = 0; f < n && i < rolls.length; f++) {
    if (f === n - 1) { s += at(i) + at(i + 1) + at(i + 2); break; }
    if (at(i) === 10) { s += 10 + at(i + 1) + at(i + 2); i++; } else { s += at(i) + at(i + 1); if (at(i) + at(i + 1) === 10) s += at(i + 2); i += 2; }
  } return s;
}
/** 球與球瓶在球道平面上的碰撞；回傳這一步新倒下的數量 */
export function simulate(ball, pins, dt) {
  let hit = 0;
  const bump = (a, b, ra, rb, ma, mb, e) => {
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), R = ra + rb; if (d >= R || d < 1e-6) return false; const nx = dx / d, nz = dz / d, rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz, o = R - d;
    a.x -= nx * o * mb / (ma + mb); a.z -= nz * o * mb / (ma + mb); b.x += nx * o * ma / (ma + mb); b.z += nz * o * ma / (ma + mb); if (rel >= 0) return false;
    const j = -(1 + e) * rel / (1 / ma + 1 / mb); a.vx -= j * nx / ma; a.vz -= j * nz / ma; b.vx += j * nx / mb; b.vz += j * nz / mb; return true;
  };
  const drop = p => { if (p.up) { p.up = false; p.ax = Math.atan2(p.vx, p.vz); hit++; } };
  for (const p of pins) { if (p.gone) continue; if (!ball.gutter && bump(ball, p, BR, PR, 6.5, 1.5, 0.5)) drop(p); }
  for (let i = 0; i < pins.length; i++) for (let k = i + 1; k < pins.length; k++) { const a = pins[i], b = pins[k]; if (a.gone || b.gone || (a.up && b.up)) continue; if (bump(a, b, a.up ? PR : 0.105, b.up ? PR : 0.105, 1.5, 1.5, 0.65)) { drop(a); drop(b); } }
  for (const p of pins) { if (p.gone || p.up) continue; p.x += p.vx * dt; p.z += p.vz * dt; const f = Math.exp(-1.1 * dt); p.vx *= f; p.vz *= f; p.fall = Math.min(1, (p.fall || 0) + dt * 5); if (p.z < -L - 1.5 || Math.abs(p.x) > 0.75) p.gone = true; }
  return hit;
}

function pinMesh() {
  const g = new THREE.Group(), pts = [[0, 0], [0.026, 0], [0.036, 0.03], [0.057, 0.1], [0.0605, 0.125], [0.05, 0.19], [0.028, 0.255], [0.024, 0.28], [0.031, 0.325], [0.032, 0.35], [0.022, 0.374], [0, 0.382]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(mesh(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(30).map(p => p.set(Math.max(0, p.x), p.y)), 22), shiny(0xffffff, 0.18)));
  for (const y of [0.235, 0.262]) { const b = mesh(new THREE.TorusGeometry(y < 0.25 ? 0.035 : 0.0275, 0.004, 8, 24), shiny(0xe0301f, 0.3), [0, y, 0], false); b.rotation.x = Math.PI / 2; g.add(b); } return g;
}

export default class Bowling {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'one'; this.arm = new Underarm(m); this.side = m.side;
    s.sky('#170a33', '#3a1a6b', 22, 60, { night: true, sun: null, clouds: 0 }); s.light({ sky: 0xe6dcff, ground: 0x6a4a8a, amb: 1.5, sun: 2.2, dir: [2, 9, 5], area: 9, center: [0, 0, -7] }); s.setFov(42);
    const wood = (a, b, rep) => paint(256, 512, (g, w, h) => { for (let i = 0; i < 13; i++) { g.fillStyle = [a, b, a, '#e9bd7d'][(i * 7) % 4]; g.fillRect(i * w / 13, 0, w / 13 - 1, h); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(120,66,20,${rand(0.05, 0.22)})`; g.fillRect(rand(0, w), rand(0, h), 1, rand(20, 90)); } }, rep);
    const lane = new THREE.MeshStandardMaterial({ map: wood('#e3b06a', '#d9a25a', [1, 6]), roughness: 0.16 }), appr = wood('#c98d4e', '#bd8042', [6, 2]); sc.add(ground(40, 6, 0xffffff, [0, -0.012, 3.1], appr), ground(60, 60, 0x1a0d33, [0, -0.16, -12]));
    for (let k = -3; k <= 3; k++) {
      const x = k * 1.75, l = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2, L + 1.5), lane); l.rotation.x = -Math.PI / 2; l.position.set(x, 0, -(L + 1.5) / 2); l.receiveShadow = true; sc.add(l);
      for (const q of [-1, 1]) { const gt = mesh(new THREE.CylinderGeometry(0.13, 0.13, L + 1.5, 14, 1, true, Math.PI / 2, Math.PI), mat(0x2a2140, { side: THREE.DoubleSide }), [x + q * (HW + 0.13), 0, -(L + 1.5) / 2], false); gt.rotation.x = Math.PI / 2; sc.add(gt, box(0.07, 0.05, L + 1.5, 0x5a2b9c, [x + q * (HW + 0.3), 0, -(L + 1.5) / 2], false)); if (this.lv.bumper && !k) sc.add(mesh(new THREE.CapsuleGeometry(0.05, L, 4, 12).rotateX(Math.PI / 2), shiny(q < 0 ? 0xff5a36 : 0x19c8ff, 0.3), [q * (HW + 0.05), 0.09, -L / 2], false)); }
      for (let i = 0; i < 7; i++) { const a = new THREE.Mesh(new THREE.CircleGeometry(0.045, 3), flat(0x7a3a12)); a.rotation.set(-Math.PI / 2, 0, Math.PI / 2); a.scale.x = 2; a.position.set(x + (i - 3) * 0.14, 0.004, -4 - (3 - Math.abs(i - 3)) * 0.28); sc.add(a); }
      if (k) SPOTS.forEach(([px, pz]) => { const p = this.proto ??= pinMesh(), o = p.clone(); o.position.set(x + px, 0, pz); sc.add(o); });
    }
    sc.add(box(40, 0.012, 0.05, 0x22143f, [0, 0, 0.02], false), box(40, 1.9, 0.3, 0x3a1a72, [0, 1.75, -L + 0.4], false), box(40, 3, 0.2, 0x0c0518, [0, 1, -L - 1.6], false));
    for (let k = -1; k <= 1; k++) { const t = sign(k ? '加油' : '動動保齡球', k ? 3 : 6, 1.2, { fg: k ? '#19c8ff' : '#ffd21f', glow: true }); t.position.set(k * 6.5, 1.8, -L + 0.57); sc.add(t); }
    for (const [x, c1] of [[-6.1, 0xff4fa0], [6.1, 0x19c8ff]]) for (let i = 0; i < 5; i++) { sc.add(box(0.06, 0.06, 2.6, c1, [x, 2.3, 1 - i * 3.2], false)); const q = sc.children.at(-1); q.material = flat(c1); sc.add(glow(c1, 2.4, [x, 2.3, 1 - i * 3.2], 0.3)); }
    for (let i = 0; i < 26; i++) sc.add(glow([0xff6fa8, 0xffd21f, 0x7ad7ff][i % 3], rand(0.25, 0.6), [rand(-9, 9), rand(3.2, 5.5), rand(-14, -2)], 0.55));
    // 回球機
    sc.add(box(0.6, 0.5, 1.5, 0x5a2b9c, [-1.6 * this.side, 0.25, 1.9])); [0xff5a36, 0xffd21f, 0x3dff7c].forEach((k, i) => sc.add(mesh(new THREE.SphereGeometry(0.13, 22, 16), shiny(k, 0.1), [-1.6 * this.side, 0.6, 1.5 + i * 0.32])));
    this.me = new Avatar({ shirt: c.i ? 0x1c6fe0 : 0xe8431f, pants: 0x1f2440, trim: 0xffd21f, number: { text: '動', color: '#ffd21f' } }); sc.add(this.me.g);
    const map = paint(256, 128, (g, w, h) => { g.fillStyle = c.i ? '#1d5fd0' : '#d1206a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(255,255,255,${rand(0.05, 0.4)})`; g.lineWidth = rand(1, 5); g.beginPath(); const x = rand(0, w), y = rand(0, h); g.moveTo(x, y); g.bezierCurveTo(x + rand(-40, 40), y + 20, x + rand(-40, 40), y - 20, x + rand(-60, 60), y + rand(-30, 30)); g.stroke(); } });
    this.bm = mesh(new THREE.SphereGeometry(BR, 30, 22), shiny(0xffffff, 0.08, { map })); for (const [a, b] of [[0, 0.2], [0.28, 0.32], [-0.28, 0.32]]) this.bm.add(mesh(new THREE.SphereGeometry(0.017, 10, 8), flat(0x111111), [Math.sin(a) * BR, Math.cos(b) * BR * 0.98, Math.sin(b) * BR], false)); sc.add(this.bm);
    this.line = Array.from({ length: 12 }, (_, i) => { const o = new THREE.Mesh(new THREE.CircleGeometry(0.035, 14), flat(0x3dff7c, { transparent: true, opacity: 0.9 - i * 0.06 })); o.rotation.x = -Math.PI / 2; sc.add(o); return o; });
    this.pm = SPOTS.map(() => { const p = pinMesh(); sc.add(p); return p; }); this.fx = new Particles(sc, 160, 0.05); this.imp = new Impact(sc); this.rolls = []; this.frame = 0; this.first = null; this.t = 0; this.x = 0; this.stats = { strike: 0, spare: 0, best: 0 }; this.cz = 4.4; this.rack(); this.ready(); c.hud.hint('手垂下，往前往上送球'); this.hud();
  }
  get points() { return tally(this.rolls); }
  hud() { this.c.hud.score([{ k: '局', v: `${Math.min(N, this.frame + 1)}/${N}` }, { k: '第幾球', v: this.nth || 1 }, { k: '總分', v: this.points }]); }
  rack() { this.pins = SPOTS.map(([x, z]) => ({ x, z, vx: 0, vz: 0, up: true })); this.nth = 1; }
  ready() { this.state = 'ready'; this.ball = { x: 0, z: 0.1, vx: 0, vz: 0 }; }
  update(dt, events) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, b = this.ball, cam = stage.camera, s = this.side, throwing = this.arm.update(dt, this.state === 'ready' ? events : []);
    this.me.pose(m.pose); this.me.g.position.set(this.x - s * 0.55, 0, 0.75); this.me.g.updateMatrixWorld();
    if (this.state === 'ready') {
      this.x = damp(this.x, clamp(m.mode === 'touch' ? m.bodyX * 0.9 : (m.bodyX + m.lean * 0.7) * 1.2, -1, 1) * 0.42, 8, dt); this.me.world(m.hand === 'R' ? 16 : 15, this.bm.position); this.bm.position.y -= 0.09; this.bm.position.z -= 0.06; this.line.forEach((o, i) => { o.visible = true; o.position.set(this.x, 0.006, -0.5 - i * 0.55 - (t * 0.8 % 0.55)); });
      if (throwing && t > 0.6) { hud.hint(''); const side = Math.abs(throwing.side) < 0.25 ? 0 : throwing.side; Object.assign(b, { x: this.x, z: 0, vx: rand(-1, 1) * this.lv.err * 2, vz: -(7 + throwing.power * 4.5), hook: side * 0.5 }); this.state = 'roll'; this.t0 = t; this.hitN = 0; sfx.thud(); this.line.forEach(o => { o.visible = false; }); hud.toast(`${Math.round(-b.vz * 3.6)} km/h`, side ? '曲球' : '', ''); }
    } else if (this.state === 'roll') {
      for (let i = 0; i < 5; i++) {
        const h = dt / 5; b.vx += (b.hook || 0) * h; b.x += b.vx * h; b.z += b.vz * h;
        if (!b.gutter && Math.abs(b.x) > (this.lv.bumper ? HW - BR + 0.04 : HW) && b.z > -L - 1) { if (this.lv.bumper) { b.x = Math.sign(b.x) * (HW - BR + 0.04); b.vx *= -0.75; b.hook = 0; sfx.block(); } else { b.gutter = true; b.x = Math.sign(b.x) * (HW + 0.13); b.vx = 0; b.hook = 0; sfx.aww(); } }
        const n = simulate(b, this.pins, h); if (n) { if (!this.hitN) { stage.shake = 0.8; this.imp.hit(V(b.x, 0.25, b.z), 0xffe14a, 0.9); this.t1 = t; } this.hitN += n; sfx.pins(n); this.fx.burst(V(b.x, 0.3, b.z), 6, [0xffffff, 0xffd21f], 2.4); }
      }
      this.bm.position.set(b.x, b.gutter ? 0.02 : BR, b.z); this.bm.rotation.x += b.vz * dt / BR * 0.4; this.bm.visible = b.z > -L - 1.5;
      if ((this.hitN && t - this.t1 > 2) || (!this.hitN && b.z < -L - 1.6)) this.score();
    } else if (this.state === 'after' && t > this.at) this.next();
    this.pm.forEach((o, i) => { const p = this.pins[i], up = this.lift || 0; o.visible = !p.gone && !p.swept; o.position.set(p.x, p.up ? up : (p.fall || 0) * 0.05, p.z); if (p.up) o.quaternion.identity(); else o.quaternion.setFromAxisAngle(V(Math.cos(p.ax), 0, -Math.sin(p.ax)), (p.fall || 0) * 1.5); });
    // 鏡頭跟著球往前
    const go = this.state === 'roll' || this.state === 'after'; this.cz = damp(this.cz, go ? Math.max(-L + 4.6, b.z + 3.2) : 4.4, go ? 4 : 5, dt); cam.position.set(this.x * 0.5 + (go ? 0 : s * 0.35), go ? 1.55 : 1.95, this.cz); cam.lookAt(this.x * 0.25, 0.2, this.cz - 7.5); this.fx.update(dt); this.imp.update(dt, cam);
  }
  score() {
    const { hud, sfx } = this.c, down = this.pins.filter(p => !p.up && !p.counted), n = down.length, left = this.pins.filter(p => p.up).length, s = this.stats; down.forEach(p => { p.counted = true; }); this.rolls.push(n); s.best = Math.max(s.best, n); this.state = 'after'; this.at = this.t + 1.5;
    const strike = !left && this.nth === 1 || !left && n === 10; if (strike) { s.strike++; hud.toast('全倒', '', 'good'); sfx.fanfare(); } else if (!left) { s.spare++; hud.toast('補中', '', 'good'); sfx.gate(); } else hud.toast(n ? `倒 ${n} 瓶` : '洗溝', left && this.nth === 1 ? `還剩 ${left} 瓶` : '', n ? '' : 'bad');
    if (!left) for (let i = 0; i < 3; i++) this.fx.burst(V(rand(-1, 1), 1, -L + 1), 26, [0xffd21f, 0xff5a36, 0x19c8ff, 0xffffff], 4);
    const last = this.frame === N - 1; this.fresh = !left; this.over = false;
    if (last) { const f = this.fr = [...(this.fr || []), n]; if (f.length === 3 || (f.length === 2 && f[0] !== 10 && f[0] + f[1] < 10)) this.over = true; this.nth++; }
    else if (strike || this.nth === 2) { this.frame++; this.fresh = true; } else this.nth = 2; this.hud();
  }
  next() {
    this.bm.visible = true; if (this.over) { this.state = 'end'; const s = this.stats, p = this.points; this.c.finish({ win: p >= 60, title: p >= 110 ? '保齡球高手' : p >= 60 ? '手感不錯' : '再丟一場', score: p, stats: [['全倒', `${s.strike} 次`], ['補中', `${s.spare} 次`], ['單球最多', `${s.best} 瓶`]] }); return; }
    if (this.fresh) { const n = this.nth; this.rack(); if (this.frame === N - 1 && this.fr) this.nth = n; } else this.pins.forEach(p => { if (!p.up) p.swept = p.gone = true; }); this.ready(); this.hud();
  }
}
