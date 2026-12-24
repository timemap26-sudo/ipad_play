import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, pick, crowd, paint, grain, sign, only, Particles, Impact, Trail, TimingRing, Avatar, tree, bush } from '../stage.js';
import { P, newPose, makePose } from '../pose.js';

const G = 9.8, R = 0.075, PZ = 11.3, OZ = -11.4, LEVEL = [{ v: 3.0, err: 0.16, T: 1.75 }, { v: 4.0, err: 0.09, T: 1.5 }, { v: 5.1, err: 0.04, T: 1.25 }];
const V = (x, y, z) => new THREE.Vector3(x, y, z), PT = ['0', '15', '30', '40'];

export function makeRacket(color = 0xd6322b) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.3, 8), mat(0x222222), [0, 0.13, 0]));
  const hoop = mesh(new THREE.TorusGeometry(0.155, 0.016, 8, 28), shiny(color, 0.25), [0, 0.47, 0]); hoop.scale.y = 1.2; g.add(hoop);
  const net = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), mat(0xffffff, { transparent: true, opacity: 0.45, side: THREE.DoubleSide })); net.position.y = 0.47; net.scale.y = 1.2; g.add(net);
  return g;
}

// 球場：full = 兩端都有看台（對戰時兩個人從兩邊看）
function court(sc, full) {
    const clay = c => grain(c, ['#ffb28a', '#8f3518', '#f08a5c'], [6, 9], { n: 3200 });
    sc.add(ground(160, 160, 0xffffff, [0, -0.03, 0], grain('#3f8f54', ['#2f7a45', '#63b06b'], [30, 30])), ground(20, 38, 0xffffff, [0, -0.01, 0], clay('#c4502c')), ground(8.23, 23.77, 0xffffff, [0, 0, 0], clay('#df7044')));
    const line = (w, d, x, z) => { const l = ground(w, d, 0xffffff, [x, 0.012, z]); sc.add(l); };
    for (const x of [-4.115, 4.115]) line(0.07, 23.8, x, 0);
    for (const z of [-11.885, 11.885]) line(8.3, 0.09, 0, z);
    for (const z of [-6.4, 6.4]) line(8.23, 0.06, 0, z);
    line(0.06, 12.8, 0, 0);
    // 球網
    const tx = paint(32, 32, g => { g.clearRect(0, 0, 32, 32); g.strokeStyle = '#16211c'; g.lineWidth = 3; g.strokeRect(0, 0, 32, 32); }, [100, 9]);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.9), mat(0xffffff, { map: tx, transparent: true, side: THREE.DoubleSide })); net.position.y = 0.45; sc.add(net);
    sc.add(box(10.4, 0.07, 0.03, 0xffffff, [0, 0.92, 0]), box(0.05, 0.9, 0.03, 0xffffff, [0, 0.45, 0]));
    for (const x of [-5.2, 5.2]) sc.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.05, 14), shiny(0x24463a, 0.3), [x, 0.52, 0]), mesh(new THREE.SphereGeometry(0.075, 14, 10), shiny(0xffd21f, 0.3), [x, 1.08, 0]));
    // 裁判椅與裁判、遮陽傘
    sc.add(box(0.8, 0.08, 0.8, 0xffffff, [6.6, 1.5, 0]), box(0.08, 0.9, 0.8, 0xffffff, [7, 1.95, 0]));
    for (const [x, z] of [[6.25, -0.35], [6.25, 0.35], [6.95, -0.35], [6.95, 0.35]]) sc.add(box(0.07, 1.5, 0.07, 0xffffff, [x, 0.75, z]));
    const ump = new Avatar({ shirt: 0x1d3f8f, pants: 0xf2efe6, cap: 0xffffff }); ump.pose(makePose(newPose(), { hr: [0.2, 0, -0.3], hl: [-0.2, 0, -0.3], crouch: 1, stepL: -0.4, stepR: -0.4 })); ump.g.position.set(6.7, 1.12, 0); ump.g.rotation.y = Math.PI / 2; sc.add(ump.g);
    const um = mesh(new THREE.ConeGeometry(1.15, 0.5, 8), mat(0xffd21f, { flatShading: true }), [6.8, 3.25, 0]); sc.add(um, box(0.05, 2, 0.05, 0xffffff, [7.1, 2.3, 0]));
    // 場邊長椅與球袋
    for (const z of [-3, 3]) sc.add(box(0.6, 0.08, 1.8, 0xf2efe6, [6.7, 0.45, z]), box(0.1, 0.42, 1.6, 0x8a6a48, [6.7, 0.21, z]), box(0.35, 0.35, 0.8, z < 0 ? 0xe5482d : 0x1c6fe0, [6.7, 0.66, z]));
    const ends = full ? [-1, 1] : [-1], len = full ? 15 : 8, rows = [];
    for (const d of ends) {
      const z = d * 19 + (full && d > 0 ? 6 : 0); rows.push({ from: [-12, z], to: [12, z], y: 1.3, steps: 6, back: [0, d] }); sc.add(box(24, 1.5, 0.2, 0x174636, [0, 0.75, z - d * 0.8]));
      ['全民運動', '動動運動會', '加油'].forEach((t, i) => { const k = sign(t, 6, 0.95, { fg: '#fff', bg: ['#1c6fe0', '#174636', '#e8431f'][i] }); k.position.set((i - 1) * 7.6, 0.78, z - d * 0.92); if (d > 0) k.rotation.y = Math.PI; sc.add(k); });
      for (const x of [-15, 15]) sc.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 11, 8), mat(0xdfe6ea), [x, 5.5, z + d * 2], false), mesh(new THREE.BoxGeometry(3, 1.5, 0.3), flat(0xffffee), [x, 11.4, z + d * 2], false));
      for (let i = 0; i < 18; i++) { const tr = i % 3 ? bush(rand(1.8, 3), pick([0x4f9a45, 0x6fae4a, 0x3c8a50])) : tree(rand(1.9, 3), 0x2f7347); tr.position.set(-34 + i * 4 + rand(-1, 1), 0, z + d * rand(10, 14)); sc.add(tr); }
    }
    rows.push({ from: [-11.5, -15], to: [-11.5, len], y: 0.5, steps: 5, back: [-1, 0] }, { from: [11.5, len], to: [11.5, -15], y: 0.5, steps: 5, back: [1, 0] });
    return crowd(sc, rows, { base: 0x1f5d48 });
}
const makeBall = () => mesh(new THREE.SphereGeometry(R, 20, 14), shiny(0xe2ff3b, 0.6, { emissive: 0x6a7a00 }));
// 一步物理；落地時回傳 true
function step(p, v, dt) { v.y -= G * dt; p.addScaledVector(v, dt); if (p.y < R && v.y < 0) { p.y = R; v.y *= -0.76; v.x *= 0.86; v.z *= 0.86; return true; } return false; }
// 從 p 打到落點；若會掛網就拉高弧線
function launch(p, v, land, T) {
  for (let i = 0; i < 12; i++, T *= 1.07) {
    v.set((land.x - p.x) / T, (R - p.y + 0.5 * G * T * T) / T, (land.z - p.z) / T);
    const tn = -p.z / v.z; if (tn < 0 || tn > T) break;
    if (p.y + v.y * tn - 0.5 * G * tn * tn > 1.12) break;
  }
}
function predict(from, vel, z) { const p = from.clone(), v = vel.clone(), s = Math.sign(z - p.z); let t = 0; while ((z - p.z) * s > 0 && t < 5) { step(p, v, 1 / 120); t += 1 / 120; } return { t, p }; }
// 擊球落點：早揮晚揮決定左右，但都留在界內；只有高手難度揮得很偏才可能出界
function aimShot(off, q, perfect, side, foeX, level) {
  if (perfect) return (foeX > 0 ? -1 : 1) * rand(2.5, 3.3);
  const x = clamp(off / 0.24, -1, 1) * 3 * side; return q < 0.08 && Math.random() < [0, 0, 0.3][level] ? 5 * Math.sign(x || 1) : x;
}

export default class Tennis {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene;
    this.lv = LEVEL[c.level]; this.t = 0; m.touchStyle = 'one';
    s.sky('#2f8fe0', '#d3eefb', 60, 170); s.light({ dir: [-7, 13, 7], area: 7, center: [0, 0, 9] }); s.setFov(44);
    this.crowd = court(sc, false);
    this.me = new Avatar({ shirt: 0xffffff, pants: 0x1d3f8f, cap: 0xffd21f, shorts: true, trim: 0x1d3f8f, number: { text: '1', color: '#1d3f8f' } }); this.me.g.position.set(0, 0, PZ + 0.35); sc.add(this.me.g);
    this.op = new Avatar({ shirt: 0xe5482d, pants: 0xffffff, cap: 0xffffff, shorts: true, hair: 0x5b3a1e }); this.op.g.rotation.y = Math.PI; this.op.g.position.set(0, 0, OZ - 0.3); sc.add(this.op.g);
    this.racket = makeRacket(0xffd21f); this.opRacket = makeRacket(0xe5482d); sc.add(this.racket, this.opRacket);
    this.opPose = newPose(); this.opSwing = -9;

    this.ball = makeBall(); sc.add(this.ball);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), flat(0x000000, { transparent: true, opacity: 0.35 })); this.shadow.rotation.x = -Math.PI / 2; sc.add(this.shadow);
    this.v = V(0, 0, 0); this.trail = new Trail(sc, 0xf4ffb0, 0.06, 14); this.fx = new Particles(sc, 90, 0.05); this.ring = new TimingRing(sc, 0.32); this.imp = new Impact(sc);
    this.pts = [0, 0]; this.games = [0, 0]; this.stats = { win: 0, best: 0, perfect: 0, power: 0 }; this.rally = 0; this.server = 0; this.tx = 0;
    this.cam = V(0, 3.1, PZ + 5.9); s.camera.position.copy(this.cam);
    this.next(0.6); this.hud();
  }
  hud() {
    const [a, b] = this.pts, d = a >= 3 && b >= 3;
    const f = (x, y) => d ? (x > y ? 'AD' : x === y ? '40' : '–') : PT[Math.min(x, 3)];
    this.c.hud.score([{ k: '你', v: f(a, b), s: `${this.games[0]} 局` }, { k: '對手', v: f(b, a), s: `${this.games[1]} 局` }]);
  }
  next(delay) { this.state = 'wait'; this.at = this.t + delay; this.ring.hide(); }
  serve() {
    this.rally = 0; this.trail.clear(); this.swingQ = null;
    if (this.server === 0) { this.state = 'myServe'; this.v.set(0, 0, 0); this.c.hud.hint('揮拍發球'); }
    else {
      this.op.g.position.x = rand(-1.5, 1.5); this.ball.position.set(this.op.g.position.x, 2.5, OZ + 0.2); this.opSwing = this.t; this.c.sfx.racket(0.4);
      this.fly(V(rand(-2.2, 2.2), 0, rand(4.8, 5.8)), this.lv.T * 0.72); this.incoming();
    }
  }
  fly(land, T) { launch(this.ball.position, this.v, land, T); this.bounces = 0; this.trail.clear(); }
  step(p, v, dt) { return step(p, v, dt); }
  predict(z) { const r = predict(this.ball.position, this.v, z); return { t: this.t + r.t, p: r.p }; }
  incoming() { // 球飛向玩家
    this.state = 'toMe'; const h = this.predict(PZ - 0.25); this.hitT = h.t; this.hitP = h.p; this.hitP.y = clamp(h.p.y, 0.5, 1.7);
    this.lead = Math.min(1.3, h.t - this.t); this.tx = h.p.x - this.c.motion.side * 0.68;
  }
  outgoing() { // 球飛向對手
    this.state = 'toOp'; const h = this.predict(OZ + 0.2); this.opT = h.t; this.opP = h.p; this.tx = this.me.g.position.x * 0.35; this.ring.hide();
    this.opReach = Math.abs(h.p.x - this.op.g.position.x) - 0.75 <= this.lv.v * (this.perfect ? 0.72 : 1) * Math.max(0, h.t - this.t - 0.22);
    this.opErr = Math.random() < this.lv.err * (1 + this.lastQ * 1.3 + this.rally * 0.04);
  }
  hit(e, off) {
    const m = this.c.motion, q = 1 - Math.abs(off) / 0.3, perfect = Math.abs(off) < 0.085; this.lastQ = q; this.perfect = perfect;
    this.ball.position.lerp(this.hitP, 0.5); this.rally++; this.stats.best = Math.max(this.stats.best, this.rally);
    const sp = Math.round(70 + e.power * 95 + q * 25); this.stats.power = Math.max(this.stats.power, sp);
    const x = aimShot(off, q, perfect, m.side, this.op.g.position.x, this.c.level); // 早揮拉向身體另一側，晚揮推向外側
    if (perfect) { this.stats.perfect++; this.c.hud.toast('完美擊球', `${sp} km/h`, 'good'); this.imp.hit(this.ball.position, 0xffe14a, 1.1); }
    const z = rand(-10.2, -7.8) + (1 - q) * 2, T = 1.5 - e.power * 0.42 - q * 0.16;
    this.fly(V(x, 0, z), T); this.fx.burst(this.ball.position, perfect ? 22 : 8, perfect ? [0xffe14a, 0xffffff] : [0xffffff], 3); this.c.sfx.racket(e.power);
    if (perfect) this.c.stage.shake = 0.5; this.outgoing();
  }
  point(w, why) {
    if (this.state === 'wait' || this.state === 'over') return;
    const { hud, sfx } = this.c; this.pts[w]++; if (w === 0) this.stats.win++;
    const [a, b] = this.pts; let done = false;
    if (Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) { this.games[w]++; this.pts = [0, 0]; this.server ^= 1; done = true; }
    if (w === 0) { this.crowd.cheer(1); } else sfx.aww();
    hud.toast(done ? (w ? '對手拿下一局' : '拿下一局') : why, done ? `局數 ${this.games[0]}:${this.games[1]}` : '', w ? 'bad' : 'good');
    this.hud(); this.next(done ? 2.2 : 1.7);
    if (this.games[w] === 2) { this.state = 'over'; this.at = this.t + 2.2; }
  }
  finish() {
    const s = this.stats, won = this.games[0] > this.games[1];
    this.c.finish({ win: won, title: won ? '贏得比賽' : '這場惜敗', score: s.win * 100 + s.perfect * 50 + s.best * 20 + (won ? 500 : 0), stats: [['局數', `${this.games[0]}:${this.games[1]}`], ['完美擊球', s.perfect], ['最長來回', `${s.best} 拍`], ['最快球速', `${s.power} km/h`]] });
  }
  update(dt, events) {
    const { motion: m, stage, sfx } = this.c, b = this.ball.position, t = this.t += dt;
    if (this.state === 'wait' && t > this.at) this.serve();
    if (this.state === 'over' && t > this.at) { this.state = 'end'; this.finish(); return; }

    for (const e of events) if (e.type === 'swing' && e.hand === m.hand) {
      sfx.whoosh(); const at = t - e.age - m.latency;
      if (this.state === 'myServe') {
        this.c.hud.hint(''); b.set(this.me.g.position.x + m.side * 0.3, 2.45, PZ - 0.2); this.lastQ = 0.4; this.perfect = false; this.rally = 1; sfx.racket(e.power);
        const sp = Math.round(90 + e.power * 100); this.stats.power = Math.max(this.stats.power, sp); this.c.hud.toast(`發球 ${sp} km/h`, '', '');
        this.fly(V(rand(-2.6, 2.6), 0, rand(-6, -4.9)), 1.12 - e.power * 0.35); this.outgoing();
      } else if (this.state === 'toMe' && !this.swingQ && at > this.hitT - 0.32 && at < this.hitT + 0.26) this.swingQ = { e, off: at - this.hitT };
    }
    if (this.swingQ && this.state === 'toMe' && t >= this.hitT - 0.05) { const q = this.swingQ; this.swingQ = null; this.hit(q.e, q.off); }

    const moving = this.state === 'toMe' || this.state === 'toOp' || (this.state === 'wait' && this.v.lengthSq() > 0.1);
    if (this.state === 'myServe') { b.set(this.me.g.position.x - m.side * 0.35, 1.15 + Math.sin(t * 5) * 0.06, PZ - 0.1); this.tx = 0; }
    else if (moving) {
      if (this.step(b, this.v, dt)) {
        this.bounces++; if (Math.abs(this.v.y) > 0.8) sfx.bounce(); this.fx.burst(b, 5, [0xe08a5c], 1.2, { up: 1, life: 0.4 });
        if (this.state === 'toOp' && this.bounces === 1 && (Math.abs(b.x) > 4.3 || b.z < -12.1)) this.point(1, '出界');
        if (this.state === 'toOp' && this.bounces === 2) this.point(0, '得分');
      }
      this.trail.push(b);
    }
    if (this.state === 'toMe') {
      this.ring.show(this.hitP, this.hitT + 0.0 - t, this.lead, stage.camera);
      if (t > this.hitT + 0.26 + m.latency) { this.point(1, '沒打到'); this.ring.hide(); }
    }
    // 對手
    const og = this.op.g.position, want = this.state === 'toOp' ? this.opP.x + 0.6 : 0;
    const dx = clamp(want - og.x, -this.lv.v * dt, this.lv.v * dt); if (this.state !== 'wait') og.x += this.state === 'toOp' ? dx : dx * 0.6;
    if (this.state === 'toOp' && t >= this.opT && this.opReach && this.bounces < 2) {
      this.opSwing = t; sfx.racket(0.3); b.y = Math.max(b.y, 0.6); this.rally++;
      if (this.opErr) { this.fly(V(rand(4.8, 6) * (Math.random() < 0.5 ? -1 : 1), 0, 8), 1.3); this.point(0, '對手失誤'); }
      else { this.fly(V(rand(-3.2, 3.2), 0, rand(6.6, 8.4)), Math.max(1.02, this.lv.T - this.rally * 0.025)); this.incoming(); }
    }
    const sw = clamp((t - this.opSwing) / 0.35, 0, 1), run = Math.min(1, Math.abs(dx) / dt / 2), ph = t * 13, k = sw < 1 ? sw : 0;
    makePose(this.opPose, { hr: [0.55 - k * 0.95, 0.3 + Math.sin(k * 3.1) * 0.35, -0.1 - Math.sin(k * 3.1) * 0.4], hl: [-0.3, 0.2, -0.25], crouch: 0.35 + Math.sin(t * 6) * 0.05, twist: sw < 1 ? 0.6 - sw * 1.2 : -Math.sign(dx) * run * 0.4, stepL: Math.sin(ph) * 0.3 * run, stepR: -Math.sin(ph) * 0.3 * run, stance: 0.24 });
    this.op.pose(this.opPose); this.hold(this.op, 14, 16, this.opRacket);
    // 玩家
    const g = this.me.g.position, ox = g.x; g.x = damp(g.x, this.tx, 5, dt); this.me.pose(m.pose);
    this.hold(this.me, m.hand === 'R' ? 14 : 13, m.hand === 'R' ? 16 : 15, this.racket);
    this.shadow.position.set(b.x, 0.02, b.z); this.shadow.scale.setScalar(clamp(1.3 - b.y * 0.14, 0.4, 1.3));
    this.cam.x = damp(this.cam.x, g.x * 0.55, 4, dt); stage.camera.position.copy(this.cam); stage.camera.lookAt(this.cam.x * 0.6, 0.75, -1);
    this.fx.update(dt); this.imp.update(dt, stage.camera); this.trail.update(stage.camera); this.crowd.update(dt, t);
  }
  hold(av, el, wr, r) { hold(av, el, wr, r); }
}
// 球拍順著前臂方向
function hold(av, el, wr, r) {
  av.g.updateMatrixWorld(); const a = av.world(el), w = av.world(wr); r.position.copy(w); a.subVectors(w, a).normalize(); a.y += 0.35; r.quaternion.setFromUnitVectors(V(0, 1, 0), a.normalize());
}

/** 雙人對打：同一個球場，兩個人各從自己那端看。d = 站在哪一端（1 近、-1 遠） */
export class Versus {
  constructor(c) {
    this.c = c; const [a, b] = c.stages, sc = a.scene; b.scene.environment = null; b.scene = sc; this.t = 0; this.goal = 7;
    a.sky('#2f8fe0', '#d3eefb', 60, 170); a.light({ dir: [-7, 15, 3], area: 14 }); this.crowd = court(sc, true);
    this.pl = [0, 1].map(i => {
      const d = i ? -1 : 1, stage = c.stages[i], m = c.motions[i], col = i ? 0x1c6fe0 : 0xe8431f, av = new Avatar({ shirt: col, pants: 0xffffff, cap: i ? 0xffffff : 0xffd21f, shorts: true, long: !!i, hair: i ? 0x5b3a1e : 0x2b1d16, number: { text: `${i + 1}`, color: '#fff' } });
      m.touchStyle = 'one'; av.g.position.set(0, 0, d * (PZ + 0.35)); av.g.rotation.y = i ? Math.PI : 0; const racket = makeRacket(col); sc.add(av.g, racket); stage.setFov(44); stage.camera.layers.enable(1 + i);
      return { i, d, m, stage, av, racket, hud: c.huds[i], ring: new TimingRing(sc, 0.32, 1 + i), tx: 0, cx: 0, pts: 0, perfect: 0, power: 0, aces: 0 };
    });
    this.ball = makeBall(); sc.add(this.ball); this.v = V(0, 0, 0); this.trail = new Trail(sc, 0xf4ffb0, 0.06, 14); this.fx = new Particles(sc, 120, 0.05); this.imp = new Impact(sc);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), flat(0x000000, { transparent: true, opacity: 0.35 })); this.shadow.rotation.x = -Math.PI / 2; sc.add(this.shadow);
    this.server = 0; this.best = 0; this.rally = 0; this.state = 'wait'; this.at = 0.6; this.hud();
  }
  hud() { this.pl.forEach((p, i) => { p.hud.score([{ k: '你', v: p.pts }, { k: '對手', v: this.pl[1 - i].pts }]); p.hud.lead(p.pts > this.pl[1 - i].pts); }); }
  serve() { const p = this.pl[this.server]; this.state = 'serve'; this.rally = 0; this.q = null; this.trail.clear(); this.v.set(0, 0, 0); p.tx = 0; p.hud.hint('揮拍發球'); this.pl[1 - this.server].hud.hint('準備接球'); }
  // 由 p 打出去，換另一邊接
  send(p, x, z, T) {
    launch(this.ball.position, this.v, V(x, 0, z), T); this.trail.clear(); this.bounces = 0; const o = this.to = this.pl[1 - p.i]; this.from = p; this.state = 'rally'; this.q = null; p.ring.hide(); p.tx = p.av.g.position.x * 0.35;
    const h = predict(this.ball.position, this.v, o.d * (PZ - 0.25)); this.hitT = this.t + h.t; this.hitP = h.p; h.p.y = clamp(h.p.y, 0.5, 1.7); this.lead = Math.min(1.3, h.t); o.tx = h.p.x - o.m.side * o.d * 0.68;
  }
  hit(p, e, off) {
    const q = 1 - Math.abs(off) / 0.3, perfect = Math.abs(off) < 0.085, o = this.pl[1 - p.i], sp = Math.round(70 + e.power * 95 + q * 25); p.power = Math.max(p.power, sp); this.rally++; this.best = Math.max(this.best, this.rally); this.ball.position.lerp(this.hitP, 0.5);
    const x = perfect ? aimShot(off, q, true, 1, o.av.g.position.x, 0) : aimShot(off, q, false, p.m.side, 0, this.c.level) * p.d;
    if (perfect) { p.perfect++; p.hud.toast('完美擊球', `${sp} km/h`, 'good'); p.stage.shake = 0.5; this.imp.hit(this.ball.position, 0xffe14a, 1.1); }
    this.fx.burst(this.ball.position, perfect ? 22 : 8, perfect ? [0xffe14a, 0xffffff] : [0xffffff], 3); this.c.sfx.racket(e.power);
    // 來回越久球越快，總會分出勝負
    const T = Math.max(0.95, 1.62 - e.power * 0.36 - q * 0.14 - this.rally * 0.02) * [1.12, 1, 0.9][this.c.level]; this.send(p, x, -p.d * (rand(7.8, 10.2) - (1 - q) * 2), T);
  }
  point(w, why) {
    const p = this.pl[w], o = this.pl[1 - w]; p.pts++; p.hud.toast('得分', why, 'good'); o.hud.toast(why, '', 'bad'); this.crowd.cheer(1); this.c.sfx.gate(); this.hud(); this.pl.forEach(k => k.ring.hide()); this.server = w; this.state = 'wait'; this.at = this.t + 1.8;
    if (p.pts >= this.goal && p.pts - o.pts >= 2 || p.pts >= 11) { this.state = 'over'; this.win = w; this.at = this.t + 2; for (let i = 0; i < 4; i++) this.fx.burst(p.av.g.position.clone().setY(2), 25, [0xffd21f, 0xff5a36, 0x3dff7c, 0xffffff], 5); }
  }
  update(dt) {
    const { sfx } = this.c, b = this.ball.position, t = this.t += dt;
    if (this.state === 'wait' && t > this.at) this.serve();
    if (this.state === 'over' && t > this.at) { this.state = 'end'; this.c.finish({ win: this.win, duo: this.pl.map(p => ({ score: p.pts, stats: [['完美擊球', p.perfect], ['最快球速', `${p.power} km/h`], ['最長來回', `${this.best} 拍`]] })) }); return; }
    for (const p of this.pl) for (const e of p.m.events) if (e.type === 'swing' && e.hand === p.m.hand) {
      sfx.whoosh(); const at = t - e.age - p.m.latency;
      if (this.state === 'serve' && p.i === this.server) { this.pl.forEach(k => k.hud.hint('')); b.set(p.av.g.position.x + p.m.side * p.d * 0.3, 2.45, p.d * (PZ - 0.2)); this.rally = 1; sfx.racket(e.power); p.power = Math.max(p.power, Math.round(90 + e.power * 100)); this.send(p, rand(-2.4, 2.4), -p.d * rand(4.9, 6), 1.25 - e.power * 0.3); }
      else if (this.state === 'rally' && this.to === p && !this.q && at > this.hitT - 0.34 && at < this.hitT + 0.28) this.q = { e, off: at - this.hitT };
    }
    if (this.q && this.state === 'rally' && t >= this.hitT - 0.05) this.hit(this.to, this.q.e, this.q.off);
    if (this.state === 'serve') { const p = this.pl[this.server]; b.set(p.av.g.position.x - p.m.side * p.d * 0.35, 1.15 + Math.sin(t * 5) * 0.06, p.d * (PZ - 0.1)); }
    else {
      if (step(b, this.v, dt)) { this.bounces++; if (Math.abs(this.v.y) > 0.8) sfx.bounce(); this.fx.burst(b, 5, [0xe08a5c], 1.2, { up: 1, life: 0.4 }); if (this.state === 'rally' && this.bounces === 1 && (Math.abs(b.x) > 4.3 || Math.abs(b.z) > 12.1)) this.point(this.to.i, '出界'); }
      this.trail.push(b);
    }
    if (this.state === 'rally') { const o = this.to; o.ring.show(this.hitP, this.hitT - t, this.lead, o.stage.camera); if (t > this.hitT + 0.28 + o.m.latency) this.point(this.from.i, '沒打到'); }
    for (const p of this.pl) {
      const g = p.av.g.position, cam = p.stage.camera, R2 = p.m.hand === 'R'; g.x = damp(g.x, p.tx, 5, dt); p.av.pose(p.m.pose); hold(p.av, R2 ? 14 : 13, R2 ? 16 : 15, p.racket);
      p.cx = damp(p.cx, g.x * 0.55, 4, dt); cam.position.set(p.cx, 3.1, p.d * (PZ + 5.9)); cam.lookAt(p.cx * 0.6, 0.75, -p.d); this.imp.update(dt / 2, cam);
    }
    this.shadow.position.set(b.x, 0.02, b.z); this.shadow.scale.setScalar(clamp(1.3 - b.y * 0.14, 0.4, 1.3)); this.fx.update(dt); this.trail.update(this.pl[0].stage.camera); this.crowd.update(dt, t);
  }
}
