import { THREE, mat, shiny, flat, paint, sign, glow, box, ground, mesh, rand, clamp, damp, pick, crowd, Particles, Impact, Avatar, bush, tree } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';
import { meadow, fuse } from '../props.js';

// A = 角色放大倍數；ARM = 玩家的手（以身體長度為單位）換算成角色手臂的比例
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, A = 1.3, ARM = 0.5, HALF = 2.7, BODY = 0.4, TIME = 60;
const LEVEL = [{ top: 20, r: 0.36, loose: 0, hang: 9 }, { top: 30, r: 0.31, loose: 0.16, hang: 2.2 }, { top: 40, r: 0.27, loose: 0.3, hang: 1.6 }];
const HAND = { L: 0x19c8ff, R: 0xffcf1a, B: 0xffd21f }, GOLD = 0xffb400, WORD = { L: '左', R: '右', B: '跳' };

/** 岩點：把球揉成不規則的一塊；seed 相同形狀就相同 */
export function rock(r, seed, flatten = 0.62) {
  const g = new THREE.IcosahedronGeometry(r, 3), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + Math.sin(x * 2.6 + seed) * 0.16 + Math.sin(y * 3.4 + seed * 2.1) * 0.13 + Math.sin(z * 4 + x * 2 + seed) * 0.08; p.setXYZ(i, x * k * r * 1.18, y * k * r * (y > 0.35 ? 0.72 : 0.95), z * k * r * flatten); } g.computeVertexNormals(); return g;
}

/** 岩壁和周圍的布景 */
function wall(st, sc, top) {
  st.sky('#2b8be0', '#e4f4fb', 60, 230, { clouds: 30, sun: 0.86, sunY: 0.4 }); st.light({ sky: 0xffffff, ground: 0xb8a88c, amb: 1.35, sun: 2.7, dir: [-4, 7, 9], area: 5 }); meadow(sc, { clear: 11, near: -8, far: -90, trees: 36 });
  const H = top + 2.6, kit = new THREE.Group(), panel = paint(512, 512, (g, w) => { g.fillStyle = '#ece6da'; g.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { g.fillStyle = pick(['#d8d0c0', '#fbf8f0', '#cfc6b4']); g.globalAlpha = rand(0.15, 0.5); g.fillRect(rand(0, w), rand(0, w), rand(1, 3), rand(1, 3)); } g.globalAlpha = 1; g.strokeStyle = '#c3b9a6'; g.lineWidth = 5; g.strokeRect(0, 0, w, w); g.fillStyle = '#8d8575'; for (let y = 0; y < 6; y++) for (let x = 0; x < 6; x++) { g.beginPath(); g.arc((x + 0.5 + (y % 2) * 0.25) * w / 6.3, (y + 0.5) * w / 6, 4.5, 0, 7); g.fill(); } }, [HALF * 2 / 1.8, H / 1.8]);
  const face = mesh(new THREE.BoxGeometry(HALF * 2, H, 0.5), mat(0xffffff, { map: panel }), [0, H / 2, -0.25], false); face.receiveShadow = true; sc.add(face);
  // 大色塊，讓往上爬看得出進度
  const tri = (pts, c) => { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(c)); m.position.z = 0.006; m.receiveShadow = true; kit.add(m); };
  for (let y = 0.4, i = 0; y < H - 4; y += 4.2, i++) { const s = i % 2 ? 1 : -1, c = [0xe8553a, 0x2a86d8, 0x27a36b, 0xf0a52a][i % 4]; tri([[s * HALF, y], [s * HALF, y + 3.6], [s * 0.5, y + 2.2]], c); }
  // 立體的大岩塊，放在路線兩側
  for (let y = 1.8, i = 0; y < H - 1; y += 1.9, i++) { const s = i % 2 ? 1 : -1, o = mesh(new THREE.ConeGeometry(rand(0.42, 0.68), rand(0.3, 0.45), pick([3, 4, 5])), mat([0x5b4fc0, 0x1f9a8c, 0xd8486a, 0x33415a][i % 4], { flatShading: true }), [s * rand(1.95, 2.25), y + rand(-0.3, 0.3), 0.14]); o.rotation.set(PI / 2, rand(0, 6), 0, 'XYZ'); kit.add(o); }
  // 高度標示
  for (let h = 5; h < top; h += 5) { const k = sign(`${h} 公尺`, 1.25, 0.42, { bg: '#14162b' }); k.position.set(-HALF + 0.72, h + 1.35, 0.13); sc.add(k); kit.add(box(HALF * 2, 0.045, 0.01, 0x14162b, [0, h + 1.05, 0.008], false)); }
  // 兩側鷹架和頂端平台
  for (const s of [-1, 1]) { for (const z of [-0.5, -2.2]) kit.add(box(0.12, H, 0.12, 0x7d8aa0, [s * (HALF + 0.12), H / 2, z], false)); for (let y = 1; y < H; y += 2) { const b = box(0.07, 0.07, 1.8, 0x7d8aa0, [s * (HALF + 0.12), y, -1.35], false), d = box(0.05, 0.05, 2.5, 0x9aa6b8, [s * (HALF + 0.12), y + 1, -1.35], false); d.rotation.x = 0.82; kit.add(b, d); } }
  kit.add(box(HALF * 2 + 0.7, 0.24, 3, 0x33415a, [0, H + 0.1, -1.2]), box(HALF * 2 + 0.7, 1.25, 0.16, 0xe8431f, [0, H + 0.85, 0.1])); const t = sign('登頂', 3, 1.05); t.position.set(0, H + 0.86, 0.2); sc.add(t);
  // 軟墊、看台
  kit.add(box(HALF * 2 + 1.6, 0.34, 3.4, 0x1c6fe0, [0, 0.15, 1.6]), box(HALF * 2 + 1.62, 0.1, 3.42, 0xffffff, [0, 0.17, 1.6], false)); sc.add(ground(26, 13, 0xd9d2c2, [0, -0.02, 1])); sc.add(fuse(kit));
  // 裝飾用的小岩點
  const n = Math.floor(top * 6), im = new THREE.InstancedMesh(rock(0.075, 2), mat(0xffffff), n), M = new THREE.Matrix4(), c = new THREE.Color(), q = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const s = rand(0.5, 1.15); im.setMatrixAt(i, M.compose(V(rand(-HALF + 0.2, HALF - 0.2), rand(0.7, H - 0.5), 0.02), q.setFromAxisAngle(V(0, 0, 1), rand(0, 6)), V(s, s, s))); im.setColorAt(i, c.set(pick([0xb9ae9a, 0xa39a8a, 0xcfc4ae, 0x8f97a8]))); } sc.add(im);
  return crowd(sc, [-1, 1].map(s => ({ from: s < 0 ? [-17, -3.5] : [HALF + 1.6, -3.5], to: s < 0 ? [-HALF - 1.6, -3.5] : [17, -3.5], y: 0.5, steps: 5, back: [0, -1] })), { base: 0x4a6fa8 });
}

export default class Climb {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; s.setFov(50); this.crowd = wall(s, sc, this.lv.top); this.route(sc);
    const me = this.me = new Avatar({ shirt: c.i === 1 ? 0x1c6fe0 : 0xe8431f, pants: 0x2a3350, hair: c.i === 1 ? 0x5b3a1e : 0x2b1d16, long: c.i === 1, shoes: 0xff7a1a, trim: 0xffffff }); me.grounded = false; me.g.scale.setScalar(A); me.hand[0].material = shiny(HAND.L, 0.4); me.hand[1].material = shiny(HAND.R, 0.4); sc.add(me.g); this.pp = newPose();
    // 安全吊帶、粉袋、確保繩
    const belt = mesh(new THREE.TorusGeometry(0.165, 0.022, 8, 26), shiny(0x14162b, 0.5), [0, 0.93, 0], false); belt.rotation.x = PI / 2; belt.scale.y = 0.82; const bag = mesh(new THREE.CylinderGeometry(0.055, 0.045, 0.13, 14), shiny(0x27a36b, 0.6), [0.02, 0.86, 0.17]), chalk = mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.01, 14), flat(0xffffff), [0.02, 0.927, 0.17], false); me.g.add(belt, bag, chalk);
    this.rope = mesh(new THREE.CylinderGeometry(0.013, 0.013, 1, 6), shiny(0xff5a8a, 0.6)); sc.add(this.rope);
    // 目標：發亮的圈和「左」「右」
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.27, 0.325, 44), flat(0xffffff, { transparent: true, depthTest: false })); this.ring.renderOrder = 5; this.halo = glow(0xffffff, 1.3, null, 0.6); sc.add(this.ring, this.halo);
    this.tag = {}; for (const k in WORD) { const g = new THREE.Group(), d = new THREE.Mesh(new THREE.CircleGeometry(0.17, 30), flat(0x14162b, { transparent: true, depthTest: false })), t = sign(WORD[k], 0.27, 0.27, { fg: k === 'L' ? '#19c8ff' : '#ffcf1a', size: 0.86 }); t.material.depthTest = false; d.renderOrder = 6; t.renderOrder = 7; g.add(d, t); g.visible = false; sc.add(g); this.tag[k] = g; }
    if (c.rival) { this.flag = new THREE.Group(); const f = box(0.55, 0.3, 0.02, c.i ? 0xe8431f : 0x1c6fe0, [0.28, 0, 0], false), t = sign('對手', 0.5, 0.26); t.position.set(0.28, 0, 0.015); this.flag.add(f, t); this.flag.position.set(HALF - 0.6, 1, 0.1); sc.add(this.flag); }
    this.fx = new Particles(sc, 220, 0.045); this.imp = new Impact(sc); this.t = 0; this.left = TIME; this.k = -1; this.pts = 0; this.state = 'ready'; this.beeps = 0; this.x = 0; this.y = this.y0 = 0.34 + 0.9 * A + 0.47 * A; this.vy = 0; this.low = -9; this.since = 0; this.stats = { grab: 0, fast: 0, run: 0, dyno: 0, fall: 0, high: 0 };
    this.free = { L: V(-0.35, this.y - 0.6, 0.3), R: V(0.35, this.y - 0.6, 0.3) }; this.hands = { L: this.free.L.clone(), R: this.free.R.clone() }; this.feet = [0, 1].map(i => ({ p: V(i ? 0.18 : -0.18, 0.4, 0.42), from: V(0, 0, 0), to: V(i ? 0.18 : -0.18, 0.4, 0.42), u: 1 })); this.cy = this.y; this.cx = 0;
    c.hud.hint(m.mode === 'touch' ? '手指移到亮起的岩點' : '手伸到亮起的岩點，抓住後往下拉'); this.aim(); this.hud(); this.draw(0.016); this.camera(1);
  }
  /** 照難度排出路線：左右手輪流，每隔幾個放一個金色跳抓點，最後是鈴 */
  route(sc) {
    const { rng } = this.c, R = (a, b) => a + rng() * (b - a), { top, loose } = this.lv, colors = [0xff5a36, 0x2fb56a, 0x8a4fe0, 0xff6fa8]; this.holds = []; let y = 2.42, x = 0, side = 'R', n = 0;
    for (;;) {
      const last = y >= top + 0.9, jump = !last && n > 4 && n % 9 === 7, bad = !last && !jump && n > 3 && this.holds.at(-1)?.hand !== 'B' && !this.holds.at(-1)?.bad && rng() < loose, s = side === 'R' ? 1 : -1; if (jump) y += 0.85;
      x = clamp(x + R(-0.32, 0.32), -1.05, 1.05); const h = { x: jump || last ? x : clamp(x + s * R(0.2, 0.42), -1.6, 1.6), y, hand: jump ? 'B' : side, bad, last, color: last ? 0xe2202e : jump ? GOLD : bad ? 0x9a7a58 : colors[Math.floor(n / 6) % 4] };
      if (last) { h.g = new THREE.Group(); const b = mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.12, 30), shiny(0xe2202e, 0.25), [0, 0, 0.1]), o = mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.1, 30), shiny(0x14162b, 0.4), [0, 0, 0.04]); b.rotation.x = o.rotation.x = PI / 2; h.g.add(b, o); h.btn = b; }
      else h.g = mesh(rock(jump ? 0.27 : 0.15, n * 1.7 + 1), bad ? mat(h.color, { flatShading: true }) : shiny(h.color, 0.62));
      if (bad) for (let i = 0; i < 3; i++) { const l = box(0.012, 0.16, 0.012, 0x2a1c10, [(i - 1) * 0.055, 0, 0.09], false); l.rotation.z = (i - 1) * 0.6 + 0.3; h.g.add(l); }
      h.g.position.set(h.x, h.y, 0.05); sc.add(h.g); this.holds.push(h); if (last) break; if (!jump) side = side === 'R' ? 'L' : 'R'; y += R(0.54, 0.7); if (jump) y += 0.05; n++;
    }
    this.goal = this.holds.at(-1).y - 2.42;
  }
  get points() { return this.pts; }
  get height() { return clamp((this.stats.high - this.y0) / (this.goal + 2.42 - this.y0) * this.lv.top, 0, this.lv.top); }
  /** 目前靠哪隻手撐著：下一個要用右手抓，就是左手撐 */
  get grip() { return this.k < 0 ? '' : this.next?.hand === 'R' ? 'L' : this.next?.hand === 'L' ? 'R' : this.holds[this.k].hand === 'B' ? 'R' : this.holds[this.k].hand; }
  get next() { return this.holds[this.k + 1]; }
  hud() { const k = [this.height.toFixed(1), this.pts, Math.ceil(this.left)]; if (k.join() === this.hk) return; this.hk = k.join(); this.c.hud.score([{ k: '高度', v: k[0], s: '公尺' }, { k: '分數', v: k[1] }, { k: '時間', v: k[2], s: '秒' }]); this.c.hud.progress(this.height / this.lv.top); }
  aim() { const h = this.next; for (const k in this.tag) this.tag[k].visible = !!h && h.hand === k; if (!h) { this.ring.visible = this.halo.visible = false; return; } this.ring.visible = this.halo.visible = true; const c = HAND[h.hand], s = h.hand === 'B' ? 1.45 : 1; this.ring.material.color.set(c); this.halo.material.color.set(c); this.ring.position.set(h.x, h.y, 0.24); this.halo.position.set(h.x, h.y, 0.2); this.ts = s; this.tag[h.hand].position.set(h.x, h.y + 0.5 * s, 0.3); }
  /** 玩家的手對應到岩壁上的位置；觸控時就是手指碰到的地方 */
  reach(side) {
    const m = this.c.motion, h = m[side], s = side === 'R' ? 1 : -1; if (m.mode !== 'touch') { if (h.vis < 0.2) return null; return V(this.x + clamp(h.x * ARM, -0.55, 0.55) * A, this.y + clamp(h.y * ARM, -0.5, 0.54) * A, 0.24); }
    if (side !== this.next?.hand) return V(this.x + s * 0.3 * A, this.y - 0.3 * A, 0.3); const cam = this.c.stage.camera; cam.updateMatrixWorld(); const d = V(m.ptr.x * 2 - 1, 1 - m.ptr.y * 2, 0.5).unproject(cam).sub(cam.position); return d.multiplyScalar((0.2 - cam.position.z) / d.z).add(cam.position);
  }
  grab(h) {
    const { sfx, hud, stage } = this.c, s = this.stats, was = this.since, quick = was < 1.15 && this.k >= 0; this.k++; this.since = 0; s.grab++; s.run = quick ? s.run + 1 : 0; s.fast = Math.max(s.fast, s.run); this.low = -9;
    let p = 20 + Math.min(20, s.run * 2); const at = V(h.x, h.y, 0.25); sfx.block(); this.fx.burst(at, h.hand === 'B' ? 26 : 9, [0xffffff, 0xf4efe4, h.color], h.hand === 'B' ? 3 : 1.6, { up: 0.6, g: 4, life: 0.6 });
    if (h.last) { h.btn.position.z = 0.06; this.state = 'top'; this.at = this.t + 2.6; p = 200 + Math.ceil(this.left) * 15; sfx.bell(); this.crowd.cheer(1.8); stage.shake = 0.4; hud.hint(''); hud.toast('登頂', `+${p}`, 'good'); for (const x of [-0.8, 0, 0.8]) this.fx.burst(V(h.x + x, h.y + 0.6, 0.5), 30, [0xffd21f, 0xff5a36, 0x3dff7c, 0x19c8ff, 0xffffff], 4, { up: 3, life: 1.5 }); }
    else if (h.hand === 'B') { s.dyno++; p = 80; sfx.gate(); this.imp.hit(at, GOLD, 1.3); this.crowd.cheer(1); stage.shake = 0.35; hud.toast('跳抓成功', `+${p}`, 'good'); }
    else if (s.run && s.run % 6 === 0) { sfx.gate(); hud.toast('節奏很好', `連續 ${s.run} 下`, 'good'); }
    this.pts += p; const n = this.next; this.aim(); if (n) { if (n.hand === 'B' && !this.taught) { this.taught = true; hud.toast('金色跳抓點', '', ''); } if (this.k === 4) hud.hint(''); if (n.hand === 'B') hud.hint(this.c.motion.mode === 'touch' ? '往上快速一滑，跳上去' : '雙手先往下拉，再一起往上甩'); else if (h.hand === 'B') hud.hint(''); if (h.bad) hud.toast('岩點鬆了', '快抓下一個', 'bad'); } this.hud();
  }
  /** 岩點碎掉：往下掉兩格，被繩子拉住 */
  slip(h) {
    const { sfx, hud, stage } = this.c, to = Math.max(0, this.holds[this.k - 1]?.hand === 'B' ? this.k - 1 : this.k - 2); sfx.crash(); stage.shake = 0.7; this.fx.burst(V(h.x, h.y, 0.2), 26, [0x9a7a58, 0x6e553c, 0xc9ab86], 2.6, { up: 1 }); h.g.visible = false; h.bad = false; this.stats.fall++; this.stats.run = 0; hud.toast('岩點碎了', '繩子拉住你了', 'bad'); this.state = 'fall'; this.at = this.t + 1.1; this.f0 = this.y; this.back = to; this.vy = 0; this.aimOff();
  }
  aimOff() { this.ring.visible = this.halo.visible = false; for (const k in this.tag) this.tag[k].visible = false; }
  update(dt, ev) {
    const { motion: m, sfx, hud, stage } = this.c, t = this.t += dt, touch = m.mode === 'touch', s = this.stats; this.since += dt;
    if (this.state === 'ready') { const n = Math.floor((t - 0.2) / 0.8); if (n > this.beeps && n < 4) { this.beeps = n; sfx.beep(n === 3); hud.toast(n === 3 ? '開始' : n === 1 ? '各就各位' : '預備', '', n === 3 ? 'good' : ''); if (n === 3) { this.state = 'climb'; this.since = 0; this.crowd.cheer(1.2); } } }
    if (this.state === 'climb' || this.state === 'leap') { const b = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== b && this.left < 6 && this.left > 0) sfx.tick(); if (this.left <= 0) { this.state = 'late'; this.at = t + 2; sfx.whistle(0.9); hud.hint(''); hud.toast('時間到', `爬到 ${this.height.toFixed(1)} 公尺`, ''); this.aimOff(); } }
    const R = this.reach('R'), L = this.reach('L'); for (const [k, p] of [['R', R], ['L', L]]) if (p) this.free[k].lerp(p, 1 - Math.exp(-(touch ? 26 : 20) * dt));
    const held = this.holds[this.k], g = this.grip, n = this.next;
    if (this.state === 'climb') {
      // 往下拉：撐著的那隻手放得越低，身體就上升越多
      if (held) { const h = m[g], sd = g === 'R' ? 1 : -1, both = held.hand === 'B', py = touch ? (this.since > 0.12 ? -0.06 : 0.35) : h.vis < 0.2 ? 0.3 : clamp(h.y * ARM, -0.14, 0.5), px = both ? 0 : touch ? 0.24 * sd : clamp(h.x * sd * ARM, 0.02, 0.36) * sd; this.x = damp(this.x, held.x - px * A, 8, dt); this.y = damp(this.y, held.y - py * A, touch ? 7 : 10, dt); }
      else this.x = damp(this.x, touch ? 0 : clamp(m.bodyX * 0.4, -0.5, 0.5), 6, dt);
      if (n?.hand === 'B') {
        const up = Math.min(m.R.y, m.L.y), dn = Math.max(m.R.y, m.L.y); if (dn < 0.22) this.low = t; const go = touch ? ev.some(e => e.type === 'swing' && e.vy > 0) && this.since > 0.25 : t - this.low < 0.9 && up > 0.42;
        if (go) { this.state = 'leap'; this.l0 = t; this.from = V(this.x, this.y, 0); sfx.whoosh(); sfx.kiai(); hud.hint(''); this.aimOff(); }
      } else if (n) {
        const p = R && L ? this.free[n.hand] : (n.hand === 'R' ? R : L) && this.free[n.hand]; if (p && Math.hypot((p.x - n.x) / 1.35, p.y - n.y) < this.lv.r) this.grab(n);
        else if (!touch && this.since > 3.2 && t > (this.nag || 0)) { this.nag = t + 4; hud.toast(`換${WORD[n.hand]}手抓`, held ? '另一隻手往下拉' : '', ''); }
      }
      if (held?.bad && this.state === 'climb' && held === this.holds[this.k]) { held.g.rotation.z = Math.sin(t * 50) * 0.08 * Math.min(1, this.since); if (this.since > this.lv.hang) this.slip(held); }
    } else if (this.state === 'leap') { const u = Math.min(1, (t - this.l0) / 0.5), h = n, e = u * u * (3 - 2 * u); this.x = this.from.x + (h.x - this.from.x) * e; const ty = h.y - 0.46 * A; this.y = this.from.y + (ty - this.from.y) * e + Math.sin(u * PI) * 0.12; if (u >= 1) { this.state = 'climb'; this.grab(h); } }
    else if (this.state === 'fall') { const h = this.holds[this.back], ty = h.y - 0.35 * A; this.vy -= 16 * dt; this.y += this.vy * dt; if (this.y < ty - 0.35) { if (this.vy < -1) sfx.bow(); this.vy = Math.max(0, this.vy * -0.35); this.y = ty - 0.35; } this.x = damp(this.x, h.x + Math.sin(t * 5) * 0.15, 3, dt); if (t > this.at) { this.holds[this.k].g.visible = true; this.holds[this.k].g.rotation.z = 0; this.k = this.back; this.since = 0; this.state = 'climb'; this.aim(); } }
    else if ((this.state === 'top' || this.state === 'late') && t > this.at) { const top = this.state === 'top'; this.state = 'end'; this.c.finish({ win: top, title: top ? (this.left > TIME / 3 ? '攀岩高手' : '登頂成功') : `爬到 ${this.height.toFixed(1)} 公尺`, score: this.pts, stats: [['高度', `${this.height.toFixed(1)} 公尺`], [top ? '登頂時間' : '抓了', top ? `${(TIME - this.left).toFixed(1)} 秒` : `${s.grab} 個`], ['跳抓', `${s.dyno} 次`], ['最長節奏', `${s.fast} 下`]] }); return; }
    s.high = Math.max(s.high, this.state === 'fall' ? 0 : this.y); if (this.state === 'top') s.high = 1e3;
    if (this.state !== 'ready' && this.state !== 'fall' && this.next && this.ring.visible) { const p = 1 + Math.sin(t * 7) * 0.09; this.ring.scale.setScalar(this.ts * p); this.halo.scale.setScalar(1.35 * this.ts * p); }
    const q = this.c.rival?.(); if (q && this.flag) this.flag.position.x = stage.camera.aspect < 1 ? 0.95 : HALF - 0.6; if (q && this.flag) this.flag.position.y = damp(this.flag.position.y, q.y, 6, dt);
    this.hud(); this.draw(dt); this.camera(dt); this.fx.update(dt); this.imp.update(dt, stage.camera); this.crowd.update(dt, t);
  }
  /** 角色：抓著岩點的手固定在岩點上，腳一步一步往上踩 */
  draw(dt) {
    const t = this.t, hip = V(this.x, this.y - 0.47 * A, BODY), held = this.holds[this.k], g = this.grip, st = this.state, k = 1 - Math.exp(-24 * dt), swing = st === 'fall' || st === 'leap', on = V(0, 0, 0);
    for (const s of ['L', 'R']) {
      const sd = s === 'R' ? 1 : -1, both = held?.hand === 'B' && this.since < 0.3; let to = this.free[s];
      if (st === 'top') to = s === held.hand ? on.set(held.x, held.y, 0.2).clone() : V(this.x + sd * 0.38 * A, this.y + (0.42 + Math.sin(t * 11) * 0.06) * A, 0.5);
      else if (st === 'fall') to = V(this.x + sd * 0.4 * A, this.y + (0.3 + Math.sin(t * 13 + sd) * 0.12) * A, 0.55);
      else if (st === 'leap') { const u = (t - this.l0) / 0.5, n = this.next; to = V(this.x + sd * 0.15, u < 0.25 ? this.y - 0.2 : Math.min(n.y, this.y + 0.53 * A), 0.24); }
      else if (held && (s === g || both)) to = V(held.x + (held.hand === 'B' ? sd * 0.13 : 0), held.y + 0.03, 0.17);
      else if (held && this.next && st === 'climb') { const n = this.next, d = Math.hypot(to.x - n.x, to.y - n.y); if (s === n.hand && d < this.lv.r * 1.7) to = to.clone().lerp(V(n.x, n.y, 0.18), 0.5); }
      this.hands[s].lerp(to, k);
    }
    // 腳：離身體太遠就換踩高一點的點
    this.feet.forEach((f, i) => {
      const sd = i ? 1 : -1, standing = this.k < 0 && st !== 'leap', want = standing ? V(this.x + sd * 0.17, 0.4, BODY + 0.02) : swing ? V(this.x + sd * 0.24, hip.y - (0.68 + Math.sin(t * 12 + i * 2) * 0.1) * A, 0.42) : V(this.x + sd * 0.34, hip.y - 0.52 * A, 0.13), low = hip.y - f.to.y;
      if (swing || standing) { f.p.lerp(want, 1 - Math.exp(-14 * dt)); f.to.copy(f.p); f.u = 1; return; } const other = this.feet[1 - i];
      if (f.u >= 1 && (low > 0.8 * A || low < 0.32 * A || Math.abs(f.to.x - want.x) > 0.34) && (other.u >= 1 || other.u > 0.6)) { f.from.copy(f.p); f.to.copy(want); f.to.y += (i ? 0.05 : -0.07); f.u = 0; }
      if (f.u < 1) { f.u = Math.min(1, f.u + dt / 0.2); f.p.lerpVectors(f.from, f.to, f.u); f.p.z += Math.sin(f.u * PI) * 0.16; }
    });
    const lean = clamp((this.hands.R.y - this.hands.L.y) * 0.12, -0.14, 0.14), loc = p => p.clone().sub(hip).divideScalar(A); makePose(this.pp, { pitch: 0.12, lean: -lean * 0.4 });
    this.me.arm = J => {
      J[11].y -= lean * 0.5; J[12].y += lean * 0.5;
      for (const [s, S, E, H] of [['R', 12, 14, 16], ['L', 11, 13, 15]]) { const sd = s === 'R' ? 1 : -1; ik(J[S], loc(this.hands[s]), 0.28, 0.26, V(sd * 0.9, -0.8, 0.45), J[E], J[H]); }
      for (const [i, S, E, H] of [[1, 24, 26, 28], [0, 23, 25, 27]]) ik(J[S], loc(this.feet[i].p), 0.42, 0.42, this.k < 0 ? V(0, 0, -1) : V(i ? 1 : -1, 0.35, -0.15), J[E], J[H]);
    };
    this.me.g.position.set(hip.x, hip.y - 0.9 * A, hip.z); this.me.pose(this.pp); const n = this.next; this.me.head.rotation.set(n ? clamp((n.y - this.y) * 0.45, 0, 0.7) : 0.2, n ? clamp((this.x - n.x) * 0.6, -0.6, 0.6) : 0, 0, 'YXZ');
    const a = V(hip.x, hip.y + 0.04, hip.z - 0.14), b = V(this.x * 0.4, this.lv.top + 2.6, 0.3); Avatar.between(this.rope, a, b);
  }
  camera(dt) {
    const cam = this.c.stage.camera, st = this.state; this.cy = damp(this.cy, this.y + (st === 'top' ? 0.1 : 0.28), st === 'fall' ? 9 : 5, dt); this.cx = damp(this.cx, this.x, 3, dt); const z = this.zz = damp(this.zz ?? 5.6, this.k < 0 ? 5.6 : st === 'leap' ? 5.4 : 4.7, 2.5, dt);
    cam.position.set(this.cx * 0.6 + 0.75, this.cy - 0.35, z); cam.lookAt(this.cx * 0.75, this.cy + 0.16, 0);
  }
}
