import { THREE, mat, shiny, flat, grain, paint, sign, glow, box, ground, mesh, rand, clamp, damp, pick, crowd, Particles, Impact, Avatar, bush } from '../stage.js';
import { newPose, ik } from '../pose.js';
import { fuse, mirror } from '../props.js';

// U 型池的剖面：中間平地半寬 F、圓弧半徑 RR、最上面一小段垂直；s = 從正中央沿著表面走的距離，右邊為正
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, F = 1.7, RR = 2.5, VERT = 0.2, LIP = RR + VERT, SL = F + RR * PI / 2 + VERT, LX = F + RR, G = 7, TIME = 60, S = 1.12;
const LEVEL = [{ max: 2.3, bail: false, win: 2600 }, { max: 2.8, bail: true, win: 3800 }, { max: 3.3, bail: true, win: 5200 }];
const at = s => { const a = Math.abs(s), k = Math.sign(s) || 1; if (a < F) return { x: s, y: 0, r: 0 }; const q = Math.min((a - F) / RR, PI / 2); return { x: k * (F + RR * Math.sin(q)), y: RR * (1 - Math.cos(q)) + Math.max(0, a - F - RR * PI / 2), r: k * q }; };
/** 招式：do = 畫面上的指示，name = 做到時顯示的名字 */
const TRICKS = {
  up: { do: '雙手舉高', name: '展翅高飛', on: m => m.R.y > 0.42 && m.L.y > 0.42 }, grab: { do: '蹲低抓板', name: '抓板', on: m => m.crouch > 0.42 },
  left: { do: '左手往旁邊伸直', name: '左手展開', on: m => m.L.x < -0.85 && m.L.y > -0.4 }, right: { do: '右手往旁邊伸直', name: '右手展開', on: m => m.R.x > 0.85 && m.R.y > -0.4 }, spin: { do: '用力揮手轉圈', name: '轉體' },
};

function park(st, sc) {
  st.sky('#3a6fd8', '#ffc9a0', 40, 170, { clouds: 26, sun: 0.7, sunY: 0.12, cloud: '255,226,205' }); st.light({ sky: 0xfff2e4, ground: 0x9a86a8, amb: 1.45, sun: 2.6, dir: [5, 8, 7], area: 8, color: 0xffe0b8, center: [0, 1, 0] });
  const kit = new THREE.Group(), D = 4.4, Z = -3, wood = grain('#e9b978', ['#d9a45e', '#f4cd92', '#c98f4c'], [1, 1], { n: 900 });
  sc.add(ground(160, 120, 0xffffff, [0, -0.75, -20], grain('#b9b4c4', ['#a29cb0', '#cfcad8', '#8f8a9e'], [40, 30])));
  // 滑行的表面
  const N = 72, pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const s = -SL + i / N * SL * 2, p = at(s); for (const z of [Z, Z + D]) { pos.push(p.x, p.y, z); uv.push(s / 1.3, z / 1.3); } if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const deck = mesh(g, mat(0x2fa7d8, { map: paint(128, 128, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); c.strokeStyle = 'rgba(20,40,70,.22)'; c.lineWidth = 2; c.strokeRect(0, 0, w, w); }, [1, 1]), side: THREE.DoubleSide }), null, false); deck.receiveShadow = true; sc.add(deck);
  // 正面的木板剖面，兩側平台
  const sh = new THREE.Shape(); sh.moveTo(-LX - 1.9, -0.75); sh.lineTo(-LX - 1.9, LIP - 0.05); for (let i = 0; i <= N; i++) { const p = at(-SL + i / N * SL * 2); sh.lineTo(p.x, p.y - 0.05); } sh.lineTo(LX + 1.9, LIP - 0.05); sh.lineTo(LX + 1.9, -0.75); const side = mesh(new THREE.ExtrudeGeometry(sh, { depth: D - 0.02, bevelEnabled: false }), mat(0xffffff, { map: wood }), [0, 0, Z], false); side.receiveShadow = true; sc.add(side);
  for (const k of [-1, 1]) {
    const c = mesh(new THREE.CylinderGeometry(0.055, 0.055, D, 12), shiny(0xdfe6ea, 0.2, { metalness: 0.5 }), [k * LX, LIP, Z + D / 2]); c.rotation.x = PI / 2; kit.add(c, box(1.9, 0.08, D, 0x33415a, [k * (LX + 0.97), LIP - 0.03, Z + D / 2]));
    for (const y of [0.45, 0.95]) kit.add(box(0.05, 0.05, D, 0xffd21f, [k * (LX + 1.85), LIP + y, Z + D / 2], false)); for (let i = 0; i < 4; i++) kit.add(box(0.06, 1, 0.06, 0xffd21f, [k * (LX + 1.85), LIP + 0.47, Z + 0.1 + i * (D - 0.2) / 3], false));
    const t = sign('站起來', 1.7, 0.56, { bg: '#14162b' }); t.position.set(k * (F + 2.25), -0.2, Z + D + 0.03); sc.add(t);
  }
  const low = sign('蹲低', 1.5, 0.56, { bg: '#14162b' }), lit = sign('蹲低', 1.5, 0.56, { bg: '#ffd21f', fg: '#14162b' }); low.position.set(0, -0.4, Z + D + 0.03); lit.position.set(0, -0.4, Z + D + 0.04); sc.add(low, lit);
  // 遠處的城市和棕櫚樹
  for (let i = 0; i < 26; i++) { const h = rand(6, 22), w = rand(4, 8), b = box(w, h, 5, pick([0x6a5fa8, 0x8d6fae, 0x5a6fb8, 0xb87a9a]), [(i - 12.5) * 6.4 + rand(-2, 2), h / 2 - 1, -52 - rand(0, 14)], false); kit.add(b); for (let k = 0; k < 7; k++) kit.add(box(0.7, 0.8, 0.05, 0xffe2a0, [b.position.x + (k % 3 - 1) * w * 0.27, 1.5 + k * h * 0.12, b.position.z + 2.54], false)); }
  for (let i = 0; i < 9; i++) { const x = (i - 4) * 6.2 + rand(-1, 1), z = -15 - rand(0, 5), h = rand(5, 7.5), leaf = mat(pick([0x2f9a5a, 0x3fae5e]), { side: THREE.DoubleSide }); kit.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, h, 8), mat(0x9a6a48), [x, h / 2 - 0.75, z], false)); for (let k = 0; k < 8; k++) { const l = mesh(new THREE.ConeGeometry(0.32, 2.5, 4), leaf, [0, 0, 0], false), a = k / 8 * PI * 2; l.scale.z = 0.25; l.position.set(x + Math.cos(a) * 1, h - 0.95, z + Math.sin(a) * 1); l.rotation.set(0, -a, -PI / 2 - 0.45, 'YXZ'); kit.add(l); } }
  ['動動滑板賽', '飛高一點', '動動滑板賽'].forEach((t, i) => { const k = sign(t, 6, 0.95, { bg: ['#e8431f', '#ffd21f', '#1c6fe0'][i], fg: i === 1 ? '#14162b' : '#fff' }); k.position.set((i - 1) * 6.5, 0.1, -6.4); kit.add(k); });
  sc.add(fuse(kit)); return { lit, crowd: crowd(sc, [{ from: [-14, -7.4], to: [14, -7.4], y: 0.7, steps: 5, back: [0, -1] }], { base: 0x6a5fa8 }) };
}
export function board() {
  const g = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(-0.34, -0.1); sh.lineTo(0.34, -0.1); sh.absarc(0.34, 0, 0.1, -PI / 2, PI / 2); sh.lineTo(-0.34, 0.1); sh.absarc(-0.34, 0, 0.1, PI / 2, PI * 1.5); const d = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: false, curveSegments: 10 }), [shiny(0x1b1d2b, 0.9), shiny(0xff5a36, 0.5)]); d.rotation.x = -PI / 2; d.position.y = 0.085; const u = mesh(new THREE.ShapeGeometry(sh, 10), flat(0xffd21f, { side: THREE.DoubleSide }), [0, 0.083, 0], false); u.rotation.x = -PI / 2; g.add(d, u);
  for (const x of [-0.27, 0.27]) { g.add(box(0.05, 0.035, 0.15, 0xb9c2d0, [x, 0.06, 0])); for (const z of [-0.085, 0.085]) { const w = mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.036, 14), shiny(0xffffff, 0.4), [x, 0.034, z]); w.rotation.x = PI / 2; g.add(w); } } return g;
}

export default class Skate {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene, blue = c.i === 1; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; s.setFov(48); this.place = park(s, sc); this.crowd = this.place.crowd;
    const me = this.me = new Avatar({ shirt: blue ? 0x1c6fe0 : 0xe8431f, pants: 0x2a3350, hair: blue ? 0x5b3a1e : 0x2b1d16, long: blue, shoes: 0xffffff, trim: 0xffffff }); me.grounded = false; me.head.add(mesh(new THREE.SphereGeometry(0.183, 24, 14, 0, 7, 0, 1.36), shiny(blue ? 0xffd21f : 0x14162b, 0.3), [0, 0.02, 0.012])); for (const i of [0, 1]) me.kn[i].add(mesh(new THREE.SphereGeometry(0.082, 14, 10), shiny(0x14162b, 0.4), [0, 0, 0], false));
    this.G = new THREE.Group(); this.T = new THREE.Group(); this.bd = board(); this.G.scale.setScalar(S); this.G.add(this.T); this.T.add(me.g, this.bd); sc.add(this.G); this.pp = newPose();
    this.fx = new Particles(sc, 180, 0.05); this.imp = new Impact(sc); this.snd = c.sfx.wheels?.(); this.t = 0; this.left = TIME; this.state = 'ready'; this.s = -SL - 0.45; this.dir = 1; this.h = 0.9; this.v = 0; this.k = 0; this.pts = 0; this.combo = 0; this.dip = 0; this.cr = 0; this.rot = this.spin = 0; this.last = ''; this.stats = { air: 0, hit: 0, best: 0, high: 0, bail: 0 }; this.cam = { x: -2.6, y: 2.4 };
    this.choose(); c.hud.hint('下坡時蹲低，上坡時站起來，就會飛更高'); this.hud(); this.draw(0.016); this.camera(1);
  }
  get points() { return this.pts; }
  pause() { this.snd?.set(0); }
  dispose() { this.snd?.stop(); this.snd = null; }
  choose() { const l = Object.keys(TRICKS).filter(k => k !== this.last); this.next = l[Math.floor(this.c.rng() * l.length)]; this.last = this.next; }
  hud() { const k = [this.pts, this.combo, Math.ceil(this.left)]; if (k.join() === this.hk) return; this.hk = k.join(); this.c.hud.score([{ k: '分數', v: k[0] }, { k: '連段', v: k[1] }, { k: '時間', v: k[2], s: '秒' }]); }
  launch() {
    const { sfx } = this.c, m = this.c.motion, pump = this.dip > 0.38 && m.crouch < Math.max(0.3, this.dip * 0.6); this.h = pump ? Math.min(this.lv.max, this.h + 0.42) : Math.max(0.75, this.h * 0.86); this.pump = pump; this.dip = 0;
    const v = Math.sqrt(2 * G * this.h); this.state = 'air'; this.a0 = this.t; this.T1 = 2 * v / G; this.vy = v; this.held = {}; this.turns = 0; this.lastTurn = -9; this.rot = this.spin = 0; this.stats.air++; this.stats.high = Math.max(this.stats.high, this.h); sfx.clack(0.4); sfx.whoosh(); this.side = this.dir;
  }
  land() {
    const { motion: m, sfx, hud, stage } = this.c, s = this.stats, wide = this.lv.bail && (TRICKS.up.on(m) || Math.abs(m.lean) > 0.55 || (m.mode !== 'touch' && (TRICKS.left.on(m) || TRICKS.right.on(m)))); this.dir = -this.side; this.s = this.side * SL; this.dip = 0; const p = V(this.side * LX, LIP, 0);
    if (wide) { this.state = 'bail'; this.b0 = this.t; this.h = 0.75; this.combo = 0; s.bail++; sfx.crash(); sfx.aww(); stage.shake = 0.7; hud.toast('沒站穩', '落地前把手收回來', 'bad'); this.fx.burst(p, 18, [0xffffff, 0xffd9a8], 3); this.choose(); this.hud(); return; }
    this.state = 'ride'; sfx.clack(0.9); stage.shake = 0.18; this.fx.burst(p, 8, [0xffffff, 0xcfd6e4], 1.6);
    const k = this.next, best = k === 'spin' ? this.turns > 0 : (this.held[k] || 0) > 0.18, any = best ? k : this.turns ? 'spin' : Object.keys(TRICKS).find(x => (this.held[x] || 0) > 0.25); let pt = 0, name = '';
    if (any) { const long = any === 'spin' ? Math.min(4, this.turns) * 90 : 80 + Math.min(1, this.held[any] / (this.T1 * 0.55)) * 120; name = any === 'spin' ? `${this.turns * 360} 度轉體` : TRICKS[any].name; if (best) { this.combo++; s.hit++; s.best = Math.max(s.best, this.combo); } else this.combo = 0; pt = Math.round((long + this.h * 45) * (best ? 1 + Math.min(10, this.combo - 1) * 0.1 : 0.5) / 10) * 10; this.pts += pt; hud.toast(name, `+${pt}　飛高 ${this.h.toFixed(1)} 公尺`, best ? 'good' : ''); if (best) { sfx.gate(); this.crowd.cheer(0.6 + this.h * 0.35); this.imp.hit(p, 0xffd21f, 1); } }
    else { this.combo = 0; hud.toast('沒做動作', `要${TRICKS[k].do}`, 'bad'); }
    this.choose(); this.hud(); if (this.left <= 0) this.over(); else this.tell();
  }
  tell() { this.c.hud.hint(`下一招：${TRICKS[this.next].do}`); }
  over() { this.state = 'over'; this.at = this.t + 2.2; this.c.hud.hint(''); this.c.sfx.whistle(0.9); this.crowd.cheer(1.6); }
  update(dt, ev) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt; this.cr = damp(this.cr, clamp(m.crouch, 0, 1), 14, dt);
    if (this.state !== 'ready' && this.state !== 'over') { const b = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== b) { if (this.left < 6 && this.left > 0) sfx.tick(); if (this.left <= 0) { hud.toast('時間到', this.state === 'air' ? '完成這一跳' : '', ''); if (this.state !== 'air') this.over(); } } }
    if (this.state === 'ready') { if (t > 0.9 && !this.said) { this.said = 1; hud.toast('各就各位', '', ''); } if (t > 2.2) { this.state = 'ride'; this.s = -SL; this.dir = 1; sfx.whistle(0.7); hud.toast('下坡', '', 'good'); this.tell(); this.crowd.cheer(1.2); } }
    if (this.state === 'ride' || this.state === 'over') {
      const p = at(this.s); this.v = this.state === 'over' ? damp(this.v, Math.abs(this.s) > F * 0.7 ? 3 : 0, 2.4, dt) : Math.sqrt(2 * G * this.h + 2 * G * (LIP - p.y) * 0.5); this.s += this.dir * this.v * dt; if (this.state === 'over' && Math.abs(this.s) > SL * 0.7) this.dir = -Math.sign(this.s);
      const up = this.s * this.dir > F; if (!up) this.dip = Math.max(this.dip, m.crouch); if (this.state === 'ride' && Math.abs(this.s) >= SL && this.s * this.dir > 0) this.launch();
    } else if (this.state === 'air') {
      const u = t - this.a0; for (const k in TRICKS) if (TRICKS[k].on?.(m)) this.held[k] = (this.held[k] || 0) + dt;
      for (const e of ev) if (e.type === 'swing' && t - this.lastTurn > 0.28 && u > 0.05 && this.T1 - u > 0.22 && this.turns < 4) { this.lastTurn = t; this.turns++; this.spin += PI * 2 * this.side; sfx.whoosh(); }
      this.now = this.turns && this.next === 'spin' ? 'spin' : Object.keys(TRICKS).find(k => TRICKS[k].on?.(m)) || ''; if (this.now === this.next && this.held[this.next] >= 0.18 && !this.ok || this.turns && this.next === 'spin' && !this.ok) { this.ok = true; sfx.tick(); } if (u >= this.T1) { this.ok = false; this.land(); }
    } else if (this.state === 'bail') { const u = clamp((t - this.b0) / 1.3, 0, 1); this.s = this.side * (SL - (SL - 0.5) * (1 - (1 - u) ** 2)); if (u >= 1) { this.state = 'ride'; this.dir = -this.side; this.tell(); } }
    if (this.state === 'over' && t > this.at) { this.state = 'end'; const s = this.stats, w = this.pts >= this.lv.win; this.c.finish({ win: w, title: this.pts >= this.lv.win * 1.6 ? '滑板之王' : w ? '帥氣完賽' : '再練練招式', score: this.pts, stats: [['完成招式', `${s.hit}/${s.air}`], ['最高', `${s.high.toFixed(1)} 公尺`], ['最長連段', `${s.best} 招`], ['摔倒', `${s.bail} 次`]] }); return; }
    this.snd?.set(this.state === 'ride' || this.state === 'over' ? clamp(this.v / 9, 0, 1) : 0); this.place.lit.visible = this.state === 'ride' && this.s * this.dir < F;
    this.rot = damp(this.rot, this.spin, 9, dt); this.hud(); this.draw(dt); this.camera(dt); this.fx.update(dt); this.imp.update(dt, stage.camera); this.crowd.update(dt, t);
  }
  /** 角色面向鏡頭，像照鏡子：玩家的右手在畫面右邊 */
  draw(dt) {
    const t = this.t, st = this.state, m = this.c.motion, G0 = this.G, air = st === 'air', bail = st === 'bail'; let p, r;
    if (st === 'ready') { p = { x: -LX - 0.55, y: LIP }; r = 0; } else if (air) { const u = t - this.a0, k = clamp(u / this.T1, 0, 1); p = { x: this.side * (LX + Math.sin(k * PI) * 0.12), y: LIP + Math.max(0, this.vy * u - G * u * u / 2) }; r = this.side * (PI / 2 - Math.sin(k * PI) * 1.05); } else { p = at(clamp(this.s, -SL, SL)); r = p.r; }
    G0.position.set(p.x, p.y + 0.01, 0); G0.rotation.z = st === 'ready' ? 0 : r; this.T.rotation.y = PI + this.rot; const o = mirror(this.pp, m.pose);
    const cr = bail ? 1 : Math.max(this.cr, air ? 0.45 : 0.18), hip = 0.8 - cr * 0.36, foot = 0.115 + 0.05, grab = air && TRICKS.grab.on(m), me = this.me; this.hy = hip;
    me.arm = J => { for (const [i, S, E, H] of [[-1, 23, 25, 27], [1, 24, 26, 28]]) ik(J[S], V(i * 0.27, -hip + foot, 0.02), 0.42, 0.42, V(i * 0.5, 0.1, -1), J[E], J[H]); if (grab || bail) ik(J[11], V(bail ? -0.4 : -0.12, -hip + (bail ? 0.3 : 0.18), bail ? -0.25 : -0.16), 0.28, 0.26, V(-0.6, 0.2, 0.4), J[13], J[15]); };
    me.pose(o); me.g.position.y = hip - 0.9; me.ft.forEach((f, i) => { f.rotation.y = i ? -0.25 : 0.25; }); const b = this.bd; if (bail) { const u = clamp((t - this.b0) / 1.3, 0, 1); b.position.set(Math.sin(u * PI) * 0.8, 0, 0.35 * Math.sin(u * PI)); b.rotation.x = Math.sin(u * PI) * 2.6; me.g.rotation.x = Math.sin(u * PI) * -0.5; } else { b.position.set(0, 0, 0); b.rotation.x = 0; me.g.rotation.x = 0; }
    if (st === 'ride' && this.v > 5 && Math.random() < dt * 14) this.fx.burst(V(p.x, p.y + 0.05, 0.1), 1, [0xffffff, 0xffe2b0], 0.8, { up: 0.6, life: 0.35 });
  }
  camera(dt) {
    const cam = this.c.stage.camera, q = this.G.position, air = this.state === 'air'; this.cam.x = damp(this.cam.x, q.x * (cam.aspect < 1 ? 0.86 : 0.5), 4.5, dt); this.cam.y = damp(this.cam.y, air ? 1.7 + (q.y - LIP) * 0.62 + 0.5 : 1.75, 3.6, dt); cam.position.set(this.cam.x * 0.9, this.cam.y + 0.9, cam.aspect < 1 ? 7.9 : 8.7); cam.lookAt(this.cam.x, this.cam.y + 0.05, 0);
  }
}
