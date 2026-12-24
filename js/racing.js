// 賽車共用核心：賽道、物理、電腦車手、鏡頭。F1 與 MotoGP 只提供車子、賽道和操控方式。
import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, damp, pick, crowd, grain, paint, sign, Particles, bush, tree } from './stage.js';
import { seats, TEAM, fuse } from './props.js';
import { engine } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, HW = 7, mod = (a, n) => ((a % n) + n) % n;

/** 依控制點做出封閉賽道，並記錄每一公尺的位置、方向與彎度 */
export class Track {
  constructor(pts) {
    const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => V(x, 0, z)), true, 'centripetal'); c.arcLengthDivisions = 1500; const L = this.len = c.getLength(), n = this.n = Math.round(L / 2); this.p = c.getSpacedPoints(n).slice(0, n); const p = this.p;
    this.t = p.map((_, i) => V(0, 0, 0).subVectors(p[(i + 1) % n], p[mod(i - 1, n)]).normalize()); this.r = this.t.map(t => V(-t.z, 0, t.x)); const k = this.t.map((t, i) => { const b = this.t[(i + 1) % n]; return (t.x * b.z - t.z * b.x) / (L / n); }); this.k = k.map((_, i) => { let s = 0; for (let j = -5; j <= 5; j++) s += k[mod(i + j, n)]; return s / 11; }); // 正值 = 右彎
  }
  /** 沿賽道 s 公尺、往右 x 公尺的位置 */
  at(s, x, out = V(0, 0, 0)) { const f = mod(s, this.len) / this.len * this.n, i = Math.floor(f) % this.n, j = (i + 1) % this.n, u = f - Math.floor(f); return out.lerpVectors(this.p[i], this.p[j], u).addScaledVector(this.r[i], x * (1 - u)).addScaledVector(this.r[j], x * u); }
  yaw(s) { const f = mod(s, this.len) / this.len * this.n, i = Math.floor(f) % this.n, u = f - Math.floor(f), a = this.t[i], b = this.t[(i + 1) % this.n]; return Math.atan2(-(a.x + (b.x - a.x) * u), -(a.z + (b.z - a.z) * u)); }
  curve(s) { return this.k[Math.floor(mod(s, this.len) / this.len * this.n) % this.n]; }
  ribbon(a, b, y, m, rep = 0, from = 0, to = this.n) { if (a > b) [a, b] = [b, a]; const pos = [], uv = [], ix = [], N = to - from; for (let i = 0; i <= N; i++) { const k = mod(from + i, this.n), p = this.p[k], r = this.r[k]; pos.push(p.x + r.x * a, y, p.z + r.z * a, p.x + r.x * b, y, p.z + r.z * b); const v = i * 2 * rep; uv.push(0, v, 1, v); if (i < N) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setIndex(ix); const o = new THREE.Mesh(g, m); m.side = THREE.DoubleSide; o.receiveShadow = true; return o; }
  wall(x, h, m, rep) { const pos = [], uv = [], ix = []; for (let i = 0; i <= this.n; i++) { const k = i % this.n, p = this.p[k], r = this.r[k]; pos.push(p.x + r.x * x, 0, p.z + r.z * x, p.x + r.x * x, h, p.z + r.z * x); uv.push(i * 2 * rep, 0, i * 2 * rep, 1); if (i < this.n) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); m.side = THREE.DoubleSide; return new THREE.Mesh(g, m); }
  /** 離賽道中心線多遠 */
  far(x, z) { let d = 1e9; for (let i = 0; i < this.n; i += 4) { const p = this.p[i]; d = Math.min(d, (p.x - x) ** 2 + (p.z - z) ** 2); } return Math.sqrt(d); }
}

function world(sc, T, K, duo) {
  const xs = T.p.map(p => p.x), zs = T.p.map(p => p.z), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  sc.add(ground(2400, 2400, 0xffffff, [cx, -0.06, cz], grain(K.grass[0], K.grass[1], [420, 420])));
  const rm = grain('#6d717c', ['#5c606b', '#7d828e', '#8b909b'], [2, 1], { n: 3400 }); sc.add(T.ribbon(-HW - 3.4, HW + 3.4, -0.02, mat(0xffffff, { map: grain(K.run[0], K.run[1], [2, 1]) }), 0.08), T.ribbon(-HW, HW, 0, mat(0xffffff, { map: rm }), 0.1));
  for (const s of [-1, 1]) sc.add(T.ribbon(s * (HW - 0.35), s * (HW - 0.12), 0.012, mat(0xffffff)));
  // 彎道路緣石
  const km = mat(0xffffff, { map: paint(8, 64, g => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, 8, 64); g.fillStyle = K.kerb; g.fillRect(0, 0, 8, 32); }, [1, 1]) }); let from = -1; for (let i = 0; i <= T.n; i++) { const on = i < T.n && Math.abs(T.k[i]) > 0.0055; if (on && from < 0) from = i; if (!on && from >= 0) { if (i - from > 6) for (const s of [-1, 1]) sc.add(T.ribbon(s * HW, s * (HW + 1.15), 0.02, km, 0.25, from - 4, i + 4)); from = -1; } }
  // 護欄：廣告圖案
  const ad = paint(1024, 64, (g, w, h) => { const c = [['#e8431f', '#fff', '動動運動會'], ['#ffffff', '#1c3f8f', '加油加油'], ['#1c6fe0', '#fff', K.name], ['#ffd21f', '#14162b', '全速前進']]; g.font = `900 40px "Chiron GoRound TC", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; c.forEach(([b, f, t], i) => { g.fillStyle = b; g.fillRect(i * w / 4, 0, w / 4, h); g.fillStyle = f; g.fillText(t, (i + 0.5) * w / 4, h * 0.54); }); }, [1, 1]);
  sc.add(T.wall(-HW - 5, 1.15, mat(0xffffff, { map: ad }), 1 / 32), T.wall(HW + 5, 1.15, mat(0xffffff, { map: ad }), -1 / 32));
  const set = new THREE.Group(), put = (o, s, x, y = 0, turn = 0) => { o.position.copy(T.at(s, x)).setY(y); o.rotation.y = T.yaw(s) + turn; set.add(o); return o; };
  // 起跑線、龍門架
  const chk = paint(64, 16, g => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#fff'; g.fillRect(i * 4, j * 4, 4, 4); } }); const line = ground(HW * 2, 1.8, 0xffffff, [0, 0, 0], chk); const lg = new THREE.Group(); lg.add(line); put(lg, 0, 0, 0.016);
  for (let i = 0; i < 6; i++) { const g = new THREE.Group(); g.add(ground(2.6, 0.18, 0xffffff), ground(0.18, 1.6, 0xffffff, [-1.3, 0, 0.8]), ground(0.18, 1.6, 0xffffff, [1.3, 0, 0.8])); put(g, -6 - i * 7 + 3, i % 2 ? 2.8 : -2.8, 0.014); }
  const gate = (s, t, bg) => { const g = new THREE.Group(); for (const x of [-1, 1]) g.add(box(0.5, 7.4, 0.5, 0xe8edf5, [x * (HW + 4), 3.7, 0], false)); g.add(box(HW * 2 + 8.5, 1.9, 0.7, 0x14162b, [0, 7.2, 0], false)); for (const f of [1, -1]) { const k = sign(t, HW * 2 + 7.6, 1.6, { bg, size: 0.72 }); k.position.set(0, 7.2, f * 0.37); if (f < 0) k.rotation.y = PI; g.add(k); } put(g, s, 0); }; gate(4, K.name + '大獎賽', '#e8431f'); gate(T.len * 0.36, '動動運動會', '#1c6fe0'); gate(T.len * 0.68, '加油 加油', '#1f9a55');
  // 看板、輪胎牆、樹、房子
  for (let i = 20; i < T.n - 20; i += 5) { const k = T.k[i], s = i / T.n * T.len; if (Math.abs(k) > 0.011) { const g = new THREE.Group(); for (let j = 0; j < 3; j++) for (let h = 0; h < 2; h++) { const o = mesh(new THREE.TorusGeometry(0.42, 0.2, 7, 14), mat(h ? 0xffffff : 0xe8301f), [0, 0.25 + h * 0.4, (j - 1) * 1.3], false); o.rotation.x = PI / 2; g.add(o); } put(g, s, -Math.sign(k) * (HW + 4)); } }
  for (let i = 12; i < T.n; i += 34) { const k = T.k[mod(i + 10, T.n)]; if (Math.abs(k) > 0.008) { const g = new THREE.Group(), side = -Math.sign(k), t = sign(k > 0 ? '› › ›' : '‹ ‹ ‹', 5, 1.5, { fg: '#fff', bg: '#e8301f', size: 0.95 }); t.position.y = 2; g.add(t, box(5.2, 1.7, 0.1, 0x14162b, [0, 2, -0.08], false)); put(g, i / T.n * T.len + 24, side * (HW + 6.5)); } }
  const col = K.trees; for (let i = 0; i < 190; i++) { const a = rand(0, T.len), s = pick([-1, 1]), d = rand(HW + 10, 62), p = T.at(a, s * d); if (T.far(p.x, p.z) < HW + 9) continue; const t = Math.random() < 0.4 ? tree(rand(2.2, 4), pick(col)) : bush(rand(2, 3.8), pick(col)); t.position.copy(p); t.rotation.y = rand(0, 6); set.add(t); }
  for (let i = 0; i < 16; i++) { const a = rand(0, T.len), p = T.at(a, pick([-1, 1]) * rand(44, 85)); if (T.far(p.x, p.z) < 34) continue; const h = rand(5, 16), b = box(rand(8, 14), h, rand(8, 14), pick(K.house), [p.x, h / 2, p.z], false); b.rotation.y = rand(0, 3); set.add(b); const rf = mesh(new THREE.ConeGeometry(9, 3.4, 4), mat(pick([0xd9563a, 0xc8462e, 0x8f3f34]), { flatShading: true }), [p.x, h + 1.7, p.z], false); rf.rotation.y = b.rotation.y + PI / 4; set.add(rf); }
  set.traverse(o => { o.castShadow = false; }); sc.add(fuse(set)); K.hills?.forEach((c, i) => { for (let j = 0; j < 12; j++) { const a = j / 12 * PI * 2 + i * 0.3, r = 90 + i * 40, h = mesh(new THREE.SphereGeometry(r, 20, 10, 0, 7, 0, 1.4), mat(c, { fog: false, flatShading: true }), [cx + Math.cos(a) * (560 + i * 110), -r * 0.62, cz + Math.sin(a) * (560 + i * 110)], false); sc.add(h); } });
  // 起點直線的看台
  const rows = [], stand = (s0, s1, x) => { const a = T.at(s0, x), b = T.at(s1, x), r = T.r[Math.floor(mod((s0 + s1) / 2, T.len) / T.len * T.n) % T.n], s = Math.sign(x); rows.push(x > 0 ? { from: [b.x, b.z], to: [a.x, a.z], y: 1.6, steps: 6, back: [r.x * s, r.z * s] } : { from: [a.x, a.z], to: [b.x, b.z], y: 1.6, steps: 6, back: [r.x * s, r.z * s] }); }; stand(-46, 40, HW + 8); stand(-30, 40, -HW - 8); stand(T.len * 0.36 - 24, T.len * 0.36 + 24, HW + 9);
  const cr = rows.map(r => crowd(sc, [r], { base: 0x8b95a8 })); return { cheer: v => cr.forEach(c => c.cheer(v)), update: (dt, t) => cr.forEach(c => c.update(dt, t)) };
}

const UP = V(0, 1, 0);
/** K：name、track、vmax、grip、laps、car(i, color)、pose(p, dt)、input(p) → { steer, brake, tuck }、camera */
export class Race {
  constructor(c, K) {
    this.c = c; this.K = K; const S = seats(c), sc = this.sc = S.find(s => s.local).stage.scene; for (const s of S) s.stage.scene = sc; this.me = S.filter(s => s.local); const T = this.T = new Track(K.track), st = this.me[0].stage;
    st.sky(...K.sky); st.light(K.light); this.place = world(sc, T, K, S.length > 1); this.laps = K.laps; this.assist = [0.78, 1.02, 9][c.level];
    const n = c.bots ?? (S.length === 1 ? 5 : c.online ? 0 : 3), H = S.length, even = c.bots === H, sim = !c.online || !c.online.me, cols = [0xf0a01f, 0x1f9a55, 0x9b3fd4, 0xf2f4fa, 0x20b8c8]; this.all = S.map((s, i) => ({ ...s, color: c.colors?.[i] ?? TEAM[i], slot: even ? i * 2 + 1 : c.bots !== undefined ? i : H === 1 ? 5 : n + i }));
    for (let i = 0; i < n; i++) this.all.push({ bot: 1, ai: sim, color: c.colors?.[H + i] ?? cols[i], slot: even ? i * 2 : c.bots !== undefined ? H + i : i, skill: [0.8, 0.9, 0.985][c.level] + (n - i) * 0.012 - 0.03, line: rand(-1.6, 1.6) });
    for (const p of this.all) { Object.assign(p, K.car(p), { s: -7 - p.slot * 7, x: p.slot % 2 ? 2.8 : -2.8, v: 0, steer: 0, yaw: 0, off: 0, top: 0, pass: 0, slip: 0, hit: 0, lap: 0, lapT: 0, bestLap: 0, time: 0, launch: 0, pos: V(0, 0, 0) }); sc.add(p.body); }
    this.me = this.all.filter(p => p.local);
    this.fx = new Particles(sc, 260, 0.16); this.t = 0; this.state = 'grid'; this.go = 4.6 + c.rng() * 1.2; this.lights = 0; this.snd = this.me.length ? engine(K.sound) : null;
    const lg = this.lamp = new THREE.Group(); this.bulbs = Array.from({ length: 5 }, (_, i) => { const b = mesh(new THREE.SphereGeometry(0.42, 18, 12), flat(0x3a1016), [(i - 2) * 1.25, 0, 0.35], false); lg.add(b); return b; }); lg.add(box(6.8, 1.35, 0.5, 0x14162b, [0, 0, 0], false)); lg.position.copy(T.at(3, 0)).setY(5.1); lg.rotation.y = T.yaw(3); sc.add(lg);
    for (const p of this.me) { p.m.touchStyle = 'both'; p.stage.setFov(K.fov || 58); p.hud.hint(p.m.mode === 'touch' ? '手指左右移動轉彎，移到最下面煞車' : K.hint); }
    const far = (p, d, f) => { if (!p || p.ai || p.local || !Array.isArray(d) || d.length < 5 || !d.every(Number.isFinite)) return; Object.assign(p, { ns: d[0] + d[2] * c.online.rtt(f) / 2, nx: d[1], v: d[2], steer: d[3] }); if (d[4] && !p.time) p.time = d[4]; };
    c.online?.on('st', (d, f) => far(S[f] && this.all[f], d, f)); c.online?.on('ai', (d, f) => { if (f === 0 && Array.isArray(d)) d.forEach((q, i) => far(this.all[H + i], q, f)); }); // 電腦車由房主計算
    this.hud(); this.all.forEach(p => this.draw(p, 0)); this.me.forEach(p => this.cam(p, 1));
  }
  get points() { return this.all[0].s; }
  times() { return this.all.map(p => p.time || Math.max(0, this.t - this.go) + (this.T.len * this.laps - p.s) / Math.max(20, p.v)); }
  rank(p) { return 1 + this.all.filter(o => o !== p && (o.time ? !p.time || o.time < p.time : !p.time && o.s > p.s)).length; }
  hud() { for (const p of this.me) { const r = this.rank(p), h = [r, Math.min(this.laps, p.lap + 1), Math.round(p.v * this.K.kmh)]; if (h.join() === p.hk) continue; p.hk = h.join(); p.hud.score([{ k: '名次', v: h[0], s: `/${this.all.length}` }, { k: '圈數', v: h[1], s: `/${this.laps}` }, { k: '時速', v: h[2], s: 'km/h' }]); p.hud.progress(clamp(p.s / (this.T.len * this.laps), 0, 1)); } }
  update(dt) {
    const { sfx } = this.c, t = this.t += dt, K = this.K;
    if (this.state === 'grid') {
      const k = clamp(Math.floor((t - 0.9) / 0.7), 0, 5); if (k > this.lights) { this.lights = k; sfx.beep(false); this.bulbs.forEach((b, i) => b.material.color.set(i < k ? 0xff2a1f : 0x3a1016)); }
      if (t >= this.go) { this.state = 'race'; this.bulbs.forEach(b => b.material.color.set(0x2aff6a)); sfx.beep(true); this.place.cheer(1.5); this.me.forEach(p => { p.hud.hint(''); p.hud.toast('起跑', '', 'good'); }); }
    }
    for (const p of this.me) for (const e of p.m.events) if (e.type === 'swing' && this.state === 'race' && t - this.go < 1 && !p.launch) { p.launch = 1; const r = Math.max(0.05, t - this.go - e.age - p.m.latency); if (r < 0.7) { p.v += 13 * (1 - r); p.hud.toast('完美起跑', `反應 ${r.toFixed(2)} 秒`, 'good'); } }
    if (this.state !== 'grid') { for (const p of this.all) this.drive(p, dt, t); this.bump(dt); }
    this.all.forEach(p => this.draw(p, dt)); this.me.forEach(p => this.cam(p, dt)); if (t > this.go + 4) this.lamp.visible = false; else if (this.state === 'race') this.lamp.position.y += dt * 3;
    const p0 = this.me[0], v = Math.max(...this.me.map(p => p.v)) / K.vmax; this.snd?.set(this.state === 'grid' ? 0.12 + this.lights * 0.03 : (v * 4.2) % 1 * 0.35 + v * 0.65, this.state === 'end' ? 0 : 1);
    this.hud(); this.fx.update(dt); this.place.update(dt, t); const on = this.c.online; if (on && t > (this.tx || 0)) { this.tx = t + 0.07; const pack = p => [p.s, p.x, p.v, p.steer, p.time].map(v => Math.round(v * 1000) / 1000), ai = this.all.filter(p => p.ai); on.send('st', pack(p0)); if (ai.length) on.send('ai', ai.map(pack)); }
    if (this.me.every(p => p.time) && !this.at) this.at = t + 2.8; if (this.at && t > this.at && this.state !== 'end') { this.state = 'end'; this.snd?.stop(); this.snd = null; this.finish(); }
  }
  // 彎道會把車往外推，速度越快推得越多，所以要往彎內轉、太快要減速
  drive(p, dt, t) {
    const K = this.K, T = this.T, k = T.curve(p.s + p.v * 0.12), ahead = Math.max(Math.abs(T.curve(p.s + p.v * 0.5)), Math.abs(T.curve(p.s + p.v * 0.9)), Math.abs(k)), A = K.grip, C = K.push, safe = lim => Math.sqrt(A * lim / (ahead * C + 1e-6)); let vmax = K.vmax, brake = false;
    if (!p.ai && !p.local) { if (p.ns !== undefined) { p.ns += p.v * dt; p.s += (p.ns - p.s) * (1 - Math.exp(-9 * dt)); p.x += (p.nx - p.x) * (1 - Math.exp(-9 * dt)); } this.count(p, t, true); return; }
    if (p.ai) { vmax = Math.min(K.vmax * p.skill, safe(0.86 * p.skill)); const lead = this.all.reduce((a, q) => (q.bot ? a : Math.max(a, q.s)), -1e9); if (lead > -1e8) vmax *= clamp(1 + (lead - p.s) * 0.0007, 0.9, 1.07); const want = clamp(Math.sign(k) * Math.min(1, Math.abs(k) * 90) * 3.8 + p.line, -5, 5), dx = clamp((want - p.x) * 0.9 + (p.dodge || 0), -5, 5); p.x += dx * dt; p.steer = damp(p.steer, clamp(k * 55 + dx * 0.06, -1, 1), 6, dt); if (p.time) vmax *= 0.5; }
    else {
      const i = p.time ? { steer: clamp(k * 60 - p.x * 0.1, -1, 1), brake: false, tuck: 0 } : K.input(p); p.steer = damp(p.steer, i.steer, 9, dt); brake = i.brake && this.c.level > 0; p.brake = brake; vmax *= 1 + (i.tuck || 0) * 0.05 + p.slip * 0.07; if (p.time) vmax *= 0.5; if (this.assist < 5) vmax = Math.min(vmax, Math.max(24, safe(this.assist)));
      p.x += (p.steer * A * Math.min(1, p.v / 22) - k * p.v * p.v * C) * dt; const out = Math.abs(p.x) - HW; if (out > 0) { vmax = Math.min(vmax, K.vmax * (out > 1.2 ? 0.45 : 0.72)); if (p.v > 14 && Math.random() < dt * 30) this.fx.burst(p.pos.clone().setY(0.15), 3, K.run[2], 2.5, { up: 2, life: 0.6 }); if (p.local && !p.offT) { p.offT = t; p.offs = (p.offs || 0) + 1; } if (p.v > 20) p.stage.shake = Math.max(p.stage.shake, 0.18); } else p.offT = 0;
      if (Math.abs(p.x) > HW + 3.9) { p.x = Math.sign(p.x) * (HW + 3.9); if (p.v > 26 && t - p.hit > 0.8) { p.hit = t; p.v *= 0.6; p.stage.shake = 1.1; this.c.sfx.crash(); p.hud.toast('撞到護欄', '', 'bad'); this.fx.burst(p.pos.clone().setY(0.6), 24, [0xffd21f, 0xff8a3c, 0xffffff], 6); } }
      if (p.local && !p.warned && this.c.level && safe(1) < p.v * 0.86) { p.warned = t; p.hud.toast('煞車', '', 'bad'); } if (t - p.warned > 2.4) p.warned = 0;
      // 尾流
      const f = this.all.find(o => o !== p && o.s - p.s > 4 && o.s - p.s < 30 && Math.abs(o.x - p.x) < 1.9), was = p.slip; p.slip = clamp(p.slip + (f && p.v > 35 ? dt * 0.9 : -dt * 0.7), 0, 1); if (was < 0.5 && p.slip >= 0.5) p.hud.toast('尾流加速', '', 'good');
    }
    p.v += (brake ? -K.brake : p.v < vmax ? K.acc * (1 - p.v / (vmax + 12)) * 1.6 : -Math.min(K.brake * 0.8, (p.v - vmax) * 3)) * dt; p.v = Math.max(brake ? 16 : 0, p.v); if (p.v > vmax * 1.02 && !brake) p.lift = true; else p.lift = false; p.s += p.v * dt * (p.local || p.ai ? 1 + clamp(p.x * k, -0.12, 0.12) : 1); p.top = Math.max(p.top, p.v); this.count(p, t);
  }
  count(p, t, net) {
    const lap = Math.floor(p.s / this.T.len); if (lap > p.lap && p.s > 0) { const T = t - this.go - p.lapT; p.lapT = t - this.go; p.bestLap = p.bestLap ? Math.min(p.bestLap, T) : T; p.lap = lap; if (net) return;
      if (lap >= this.laps && !p.time) { p.time = t - this.go; if (p.local) { const r = this.rank(p); p.hud.toast(r === 1 ? '冠軍' : `第 ${r} 名`, `${p.time.toFixed(2)} 秒`, r === 1 ? 'good' : ''); this.c.sfx.fanfare(); this.place.cheer(1.8); } }
      else if (p.local) { p.hud.toast(lap === this.laps - 1 ? '最後一圈' : `第 ${lap + 1} 圈`, `單圈 ${T.toFixed(2)} 秒`, 'good'); this.c.sfx.gate(); } }
    if (p.local && !p.time) { const r = this.rank(p); if (p.r0 && r < p.r0 && t - this.go > 3) { p.pass++; p.hud.toast('超車', `第 ${r} 名`, 'good'); } p.r0 = r; }
  }
  // 車與車碰撞：左右彈開，後車減速
  bump(dt) {
    const [L, W] = this.K.size; for (const a of this.all) a.dodge = 0;
    for (let i = 0; i < this.all.length; i++) for (let j = i + 1; j < this.all.length; j++) { const a = this.all[i], b = this.all[j], ds = a.s - b.s, dx = a.x - b.x, back = ds < 0 ? a : b, front = ds < 0 ? b : a; if (back.ai && Math.abs(ds) < 16 && Math.abs(dx) < W * 1.25 && back.v > front.v - 2) back.dodge = (dx * (back === a ? 1 : -1) >= 0 ? 1 : -1) * 4; if (Math.abs(ds) > L || Math.abs(dx) > W) continue; const s = dx >= 0 ? 1 : -1, k = (W - Math.abs(dx)) * 7 * dt + 0.02; if (a.ai || a.local) a.x += s * k; if (b.ai || b.local) b.x -= s * k; if (Math.abs(ds) > L * 0.55 && (back.ai || back.local)) back.v = Math.min(back.v, front.v * 0.97); if (this.t - Math.max(a.hit, b.hit) > 0.7 && (a.local || b.local)) { a.hit = b.hit = this.t; this.c.sfx.block(); this.fx.burst(a.pos.clone().lerp(b.pos, 0.5).setY(0.5), 10, [0xffd21f, 0xffffff], 4); for (const p of [a, b]) if (p.local) p.stage.shake = 0.5; } }
  }
  draw(p, dt) {
    const T = this.T; T.at(p.s, p.x, p.pos); p.yaw = damp(p.yaw, -p.steer * 0.17, 8, dt); p.body.position.copy(p.pos); p.body.rotation.y = T.yaw(p.s) + p.yaw; this.K.pose(p, dt, this.t);
  }
  cam(p, dt) {
    const T = this.T, K = this.K, cam = p.stage.camera, [h, back, look] = K.view, sp = p.v / K.vmax; p.cx = p.cx === undefined ? p.x : damp(p.cx, p.x, 7, dt); p.cv = damp(p.cv ?? 0, sp, 3, dt); T.at(p.s - back - p.cv * 1.3, p.cx * 0.92, cam.position); cam.position.y = h; const L = T.at(p.s + look, p.cx * 0.72); cam.lookAt(L.x, 0.9, L.z); cam.rotateZ(-p.steer * (K.roll || 0.03)); const f = (K.fov || 58) + p.cv * 12; if (Math.abs(f - p.stage.fov) > 0.4) p.stage.setFov(f); const s = p.stage.sun, S = this.me[0].stage.sun; if (p === this.me[0] || !s) { const c = this.me.length > 1 ? this.me[0].pos.clone().add(this.me[1].pos).multiplyScalar(0.5) : p.pos; if (S) { S.position.copy(c).add(S.offset); S.target.position.copy(c); } }
  }
  pause() { this.snd?.set(0, 0); }
  dispose() { this.snd?.stop(); this.snd = null; }
  finish() {
    const row = p => [['總時間', `${p.time.toFixed(2)} 秒`], ['最快單圈', `${p.bestLap.toFixed(2)} 秒`], ['最高時速', `${Math.round(p.top * this.K.kmh)} km/h`], ['超車', `${p.pass} 次`]], hu = this.all.filter(p => !p.bot), [a, b] = hu, p = this.me[0];
    if (this.c.online) this.c.finish({ rank: -p.time, score: 0, show: `${p.time.toFixed(2)} 秒`, stats: row(p) });
    else if (b) this.c.finish({ win: a.time < b.time ? 0 : 1, duo: hu.map(q => ({ score: 0, show: `${q.time.toFixed(2)} 秒`, stats: row(q) })) });
    else { const r = this.rank(a); this.c.finish({ win: r <= 3, title: r === 1 ? '拿下冠軍' : r <= 3 ? `站上頒獎台，第 ${r} 名` : `第 ${r} 名完賽`, score: Math.max(100, Math.round((7 - r) * 400 + (this.K.par - a.time) * 25 + a.pass * 60)), stats: row(a) }); }
  }
}
