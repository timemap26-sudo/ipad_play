import { THREE, mat, flat, box, ground, mesh, rand, clamp, damp, crowd, Particles, Trail, TimingRing, Avatar, tree } from '../stage.js';
import { P, newPose, makePose } from '../pose.js';

const G = 9.8, R = 0.075, PZ = 11.3, OZ = -11.4, LEVEL = [{ v: 3.0, err: 0.16, T: 1.75 }, { v: 4.0, err: 0.09, T: 1.5 }, { v: 5.1, err: 0.04, T: 1.25 }];
const V = (x, y, z) => new THREE.Vector3(x, y, z), PT = ['0', '15', '30', '40'];

export function makeRacket(color = 0xd6322b) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.3, 8), mat(0x222222), [0, 0.13, 0]));
  const hoop = mesh(new THREE.TorusGeometry(0.155, 0.016, 8, 28), mat(color), [0, 0.47, 0]); hoop.scale.y = 1.2; g.add(hoop);
  const net = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), mat(0xffffff, { transparent: true, opacity: 0.45, side: THREE.DoubleSide })); net.position.y = 0.47; net.scale.y = 1.2; g.add(net);
  return g;
}

export default class Tennis {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene;
    this.lv = LEVEL[c.level]; this.t = 0; m.touchStyle = 'one';
    s.sky('#3d9be0', '#cdeaf5', 45, 120); s.light({ dir: [-7, 13, 7], area: 7, center: [0, 0, 9] }); s.setFov(44);
    sc.add(ground(120, 120, 0x2f7d5b, [0, -0.03, 0]), ground(18, 36, 0xc4502c, [0, -0.01, 0]), ground(8.23, 23.77, 0xd9683a, [0, 0, 0]));
    const line = (w, d, x, z) => { const l = ground(w, d, 0xffffff, [x, 0.012, z]); sc.add(l); };
    for (const x of [-4.115, 4.115]) line(0.07, 23.8, x, 0);
    for (const z of [-11.885, 11.885]) line(8.3, 0.09, 0, z);
    for (const z of [-6.4, 6.4]) line(8.23, 0.06, 0, z);
    line(0.06, 12.8, 0, 0);
    // 球網
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const g = cv.getContext('2d'); g.strokeStyle = '#16211c'; g.lineWidth = 3; g.strokeRect(0, 0, 32, 32);
    const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(100, 9);
    const net = new THREE.Mesh(new THREE.PlaneGeometry(10.4, 0.9), mat(0xffffff, { map: tx, transparent: true, side: THREE.DoubleSide })); net.position.y = 0.45; sc.add(net);
    sc.add(box(10.4, 0.07, 0.03, 0xffffff, [0, 0.92, 0]), box(0.09, 1.05, 0.09, 0x24463a, [-5.2, 0.52, 0]), box(0.09, 1.05, 0.09, 0x24463a, [5.2, 0.52, 0]));
    // 裁判椅
    sc.add(box(0.8, 0.08, 0.8, 0xffffff, [6.3, 1.7, 0]), box(0.08, 0.9, 0.8, 0xffffff, [6.7, 2.1, 0]));
    for (const [x, z] of [[5.95, -0.35], [5.95, 0.35], [6.65, -0.35], [6.65, 0.35]]) sc.add(box(0.07, 1.7, 0.07, 0xffffff, [x, 0.85, z]));
    this.crowd = crowd(sc, [
      { from: [-10, -19], to: [10, -19], y: 1.3, steps: 5, back: [0, -1] },
      { from: [-11, -15], to: [-11, 8], y: 0.5, steps: 4, back: [-1, 0] }, { from: [11, 8], to: [11, -15], y: 0.5, steps: 4, back: [1, 0] },
    ], { base: 0x1f5d48 });
    const wall = box(20, 1.5, 0.2, 0x174636, [0, 0.75, -18.2]); sc.add(wall);
    for (let i = 0; i < 16; i++) { const tr = tree(rand(1.6, 2.6), 0x2f7347); tr.position.set(-32 + i * 4.2 + rand(-1, 1), 0, rand(-31, -28)); sc.add(tr); }

    this.me = new Avatar({ shirt: 0xffffff, pants: 0x1d3f8f, cap: 0xffd21f, number: { text: '1', color: '#1d3f8f' } }); this.me.g.position.set(0, 0, PZ + 0.35); sc.add(this.me.g);
    this.op = new Avatar({ shirt: 0x231f20, pants: 0xffffff, cap: 0xe5482d, hair: 0x5b3a1e }); this.op.g.rotation.y = Math.PI; this.op.g.position.set(0, 0, OZ - 0.3); sc.add(this.op.g);
    this.racket = makeRacket(0xffd21f); this.opRacket = makeRacket(0xe5482d); sc.add(this.racket, this.opRacket);
    this.opPose = newPose(); this.opSwing = -9;

    this.ball = mesh(new THREE.SphereGeometry(R, 16, 12), mat(0xe2ff3b, { emissive: 0x6a7a00 })); sc.add(this.ball);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.13, 16), flat(0x000000, { transparent: true, opacity: 0.35 })); this.shadow.rotation.x = -Math.PI / 2; sc.add(this.shadow);
    this.v = V(0, 0, 0); this.trail = new Trail(sc, 0xf4ffb0, 0.06, 14); this.fx = new Particles(sc, 90, 0.05); this.ring = new TimingRing(sc, 0.32);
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
  // 從目前位置打到落點；若會掛網就拉高弧線
  fly(land, T) {
    const p = this.ball.position;
    for (let i = 0; i < 12; i++, T *= 1.07) {
      this.v.set((land.x - p.x) / T, (R - p.y + 0.5 * G * T * T) / T, (land.z - p.z) / T);
      const tn = -p.z / this.v.z; if (tn < 0 || tn > T) break;
      if (p.y + this.v.y * tn - 0.5 * G * tn * tn > 1.12) break;
    }
    this.bounces = 0; this.trail.clear();
  }
  step(p, v, dt) {
    v.y -= G * dt; p.addScaledVector(v, dt);
    if (p.y < R && v.y < 0) { p.y = R; v.y *= -0.76; v.x *= 0.86; v.z *= 0.86; return true; } return false;
  }
  predict(z) {
    const p = this.ball.position.clone(), v = this.v.clone(); let t = 0; const s = Math.sign(z - p.z);
    while ((z - p.z) * s > 0 && t < 5) { this.step(p, v, 1 / 120); t += 1 / 120; } return { t: this.t + t, p };
  }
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
    let x = clamp(off / 0.22, -1, 1) * 3.4 * m.side;                       // 早揮 → 拉向身體另一側，晚揮 → 推向外側
    if (perfect) { x = (this.op.g.position.x > 0 ? -1 : 1) * rand(2.8, 3.7); this.stats.perfect++; this.c.hud.toast('完美擊球', `${sp} km/h`, 'good'); }
    let z = rand(-10.8, -8) + (1 - q) * 2.5, T = 1.5 - e.power * 0.42 - q * 0.16;
    if (q < 0.16 && Math.random() < 0.5) { x = 5.2 * Math.sign(x || 1); }
    this.fly(V(x, 0, z), T); this.fx.burst(this.ball.position, perfect ? 22 : 8, perfect ? [0xffe14a, 0xffffff] : [0xffffff], 3); this.c.sfx.racket(e.power);
    if (perfect) this.c.stage.shake = 0.5; this.outgoing();
  }
  point(w, why) {
    if (this.state === 'wait' || this.state === 'over') return;
    const { hud, sfx } = this.c; this.pts[w]++; if (w === 0) this.stats.win++;
    const [a, b] = this.pts; let done = false;
    if (Math.max(a, b) >= 4 && Math.abs(a - b) >= 2) { this.games[w]++; this.pts = [0, 0]; this.server ^= 1; done = true; }
    if (w === 0) { this.crowd.cheer(1); sfx.cheer(done ? 1 : 0.7); } else sfx.aww();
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
    this.fx.update(dt); this.trail.update(stage.camera); this.crowd.update(dt, t);
  }
  // 球拍順著前臂方向
  hold(av, el, wr, r) {
    av.g.updateMatrixWorld(); const a = av.world(el), w = av.world(wr); r.position.copy(w); a.subVectors(w, a).normalize(); a.y += 0.35; r.quaternion.setFromUnitVectors(V(0, 1, 0), a.normalize());
  }
}
