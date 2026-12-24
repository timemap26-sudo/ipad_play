import { THREE, mat, shiny, flat, grain, glow, sign, box, mesh, rand, clamp, damp, Particles, Trail, Avatar, tree } from '../stage.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), SL = 0.23, HALF = 13, LEN = 1250;
const LEVEL = [{ v: 17, tuck: 21, off: 3.2, gap: 44, obs: 0.25 }, { v: 20, tuck: 26, off: 4.6, gap: 38, obs: 0.5 }, { v: 24, tuck: 31, off: 5.8, gap: 35, obs: 0.8 }];
const bank = x => { const o = Math.max(0, Math.abs(x) - HALF); return o * 0.28 + o * o * 0.012; };
const H = (x, z) => z * SL + Math.sin(z * 0.045) * 1.3 + Math.sin(z * 0.11 + x * 0.12) * 0.28 + Math.sin(x * 0.35 + z * 0.03) * 0.22 + bank(x);

// 滑雪者：角色、雪板、雪杖
function skier(i) {
  const av = new Avatar({ shirt: i ? 0x1c6fe0 : 0xff4a1c, pants: 0x1a2440, hair: i ? 0x5b3a1e : 0x2b1d16, long: !!i, gloves: 0x1a2440, shoes: 0x222222, trim: i ? 0xffffff : 0xffd21f, number: { text: `${i + 1}`, color: '#ffffff' } }), body = new THREE.Group(), hatC = i ? 0xffffff : 0xffc21a, ski = i ? 0xffd21f : 0x1c62d6; body.add(av.g);
  const hat = mesh(new THREE.SphereGeometry(0.178, 20, 14, 0, 7, 0, 1.42), mat(hatC), [0, 0.03, 0.01]), band = mesh(new THREE.TorusGeometry(0.158, 0.02, 8, 26), shiny(0x14162b, 0.4), [0, 0.03, 0]); band.rotation.x = Math.PI / 2;
  const gog = mesh(new THREE.SphereGeometry(0.162, 22, 10, Math.PI * 1.12, Math.PI * 0.76, 1.3, 0.42), shiny(0xff9a2e, 0.08, { metalness: 0.5 }), [0, 0.01, -0.006], false); av.head.add(hat, band, gog, mesh(new THREE.SphereGeometry(0.055, 12, 10), mat(0xffffff), [0, 0.21, 0.01]));
  const skis = [-1, 1].map(() => { const k = new THREE.Group(), m = shiny(ski, 0.2); k.add(mesh(new THREE.BoxGeometry(0.11, 0.03, 1.75), m, [0, 0, -0.12])); const tip = mesh(new THREE.BoxGeometry(0.11, 0.03, 0.28), m, [0, 0.07, -1.1]); tip.rotation.x = 0.55; k.add(tip); av.g.add(k); return k; });
  const poles = [0, 1].map(() => { const p = mesh(new THREE.CylinderGeometry(0.013, 0.013, 1.1, 6), mat(0x333333)); av.g.add(p); return p; });
  return { av, body, skis, poles };
}
function dress({ av, skis, poles }) {
  [27, 28].forEach((a, i) => { const j = av.J[a]; skis[i].position.set(j.x, Math.max(0.02, j.y - 0.05), j.z); skis[i].rotation.x = -(j.y - 0.05) * 0.3; });
  [15, 16].forEach((a, i) => { const j = av.J[a]; poles[i].position.set(j.x + (i ? 0.06 : -0.06), j.y - 0.36, j.z + 0.36); poles[i].rotation.x = -0.8; });
}

export default class Ski {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both';
    s.sky('#1668c8', '#e3f3fc', 70, 200, { sun: 0.29, sunY: 0.3 }); s.light({ sky: 0xdff0ff, ground: 0x8fb4e0, amb: 1.35, sun: 2.3, dir: [-9, 11, -3], area: 9 }); const R = (a, b) => a + c.rng() * (b - a); s.setFov(56);
    // 地形：跟著玩家走的格網
    this.nx = 46; this.nz = 74; this.cell = 2.1; const g = this.tg = new THREE.PlaneGeometry(1, 1, this.nx, this.nz);
    this.ter = new THREE.Mesh(g, mat(0xffffff, { map: grain('#f6faff', ['#ffffff', '#cfe2f7', '#dfeafa'], [22, 34], { n: 1800 }) })); this.ter.frustumCulled = false; this.ter.receiveShadow = true; sc.add(this.ter); this.snap = null;
    // 遠山
    for (const [x, h, w, col] of [[-190, 80, 100, 0xb9d4ee], [-120, 75, 80, 0x8fb4dc], [-40, 95, 95, 0x7aa6d6], [60, 80, 85, 0x8fb4dc], [140, 105, 100, 0x7fabd9], [215, 82, 90, 0xb9d4ee]]) {
      const geo = new THREE.ConeGeometry(w, h, 22, 12), a = geo.attributes.position, cols = [], C = new THREE.Color(), n = (u, v) => Math.sin(u * 3 + x) * 0.5 + Math.sin(u * 7 + v * 0.13) * 0.3 + Math.sin(u * 13 + v * 0.3) * 0.2;
      for (let i = 0; i < a.count; i++) { const X = a.getX(i), y = a.getY(i), Z = a.getZ(i), u = Math.atan2(Z, X), k = 1 + n(u, y) * 0.24 * Math.min(1, (h / 2 - y) / h * 3); a.setXYZ(i, X * k, y + n(u * 2, y) * h * 0.035, Z * k); cols.push(...C.set(y > h * (0.02 + n(u * 2, 0) * 0.14) ? 0xffffff : col).toArray()); }
      geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); geo.computeVertexNormals(); const p = mesh(geo, mat(0xffffff, { vertexColors: true, flatShading: true, fog: false }), null, false); p.userData = { x, h }; p.rotation.y = x; sc.add(p); (this.mts ??= []).push(p);
    }
    // 纜車：跟著玩家循環
    this.lift = Array.from({ length: 5 }, (_, i) => { const G = new THREE.Group(); G.add(box(0.35, 9, 0.35, 0x5b6b80, [0, 4.5, 0]), box(3, 0.25, 0.3, 0x5b6b80, [0, 9, 0]), box(1.7, 1.35, 1.9, [0xff5a36, 0xffd21f, 0x1c6fe0][i % 3], [-1.3, 7, -9]), box(1.74, 0.6, 1.94, 0xdff1fb, [-1.3, 7.2, -9], false), box(0.07, 1.6, 0.07, 0x5b6b80, [-1.3, 8.4, -9], false)); const k = mesh(new THREE.CylinderGeometry(0.03, 0.03, 40, 5), mat(0x33415a), [-1.3, 9.1, -20], false); k.rotation.x = Math.PI / 2; G.add(k); G.userData.z = -20 - i * 40; sc.add(G); return G; });
    // 飄雪
    this.snow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: 260 }, () => [rand(-14, 14), rand(-3, 9), rand(-26, 4)]).flat(), 3)), new THREE.PointsMaterial({ color: 0xffffff, size: 0.09, transparent: true, opacity: 0.85, fog: false })); this.snow.frustumCulled = false; sc.add(this.snow);
    // 樹
    this.N = 110; this.tr = Array.from({ length: this.N }, (_, i) => this.placeTree({}, 10 - i * 1.9)); const proto = tree(1, 0x1f6a4c, true); proto.updateMatrixWorld(true);
    this.inst = proto.children.map(ch => { const im = new THREE.InstancedMesh(ch.geometry, ch.material, this.N); im.frustumCulled = false; im.userData.m = ch.matrixWorld.clone(); sc.add(im); return im; }); this.treesDirty = true;
    // 旗門、跳台、障礙
    this.gates = []; this.ramps = []; this.rocks = []; let side = 1, z = -55, i = 0;
    while (z > -LEN + 30) {
      const px = this.gates.at(-1)?.x ?? 0, x = side * R(this.lv.off * 0.45, this.lv.off); side *= c.rng() < 0.8 ? -1 : 1; const col = i % 2 ? 0x1c62d6 : 0xe2342b, G = new THREE.Group();
      for (const s2 of [-1, 1]) { G.add(mesh(new THREE.CylinderGeometry(0.045, 0.045, 2.1, 8), mat(col), [s2 * 2.3, 1.05, 0])); const f = mesh(new THREE.BoxGeometry(0.85, 0.62, 0.03), mat(col), [s2 * 1.86, 1.68, 0]); G.add(f); }
      G.position.set(x, H(x, z), z); sc.add(G); this.gates.push({ x, z, G, done: false });
      if (i % 4 === 2) { const rx = (px + x) / 2, rz = z + this.lv.gap * 0.5, R = new THREE.Group(), sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(5, 0); sh.lineTo(5, 1.25); sh.quadraticCurveTo(2.6, 0.25, 0, 0); const e = mesh(new THREE.ExtrudeGeometry(sh, { depth: 3.8, bevelEnabled: false }), mat(0xffc21a)); e.rotation.y = Math.PI / 2; e.position.set(-1.9, 0, 2.5); R.add(e); R.position.set(rx, H(rx, rz) + 0.02, rz); R.rotation.x = Math.atan(SL); sc.add(R); this.ramps.push({ x: rx, z: rz, G: R }); }
      else if (c.rng() < this.lv.obs) { const rx = clamp((px + x) / 2 + (c.rng() < 0.5 ? -1 : 1) * R(2.4, 4.5), -9, 9), rz = z + this.lv.gap * 0.5, r = mesh(new THREE.DodecahedronGeometry(0.85, 0), mat(0x5d6b7c, { flatShading: true }), [rx, H(rx, rz) + 0.3, rz]); const cap = mesh(new THREE.SphereGeometry(0.66, 10, 6, 0, 7, 0, 1.3), mat(0xffffff), [0, 0.33, 0], false); r.add(cap); sc.add(r); this.rocks.push({ x: rx, z: rz, G: r }); }
      z -= this.lv.gap; i++;
    }
    // 終點
    const F = new THREE.Group(); F.position.set(0, H(0, -LEN), -LEN); for (const s2 of [-1, 1]) F.add(box(0.5, 6, 0.5, 0xe2342b, [s2 * 9, 3, 0])); F.add(box(18.5, 1.5, 0.4, 0xe2342b, [0, 5.6, 0])); const fs = sign('終點', 8, 1.4); fs.position.set(0, 5.6, 0.25); F.add(fs);
    for (let k = 0; k < 36; k++) F.add(box(0.5, 0.35, 0.05, k % 2 ? 0xffffff : 0x111111, [(Math.floor(k / 2) - 8.5) * 1, 4.6 + (k % 2 ^ Math.floor(k / 2) % 2 ? 0 : 0.35), 0], false)); sc.add(F);
    // 玩家
    const me = skier(c.i === 1 ? 1 : 0); Object.assign(this, { me: me.av, body: me.body, skis: me.skis, poles: me.poles }); sc.add(this.body);
    if (c.rival) { this.foe = skier(c.i === 1 ? 0 : 1); this.foe.tag = glow(c.i ? 0xff5a36 : 0x2f8bff, 0.9, [0, 2.5, 0], 0.9); this.foe.body.add(this.foe.tag); sc.add(this.foe.body); }
    this.p = V(0, H(0, 0), 0); this.dir = 0; this.sp = 6; this.vy = 0; this.air = false; this.spin = 0; this.crash = 0; this.t = 0; this.fx = new Particles(sc, 260, 0.055); this.trk = [new Trail(sc, 0xbcd6ec, 0.07, 46, 0.9), new Trail(sc, 0xbcd6ec, 0.07, 46, 0.9)]; this.trk.forEach(k => { k.m.material.fog = true; });
    this.stats = { gates: 0, combo: 0, best: 0, trick: 0, top: 0, pts: 0 }; this.cam = V(0, 3, 7); this.trickT = 0; this.hudT = 0; this.state = 'run';
    c.hud.hint('身體左右傾斜轉彎，蹲低加速'); this.terrain(); this.hud();
  }
  placeTree(o, z) { const s = Math.random() < 0.5 ? -1 : 1; o.x = s * (HALF + 5 + Math.random() ** 1.6 * 30); o.z = z - rand(0, 2); o.s = rand(1.1, 2.3); o.r = rand(0, 6); return o; }
  terrain() {
    const c = this.cell, z0 = Math.round(this.p.z / c) * c; if (z0 === this.snap) return; this.snap = z0; const a = this.tg.attributes.position; let k = 0;
    for (let j = 0; j <= this.nz; j++) for (let i = 0; i <= this.nx; i++) { const x = (i - this.nx / 2) * c, z = z0 + 14 - (this.nz - j) * c; a.setXYZ(k++, x, H(x, z), z); }
    // PlaneGeometry 由上到下排列，翻面朝上
    a.needsUpdate = true; this.tg.computeVertexNormals(); this.ter.material.map.offset.y = -(z0 / (this.nz * c)) * 34 % 1;
    for (const t of this.tr) if (t.z > this.p.z + 14) { this.placeTree(t, this.p.z - 190); this.treesDirty = true; }
    if (this.treesDirty) { this.treesDirty = false; const m = new THREE.Matrix4(), n = new THREE.Matrix4(), q = new THREE.Quaternion(); this.tr.forEach((t, i) => { m.compose(V(t.x, H(t.x, t.z) - 0.2, t.z), q.setFromAxisAngle(V(0, 1, 0), t.r), V(t.s, t.s, t.s)); for (const im of this.inst) im.setMatrixAt(i, n.multiplyMatrices(m, im.userData.m)); }); for (const im of this.inst) im.instanceMatrix.needsUpdate = true; }
  }
  get points() { return -this.p.z; }
  hud() { const s = this.stats; this.c.hud.score([{ k: '時速', v: Math.round(this.sp * 3.6), s: 'km/h' }, { k: '旗門', v: `${s.gates}/${this.gates.length}` }, { k: '時間', v: this.t.toFixed(1), s: '秒' }]); this.c.hud.progress(clamp(-this.p.z / LEN, 0, 1)); }
  update(dt) {
    const { motion: m, stage, sfx, hud } = this.c, p = this.p, s = this.stats, t = this.t += this.state === 'run' ? dt : 0; this.tt = (this.tt || 0) + dt;
    if (this.tt > 7 && this.tt - dt <= 7) hud.hint('');
    const steer = m.mode === 'touch' ? clamp(m.lean * 1.8, -1, 1) : clamp(m.lean * 2.5 + m.bodyX * 0.45, -1, 1), st = Math.abs(steer) < 0.09 ? 0 : steer;
    if (this.crash > 0) { this.crash -= dt; this.sp = damp(this.sp, 3, 5, dt); }
    const tuck = m.crouch > 0.35, top = this.state === 'done' ? 0 : (tuck ? this.lv.tuck : this.lv.v) * (1 - Math.abs(this.dir) * 0.18);
    if (this.crash <= 0) this.sp = damp(this.sp, top, this.state === 'done' ? 1.4 : 0.55, dt);
    this.dir = damp(this.dir, this.crash > 0 ? 0 : st * 0.72, this.air ? 1.2 : 4.2, dt); s.top = Math.max(s.top, this.sp * 3.6);
    const oz = p.z; p.x += Math.sin(this.dir) * this.sp * dt; p.z -= Math.cos(this.dir) * this.sp * dt;
    if (Math.abs(p.x) > HALF + 1.5) { p.x = clamp(p.x, -HALF - 1.5, HALF + 1.5); this.sp = damp(this.sp, 8, 2, dt); }
    const gy = H(p.x, p.z), g0 = H(p.x, oz);
    // 跳台
    for (const r of this.ramps) if (!r.used && p.z <= r.z - 1.5 && oz > r.z - 1.5) { r.used = true; if (Math.abs(p.x - r.x) < 2.1 && !this.air) { this.air = true; this.vy = 6.2 + this.sp * 0.12 - this.sp * SL; p.y = gy + 1.1; this.trickT = 0; this.airT = 0; sfx.whoosh(); hud.toast('起飛', '高舉雙手做特技', ''); } }
    if (this.air) {
      this.vy -= 12 * dt; p.y += this.vy * dt; this.airT += dt; if (m.armsUp || (m.R.y > 0.4 && m.L.y > 0.4)) this.trickT += dt;
      if (this.trickT > 0.15) this.spin += dt * 9;
      if (p.y <= gy) { this.air = false; p.y = gy; this.fx.burst(p, 30, [0xffffff], 5, { up: 2 }); sfx.crash(); stage.shake = 0.6; if (this.trickT > 0.15) { s.trick++; const pt = 200 + Math.round(this.trickT * 200); s.pts += pt; hud.toast('漂亮特技', `+${pt}`, 'good'); } this.spin = 0; }
    } else p.y = gy;
    // 旗門與障礙
    for (const g of this.gates) {
      g.G.visible = g.z < p.z + 8 && g.z > p.z - 170;
      if (!g.done && p.z <= g.z) { g.done = true; if (Math.abs(p.x - g.x) < 2.35) { s.gates++; s.combo++; s.best = Math.max(s.best, s.combo); const pt = 100 + Math.min(s.combo - 1, 10) * 20; s.pts += pt; sfx.gate(); hud.toast(s.combo > 2 ? `連續 ${s.combo} 門` : '過門', `+${pt}`, 'good'); } else { s.combo = 0; sfx.bad(); hud.toast('錯過旗門', '', 'bad'); } }
    }
    for (const r of this.rocks) if (!r.hit && !this.air && this.crash <= 0 && Math.abs(p.z - r.z) < 0.9 && Math.abs(p.x - r.x) < 1.15) { r.hit = true; this.crash = 1.1; s.combo = 0; sfx.crash(); stage.shake = 1.2; this.fx.burst(p, 40, [0xffffff, 0xdcecf8], 6); hud.toast('撞到石頭', '', 'bad'); }
    for (const a of [this.ramps, this.rocks]) for (const r of a) r.G.visible = r.z < p.z + 8 && r.z > p.z - 170;
    if (this.state === 'run' && p.z < -LEN) { this.state = 'done'; this.doneAt = this.tt; const bonus = Math.max(0, Math.round((95 - t) * 25)); s.pts += bonus; hud.toast('抵達終點', `${t.toFixed(1)} 秒`, 'good'); sfx.fanfare(); }
    if (this.state === 'done' && this.tt - this.doneAt > 2.3) { this.state = 'end'; const miss = this.gates.length - s.gates, total = t + miss * 2; this.c.finish({ rank: -total, show: `${total.toFixed(1)} 秒`, win: s.gates >= this.gates.length * 0.6, title: s.gates === this.gates.length ? '全部過門' : '完成賽道', score: s.pts, stats: [...(this.c.rival ? [['漏門加時', `${miss * 2} 秒`]] : []), ['時間', `${t.toFixed(1)} 秒`], ['旗門', `${s.gates}/${this.gates.length}`], ['特技', `${s.trick} 次`], ['最高時速', `${Math.round(s.top)} km/h`]] }); return; }
    // 角色
    const slope = Math.atan((H(p.x, p.z - 1) - H(p.x, p.z + 1)) / 2); this.body.position.copy(p); this.body.rotation.set(this.air ? 0.15 : slope, 0, 0);
    this.me.pose(m.pose); const G = this.me.g; G.rotation.set(0, -this.dir * 1.15 + this.spin, this.crash > 0 ? Math.sin(this.crash * 9) * 0.7 : -this.dir * 0.42, 'YXZ');
    dress({ av: this.me, skis: this.skis, poles: this.poles });
    const o = this.foe && this.c.rival(); // 對手也在同一條賽道上
    if (o) { const f = this.foe, q = o.p; f.body.visible = Math.abs(q.z - p.z) < 190; f.body.position.copy(q); f.body.rotation.copy(o.body.rotation); f.av.pose(o.c.motion.pose); f.av.g.rotation.copy(o.me.g.rotation); dress(f); }
    if (!this.air && this.sp > 6) { G.updateMatrixWorld(); if (Math.random() < Math.abs(this.dir) * 60 * dt + 6 * dt) this.fx.burst(V(p.x - Math.sign(this.dir) * 0.3, p.y + 0.1, p.z + 0.4), 3, [0xffffff, 0xe4f1fb], 2.5, { up: 2.2, life: 0.6 }); this.trk.forEach((k, i) => { const w = this.me.world(27 + i); w.y = H(w.x, w.z + 0.5) + 0.05; w.z += 0.5; k.push(w); }); }
    else if (this.air) this.trk.forEach(k => k.clear());
    // 鏡頭
    const cam = stage.camera, back = 6.2 - (tuck ? 0.7 : 0); this.cam.x = damp(this.cam.x, p.x - Math.sin(this.dir) * 2.2, 5, dt); this.cam.y = damp(this.cam.y - g0, 3.1 + (p.y - gy) * 0.5, 6, dt) + gy; this.cam.z = p.z + back;
    this.cam.y = Math.max(this.cam.y, H(this.cam.x, this.cam.z) + 1); cam.position.copy(this.cam); cam.lookAt(p.x + Math.sin(this.dir) * 5, p.y + 0.3, p.z - 9); cam.rotateZ(-this.dir * 0.1);
    this.c.stage.sun.position.copy(p).add(stage.sun.offset); stage.sun.target.position.copy(p);
    for (const k of this.mts) k.position.set(k.userData.x + p.x * 0.6, p.y - 34 + k.userData.h * 0.3, p.z - 260);
    for (const L of this.lift) { if (L.userData.z > p.z + 20) L.userData.z -= 200; L.position.set(17, H(17, L.userData.z) - 0.5, L.userData.z); L.rotation.x = Math.atan(SL); }
    { const a = this.snow.geometry.attributes.position; for (let i = 0; i < a.count; i++) { a.setY(i, a.getY(i) - dt * 1.6); a.setZ(i, a.getZ(i) + dt * this.sp * 0.45); if (a.getY(i) < -3) a.setY(i, 9); if (a.getZ(i) > 4) a.setZ(i, -26); } a.needsUpdate = true; this.snow.position.copy(cam.position); }
    this.terrain(); this.fx.update(dt); this.trk.forEach(k => k.update(cam));
    if ((this.hudT += dt) > 0.1) { this.hudT = 0; this.hud(); }
  }
}
