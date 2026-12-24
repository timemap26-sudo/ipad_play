import { THREE, shiny, box, mesh, rand, clamp, damp, Particles, Impact, Trail, TimingRing, Avatar } from '../stage.js';
import { fuse } from '../props.js';
import { Shot } from '../aim.js';
import { arena, makeHoopBall, Flight, RIM, BALL, ARC } from '../hoops.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const LEVEL = [{ lead: 1.05, win: 0.2, time: 75 }, { lead: 0.92, win: 0.15, time: 70 }, { lead: 0.78, win: 0.115, time: 65 }];
// 五個球車加兩顆超遠球
const SPOT = [[-84, 5, 0], [-44, 5, 0], [-22, 1, 1], [0, 5, 0], [22, 1, 1], [44, 5, 0], [84, 5, 0]].map(([a, n, deep]) => { const r = (deep ? ARC + 1.8 : ARC + 0.35), t = a * PI / 180; return { a: t, n, deep, p: V(Math.sin(t) * (Math.abs(a) > 80 ? 6.95 / Math.sin(84 * PI / 180) : r), 0, RIM.z + Math.cos(t) * r) }; });

export default class ThreePoint {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; s.setFov(50); this.place = arena(s, sc, '三分球大賽');
    const col = c.i ? 0x1c6fe0 : 0xe8431f; this.me = new Avatar({ shirt: col, pants: col, shorts: true, bare: false, trim: 0xffffff, shoes: 0xffffff, hair: c.i ? 0x5b3a1e : 0x2b1d16, long: !!c.i, number: { text: c.i ? '30' : '11', color: '#fff' } }); sc.add(this.me.g);
    this.racks = SPOT.map((q, i) => { // 球車與球
      const g = new THREE.Group(), fr = new THREE.Group(), side = V(Math.cos(q.a), 0, -Math.sin(q.a)); if (!q.deep) { for (const x of [-0.62, 0.62]) for (const z of [-0.13, 0.13]) fr.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.95, 8), shiny(0xd9dfeb, 0.25), [x, 0.48, z])); for (const y of [0.42, 0.9]) for (const z of [-0.1, 0.1]) { const r = mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.3, 8), shiny(0xe8431f, 0.3), [0, y, z]); r.rotation.z = PI / 2; fr.add(r); } g.add(fuse(fr)); } else { const d = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 30), shiny(0xffd21f, 0.4), [0.3, 0.012, 0], false); g.add(d, mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.85, 18), shiny(0x1c6fe0, 0.35), [0, 0.43, 0])); }
      g.position.copy(q.p).addScaledVector(side, 0.95).add(V(Math.sin(q.a) * 0.1, 0, Math.cos(q.a) * 0.1)); g.rotation.y = q.a; const balls = Array.from({ length: q.n }, (_, k) => { const b = makeHoopBall(q.deep || k === q.n - 1 || i === 6); b.position.set(q.deep ? 0 : (k - 2) * 0.25, q.deep ? 0.97 : 1.0, 0); g.add(b); return b; }); sc.add(g); return { g, balls };
    });
    this.fly = []; this.fx = new Particles(sc, 160, 0.05); this.imp = new Impact(sc); this.ring = new TimingRing(sc, 0.36); this.trail = new Trail(sc, 0xffd9a0, 0.07, 16); this.shot = new Shot(m);
    this.t = 0; this.left = this.lv.time; this.k = 0; this.n = 0; this.pts = 0; this.pos = SPOT[0].p.clone(); this.ang = SPOT[0].a; this.state = 'move'; this.at = 1.1; this.stats = { made: 0, shot: 0, run: 0, best: 0, money: 0, perfect: 0 }; this.hud(); c.hud.hint(m.mode === 'touch' ? '圈縮到最小時往上滑' : '黃圈縮到白圈時，雙手從胸口往上推'); c.sfx.whistle(); this.cp = null;
  }
  get points() { return this.pts; }
  hud() { this.c.hud.score([{ k: '得分', v: this.pts }, { k: '時間', v: Math.max(0, Math.ceil(this.left)), s: '秒' }, { k: `第 ${Math.min(5, SPOT.slice(0, this.k + 1).filter(s => !s.deep).length)} 車`, v: SPOT[this.k]?.n - this.n || 0, s: '球' }]); this.c.hud.progress(clamp(this.left / this.lv.time, 0, 1)); }
  take() { const q = SPOT[this.k], b = this.racks[this.k].balls[this.n]; this.state = 'hold'; this.h0 = this.t; b.removeFromParent(); this.c.stage.scene.add(b); this.ball = b; this.worth = q.deep ? 3 : this.n === q.n - 1 || this.k === 6 ? 2 : 1; }
  release(off) {
    const { sfx, hud } = this.c, a = Math.abs(off), w = this.lv.win, perfect = a < w * 0.45, make = a < w || a < w * 1.7 && this.c.rng() < 0.4, f = new Flight(this.ball.position, make, 1.12); this.stats.shot++; if (perfect) this.stats.perfect++; f.ball = this.ball; f.worth = this.worth; f.why = off < 0 ? '出手太早' : '出手太晚'; f.perfect = perfect; this.fly.push(f); this.trail.clear(); this.ring.hide(); sfx.whoosh(); this.relT = this.t; this.imp.hit(this.ball.position, perfect ? 0x3dff7c : 0xffffff, perfect ? 0.7 : 0.35); if (perfect) hud.toast('完美出手', '', 'good'); this.ball = null;
    this.n++; if (this.n >= SPOT[this.k].n) { this.n = 0; this.k++; this.state = this.k >= SPOT.length ? 'last' : 'move'; this.at = this.t + 1.15; if (this.k < SPOT.length && SPOT[this.k].deep) this.next = '超遠球 三分'; else if (this.k === 6) this.next = '最後一車 全是花球'; } else { this.state = 'grab'; this.at = this.t + 0.42; } this.hud();
  }
  land(f) {
    const { sfx, hud } = this.c, s = this.stats; if (f.make) { s.made++; s.run++; s.best = Math.max(s.best, s.run); if (f.worth > 1) s.money++; this.pts += f.worth; sfx.swish(); this.place.swish(); this.fx.burst(RIM, f.worth > 1 ? 34 : 16, f.worth > 1 ? [0xffd21f, 0x5ad1ff, 0xffffff] : [0xffffff, 0xffb066], 3); hud.toast(s.run > 2 ? `連進 ${s.run} 球` : f.worth > 1 ? `花球 +${f.worth}` : '進球', '', 'good'); this.place.cheer(0.4 + Math.min(1, s.run * 0.15)); if (s.run > 2) this.fire = this.t + 1; }
    else { s.run = 0; sfx.rim(); hud.toast('沒進', f.why, 'bad'); } this.hud();
  }
  update(dt, events) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, b4 = Math.ceil(this.left); if (this.state !== 'last' && this.state !== 'end' && t > 1.1) { this.left -= dt; if (Math.ceil(this.left) !== b4) { this.hud(); if (this.left < 5) sfx.tick(); } if (this.left <= 0) { this.left = 0; this.state = 'last'; this.ring.hide(); sfx.whistle(); hud.toast('時間到', '', ''); } }
    const q = SPOT[Math.min(this.k, 6)], go = this.state === 'move' ? 4.2 : 9; this.pos.lerp(q.p, 1 - Math.exp(-go * dt)); this.ang = damp(this.ang, q.a, go, dt);
    if (this.state === 'move' && t > this.at) { this.take(); if (this.next) { hud.toast(this.next, '', 'good'); this.next = ''; } if (this.k === 1) hud.hint(''); } if (this.state === 'grab' && t > this.at) this.take();
    const g = this.me.g, jump = t - (this.relT ?? -9); g.position.copy(this.pos).setY(Math.max(0, Math.sin(clamp((jump + 0.12) / 0.55, 0, 1) * PI)) * 0.34); g.rotation.y = this.ang; const run = this.state === 'move' && t < this.at - 0.25; this.me.pose(m.pose); if (run) { const s = Math.sin(t * 14) * 0.5; this.me.sh.forEach((o, i) => { o.rotation.x += (i ? s : -s) * 0.6; }); } g.updateMatrixWorld();
    if (this.ball) { const a = this.me.world(15), b = this.me.world(16), mid = a.distanceTo(b) < 0.55 ? a.lerp(b, 0.5) : (m.R.y > m.L.y ? b : a), f = V(0, 0.09, -0.12).applyAxisAngle(V(0, 1, 0), this.ang); this.ball.position.lerp(mid.add(f), 1 - Math.exp(-24 * dt)); }
    const s = this.shot.update(dt, events); if (this.state === 'hold') {
      const L = this.lv.lead, T = t - this.h0 - 0.12, cyc = L + 0.34, ph = ((T % cyc) + cyc) % cyc, left = L - ph; this.ring.show(RIM, left, L, stage.camera); if (s && T > 0.1) { let off = -(left) - m.latency; if (off < -cyc * 0.6) off += cyc; this.release(off); }
    }
    for (const f of this.fly) { const r = f.update(dt, f.ball.position); f.ball.rotation.x -= dt * 9; if (r === 'in' || r === 'out') this.land(f); else if (r === 'floor') sfx.dribble(); if (f.t > f.T + 2.4) { f.ball.removeFromParent(); f.dead = true; } } this.fly = this.fly.filter(f => !f.dead); const top = this.fly.at(-1); if (top && top.t < top.T + 0.2) this.trail.push(top.ball.position); else this.trail.clear();
    if (this.fire > t && Math.random() < dt * 24) this.fx.burst(g.position.clone().setY(1.2), 2, [0xffb01f, 0xff5a1f], 1.2, { up: 2.5, g: -1, life: 0.5 });
    const back = V(Math.sin(this.ang), 0, Math.cos(this.ang)), sd = V(Math.cos(this.ang), 0, -Math.sin(this.ang)), cp = this.pos.clone().addScaledVector(back, 3.1).addScaledVector(sd, -1.05).setY(2.3); this.cp = this.cp ? this.cp.lerp(cp, 1 - Math.exp(-6 * dt)) : cp; stage.camera.position.copy(this.cp); const look = this.pos.clone().lerp(RIM, 0.6).setY(2.05); stage.camera.lookAt(look);
    this.fx.update(dt); this.imp.update(dt, stage.camera); this.trail.update(stage.camera); this.place.update(dt, t);
    if (this.state === 'last' && !this.fly.some(f => f.t < f.T + 0.9)) { this.state = 'end'; const s2 = this.stats; this.c.finish({ win: this.pts >= 14, title: this.pts >= 28 ? '三分球王' : this.pts >= 14 ? '神射手' : '再練練手感', score: this.pts, stats: [['進球', `${s2.made}/${s2.shot}`], ['花球', `${s2.money} 顆`], ['最長連進', `${s2.best} 球`], ['完美出手', `${s2.perfect} 次`]] }); }
  }
}
