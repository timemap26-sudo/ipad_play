import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, pick, crowd, grain, glow, beam, sign, Particles, Impact, Trail, TimingRing, Avatar, bush } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), MOUND = -17.6, FENCE = 108;
const LEVEL = [{ s: 1.25, kinds: 2 }, { s: 1, kinds: 4 }, { s: 0.8, kinds: 5 }];
const KINDS = [{ n: '直球', T: 0.95, k: 138, bx: 0, by: 0 }, { n: '慢速球', T: 1.3, k: 105, bx: 0, by: -0.15 }, { n: '曲球', T: 1.2, k: 115, bx: 0.5, by: -0.75 }, { n: '滑球', T: 1.02, k: 128, bx: -0.75, by: -0.1 }, { n: '火球', T: 0.78, k: 156, bx: 0, by: 0.1 }];

export function stadium(sc, { night = false, title = night ? '投球挑戰' : '全壘打賽' } = {}) {
  const turf = (c, n) => grain(c, ['#2f8a40', '#7cc46a', '#1f7434'], [n, n]), soil = n => grain('#c58a55', ['#a86d3c', '#e0ab78', '#8f5a30'], [n, n]);
  const grass = mat(0xffffff, { map: turf('#4aab55', 0.12) }), dirtM = mat(0xffffff, { map: soil(6) }), dirtS = mat(0xffffff, { map: soil(2) });
  sc.add(ground(420, 420, 0xffffff, [0, -0.04, -60], turf('#3f9b4a', 70)));
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.RingGeometry(38 + i * 11, 43.5 + i * 11, 48, 1, Math.PI * 0.22, Math.PI * 0.56), grass); r.rotation.x = -Math.PI / 2; r.position.y = -0.025; sc.add(r); }
  const dirt = new THREE.Mesh(new THREE.CircleGeometry(31, 48, Math.PI * 0.22, Math.PI * 0.56), dirtM); dirt.rotation.x = -Math.PI / 2; dirt.position.set(0, -0.015, 1); dirt.receiveShadow = true; sc.add(dirt);
  const inf = ground(19, 19, 0xffffff, [0, -0.005, -19], grain('#4aab55', ['#2f8a40', '#7cc46a'], [5, 5], { stripes: '#55b861' })); inf.rotation.z = Math.PI / 4; sc.add(inf);
  const home = new THREE.Mesh(new THREE.CircleGeometry(4, 32), dirtS); home.rotation.x = -Math.PI / 2; home.receiveShadow = true; sc.add(home);
  const md = mesh(new THREE.CylinderGeometry(1.5, 2.6, 0.28, 24), dirtS, [0, 0.1, MOUND], false); md.receiveShadow = true; sc.add(md);
  const plate = new THREE.Mesh(new THREE.CircleGeometry(0.3, 5), flat(0xffffff)); plate.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); plate.position.y = 0.012; sc.add(plate);
  for (const s of [-1, 1]) {
    const l = ground(0.12, 112, 0xffffff, [s * 39.6, 0.006, -39.6]); l.rotation.z = -s * Math.PI / 4; sc.add(l);
    for (const [w, d, x, z] of [[0.06, 1.8, 0.55, 0], [0.06, 1.8, 1.75, 0], [1.25, 0.06, 1.15, 0.9], [1.25, 0.06, 1.15, -0.9]]) sc.add(ground(w, d, 0xffffff, [s * x, 0.012, z]));
    sc.add(box(0.7, 0.1, 0.7, 0xffffff, [s * 19.4, 0.04, -19.4]));
    const pole = box(0.35, 15, 0.35, 0xffd21f, [s * 77, 7.5, -77], false); sc.add(pole);
  }
  sc.add(box(0.7, 0.1, 0.7, 0xffffff, [0, 0.04, -38.8]));
  // 外野全壘打牆
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(FENCE, FENCE, 3.4, 48, 1, true, Math.PI * 0.75, Math.PI * 0.5), mat(0x15533a, { side: THREE.DoubleSide })); wall.position.y = 1.7; sc.add(wall);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(FENCE, FENCE, 0.35, 48, 1, true, Math.PI * 0.75, Math.PI * 0.5), flat(0xffd21f, { side: THREE.DoubleSide })); top.position.y = 3.5; sc.add(top);
  const rows = []; const pts = [-44, -26, -9, 9, 26, 44].map(a => [Math.sin(a * Math.PI / 180) * 113, -Math.cos(a * Math.PI / 180) * 113]);
  for (let i = 0; i < 5; i++) { const mx = (pts[i][0] + pts[i + 1][0]) / 2, mz = (pts[i][1] + pts[i + 1][1]) / 2, l = Math.hypot(mx, mz); rows.push({ from: pts[i], to: pts[i + 1], y: 3.4, steps: 4, back: [mx / l * 2, mz / l * 2] }); }
  const cr = crowd(sc, rows, { base: night ? 0x2c3a66 : 0x8fa3b5 });
  // 牆上看板、看台後方的樹與燈塔
  ['動動運動會', '加油', '全壘打', '衝啊', '動動運動會'].forEach((t, i) => { const a = (i - 2) * 0.33, k = sign(t, 20, 2.7, { fg: i % 2 ? '#14162b' : '#fff', bg: i % 2 ? '#ffd21f' : ['#d8232a', '#1c6fe0', '#1c6fe0'][i >> 1] }); k.position.set(Math.sin(a) * (FENCE - 1.3), 1.65, -Math.cos(a) * (FENCE - 1.3)); k.rotation.y = -a; sc.add(k); });
  if (!night) for (let i = 0; i < 26; i++) { const a = (i - 12.5) * 0.09, t = bush(rand(5, 8), pick([0x3f8f45, 0x5aa550, 0x2f7a48])); t.position.set(Math.sin(a) * rand(140, 158), -1, -Math.cos(a) * rand(140, 158)); sc.add(t); }
  else for (let i = 0; i < 34; i++) { const h = rand(14, 46), x = (i - 16.5) * 9 + rand(-2, 2), b = box(rand(6, 9), h, 6, pick([0x1a2558, 0x202c66, 0x162050]), [x, h / 2, -168], false); b.material.fog = false; sc.add(b); for (let k = 0; k < 7; k++) sc.add(mesh(new THREE.PlaneGeometry(1, 1.3), flat(0xffe9a8, { fog: false }), [x + pick([-2, 0, 2]), rand(8, Math.max(9, h - 2)), -164.9], false)); }
  for (const x of [-62, 62]) { sc.add(box(1.3, 34, 1.3, 0xdfe6ea, [x, 17, -122], false)); const p = mesh(new THREE.BoxGeometry(17, 9, 1), flat(0x2a3148, { fog: false }), [x, 37, -121], false); sc.add(p); for (let i = 0; i < 12; i++) { const X = x + (i % 4 - 1.5) * 4, Y = 37 + (Math.floor(i / 4) - 1) * 2.8; sc.add(mesh(new THREE.CircleGeometry(1.15, 16), flat(0xfffbe0, { fog: false }), [X, Y, -120.3], false)); } sc.add(glow(0xfff1c0, night ? 52 : 26, [x, 37, -119], night ? 0.75 : 0.35)); if (night) sc.add(beam(0xcfe0ff, 26, 120, [x, 37, -121], [x * 0.1, 0, -20], 0.1)); }
  const by = night ? 29 : 21, board = box(34, 13, 1, 0x112a22, [0, by, -128], false); sc.add(board, box(1, by, 1, 0x112a22, [-13, by / 2, -128], false), box(1, by, 1, 0x112a22, [13, by / 2, -128], false));
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 390; const x = cv.getContext('2d'); x.fillStyle = '#ffd21f'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 190px "Chiron GoRound TC", "PingFang TC", sans-serif'; x.fillText(title, 512, 205, 980);
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; const face = new THREE.Mesh(new THREE.PlaneGeometry(33, 12.6), flat(0xffffff, { map: tx, transparent: true, fog: false })); face.position.set(0, by, -127.3); sc.add(face);
  return cr;
}
export const makeBaseball = () => {
  const b = mesh(new THREE.SphereGeometry(0.075, 22, 16), shiny(0xffffff, 0.55, { emissive: 0x555555 }));
  for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 6, 20), flat(0xd8232a)); r.position.x = s * 0.047; r.rotation.y = Math.PI / 2; b.add(r); } return b;
};

export default class Baseball {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; this.wind = 1.25; this.scenery(s, sc);
    this.side = m.side;
    this.me = new Avatar({ shirt: 0xf6f6f2, pants: 0xf6f6f2, cap: c.i ? 0x1c6fe0 : 0xc8202f, shoes: 0x1a1a1a, trim: c.i ? 0x1c6fe0 : 0xc8202f, number: { text: '24', color: c.i ? '#1c6fe0' : '#c8202f' } }); this.me.g.position.set(-this.side * 1.05, 0, 0.55); sc.add(this.me.g);
    this.pit = new Avatar({ shirt: 0x1d3f8f, pants: 0xe9e9e4, cap: 0x1d3f8f, shoes: 0x1a1a1a }); this.pit.g.rotation.y = Math.PI; this.pit.g.position.set(0, 0.24, MOUND); sc.add(this.pit.g); this.pp = newPose();
    // 外野手
    for (const [x, z] of [[-42, -62], [0, -78], [42, -62], [-14, -34], [15, -34]]) { const f = new Avatar({ shirt: 0x1d3f8f, pants: 0xe9e9e4, cap: 0x1d3f8f }); f.pose(makePose(newPose(), { crouch: 0.4, hr: [0.2, 0.1, -0.3], hl: [-0.2, 0.1, -0.3], stance: 0.3 })); f.g.position.set(x, 0, z); f.g.rotation.y = Math.PI; sc.add(f.g); }
    const bg = this.bat = new THREE.Group(); bg.add(mesh(new THREE.CylinderGeometry(0.043, 0.02, 0.88, 12), shiny(0xd9a05b, 0.3), [0, 0.42, 0]), mesh(new THREE.SphereGeometry(0.043, 12, 8), shiny(0xd9a05b, 0.3), [0, 0.86, 0]), mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 10), mat(0x7a4a22), [0, -0.02, 0])); sc.add(bg);
    this.swingT = -9; this.batDir = V(0, 1, 0);
    // 雙手握在棒上
    this.me.arm = J => { const p = this.gripL; if (!p) return; const a = V(-0.4, -1, 0.3), b = V(0.4, -1, 0.3); ik(J[11], p, 0.28, 0.26, a, J[13], J[15]); ik(J[12], p, 0.28, 0.26, b, J[14], J[16]); };
    this.ball = makeBaseball(); sc.add(this.ball); this.v = V(0, 0, 0); this.trail = new Trail(sc, 0xffffff, 0.07, 22, 0.55); this.fx = new Particles(sc, 140, 0.07); this.ring = new TimingRing(sc, 0.27);
    this.fire = new Particles(sc, 200, 0.6); this.imp = new Impact(sc);
    this.t = 0; this.n = 0; this.total = 10; this.stats = { hr: 0, hits: 0, far: 0, sum: 0, streak: 0, bestStreak: 0, pts: 0 };
    this.camP = V(this.side * (c.players > 1 ? -0.2 : 0.35), 1.75, c.players > 1 ? 5.1 : 4.6); this.look = V(0, 1.15, -12); s.setFov(40); s.camera.position.copy(this.camP); s.camera.lookAt(this.look);
    this.state = 'wait'; this.at = 1.2; this.ball.visible = false; this.hud();
  }
  scenery(s, sc) { s.sky('#1f7ddb', '#d9effa', 110, 420, { sunY: 0.24 }); s.light({ dir: [8, 12, 5], area: 6, center: [0, 0, 0] }); this.crowd = stadium(sc); }
  done() { return this.n >= this.total; }
  end() { const s = this.stats; this.c.finish({ win: s.hr >= 3, title: s.hr >= 6 ? '全壘打王' : s.hr >= 3 ? '強打者' : '練習結束', score: s.pts, stats: [['全壘打', `${s.hr} 支`], ['安打', `${s.hits} 支`], ['最遠距離', `${s.far} 公尺`], ['最長連發', `${s.bestStreak} 支`]] }); }
  get points() { return this.stats.pts; }
  hud() { this.c.hud.score([...(this.c.players > 1 ? [{ k: '分數', v: this.stats.pts }] : []), { k: '全壘打', v: this.stats.hr }, { k: '最遠', v: `${this.stats.far}`, s: '公尺' }, { k: '剩餘', v: this.total - this.n, s: '球' }]); }
  windup() { this.state = 'windup'; this.n++; this.w0 = this.t; const R = (a, b) => a + this.c.rng() * (b - a); this.kind = KINDS[Math.floor(this.c.rng() * this.lv.kinds)]; this.T = this.kind.T * this.lv.s; this.plate = V(R(-0.2, 0.2), R(0.75, 1.15), 0); this.swung = false; this.q = null; this.hud(); }
  ballAt(k) { const a = this.from, b = this.plate, c = Math.sin(Math.min(k, 1) * Math.PI), kd = this.kind; return V(a.x + (b.x - a.x) * k + kd.bx * c * 0.5, a.y + (b.y - a.y) * k + c * (0.32 - kd.by * 0.5), a.z + (b.z - a.z) * k); }
  after(d) { this.state = 'after'; this.at = this.t + d; this.ring.hide(); }
  hit(q) {
    const { hud, sfx, stage } = this.c, off = q.off, a = Math.abs(off), ql = clamp(1 - a / 0.2, 0, 1), perfect = a < 0.065;
    const ang = clamp(off / 0.2, -1, 1) * 58 * this.side * Math.PI / 180;
    const sp = 23 + ql * 13 + q.e.power * 5 + (perfect ? 4 : 0), el = (perfect ? rand(26, 33) : rand(28 - (1 - ql) * 34, 32 + (1 - ql) * 26)) * Math.PI / 180;
    this.ball.position.copy(this.plate); this.v.set(Math.sin(ang) * Math.cos(el) * sp, Math.sin(el) * sp, -Math.cos(ang) * Math.cos(el) * sp);
    this.state = 'fly'; this.f0 = this.t; this.ang = ang; this.foul = Math.abs(ang) > Math.PI / 4; this.first = null; this.over = false; this.perfect = perfect; this.trail.clear();
    sfx.bat(ql); this.imp.hit(this.plate, perfect ? 0xffe14a : 0xffffff, perfect ? 1.4 : 0.7); this.fx.burst(this.plate, perfect ? 40 : 14, [0xffe14a, 0xffffff], perfect ? 6 : 3.5); stage.shake = perfect ? 1 : 0.4; if (perfect) hud.toast('正中球心', '', 'good'); this.ring.hide();
  }
  settle() {
    const { hud, sfx } = this.c, s = this.stats, p = this.first, d = Math.round(Math.hypot(p.x, p.z));
    if (this.foul) { hud.toast('界外球', this.ang * this.side < 0 ? '揮太早了' : '揮太晚了', 'bad'); sfx.aww(); s.streak = 0; }
    else if (this.over) {
      s.hr++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); s.far = Math.max(s.far, d); s.sum += d; s.pts += 500 + d * 2 + (s.streak - 1) * 200;
      hud.toast('全壘打', `${d} 公尺${s.streak > 1 ? `，連續 ${s.streak} 支` : ''}`, 'good'); sfx.fanfare(); this.crowd.cheer(1.6); this.boom = 5;
    } else if (d > 22) { s.hits++; s.streak = 0; s.far = Math.max(s.far, d); s.sum += d; s.pts += 100 + d; hud.toast(d > 80 ? '深遠安打' : '安打', `${d} 公尺`, 'good'); this.crowd.cheer(0.7); }
    else { s.streak = 0; hud.toast('滾地球', `${d} 公尺`, ''); }
    this.hud(); this.after(2);
  }
  update(dt, events) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, b = this.ball.position;
    if (this.state === 'wait' && t > this.at) this.windup();
    if (this.state === 'after' && t > this.at) {
      this.ball.visible = false; this.trail.clear();
      if (this.done()) { this.state = 'end'; this.end(); return; }
      this.state = 'wait'; this.at = t + 0.8;
    }
    // 投手動作
    const w = this.state === 'windup' ? (t - this.w0) / this.wind : this.state === 'pitch' || this.state === 'fly' ? 1.2 : 0;
    const up = clamp(w * 2, 0, 1), th = clamp((w - 0.72) / 0.28, 0, 1);
    makePose(this.pp, { hr: w <= 0 ? [0.08, 0.32, -0.25] : [0.35 + 0.15 * up - th * 0.45, 0.35 + up * 0.5 - th * 0.75, 0.25 * up - th * 0.75], hl: [-0.1 - up * 0.2, 0.32 + up * 0.1 - th * 0.2, -0.3 - up * 0.15 + th * 0.2], twist: -0.7 * up + th * 1.1, pitch: th * 0.7, stepL: -Math.sin(clamp(w, 0, 1) * Math.PI) * 0.4 - th * 0.35, stance: 0.16 });
    this.pit.pose(this.pp);
    if (this.state === 'windup') { this.pit.g.updateMatrixWorld(); this.pit.world(16, b); this.ball.visible = true; if (w >= 0.86) { this.state = 'pitch'; this.from = b.clone(); this.p0 = t; this.trail.clear(); hud.hint(''); } }
    if (this.state === 'windup' && this.n <= 2) hud.hint('等黃圈縮到白圈再揮棒');

    for (const e of events) if (e.type === 'swing') {
      const ok = m.mode === 'touch' || e.vx * this.side < 0; // 忽略往後引棒
      if (!ok || t - this.swingT < 0.5) continue;
      if (this.state === 'pitch' && !this.swung) {
        const off = t - e.age - m.latency - (this.p0 + this.T); if (off < -this.T * 0.6) continue;
        this.swung = true; this.swingT = t; sfx.whoosh(); if (Math.abs(off) < 0.2) this.q = { e, off }; else this.missWhy = off < 0 ? '揮太早' : '揮太晚';
      } else if (this.state === 'wait' || this.state === 'windup') { this.swingT = t; sfx.whoosh(); }
    }
    if (this.state === 'pitch') {
      const k = (t - this.p0) / this.T; b.copy(this.ballAt(Math.min(k, 1.09))); this.trail.push(b); this.ring.show(this.plate, (1 - k) * this.T, this.T * 0.95, stage.camera);
      if (this.q && k >= 0.97) this.hit(this.q);
      else if (k > 1.07 + (0.2 + m.latency) / this.T) { // 等延遲的揮棒資料
        sfx.mitt(); this.stats.streak = 0; this.hud(); hud.toast(this.swung ? '揮空' : '沒有揮棒', this.swung ? this.missWhy : `${this.kind.n} ${this.kind.k} km/h`, 'bad'); this.ball.visible = false; this.after(1.5);
      }
    }
    if (this.state === 'fly' || (this.state === 'after' && this.first && this.ball.visible)) {
      const sdt = dt * 1.35; this.v.y -= 9.8 * sdt; b.addScaledVector(this.v, sdt); const d = Math.hypot(b.x, b.z);
      if (!this.over && !this.first && !this.foul && d > FENCE && b.y > 3.6) this.over = true;
      if (!this.over && d > FENCE - 0.4 && this.v.lengthSq() > 1) { this.v.x *= -0.25; this.v.z *= -0.25; b.setLength(Math.min(b.length(), FENCE - 0.6)); }
      if (b.y < 0.08) { b.y = 0.08; if (!this.first) this.first = b.clone(); this.v.y *= -0.45; this.v.x *= 0.7; this.v.z *= 0.7; this.fx.burst(b, 6, [0xd9b48a], 2); }
      if (this.state === 'fly' && (this.first || (this.over && b.y < 5 && this.v.y < 0))) { this.first ??= b.clone(); this.settle(); }
      this.trail.push(b); this.ball.scale.setScalar(clamp(b.distanceTo(stage.camera.position) / 14, 1, 5)); this.trail.w = 0.07 * this.ball.scale.x;
    } else { this.ball.scale.setScalar(1.15); this.trail.w = 0.07; }
    if (this.boom > 0 && Math.random() < dt * 5) { this.boom -= 1; const p = V(rand(-45, 45), rand(28, 48), -115); this.fire.burst(p, 38, pick([[0xff5a4a, 0xffd21f], [0x5ad1ff, 0xffffff], [0xff8ad0, 0xffffff]]), 15, { up: 2, g: 7, life: 1.5 }); sfx.kick(); }

    // 球棒
    const sw = clamp((t - this.swingT) / 0.24, 0, 1), s = this.side, on = t - this.swingT < 0.6;
    const h = (a, b2) => (a + b2) / 2, J = m.pose, cx = h(J[15].x, J[16].x), cy = h(J[15].y, J[16].y), cz = h(J[15].z, J[16].z);
    const rest = V(clamp(cx, -0.35, 0.35) * 0.5 + s * 0.24, clamp(cy, 0.25, 0.62), clamp(cz, -0.3, 0) * 0.5 - 0.12);
    const ang = s * (2.2 - sw * 3.6);
    const grip = on ? V(Math.sin(ang) * 0.28, 0.3, -Math.cos(ang) * 0.36) : rest;
    this.grip = this.grip ? this.grip.lerp(grip, 1 - Math.exp(-30 * dt)) : grip; this.gripL = this.grip.clone();
    makePoseTwist(this, m.pose, on ? s * (0.7 - sw * 1.5) : s * 0.5); this.me.g.updateMatrixWorld(); const gp = this.me.world(m.hand === 'R' ? 16 : 15);
    const dir = on ? V(Math.sin(ang) * 1, -0.12, -Math.cos(ang)) : V(s * 0.45, 1, 0.45 + Math.sin(t * 5) * 0.06);
    this.batDir.lerp(dir.normalize(), 1 - Math.exp(-(on ? 45 : 14) * dt)).normalize(); this.bat.position.copy(gp); this.bat.quaternion.setFromUnitVectors(V(0, 1, 0), this.batDir);

    // 鏡頭
    const cam = stage.camera, far = (this.state === 'fly' && t - this.f0 > 0.25) || (this.state === 'after' && this.first && this.ball.visible);
    const cp = far ? V(b.x * 0.42, Math.max(3.5, b.y * 0.55 + 3), b.z * 0.5 + 9) : this.camP, lk = far ? b : V(0, 1.15, -12), kk = far ? 3.2 : 5;
    this.cp = (this.cp || this.camP.clone()).lerp(cp, 1 - Math.exp(-kk * dt)); this.look.lerp(lk, 1 - Math.exp(-(far ? 7 : 5) * dt)); cam.position.copy(this.cp); cam.lookAt(this.look);
    if (this.state !== 'fly' && !(this.state === 'after' && this.first)) this.first = null;
    this.fx.update(dt); this.imp.update(dt, cam); this.fire.update(dt); this.trail.update(cam); this.crowd.update(dt, t);
  }
}
const tw = newPose();
function makePoseTwist(g, pose, a) { // 揮棒時轉動上半身
  const c = Math.cos(a), s = Math.sin(a); pose.forEach((p, i) => { const up = i < 23; tw[i].set(up ? p.x * c - p.z * s : p.x, p.y, up ? p.x * s + p.z * c : p.z); }); g.me.pose(tw);
}
