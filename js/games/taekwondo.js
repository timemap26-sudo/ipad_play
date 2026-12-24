import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, crowd, paint, glow, beam, sign, only, Particles, Impact, Avatar } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';
import { seats, fuse } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, COL = [0xe0301f, 0x1c55d0], TIME = 60, GAP = 20;
const AI = [{ idle: [1.1, 1.9], warn: 1.0, guard: 0.3, dodge: 0.08 }, { idle: [0.8, 1.4], warn: 0.76, guard: 0.5, dodge: 0.18 }, { idle: [0.5, 1], warn: 0.58, guard: 0.68, dodge: 0.3 }];

function dojang(st, sc, duo) {
  st.sky('#0a1030', '#28408a', 18, 58, { night: true, sun: null, clouds: 0 }); st.light({ sky: 0xf2f6ff, ground: 0x6a5a5a, amb: 1.45, sun: 2.6, dir: [2.5, 10, 4], area: 4.5 });
  const G = new THREE.Group(); G.add(ground(80, 80, 0x141c46, [0, -0.32, 0])); const floor = mesh(new THREE.BoxGeometry(11, 0.3, 11), shiny(0x1c4fc0, 0.55), [0, -0.17, 0], false); floor.receiveShadow = true; G.add(floor);
  // 拼接地墊與八角場
  const mt = paint(256, 256, (g, w) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.fillStyle = (x + y) % 2 ? '#e23b30' : '#d6322a'; g.fillRect(x * 128, y * 128, 128, 128); } g.strokeStyle = '#b5241d'; g.lineWidth = 3; for (let i = 0; i < 2; i++) { g.beginPath(); g.moveTo(i * 128, 0); g.lineTo(i * 128, w); g.moveTo(0, i * 128); g.lineTo(w, i * 128); g.stroke(); } g.globalAlpha = 0.07; g.fillStyle = '#fff'; for (let i = 0; i < 800; i++) g.fillRect(rand(0, 256), rand(0, 256), 2, 2); }, [0.45, 0.45]);
  const oct = new THREE.Mesh(new THREE.CircleGeometry(4.3, 8, PI / 8), shiny(0xffffff, 0.6, { map: mt })); oct.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * 14; }); oct.rotation.x = -PI / 2; oct.position.y = -0.008; oct.receiveShadow = true; const rim = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.44, 8, 1, PI / 8), mat(0xffffff)); rim.rotation.x = -PI / 2; rim.position.y = -0.006; sc.add(oct); G.add(rim); const lg = sign('跆拳', 1.7, 0.85, { fg: '#ffffff', size: 0.85 }); lg.rotation.x = -PI / 2; lg.position.y = 0.002; lg.material.opacity = 0.85; G.add(lg);
  const ends = duo ? [-1, 1] : [-1]; for (const d of ends) { ['踢出去', '動動跆拳賽', '加油'].forEach((t, i) => { const k = sign(t, 4, 0.8, { bg: ['#e8a31a', '#14162b', '#1f9a55'][i] }); k.position.set((i - 1) * 4.2, 0.1, d * 7.4); if (d > 0) k.rotation.y = PI; G.add(k); }); const s = sign('金腰帶之戰', 8.6, 2.3, { fg: '#ffd21f', glow: true }), b = box(9.2, 2.8, 0.2, 0x0d1230, [0, 6.6, d * 15.4], false); s.position.set(0, 6.6, d * 15.2); if (d > 0) s.rotation.y = PI; s.material.fog = b.material.fog = false; sc.add(b, s); for (const x of [-5, -1.7, 1.7, 5]) { const c = [0xff6a5a, 0xfff2cf, 0xfff2cf, 0x6aa0ff][[-5, -1.7, 1.7, 5].indexOf(x)]; sc.add(glow(c, 2.6, [x, 7, d * 5.6], 0.85), beam(c, 1.9, 7.5, [x, 7, d * 5.6], [x * 0.35, 0, d], 0.17)); } }
  for (const x of [-4.7, 4.7]) { G.add(box(1, 0.68, 1.5, 0xf2f4fa, [x * 1.13, 0.1, 0]), box(0.05, 0.3, 0.42, 0x14162b, [x * 1.1, 0.6, 0])); } sc.add(fuse(G));
  const R = ends.map(d => ({ from: [-10, d * 8.7], to: [10, d * 8.7], y: 0, steps: 6, back: [0, d * 1.05] })); for (const x of [-1, 1]) R.push({ from: [x * 7.4, -x * 7.4], to: [x * 7.4, x * 7.4], y: 0, steps: 5, back: [x * 1.05, 0] }); return crowd(sc, R, { base: 0x24387e });
}
// 道服、護具、頭盔、腰帶
export function fighter(i, sc) {
  const c = COL[i], av = new Avatar({ shirt: 0xffffff, pants: 0xffffff, trim: 0x20242f, shoes: 0xf0b98d, hair: i ? 0x5b3a1e : 0x2b1d16, long: !!i }), P = shiny(c, 0.35), hg = mesh(new THREE.LatheGeometry([[0.8, -0.34], [0.92, -0.3], [0.96, 0], [1.1, 0.28], [1.02, 0.4], [0.9, 0.42]].map(([x, y]) => new THREE.Vector2(x, y)), 30), P); hg.scale.set(1.04, 1, 1.12); av.torso.add(hg);
  for (const z of [-1, 1]) { const o = mesh(new THREE.CircleGeometry(0.42, 30), flat(0xffffff, { side: THREE.DoubleSide }), [0, -0.02, z * 1.27], false); o.scale.set(1, 0.42, 1); if (z < 0) o.rotation.y = PI; const o2 = mesh(new THREE.CircleGeometry(0.3, 30), flat(c, { side: THREE.DoubleSide }), [0, -0.02, z * 1.285], false); o2.scale.set(1, 0.42, 1); if (z < 0) o2.rotation.y = PI; av.torso.add(o, o2); }
  const belt = mesh(new THREE.CylinderGeometry(0.83, 0.83, 0.11, 26), shiny(0x14161d, 0.6), [0, -0.43, 0], false); av.torso.add(belt); for (const s of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(0.16, 0.36, 0.05), shiny(0x14161d, 0.6), [s * 0.16, -0.62, -0.95], false); e.rotation.z = s * 0.35; av.torso.add(e); }
  const hm = mesh(new THREE.SphereGeometry(0.187, 28, 18, 0, 7, 0, 1.75), P, [0, 0.015, 0.018]); hm.rotation.x = 0.5; av.head.add(hm); for (const s of [-1, 1]) av.head.add(mesh(new THREE.SphereGeometry(0.062, 16, 12), P, [s * 0.158, -0.03, -0.015], false)); av.hand.forEach(h => { h.material = shiny(0xffffff, 0.5); h.scale.setScalar(1.12); }); av.ft.forEach(f => { f.material = shiny(0xffffff, 0.5); }); av.sh.forEach(o => o.add(mesh(new THREE.CylinderGeometry(0.076, 0.07, 0.42, 16), shiny(0xffffff, 0.75), [0, 0.1, 0], false))); sc.add(av.g); return av;
}

class Taekwondo {
  constructor(c) {
    this.c = c; const S = seats(c), sc = S.find(s => s.local).stage.scene; for (const s of S) s.stage.scene = sc; this.duo = S.length > 1; this.me = S.filter(s => s.local); this.ai = AI[c.level]; this.crowd = dojang(this.me[0].stage, sc, this.duo);
    this.pl = [0, 1].map(i => { const s = S[i], d = i ? -1 : 1, av = fighter(i, sc), theirs = this.duo ? 2 - i : 0, p = { i, d, ...s, bot: !s, av, pp: newPose(), pts: 0, st: 1, steer: 0, dodgeT: -9, counter: -9, rec: 0, recS: 1, act: null, x: 0, kicks: 0, head: 0, body: 0, dodge: 0, blk: 0, guard: 'body', cx: 0 }; if (s) { s.m.touchStyle = 'split'; s.stage.setFov(48); if (this.duo) s.stage.camera.layers.enable(1 + i); } av.arm = J => this.limb(p, J); p.warn = mesh(new THREE.SphereGeometry(0.2, 16, 12), flat(0xff3020, { transparent: true, opacity: 0.55, depthWrite: false }), null, false); p.warn.visible = false; p.warn.layers.set(theirs); sc.add(p.warn); return p; });
    this.me = this.pl.filter(p => p.local); this.mark = new THREE.Group(); const mm = this.mm = flat(0x3dff7c, { transparent: true, depthTest: false, fog: false, side: THREE.DoubleSide }); const r = new THREE.Mesh(new THREE.RingGeometry(0.21, 0.25, 40), mm); r.renderOrder = 15; this.mark.add(r); this.mark.visible = false; sc.add(this.mark);
    this.fx = new Particles(sc, 200, 0.045); this.imp = new Impact(sc); this.t = 0; this.left = TIME; this.state = 'fight'; const b = this.pl[1]; b.think = 1.4; const on = this.on = c.online; on?.on('act', (d, f) => { const p = this.pl[f]; if (p && !p.local && (d.k === 'kick' || d.k === 'punch')) this.start(p, d.k, d.h ? 1 : 0, d.l === 'L' ? 'L' : 'R', +d.w || 0, !!d.s); }); on?.on('res', (d, f) => { const a = this.pl[1 - f]; if (a) this.outcome(a, d.r, clamp(d.p | 0, 0, 5), !!d.h, !!d.s); });
    c.sfx.bell(); this.me.forEach(p => { p.hud.toast('開始', '', 'good'); p.hud.hint(p.m.mode === 'touch' ? '點畫面上方踢頭、下方踢身體，左右滑動閃避' : p.m.legsSeen ? '抬腳就踢，踢高得分多；側身閃過再反擊' : '退後一點讓膝蓋入鏡，才能踢腿'); }); this.hud();
  }
  get pair() { const k = this.on?.me ?? 0; return [this.pl[k].pts, this.pl[1 - k].pts]; }
  hud() { this.me.forEach(p => { const o = this.pl[1 - p.i]; p.hud.score([{ k: '你', v: p.pts, bar2: p.st }, { k: '時間', v: Math.max(0, Math.ceil(this.left)) }, { k: '對手', v: o.pts }]); if (this.duo) p.hud.lead(p.pts > o.pts); }); }
  // 護住哪裡：手舉高護頭，手在身前護身體
  cover(p) { if (p.bot) return p.guard; const m = p.m; if (m.mode === 'touch') return m.ptr.y < 0.4 ? 'head' : 'body'; const y = (m.R.y + m.L.y) / 2, near = Math.abs(m.R.x) < 0.75 && Math.abs(m.L.x) < 0.75; return !near ? 'none' : y > 0 ? 'head' : y > -0.62 ? 'body' : 'none'; }
  start(p, k, high, leg, power, spin) { p.act = { k, high, leg, power, spin, t0: this.t, at: this.t + (k === 'kick' ? (spin ? 0.42 : 0.32) : 0.22) }; this.c.sfx.whoosh(); if (k === 'kick') { p.kicks++; this.c.sfx.kiai(); } }
  attack(p, k, high, leg, power) {
    if (this.state !== 'fight' || p.act && this.t < p.act.at + 0.16) return; const cost = k === 'kick' ? 0.3 : 0.14; if (p.st < cost * 0.8) { p.hud?.toast('先喘一下', '體力不夠', 'bad'); return; }
    p.st = Math.max(0, p.st - cost); const spin = k === 'kick' && this.t - p.counter < 1.5; if (spin) p.counter = -9; this.start(p, k, high, leg, power, spin); this.on?.send('act', { k, h: high, l: leg, w: power, s: spin });
  }
  // 由被攻擊的那一方判定
  judge(a) {
    const o = this.pl[1 - a.i], q = a.act, t = this.t; q.done = true; if (this.on && !o.local) return; const cov = this.cover(o), away = t - o.dodgeT < 0.6 || Math.abs(o.steer) > 0.42 && t - o.dodgeT < 1.1; let r = 'hit', pt = q.k === 'punch' ? 1 : q.high ? 3 : 2; if (o.bot && Math.random() < this.ai.dodge && !q.spin) { o.dodgeT = t; o.steer = Math.random() < 0.5 ? -1 : 1; r = 'miss'; } else if (away) r = 'miss'; else if (cov === (q.high ? 'head' : 'body') && !q.spin && !(o.bot && this.open > 0) && o.st > 0.08) r = 'block'; if (r === 'hit') pt += q.spin ? 2 : 0; else pt = 0;
    this.on?.send('res', { r, p: pt, h: q.high, s: q.spin }); this.outcome(a, r, pt, q.high, q.spin);
  }
  outcome(a, r, pt, high, spin) {
    const o = this.pl[1 - a.i], { sfx } = this.c, pos = V(o.x * o.d * 0.8, high ? 1.62 : 1.12, o.d * 0.42); if (this.state !== 'fight') return;
    if (r === 'miss') { o.dodge++; o.counter = this.t; o.st = Math.min(1, o.st + 0.25); a.hud?.toast('被閃過', '', ''); o.hud?.toast('閃過了', '快踢，會變旋風踢', 'good'); }
    else if (r === 'block') { o.blk++; o.st = Math.max(0, o.st - 0.15); sfx.block(); this.fx.burst(pos, 7, [0x9db8ff, 0xffffff], 2.2, { life: 0.35 }); a.hud?.toast('被擋下', high ? '他護著頭，改踢身體' : '他護著身體，改踢頭', ''); o.hud?.toast('擋下', '', 'good'); o.rec = 0.35; o.recS = 1; }
    else { a.pts += pt; if (high) a.head++; else a.body++; o.rec = 1; o.recS = a.act?.leg === 'R' ? 1 : -1; sfx.punch(high || spin ? 1 : 0.6); this.imp.hit(pos, spin ? 0xff8a3c : high ? 0xffd21f : 0xffffff, spin ? 1.5 : high ? 1.1 : 0.8); this.fx.burst(pos, spin ? 38 : high ? 26 : 16, [0xffffff, 0xffe14a, COL[a.i]], 4, { life: 0.55 }); this.crowd.cheer(pt * 0.4); const n = pt === 1 ? '正拳' : spin ? '旋風踢' : high ? '上段踢' : '中段踢'; a.hud?.toast(n, `+${pt}`, 'good'); o.hud?.toast('被踢中', `對手 +${pt}`, 'bad'); o.hud?.flash(); if (a.stage) a.stage.shake = 0.4; if (o.stage) o.stage.shake = 0.9; }
    this.hud(); if (Math.abs(a.pts - o.pts) >= GAP) this.end('分差');
  }
  end(why) { this.state = 'over'; const [a, b] = this.pl; this.win = a.pts === b.pts ? -1 : a.pts > b.pts ? 0 : 1; this.at = this.t + 2.6; this.mark.visible = false; this.c.sfx.bell(); this.crowd.cheer(1.8); this.me.forEach(p => { p.hud.hint(''); p.hud.toast(this.win < 0 ? '平手' : this.win === p.i ? '獲勝' : '落敗', why === '分差' ? `相差 ${GAP} 分，提前結束` : '時間到', this.win === p.i ? 'good' : ''); }); }
  // 電腦選手
  brain(p, dt) {
    const o = this.pl[1 - p.i], t = this.t; p.think -= dt; this.open = Math.max(0, (this.open || 0) - dt); if (p.plan) { if (t > p.plan.at) { const q = p.plan; p.plan = null; this.attack(p, q.k, q.high, q.leg, 0.6); this.open = 0.75; p.think = rand(...this.ai.idle); } return; }
    p.steer = damp(p.steer, 0, 5, dt); if (p.think > 0) return; if (Math.random() < 0.52 && p.st > 0.4) { const k = Math.random() < 0.82 ? 'kick' : 'punch', high = k === 'kick' && Math.random() < 0.42 ? 1 : 0; p.plan = { k, high, leg: Math.random() < 0.5 ? 'L' : 'R', at: t + this.ai.warn }; this.c.sfx.tick(); } else { p.guard = Math.random() < 0.5 ? 'head' : 'body'; if (Math.random() > this.ai.guard) this.open = 1.1; p.think = rand(...this.ai.idle); }
  }
  limb(p, J) {
    const q = p.act; if (!q) return; const s = this.t - q.t0, T = q.at - q.t0, k = s < T ? clamp(s / T, 0, 1) : clamp(1 - (s - T - 0.05) / 0.24, 0, 1), L = q.leg === 'L', side = L ? -1 : 1;
    if (q.k === 'punch') { ik(J[L ? 11 : 12], J[L ? 15 : 16].clone().lerp(V(side * 0.04, 0.4, -0.75), k), 0.28, 0.26, V(side * 0.6, -1, 0.3), J[L ? 13 : 14], J[L ? 15 : 16]); return; }
    const h = J[L ? 23 : 24], y = q.high ? 0.62 : 0.12, ch = V(side * 0.3, -0.35, -0.15), end = V(-side * 0.04, y, -0.72), to = k < 0.45 ? V(side * 0.1, -0.84, 0).lerp(ch, k / 0.45) : ch.lerp(end, (k - 0.45) / 0.55); ik(h, h.clone().add(to), 0.42, 0.42, V(side * 1.1, 0.7, -0.6), J[L ? 25 : 26], J[L ? 27 : 28]);
  }
  update(dt) {
    const t = this.t += dt, sec = Math.ceil(this.left); if (this.state === 'fight') { if (t > 9 && t - dt <= 9) this.me.forEach(p => p.hud.hint('')); this.left -= dt; if (this.left <= 0) this.end('時間'); }
    if (this.state === 'over' && t > this.at) { this.state = 'end'; this.finish(); return; }
    for (const p of this.pl) {
      p.st = Math.min(1, p.st + dt * 0.27); if (p.bot) { if (this.state === 'fight') this.brain(p, dt); }
      else { const m = p.m, was = Math.abs(p.steer) > 0.3, busy = p.act || p.local && m.L.kick; if (m.mode === 'touch') { const q = m.ptr; if (q.down && !p.dn) p.d0 = [q.x, q.y, t]; if (q.down && p.d0) p.steer = damp(p.steer, clamp((q.x - p.d0[0]) * 5, -1, 1), 14, dt); else p.steer = damp(p.steer, 0, 8, dt); if (!q.down && p.dn && p.d0 && Math.hypot(q.x - p.d0[0], q.y - p.d0[1]) < 0.07 && t - p.d0[2] < 0.4) this.attack(p, 'kick', q.y < 0.45 ? 1 : 0, q.x < 0.5 ? 'L' : 'R', 0.7); p.dn = q.down; }
        else { p.steer = busy ? damp(p.steer, 0, 6, dt) : clamp(m.lean * 2.1 + m.bodyX * 0.6, -1, 1); if (p.local) for (const e of m.events) { if (e.type === 'kick') this.attack(p, 'kick', e.high ? 1 : 0, e.leg, e.power); else if (e.type === 'punch' && !(p.act?.k === 'kick') && t - (p.kickT || -9) > 0.6) this.attack(p, 'punch', 0, e.hand, e.power); } }
        if (!was && Math.abs(p.steer) > 0.3) p.dodgeT = t; }
      if (p.act && !p.act.done && t >= p.act.at + (this.pl[1 - p.i].m?.latency || 0)) this.judge(p); if (p.act && t > p.act.at + 0.34) p.act = null; if (p.act?.k === 'kick') p.kickT = t;
    }
    for (const p of this.pl) {
      const g = p.av.g, q = p.act, bob = Math.abs(Math.sin(t * 5.5 + p.i * 1.4)) * 0.035; p.rec = Math.max(0, p.rec - dt * 2.8); p.x = damp(p.x, p.steer * 0.62, 9, dt); let hop = 0, spin = 0, tilt = 0; if (q?.k === 'kick') { const k = clamp((t - q.t0) / (q.at - q.t0), 0, 1), out = clamp((t - q.at) / 0.3, 0, 1); hop = Math.sin(k * PI) * (q.spin ? 0.34 : 0.07); spin = q.spin ? (1 - k) * PI * 2 * (q.leg === 'R' ? 1 : -1) : 0; tilt = k * (1 - out) * (q.high ? 0.34 : 0.2); }
      const down = this.state !== 'fight' && this.win === 1 - p.i && Math.abs(this.pl[0].pts - this.pl[1].pts) >= GAP ? clamp((t - this.at + 2.6) * 1.8, 0, 1) : 0, won = this.state !== 'fight' && this.win === p.i;
      if (p.bot) { const b = Math.sin(t * 5) * 0.03, w = p.plan ? 1 : 0, h = p.guard === 'head', o = this.open > 0; const hr = won ? [0.35, 1, -0.05] : o ? [0.45, 0.08 + b, -0.1] : h ? [0.13, 0.62 + b, -0.3] : [0.16, 0.22 + b, -0.38], hl = won ? [-0.35, 1, -0.05] : o ? [-0.45, 0.08 - b, -0.1] : h ? [-0.13, 0.66 - b, -0.3] : [-0.16, 0.26 - b, -0.38]; p.av.pose(makePose(p.pp, { hr, hl, crouch: 0.28 + b + w * 0.25, stance: 0.2, stepL: -0.24, stepR: 0.24, twist: w * (p.plan?.leg === 'R' ? 0.5 : -0.5) + 0.25 })); }
      else p.av.pose(p.m.pose);
      g.rotation.set(tilt + p.rec * 0.34 + down * down * 1.5, (p.i ? PI : 0) + spin, -p.x * 0.35 + p.rec * p.recS * 0.22, 'YXZ'); g.position.set(p.x * p.d, bob + hop + down * 0.12 + (won ? Math.abs(Math.sin(t * 7)) * 0.22 : 0), p.d * (0.72 + p.rec * 0.3 + down * 0.4 - (q?.k === 'kick' ? 0.12 : 0))); g.updateMatrixWorld();
      const w = p.plan ? p.plan : q && !q.done ? q : null; p.warn.visible = !!w && !this.me.every(m => m === p); if (w) { p.av.world(w.k === 'punch' ? (w.leg === 'L' ? 15 : 16) : w.leg === 'L' ? 27 : 28, p.warn.position); p.warn.scale.setScalar(1 + Math.sin(t * 22) * 0.2); }
    }
    // 提示現在踢哪裡會得分
    const b = this.pl[1]; if (!this.duo) { const on = this.state === 'fight' && !b.plan; this.mark.visible = on; if (on) { const free = this.open > 0, head = free ? true : b.guard === 'body'; if (head) b.av.head.getWorldPosition(this.mark.position); else b.av.world(11, this.mark.position).add(b.av.world(24)).multiplyScalar(0.5); this.mark.position.z += 0.24; const cam = this.me[0].stage.camera; this.mark.quaternion.copy(cam.quaternion); this.mark.scale.setScalar((free ? 1.15 : 0.85) + Math.sin(t * 11) * 0.06); this.mm.color.set(free ? 0x3dff7c : 0xffe14a); } }
    for (const p of this.me) { const cam = p.stage.camera, off = p.stage.n > 1 || this.duo && !this.c.online ? 0.95 : 1.5; p.cx = damp(p.cx, p.x * 0.45, 6, dt); cam.position.set(p.d * (off + p.cx), 1.95, p.d * 3.2); cam.lookAt(p.d * (0.1 + p.cx * 0.6), 1.08, -p.d * 0.6); }
    if (Math.ceil(this.left) !== sec || t > (this.hudAt || 0)) { this.hudAt = t + 0.15; this.hud(); } this.fx.update(dt); this.imp.update(dt / this.me.length, this.me[0].stage.camera); this.crowd.update(dt, t);
  }
  finish() {
    const row = p => [['踢頭', `${p.head} 次`], ['踢身體', `${p.body} 次`], ['閃避', `${p.dodge} 次`], ['擋下', `${p.blk} 次`]], [a, b] = this.pl;
    if (this.duo) this.c.finish({ win: this.win, duo: this.pl.map(p => ({ score: p.pts, stats: row(p) })) }); else this.c.finish({ win: this.win === 0, title: this.win === 0 ? '贏得金腰帶' : this.win < 0 ? '打成平手' : '下次再戰', score: a.pts * 100 + a.dodge * 40 + (this.win === 0 ? 500 : 0), stats: [['比分', `${a.pts}:${b.pts}`], ...row(a).slice(0, 3)] });
  }
}
export { Taekwondo as default, Taekwondo as Versus };
