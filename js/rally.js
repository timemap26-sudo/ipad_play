// 隔網對打的共用核心：桌球、羽球、排球。球沿著算好的弧線飛，所以落點與擊球時間一開始就知道。
// 座位 0、2 是同一隊，1、3 是另一隊；沒有人坐的位子由電腦打，所以單打、雙打、組隊打電腦都是同一套。
import { THREE, flat, rand, clamp, damp, only, Particles, Impact, Trail, TimingRing } from './stage.js';
import { newPose, makePose } from './pose.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), G = 9.8;
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** 一段弧線：a → b 飛 T 秒，h = 弧高，w > 1 時前快後慢（羽球） */
export const seg = (a, b, T, h = G * T * T / 8, w = 1) => ({ a: a.clone(), b, T, h, w });
export const along = (s, u, out = V(0, 0, 0)) => { out.lerpVectors(s.a, s.b, 1 - (1 - u) ** s.w); out.y = s.a.y + (s.b.y - s.a.y) * u + 4 * s.h * u * (1 - u); return out; };
/** 會掛網就把弧線拉高 */
export function clear(s, net) {
  const p = V(0, 0, 0);
  for (let k = 0; k < 40; k++) { let z = s.a.z, ok = true; for (let i = 1; i <= 50; i++) { along(s, i / 50, p); if (z * p.z <= 0 && z !== 0) { ok = p.y > net; break; } z = p.z; } if (ok) break; s.h += 0.05; }
  return s;
}
/** 手上的道具順著前臂方向 */
export function hold(av, hand, tool) { const R = hand === 'R'; av.g.updateMatrixWorld(); const a = av.world(R ? 14 : 13), w = av.world(R ? 16 : 15); tool.position.copy(w); a.subVectors(w, a).normalize(); a.y += 0.35; tool.quaternion.setFromUnitVectors(V(0, 1, 0), a.normalize()); }

const LV = [{ err: 0.17, T: 1.18 }, { err: 0.09, T: 1 }, { err: 0.04, T: 0.87 }];

/** K = 運動的設定：
 *  goal 搶幾分、base 站位、reach 手到身體的距離、cam(p, cam) 鏡頭、build(stage, scene, duo) 場地、avatar(i)、tool(i)、ball()
 *  lane 雙打時站位離中線多遠、gap 隊友之間最少距離、turn 雙打要輪流擊球
 *  held(p) 發球前球的位置、serve(net, p, e)、shot(net, p, e, off, q, perfect) 回傳下一球 { to, segs, kind, press, name } */
export class Net {
  constructor(c, K) {
    this.c = c; this.K = K; const duo = this.duo = !!c.stages, st = duo ? c.stages : [c.stage, null], ms = duo ? c.motions : [c.motion, null], hd = duo ? c.huds : [c.hud, null], own = c.owners || st.map((_, i) => (ms[i] ? i : -1)), on = c.online, here = i => !!ms[i] && (!on || own[i] === on.me);
    const locals = st.map((_, i) => i).filter(here), sc = this.sc = st[locals[0]].scene; st.forEach(v => { if (v) v.scene = sc; }); this.dbl = st.length > 2; this.eye = this.dbl ? 0.38 : 0.6;
    this.lv = LV[c.level]; this.t = 0; this.pts = [0, 0]; this.place = K.build(st[locals[0]], sc, duo, this.dbl); const net = this;
    this.pl = st.map((_, i) => {
      const team = i % 2, k = i >> 1, d = team ? -1 : 1, m = ms[i], local = here(i), li = locals.indexOf(i), mine = local && duo ? 1 + li : 0, owner = Math.max(0, own[i]), home = this.dbl ? (k ? 1 : -1) * d * K.lane : 0;
      const p = { i, team, d, m, local, owner, ai: !m, net: !!on && owner !== on.me, stage: st[i], hud: hd[i], hand: m ? m.hand : 'R', side: m ? m.side : 1, av: K.avatar(team, k), tool: K.tool?.(team), home, x: home, z: K.base, tx: home, tz: K.base, cx: home, perfect: 0, power: 0, kill: 0, upAt: -9, wasUp: false, hitAt: -9, pp: newPose(), get pts() { return net.pts[team]; } };
      p.av.g.rotation.y = team ? Math.PI : 0; p.av.g.position.set(home, 0, d * K.base); sc.add(p.av.g); if (p.tool) sc.add(p.tool);
      if (K.first && local) { p.fp = K.tool(team); if (duo) only(p.fp, mine); if (locals.length > 1) { only(p.av.g, 2 - li); only(p.tool, 2 - li); } else p.av.g.visible = p.tool.visible = false; sc.add(p.fp); p.fpPos = V(home, 1, d * K.base); }
      if (local) { m.touchStyle = 'one'; if (duo) p.stage.camera.layers.enable(mine); p.stage.setFov(K.fov || 44); p.ring = new TimingRing(sc, K.ring || 0.3, mine); }
      return p;
    });
    this.me = this.pl.filter(p => p.local); if (K.first && this.dbl) for (const p of this.pl) { const eye = this.me.findIndex(q => q.team !== p.team); if (eye < 0) p.av.g.visible = false; else if (this.me.some(q => q.team === p.team)) only(p.av.g, 1 + eye); } // 第一人稱時隊友的身體會擋住球桌，只看得到他的球拍
    this.last = [null, null]; this.streak = [0, 0]; this.next = [0, 0];
    this.ball = K.ball(); sc.add(this.ball); this.v = V(0, 0, 0); this.prev = V(0, 0, 0); this.trail = new Trail(sc, K.trail?.[0] ?? 0xffffff, K.trail?.[1] ?? 0.05, 14); this.fx = new Particles(sc, 160, K.dust || 0.045); this.imp = new Impact(sc);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(K.r * 1.5, 18), flat(0x000000, { transparent: true, opacity: 0.32, depthWrite: false })); this.shadow.rotation.x = -Math.PI / 2; sc.add(this.shadow);
    if (on) this.listen(on); this.server = 0; this.served = 0; this.best = 0; this.rally = 0; this.kind = ''; this.state = 'wait'; this.at = 0.6; K.setup?.(this); this.hud(); this.me.forEach(p => this.camera(p, 1));
  }
  other(p) { return this.pl[p.i ^ 1]; }
  mate(p) { return this.pl[p.i ^ 2]; }
  foes(p) { return this.pl.filter(k => k.team !== p.team); }
  hud() { this.me.forEach(p => { p.hud.score([{ k: this.dbl ? '你們' : '你', v: this.pts[p.team] }, { k: '對手', v: this.pts[1 - p.team] }]); if (this.duo) p.hud.lead(this.me.every((q, i) => !i || q.team !== this.me[0].team) && this.pts[p.team] > this.pts[1 - p.team]); }); }
  toast(p, ...a) { p.hud?.toast(...a); }
  hint(p, t) { p.hud?.hint(t); }
  /** 雙打：球過網後由誰接。桌球照規則輪流；其他由離落點近的人接，但同一個人不會一直接 */
  pick(p, o) {
    if (!this.dbl || o.to.team === p.team) return o; const f = this.foes(p), t = f[0].team, x = o.segs.at(-1).b.x, cost = k => Math.abs(x - (k.x + k.home) / 2) + (this.last[t] === k && this.streak[t] > 1 ? 9 : 0);
    o.to = this.K.turn ? f.find(k => k !== this.last[t]) : cost(f[0]) <= cost(f[1]) ? f[0] : f[1]; return o;
  }
  /** 有人離線：位子交給電腦繼續打 */
  drop(owner) { for (const p of this.pl) if (p.m && p.owner === owner && !p.local) { p.m = null; p.ai = true; p.owner = 0; p.net = this.net.me !== 0; if (this.to === p) this.aiMiss = false; } }

  serve() {
    const p = this.pl[this.server]; this.state = 'serve'; this.rally = 0; this.q = null; this.trail.clear(); for (const k of this.pl) { k.tx = k.home; k.tz = this.K.base; k.ring?.hide(); } this.last = [null, null]; this.streak = [0, 0]; if (this.K.serveZ) p.tz = this.K.serveZ;
    this.at = this.t + 0.9; this.pl.forEach(k => this.hint(k, k === p ? this.K.serveHint || '揮拍發球' : k.team === p.team ? '隊友發球' : '準備接球'));
  }
  /** 球照 o.segs 飛，飛完那一刻由 o.to 擊球 */
  send(p, o) {
    if (this.net) { if (!p.net) this.net.send('hit', { i: p.i, to: o.to.i, s: o.segs.map(s => [...s.a, ...s.b, s.T, s.h, s.w].map(v => Math.round(v * 1000) / 1000)), k: o.kind, r: o.press, n: o.name, w: o.warn, v: p.swung }); if (o.to.net && !p.net) o.segs.at(-1).T += this.net.rtt(o.to.owner); } // 對方晚一點才會收到，所以自己這邊的球飛慢一點
    this.path = { segs: o.segs, i: 0, t0: this.t }; this.trail.clear(); this.state = 'rally'; this.free = false; this.q = null; this.from = p; this.to = o.to; this.kind = o.kind || ''; this.press = o.press || 0; this.streak[p.team] = this.last[p.team] === p ? this.streak[p.team] + 1 : 1; this.last[p.team] = p;
    const T = o.segs.reduce((a, s) => a + s.T, 0), to = o.to; this.hitT = this.t + T; this.hitP = o.segs.at(-1).b; this.lead = Math.min(1.2, T * 0.95); this.pl.forEach(k => k.ring?.hide());
    to.tx = this.hitP.x - to.side * to.d * this.K.reach; to.tz = Math.abs(this.hitP.z) + (this.K.behind ?? 0.25); for (const k of this.pl) if (k !== to) { k.tx = k.home + (k.x - k.home) * 0.35; k.tz = this.K.base; }
    if (this.dbl) { const m = this.mate(to), g = this.K.gap || 1.2; if (this.K.turn) m.tz = this.K.base + 0.8; if (Math.abs(m.tx - to.tx) < g) m.tx = to.tx + Math.sign(m.home - to.home) * g; } // 隊友讓開
    this.K.sent?.(this, p, o);
    this.aiMiss = to.ai && !to.net && Math.random() < Math.min(0.75, this.lv.err * (1 + this.press * 3.2) + this.rally * 0.008) * (o.easy ?? 1);
  }
  strike(p, e, off) {
    const q = clamp(1 - Math.abs(off) / 0.3, 0, 1), perfect = Math.abs(off) < 0.085, K = this.K, b = this.ball.position, spike = this.press >= 1;
    if (p.m || this.K.first) b.lerp(this.hitP, this.free ? 0.5 : 1); this.rally++; this.best = Math.max(this.best, this.rally); p.hitAt = this.t; p.hitPos = b.clone(); p.swung = this.kind;
    const o = this.pick(p, K.shot(this, p, e, off, q, perfect)), sp = Math.round((K.kmh[0] + e.power * K.kmh[1] + q * K.kmh[1] * 0.3) * (o.press >= 1 ? 1.35 : 1)); p.power = Math.max(p.power, sp);
    if (perfect && p.m) p.perfect++; if (o.press >= 1) p.kill++;
    if (perfect || o.press >= 1) { this.imp.hit(b, o.press >= 1 ? 0xff8a3c : 0xffe14a, K.pop || 0.8); if (p.stage) p.stage.shake = o.press >= 1 ? 0.6 : 0.3; }
    if (p.m) this.toast(p, o.name || (perfect ? '完美擊球' : '好球'), perfect ? `時機完美 ${sp} km/h` : q < 0.3 ? (off < 0 ? '太早了' : '太晚了') : `${sp} km/h`, perfect || o.press >= 1 ? 'good' : '');
    if (o.warn && o.to.m && o.to.team !== p.team) this.toast(o.to, o.warn, '', 'good');
    this.fx.burst(b, perfect ? 20 : 7, perfect ? [0xffe14a, 0xffffff] : [0xffffff], K.first ? 1.4 : 2.6, { life: 0.5, up: 1 }); K.sound(this.c.sfx, e.power, o, spike); this.send(p, o);
  }
  // 連線：對方打出來的球與分數
  listen(net) {
    this.net = net;
    net.on('hit', (d, f) => { const p = this.pl[d.i], to = this.pl[d.to]; if (!p?.net || !to || p.owner !== f || this.state === 'over' || this.state === 'end') return; const s = d.s.map(q => seg(V(q[0], q[1], q[2]), V(q[3], q[4], q[5]), q[6], q[7], q[8])), b = this.ball.position; this.pl.forEach(k => this.hint(k, '')); b.copy(s[0].a); this.rally++; this.best = Math.max(this.best, this.rally); p.hitAt = this.t; p.hitPos = b.clone(); p.swung = d.v; if (d.r >= 1) { p.kill++; this.imp.hit(b, 0xff8a3c, this.K.pop || 0.8); } const o = { to, segs: s, kind: d.k, press: d.r, name: d.n }; if (d.w) this.toast(o.to, d.w, '', 'good'); this.fx.burst(b, 8, [0xffffff], 2, { life: 0.4 }); this.K.sound(this.c.sfx, 0.5, o); this.send(p, o); });
    net.on('pt', d => { if (this.state !== 'over' && this.state !== 'end') this.point(d.w ? 1 : 0, d.why, true); });
  }
  point(w, why, heard) {
    if (this.net && !heard) this.net.send('pt', { w, why }); this.pts[w]++; for (const p of this.pl) { if (p.team === w) this.toast(p, '得分', why, 'good'); else this.toast(p, why, '對手得分', 'bad'); p.ring?.hide(); }
    if (this.me.some(p => p.team === w)) { this.place.cheer(1); this.c.sfx.gate(); } else this.c.sfx.aww(); this.hud(); this.state = 'wait'; this.at = this.t + 1.7;
    this.served++; if (this.K.turns) { if (this.served % this.K.turns === 0) this.server = (this.server + 1) % this.pl.length; } else if (this.pl[this.server].team !== w) { if (this.dbl) this.next[w] ^= 1; this.server = w + this.next[w] * 2; }
    const { goal } = this.K, a = this.pts[w], b = this.pts[1 - w]; if ((a >= goal && a - b >= 2) || a >= goal + 4) { this.state = 'over'; this.win = w; this.at = this.t + 2.2; for (const p of this.pl) if (p.team === w) for (let i = 0; i < 3; i++) this.fx.burst(V(p.x, 1.8, p.d * p.z), 24, [0xffd21f, 0xff5a36, 0x3dff7c, 0xffffff], 5); }
  }
  finish() {
    const row = p => [[this.K.kill, `${p.kill} 次`], ['完美擊球', `${p.perfect} 次`], ['最長來回', `${this.best} 拍`], ['最快球速', `${p.power} km/h`]], a = this.pl[0], [x, y] = this.pts, won = this.win === 0;
    const solo = { win: won, title: won ? '贏得比賽' : '這場惜敗', score: x * 100 + a.perfect * 50 + a.kill * 40 + this.best * 20 + (won ? 500 : 0), stats: [['比分', `${x}:${y}`], ...row(a)].slice(0, 4) };
    this.c.finish(this.duo ? { win: this.win, pts: this.pts, solo, duo: this.pl.map(p => ({ score: p.pts, stats: row(p) })) } : solo);
  }

  update(dt) {
    const { sfx } = this.c, K = this.K, b = this.ball.position, t = this.t += dt, L = 0.3; this.prev.copy(b);
    if (this.state === 'wait' && t > this.at) this.serve();
    if (this.state === 'over' && t > this.at) { this.state = 'end'; this.finish(); return; } if (this.state === 'end') return;
    for (const p of this.pl) {
      if (!p.m) continue; p.hand = p.m.hand; p.side = p.m.side; const up = p.m.armsUp; if (up && !p.wasUp) p.upAt = t; p.wasUp = up; if (p.net) continue;
      for (const e of p.m.events) if (e.type === 'swing' && (K.both || e.hand === p.m.hand)) {
        const at = t - e.age - p.m.latency; sfx.whoosh();
        if (this.state === 'serve' && p.i === this.server && t > this.at - 0.5) this.doServe(p, e);
        else if (this.state === 'rally' && this.to === p && !this.q && at > this.hitT - L - 0.03 && at < this.hitT + L - 0.02) this.q = { e, off: at - this.hitT };
      }
    }
    if (this.state === 'serve' && this.pl[this.server].ai && !this.pl[this.server].net && t > this.at) this.doServe(this.pl[this.server], { power: rand(0.2, 0.6), vx: 0, vy: 0 });
    if (this.q && this.state === 'rally' && t >= this.hitT - 0.05) { const q = this.q; this.q = null; this.strike(this.to, q.e, q.off); }

    if (this.state === 'serve') { const p = this.pl[this.server]; b.copy(K.held(p, t)); }
    else if (this.state === 'rally' && !this.free) this.fly(t); else this.fall(dt);
    if (this.state === 'rally') {
      const o = this.to; if (o.local) { o.ring.show(this.hitP, this.hitT - t, this.lead, o.stage.camera); if (t > this.hitT + L + o.m.latency) this.point(1 - o.team, K.miss || '沒打到'); }
      else if (!o.net && t >= this.hitT) { if (this.aiMiss) this.point(1 - o.team, this.press >= 1 ? K.kill + '得分' : '沒接到'); else this.strike(o, { power: rand(0.15, 0.55) + this.c.level * 0.2, vx: 0, vy: rand(-1, 1) }, (Math.random() < 0.5 ? -1 : 1) * rand(0.02, 0.27 - this.c.level * 0.06)); }
    }
    if (this.state !== 'serve') this.trail.push(b);
    K.spin?.(this, dt);
    for (const p of this.pl) {
      const k = 1 - Math.exp(-(p.m ? 5.5 : 5) * dt), ox = p.x; p.x += (p.tx - p.x) * k; p.z += (p.tz - p.z) * k; p.run = dt > 0 ? clamp((p.x - ox) / dt / 3, -1, 1) : 0;
      const near = this.state === 'rally' && this.to === p ? (t - this.hitT) : t - p.hitAt, j = K.jump?.(this, p) ? clamp(1 - (near / 0.34) ** 2, 0, 1) * K.leap : 0; p.y = j;
      p.av.g.position.set(p.x, j, p.d * p.z); p.av.pose(p.m ? p.m.pose : this.aiPose(p, t)); if (p.tool) hold(p.av, p.hand, p.tool); if (p.fp) this.paddle(p, dt); if (p.local) this.camera(p, dt);
    }
    const g = K.floor?.(b) ?? 0; this.shadow.position.set(b.x, g + 0.015, b.z); this.shadow.scale.setScalar(clamp(1.25 - (b.y - g) * 0.14, 0.4, 1.25));
    this.fx.update(dt); this.place.update(dt, t); for (const p of this.me) { this.trail.update(p.stage.camera); this.imp.update(dt / this.me.length, p.stage.camera); }
  }
  doServe(p, e) { this.pl.forEach(k => this.hint(k, '')); this.rally = 1; p.hitAt = this.t; p.swung = 'serve'; p.hitPos = this.ball.position.clone(); const o = this.pick(p, this.K.serve(this, p, e)); this.K.sound(this.c.sfx, e.power, o); this.send(p, o); }
  fly(t) {
    const P = this.path; let u = t - P.t0; while (P.i < P.segs.length - 1 && u >= P.segs[P.i].T) { P.t0 += P.segs[P.i].T; u = t - P.t0; const s = P.segs[P.i++]; this.K.joint?.(this, s); }
    const s = P.segs[P.i], k = u / s.T; if (k >= 1) { this.free = true; const a = along(s, 0.97), z = along(s, 1); this.v.subVectors(z, a).divideScalar(0.03 * s.T); this.ball.position.copy(z); } else along(s, k, this.ball.position);
  }
  // 沒人打到之後自由落下
  fall(dt) {
    const b = this.ball.position, v = this.v, K = this.K, f = (K.floor?.(b) ?? 0) + K.r; if (b.y <= f && Math.abs(v.y) < 0.3) { b.y = f; v.y = 0; v.multiplyScalar(Math.exp(-3 * dt)); b.addScaledVector(v, dt); return; }
    v.y -= G * dt * (K.float || 1); if (K.drag) v.multiplyScalar(Math.exp(-K.drag * dt)); b.addScaledVector(v, dt); if (b.y < f && v.y < 0) { b.y = f; if (v.y < -0.8) { K.land?.(this); } v.y *= -K.rest; v.x *= 0.75; v.z *= 0.75; }
  }
  camera(p, dt) { p.cx = damp(p.cx, p.x, 4, dt); this.K.cam(p, p.stage.camera, this); }
  // 第一人稱的球拍：跟著手走，擊球瞬間貼到球上
  paddle(p, dt) {
    const h = p.m[p.hand], d = p.d, k = clamp(1 - Math.abs(this.t - p.hitAt) / 0.16, 0, 1), want = V(p.cx * this.eye + d * clamp(h.x * 0.42 + p.side * 0.04, -0.72, 0.72), clamp(1.08 + h.y * 0.34, 0.86, 1.45), d * (1.98 - clamp(h.ext - 0.5, 0, 0.6) * 0.3)); if (k > 0 && p.hitPos) want.lerp(p.hitPos, k);
    p.fpPos.lerp(want, 1 - Math.exp(-26 * dt)); p.fp.position.copy(p.fpPos); const tilt = clamp((p.fpPos.x - p.cx * this.eye) * d * -1.6, -1.2, 1.2) - p.side * 0.25; p.fp.rotation.set(-0.12, d > 0 ? 0 : Math.PI, tilt, 'YXZ'); p.fp.translateY(-K_BLADE); }
  // 電腦選手的動作：依球的高低選上手、下手或雙手墊球
  aiPose(p, t) {
    const mine = this.state === 'rally' && this.to === p && !this.aiMiss, s = mine && t > this.hitT - 0.22 ? (t - this.hitT + 0.22) / 0.5 : t - p.hitAt < 0.28 ? (t - p.hitAt + 0.22) / 0.5 : -1, kind = mine ? this.kind : p.swung, bob = Math.sin(t * 6) * 0.03, ph = t * 13, r = Math.min(1, Math.abs(p.run) * 1.6);
    let hr = [0.42, 0.18 + bob, -0.3], hl = [-0.32, 0.22 - bob, -0.28], twist = 0, crouch = 0.35 + bob;
    const three = (a, b, c, k) => (k < 0.44 ? mix(a, b, k / 0.44) : mix(b, c, (k - 0.44) / 0.56));
    if (this.K.both && s < 0) { hr = [0.2, 0.02 + bob, -0.4]; hl = [-0.2, 0.02 + bob, -0.4]; }
    if (s >= 0) {
      const k = clamp(s, 0, 1);
      if (kind === 'dig') { hr = three([0.06, -0.12, -0.42], [0.04, 0.2, -0.52], [0.05, 0.42, -0.5], k); hl = [-hr[0], hr[1], hr[2]]; crouch = 0.7 - k * 0.5; }
      else if (kind === 'set') { hr = three([0.2, 0.7, -0.3], [0.13, 0.92, -0.25], [0.12, 1.08, -0.2], k); hl = [-hr[0], hr[1], hr[2]]; crouch = 0.4 - k * 0.35; }
      else if (kind === 'high' && !this.K.first || kind === 'spike' || kind === 'serve' && this.K.both) { hr = three([0.4, 0.85, 0.3], [0.22, 1.08, -0.1], [-0.05, 0.15, -0.45], k); hl = three([-0.25, 0.95, -0.2], [-0.3, 0.6, -0.1], [-0.35, 0.15, 0], k); twist = 0.5 - k; crouch = 0.1; }
      else { hr = three([0.55, 0.05, 0.12], [0.36, 0.3, -0.42], [-0.12, 0.6, -0.4], k); twist = 0.55 - k * 1.1; }
    }
    return makePose(p.pp, { hr, hl, crouch, twist, stance: 0.24, stepL: Math.sin(ph) * 0.26 * r, stepR: -Math.sin(ph) * 0.26 * r, lean: p.run * -0.25 * p.d });
  }
}
const K_BLADE = 0.2;
/** 擊球方向：完美時打向對手遠的那邊，否則早揮晚揮決定左右；全部留在界內。wide = 最大橫向距離 */
export function aimX(net, p, off, perfect, wide) { const s = net.dbl ? (Math.random() < 0.5 ? -1 : 1) : net.other(p).x > 0 ? -1 : 1; return perfect ? s * wide * rand(0.75, 1) : clamp(off / 0.24, -1, 1) * wide * 0.85 * p.side * p.d; }
export const v3 = V;
