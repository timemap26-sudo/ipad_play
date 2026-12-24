import { THREE, rand, clamp, damp, flat, Particles, Impact, Trail, TimingRing, Avatar } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';
import { seats, TEAM } from '../props.js';
import { Shot } from '../aim.js';
import { arena, makeHoopBall, Flight, RIM, BALL, ARC } from '../hoops.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, ROUNDS = 5, START = 2.2;
const AI = [{ lag: 0.5, block: 0.12, make: 0.5 }, { lag: 0.32, block: 0.26, make: 0.65 }, { lag: 0.2, block: 0.42, make: 0.8 }];
// 一對一：進攻的人左右傾斜把防守者晃開就會自動往前切；防守的人要跟著同一邊移動
class Hoops {
  constructor(c) {
    this.c = c; const S = seats(c), sc = this.sc = S.find(s => s.local).stage.scene; for (const s of S) s.stage.scene = sc; this.duo = S.length > 1; this.me = S.filter(s => s.local); this.ai = AI[c.level]; this.place = arena(this.me[0].stage, sc, '籃球鬥牛', true);
    this.pl = [0, 1].map(i => { const s = S[i], col = TEAM[i], av = new Avatar({ shirt: col, pants: col, shorts: true, trim: 0xffffff, shoes: 0xffffff, hair: i ? 0x5b3a1e : 0x2b1d16, long: !!i, number: { text: i ? '23' : '7', color: '#fff' } }); sc.add(av.g); if (s) { s.m.touchStyle = 'both'; s.stage.setFov(50); }
      const p = { i, ...s, bot: !s, av, x: 0, z: 0, vx: 0, pts: 0, made: 0, three: 0, dunk: 0, block: 0, pp: newPose(), want: 0, think: 0, head: 0, upAt: -9, key: s?.local && new Shot(s.m), run: 0, jump: -9, up: false }; av.arm = J => this.limbs(p, J); return p; });
    this.me = this.pl.filter(p => p.local); this.ball = makeHoopBall(); sc.add(this.ball); this.trail = new Trail(sc, 0xffd9a0, 0.07, 14); this.fx = new Particles(sc, 180, 0.05); this.imp = new Impact(sc); this.ring = new TimingRing(sc, 0.3); this.shadow = new THREE.Mesh(new THREE.CircleGeometry(0.15, 18), flat(0, { transparent: true, opacity: 0.3 })); this.shadow.rotation.x = -PI / 2; sc.add(this.shadow);
    this.t = 0; this.n = 0; const on = this.on = c.online; on?.on('st', (d, f) => { const p = this.pl[f]; if (!p || !Array.isArray(d) || !d.every(Number.isFinite)) return; p.nx = d[0]; if (this.at_ === p) { p.nz = d[1]; this.past = !!d[2]; } }); on?.on('shot', d => { if (this.state === 'play' && this.at_ && !this.at_.local) { this.at_.x = d.x; this.at_.z = d.z; this.shoot(d); } }); on?.on('late', () => { if (this.state === 'play') this.late(); }); this.next();
  }
  get pair() { const k = this.on?.me ?? 0; return [this.pl[k].pts, this.pl[1 - k].pts]; }
  hud() { for (const p of this.me) { const o = this.pl[1 - p.i]; p.hud.score([{ k: '你', v: p.pts }, { k: this.at_ === p ? '進攻' : '防守', v: Math.max(0, Math.ceil(this.clock)), s: '秒' }, { k: '對手', v: o.pts }]); if (this.duo) p.hud.lead(p.pts > o.pts); } }
  next() {
    const a = this.at_ = this.pl[this.n % 2], d = this.df = this.pl[1 - this.n % 2]; this.round = (this.n >> 1) + 1; this.n++; this.state = 'ready'; this.go = this.t + 1.5; this.clock = 10; this.past = false; this.flight = null; this.res = null; this.beaten = 0; a.x = a.vx = d.x = d.vx = 0; a.z = START; d.z = START - 1.5; a.nx = d.nx = undefined; a.nz = undefined; a.jump = d.jump = -9; a.want = d.want = 0; this.trail.clear();
    for (const p of this.me) { p.hud.toast(p === a ? '換你進攻' : '換你防守', `第 ${Math.min(ROUNDS, this.round)} 球`, 'good'); p.hud.hint(p === a ? (p.m.mode === 'touch' ? '手指左右晃開對手，往上滑投籃' : '左右傾斜晃開對手，雙手往上推投籃') : (p.m.mode === 'touch' ? '手指跟著對手移動，移到最上面封蓋' : '跟著對手左右移動，他出手時舉高雙手')); p.cx = undefined; } this.hud();
  }
  limbs(p, J) { // 投籃、灌籃、封阻時的手腳
    const t = this.t, s = t - p.jump, up = s > -0.05 && s < 0.7, a = this.at_ === p; if (up || p.up) for (const [h, e, w, k] of [[11, 13, 15, -1], [12, 14, 16, 1]]) ik(J[h], J[h].clone().add(V(-k * (a ? 0.1 : -0.04), 0.52, a && this.dunk ? -0.34 : -0.12)), 0.28, 0.26, V(k, -0.4, -0.2), J[e], J[w]);
    if (p.run > 0.12 && !up) { const q = Math.sin(t * 15) * 0.34 * p.run; for (const [h, k, an, sg] of [[23, 25, 27, 1], [24, 26, 28, -1]]) ik(J[h], J[h].clone().add(V((sg < 0 ? 1 : -1) * 0.06, -0.8 + Math.max(0, q * sg) * 0.35, -q * sg)), 0.42, 0.42, V(0, 0, -1), J[k], J[an]); }
  }
  steer(p, dt) { // 左右位置
    if (p.bot) { p.think -= dt; if (p === this.at_) { if (p.think < 0) { p.think = rand(0.45, 1); p.want = clamp(p.x + (Math.random() < 0.5 ? -1 : 1) * rand(1.4, 3), -4, 4); } } else { this.trace ??= []; this.trace.push([this.t, this.at_.x]); const lag = this.ai.lag, q = this.trace.find(q => q[0] >= this.t - lag); while (this.trace[0][0] < this.t - 1.2) this.trace.shift(); p.want = q ? q[1] : this.at_.x; } }
    else if (p.local) { const m = p.m, f = p.head > 1 ? -1 : 1, k = m.mode === 'touch' ? (m.ptr.x - 0.5) * 2.4 : m.lean * 2.3 + m.bodyX * 0.9; p.want = clamp(k, -1, 1) * 4 * f; }
    else { if (p.nx !== undefined) p.x = damp(p.x, p.nx, 14, dt); p.run = damp(p.run, Math.min(1, Math.abs((p.nx ?? p.x) - p.x) * 6 + (p === this.at_ ? 0.6 : 0)), 8, dt); return; }
    const top = p === this.at_ ? 4.1 : 3.7, v = clamp((p.want - p.x) * 4.5, -top, top); p.vx = damp(p.vx, v, 9, dt); p.x = clamp(p.x + p.vx * dt, -5.4, 5.4); p.run = damp(p.run, clamp(Math.abs(p.vx) / 3 + (p === this.at_ && this.past ? 0.8 : 0), 0, 1), 9, dt);
  }
  /** 出手：由進攻方的裝置決定結果 */
  try(p, timing) {
    const d = this.df, dist = Math.hypot(p.x, p.z - RIM.z), gap = this.past ? 2 : Math.hypot(p.x - d.x, p.z - d.z), three = dist > ARC, dunk = dist < 3 && gap > 0.9, near = clamp((1.9 - gap) / 0.9, 0, 1), hands = d.bot ? Math.random() < this.ai.block * near * 1.4 : d.m.armsUp || this.t - d.upAt < 0.35; let res;
    if (hands && gap < 1.25 && !this.past && (d.bot || this.t - d.upAt < 0.9)) res = 'block'; else { const base = dunk ? 0.97 : dist < 4 ? 0.85 : three ? 0.5 : 0.68, open = clamp((gap - 1) / 1, 0, 1), k = p.bot ? base * this.ai.make + open * 0.2 : base + timing * 0.34 + open * 0.14 - near * (hands ? 0.4 : 0.16); res = Math.random() < k ? 'in' : 'out'; }
    const o = { x: p.x, z: p.z, r: res, p: three ? 3 : 2, d: dunk && res === 'in' ? 1 : 0, q: timing > 0.75 ? 1 : 0 }; this.on?.send('shot', o); this.shoot(o);
  }
  shoot(o) {
    const p = this.at_, d = this.df; this.state = 'shot'; this.res = o; this.dunk = !!o.d; p.jump = this.t; this.ring.hide(); this.c.sfx.whoosh(); this.s0 = this.t; if (o.r === 'block' || d.bot && !this.past) d.jump = this.t + 0.06; if (p.local && o.q) p.hud.toast('時機完美', '', 'good'); this.from = V(p.x, 0, p.z); this.me.forEach(q => q.hud.hint(''));
  }
  late() { this.state = 'done'; this.go = this.t + 1.5; this.ring.hide(); this.c.sfx.whistle(); this.me.forEach(p => p.hud.toast('時間到', p === this.at_ ? '要快點出手' : '守住了', p === this.at_ ? 'bad' : 'good')); this.drop = V(rand(-1, 1), 2, 1); }
  score() {
    const p = this.at_, o = this.res, { sfx } = this.c, P = this.ball.position; this.state = 'done'; this.go = this.t + 1.9;
    if (o.r === 'in') { p.pts += o.p; p.made++; if (o.p === 3) p.three++; if (o.d) p.dunk++; sfx.swish(); if (o.d) { sfx.rim(); sfx.punch(1); } this.place.swish(); this.place.cheer(o.d || o.p === 3 ? 1.6 : 1); this.imp.hit(RIM, o.p === 3 ? 0xffd21f : 0xffffff, o.d ? 1.8 : 1); this.fx.burst(RIM, o.d ? 44 : 22, [0xffd21f, 0xffffff, 0xff8a3c], o.d ? 5 : 3); this.me.forEach(q => { q.stage.shake = o.d ? 1 : 0.3; q.hud.toast(q === p ? (o.d ? '灌籃' : o.p === 3 ? '三分進球' : '進球') : '對手得分', q === p ? `+${o.p}` : '', q === p ? 'good' : 'bad'); }); }
    else if (o.r === 'out') { sfx.rim(); this.me.forEach(q => q.hud.toast(q === p ? '沒進' : '守住了', q === p ? '晃開再投更準' : '', q === p ? 'bad' : 'good')); }
    this.hud();
  }
  update(dt) {
    const t = this.t += dt, a = this.at_, d = this.df, { sfx } = this.c, b = this.ball.position, on = this.on;
    for (const p of this.me) { const u = p.m.mode === 'touch' ? p.m.ptr.y < 0.16 && p !== a : p.m.armsUp; if (u && !p.wasUp) p.upAt = t; p.wasUp = u; } if (on) for (const p of this.pl) if (!p.local) { if (p.m.armsUp && !p.wasUp) p.upAt = t; p.wasUp = p.m.armsUp; } d.up = d.bot ? false : d.m.armsUp && this.state !== 'ready'; a.up = false;
    if (this.state === 'ready' && t > this.go) { this.state = 'play'; sfx.whistle(); this.m0 = t; a.think = 0; this.aiShot = 0; }
    if (this.state === 'play') {
      const c0 = Math.ceil(this.clock); this.clock -= dt; if (Math.ceil(this.clock) !== c0) { this.hud(); if (this.clock < 3) sfx.tick(); } this.steer(a, dt); this.steer(d, dt);
      if (a.local || a.bot) { const free = Math.abs(a.x - d.x) > 0.85; if (!this.past) { this.beaten = free ? this.beaten + dt : Math.max(0, this.beaten - dt * 2); if (this.beaten > 0.22) { this.past = true; if (a.local) a.hud.toast('過人', '往前切', 'good'); if (d.local) d.hud.toast('被晃開了', '', 'bad'); sfx.whoosh(); } }
        const dist = Math.hypot(a.x, a.z - RIM.z); if (this.past && dist > 1.5) { a.z -= 3.3 * dt; if (a.z < 0) a.x = damp(a.x, 0, 0.9, dt); } else if (!this.past && !free) a.z = Math.max(-1, a.z - 0.22 * dt); a.z = Math.max(a.z, RIM.z + 1.1); } else if (a.nz !== undefined) a.z = damp(a.z, a.nz, 12, dt);
      d.z = this.past ? damp(d.z, a.z + 0.75, 2.2, dt) : damp(d.z, a.z - 1.05, 8, dt);
      // 出手時機：圈每 1.1 秒縮一次
      const L = 0.8, ph = (t - this.m0) % 1.15, left = L - ph; if (a.local) { this.ring.show(RIM, left, L, a.stage.camera); const s = a.key.update(dt, a.m.events); if (s && t - this.m0 > 0.3) { let off = left + a.m.latency; if (off > 0.62) off -= 1.15; this.try(a, clamp(1 - Math.abs(off) / 0.34, 0, 1)); } } else this.ring.hide();
      if (a.bot && this.state === 'play') { const dist = Math.hypot(a.x, a.z - RIM.z); if (this.past && dist < 2.4 || this.clock < 2.4 || this.past && Math.random() < dt * 0.6) { if (!this.aiShot) { this.aiShot = t + 0.35; a.tell = t; } } if (this.aiShot && t > this.aiShot) this.try(a, rand(0, 1)); }
      if (this.state === 'play' && this.clock <= 0 && (a.local || a.bot)) { on?.send('late'); this.late(); }
    }
    // 球
    if (this.state === 'ready' || this.state === 'play') { const s = a.head > 1 ? -1 : 1, hx = a.x + s * 0.36, q = Math.abs(Math.sin(t * 7.2)), was = this.bq; b.set(hx, BALL + q * 0.78, a.z - 0.25); if (was < 0.25 && q > was && this.dn) { sfx.dribble(); this.dn = false; } if (q > 0.6) this.dn = true; this.bq = q; if (this.aiShot) b.set(a.x, 1.75, a.z - 0.2); }
    else if (this.state === 'shot') {
      const u = t - this.s0, o = this.res; a.run = d.run = 0;
      if (o.d) { const k = clamp(u / 0.62, 0, 1); a.x = this.from.x * (1 - k); a.z = this.from.z + (RIM.z + 0.62 - this.from.z) * k; b.set(a.x, 1.5 + k * 1.72, a.z - 0.3 * k); if (k >= 1) { this.flight = new Flight(RIM, true, 0.01); this.score(); } }
      else if (u < 0.2) b.lerp(V(a.x, 2.25, a.z - 0.2), 1 - Math.exp(-22 * dt)); else if (o.r === 'block') { this.state = 'done'; this.go = t + 1.8; d.block++; sfx.block(); this.drop = V(rand(-2, 2), 2.5, 4.5); this.imp.hit(b, 0x5ad1ff, 1.2); this.fx.burst(b, 22, [0x5ad1ff, 0xffffff], 4); this.place.cheer(1.2); this.me.forEach(q => { q.stage.shake = 0.6; q.hud.toast(q === d ? '蓋火鍋' : '被蓋火鍋', '', q === d ? 'good' : 'bad'); }); }
      else { this.flight ??= new Flight(V(a.x, 2.3, a.z - 0.25), o.r === 'in', 0.75 + Math.hypot(a.x, a.z - RIM.z) * 0.055); const r = this.flight.update(dt, b); this.trail.push(b); if (r) this.score(); }
    } else if (this.state === 'done') { if (this.flight) { if (this.flight.update(dt, b) === 'floor') sfx.dribble(); } else if (this.drop) { this.drop.y -= 9.8 * dt; b.addScaledVector(this.drop, dt); if (b.y < BALL) { b.y = BALL; this.drop.y *= -0.65; if (this.drop.y > 0.6) sfx.dribble(); } } a.run = d.run = 0; }
    if (this.state === 'done' && t > this.go) { this.drop = null; const [p, o] = this.pl, even = this.n % 2 === 0; if (even && this.n >= ROUNDS * 2 && (p.pts !== o.pts || this.n >= ROUNDS * 2 + 4)) { this.state = 'end'; this.finish(); return; } this.next(); }
    this.ball.rotation.x -= dt * 6; this.shadow.position.set(b.x, 0.014, b.z);
    for (const p of this.pl) { // 進攻者面向籃框，防守者面向進攻者
      const face = p === a ? 0 : this.past && this.state !== 'ready' ? 0 : PI; if (this.state === 'ready') p.head = face; else p.head = damp(p.head, face, 9, dt); const s = t - p.jump, hop = s > 0 && s < 0.62 ? Math.sin(s / 0.62 * PI) * (p === a && this.dunk && this.state !== 'play' ? 1.05 : 0.42) : 0; p.av.g.position.set(p.x, hop, p.z); p.av.g.rotation.y = p.head; const bob = Math.sin(t * 6 + p.i) * 0.03;
      p.av.pose(!p.bot ? p.m.pose : makePose(p.pp, p === a ? { hr: [0.34, 0.02 + (this.bq || 0) * 0.16, -0.3], hl: [-0.36, 0.25, -0.2], crouch: 0.45 + bob, pitch: 0.25, lean: clamp(p.vx * 0.09, -0.4, 0.4) } : { hr: [0.55, 0.45 + bob, -0.25], hl: [-0.55, 0.45 - bob, -0.25], crouch: 0.55 + bob, stance: 0.34, lean: clamp(-p.vx * 0.08, -0.4, 0.4) }));
    }
    if (on && t > (this.tx || 0)) { this.tx = t + 0.06; const p = this.me[0]; on.send('st', [p.x, p.z, this.past ? 1 : 0].map(v => Math.round(v * 1000) / 1000)); }
    for (const p of this.me) this.cam(p, dt); this.fx.update(dt); this.imp.update(dt / this.me.length, this.me[0].stage.camera); this.trail.update(this.me[0].stage.camera); this.place.update(dt, t);
  }
  cam(p, dt) {
    const cam = p.stage.camera, a = p === this.at_, z = a ? p.z + 4.4 : Math.max(p.z - 3.9, RIM.z + 0.75), k = p.cx === undefined ? 1 : 1 - Math.exp(-6 * dt); if (p.cx === undefined) { p.cp = V(p.x * 0.75, a ? 2.65 : 2.7, z); p.lk = a ? V(p.x * 0.5, 1.9, p.z - 4) : V(p.x * 0.6, 1.25, p.z + 3); p.cx = 1; }
    p.cp.lerp(V(p.x * 0.75, a ? 2.65 : 2.7, z), k); const shot = this.state === 'shot' || this.state === 'done'; p.lk.lerp(a ? V(p.x * (shot ? 0.2 : 0.5), shot ? 2.3 : 1.9, p.z - 4) : shot && this.past ? V(0, 2.2, p.cp.z + 1) : V(this.at_.x * 0.6, 1.25, p.z + 3), k); cam.position.copy(p.cp); cam.lookAt(p.lk);
  }
  finish() {
    const row = p => [['進球', `${p.made} 球`], ['三分球', `${p.three} 球`], ['灌籃', `${p.dunk} 次`], ['火鍋', `${p.block} 次`]], [a, b] = this.pl, win = a.pts === b.pts ? -1 : a.pts > b.pts ? 0 : 1;
    if (this.duo) this.c.finish({ win, duo: this.pl.map(p => ({ score: p.pts, stats: row(p) })) }); else this.c.finish({ win: win === 0, title: win === 0 ? '贏得鬥牛' : win < 0 ? '打成平手' : '這場惜敗', score: a.pts * 100 + a.dunk * 80 + a.block * 80 + (win === 0 ? 500 : 0), stats: [['比分', `${a.pts}:${b.pts}`], ...row(a).slice(1)] });
  }
}
export { Hoops as default, Hoops as Versus };
