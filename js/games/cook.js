import { THREE, mat, shiny, flat, grain, paint, sign, box, ground, mesh, rand, clamp, damp, pick, Particles, Impact, Avatar } from '../stage.js';
import { newPose, ik } from '../pose.js';
import { fuse, mirror } from '../props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, TOP = 0.98, FZ = 0.4, TIME = 75, AT = { chop: -1.25, pan: 0, pot: 0, salt: 0, serve: 1.25 };
const LEVEL = [{ zone: 0.3, T: 2.4, n: 6, win: 3 }, { zone: 0.22, T: 1.9, n: 7, win: 4 }, { zone: 0.16, T: 1.5, n: 8, win: 4 }];
/** 食材：r(u) = 沿長度的半徑（u 為 0..1）、len 長度、skin 外皮、in 切面 */
const oval = p => u => Math.max(0.12, Math.sin(clamp(u, 0.03, 0.97) * PI) ** p);
const FOOD = {
  tomato: { name: '番茄', len: 0.3, w: 0.15, r: oval(0.55), skin: 0xe2281c, in: 0xff7a5c }, carrot: { name: '紅蘿蔔', len: 0.56, w: 0.075, r: u => 0.45 + u * 0.55, skin: 0xff7a14, in: 0xffa64a }, scallion: { name: '青蔥', len: 0.6, w: 0.042, r: u => 1 - u * 0.15, skin: 0x3fae3a, in: 0xc8ef9a },
  potato: { name: '馬鈴薯', len: 0.36, w: 0.13, r: oval(0.45), skin: 0xb98a4e, in: 0xf7e08a }, mushroom: { name: '香菇', len: 0.32, w: 0.12, r: oval(0.5), skin: 0x7a4a2a, in: 0xf3e4c8 }, pumpkin: { name: '南瓜', len: 0.38, w: 0.16, r: oval(0.4), skin: 0x2f7a3a, in: 0xffb02e },
};
/** 每道菜：cut 切什麼、step 後面的步驟、bits 鍋裡的顏色、soup 湯的顏色、rice 要不要配飯 */
const DISH = [
  { name: '番茄炒蛋', cut: 'tomato', step: ['pan', 'salt', 'serve'], bits: [0xffd23a, 0xffe071, 0xe2281c, 0xff5a3c] }, { name: '蔥花炒飯', cut: 'scallion', step: ['pan', 'salt', 'serve'], bits: [0xfff6dc, 0xffffff, 0xffd23a, 0x55b83f] }, { name: '咖哩飯', cut: 'potato', step: ['pot', 'serve'], bits: [0xf7d774, 0xff8a24, 0xf2c14e], soup: 0xb5711c, rice: 1 },
  { name: '蔬菜湯', cut: 'carrot', step: ['pot', 'salt', 'serve'], bits: [0xff8a24, 0x55b83f, 0xffe071], soup: 0xe9b04a }, { name: '炒香菇', cut: 'mushroom', step: ['pan', 'salt', 'serve'], bits: [0x8a5a34, 0xf3e4c8, 0x55b83f] }, { name: '南瓜湯', cut: 'pumpkin', step: ['pot', 'salt', 'serve'], bits: [0xffc14a, 0xfff2c8, 0x55b83f], soup: 0xf59a1f },
];
const TELL = { chop: f => `手上下切${f}，連續快切`, pan: () => '指針到綠色時，雙手往上甩', pot: () => '手畫圓圈攪拌', salt: () => '手舉到胸前，上下抖一抖撒鹽', serve: () => '雙手舉高，上菜' }, TOUCH = { chop: () => '手指上下滑動切菜', pan: () => '指針到綠色時，手指往上滑', pot: () => '手指畫圓圈攪拌', salt: () => '手指在上半邊上下滑，撒鹽', serve: () => '手指移到最上面，上菜' };

function kitchen(st, sc) {
  st.sky('#ffe9c9', '#fff6e6', 40, 90, { clouds: 0, sun: 0 }); st.light({ sky: 0xfff6ea, ground: 0xc9a98a, amb: 1.5, sun: 2.3, dir: [3, 6, 6], area: 4, center: [0, 1, 0] }); const k = new THREE.Group();
  sc.add(ground(16, 9, 0xffffff, [0, 0, 0], paint(128, 128, (g, w) => { g.fillStyle = '#e8d6bb'; g.fillRect(0, 0, w, w); g.fillStyle = '#c96a4a'; g.fillRect(0, 0, w / 2, w / 2); g.fillRect(w / 2, w / 2, w / 2, w / 2); }, [14, 8])));
  const tile = paint(256, 256, (g, w) => { g.fillStyle = '#d3e6e2'; g.fillRect(0, 0, w, w); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = pick(['#fbfffd', '#eef8f5', '#e4f3ef']); g.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } }, [9, 4]), back = mesh(new THREE.PlaneGeometry(14, 5), mat(0xffffff, { map: tile }), [0, 2.5, -1.7], false); back.receiveShadow = true; sc.add(back);
  // 後面的流理台、櫃子、窗戶、抽油煙機
  k.add(box(14, 0.86, 0.6, 0x2f7f86, [0, 0.43, -1.38]), box(14, 0.07, 0.66, 0xf4ead8, [0, 0.9, -1.36])); for (let i = 0; i < 14; i++) k.add(box(0.86, 0.68, 0.02, 0x3a959c, [i - 6.5, 0.46, -1.07], false), box(0.2, 0.03, 0.03, 0xffd21f, [i - 6.5, 0.72, -1.05], false));
  k.add(box(1.5, 1.05, 0.05, 0xffffff, [-1.45, 1.95, -1.67], false), box(1.36, 0.91, 0.05, 0x8fd3ff, [-1.45, 1.95, -1.65], false), box(0.05, 0.91, 0.06, 0xffffff, [-1.45, 1.95, -1.64], false), box(1.7, 0.07, 0.24, 0xffffff, [-1.45, 1.4, -1.58], false)); for (const x of [-1.95, -1]) { const p = mesh(new THREE.CylinderGeometry(0.09, 0.07, 0.14, 14), shiny(0xe8743a, 0.6), [x, 1.5, -1.56], false); k.add(p); for (let i = 0; i < 7; i++) k.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), mat(pick([0x4fae4a, 0x3a8f3f, 0x7fc85a])), [x + rand(-0.09, 0.09), 1.62 + rand(0, 0.1), -1.56 + rand(-0.05, 0.05)], false)); }
  const hood = mesh(new THREE.CylinderGeometry(0.3, 0.85, 0.5, 4, 1), shiny(0xcfd8de, 0.25, { metalness: 0.5 }), [0, 2.62, -1.25]); hood.rotation.y = PI / 4; k.add(hood, box(0.4, 1.2, 0.35, 0xb9c4cc, [0, 3.4, -1.4], false));
  for (const y of [1.75, 2.3]) { k.add(box(1.9, 0.05, 0.3, 0xa8703c, [1.75, y, -1.53])); for (let i = 0; i < 7; i++) { const c = pick([0xe8553a, 0xffc23a, 0x3f9f8a, 0xffffff, 0x5a7fd8]), h = rand(0.14, 0.26); k.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, h, 16), shiny(c, 0.4), [0.98 + i * 0.255, y + 0.03 + h / 2, -1.5], false), mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 16), shiny(0x7a4a2a, 0.5), [0.98 + i * 0.255, y + 0.05 + h, -1.5], false)); } }
  // 前面的料理台
  k.add(box(4.6, TOP - 0.06, 0.62, 0xe8553a, [0, (TOP - 0.06) / 2, 0.52]), box(4.8, 0.06, 0.8, 0xffffff, [0, TOP - 0.03, 0.5])); for (let i = 0; i < 5; i++) k.add(box(0.84, 0.66, 0.02, 0xf2694c, [(i - 2) * 0.91, 0.46, 0.84], false), box(0.24, 0.035, 0.03, 0xffffff, [(i - 2) * 0.91, 0.72, 0.86], false));
  k.add(box(0.95, 0.045, 0.56, 0xd9a05c, [AT.chop, TOP + 0.022, FZ + 0.06]), box(0.9, 0.03, 0.62, 0x23262f, [0, TOP + 0.012, FZ + 0.06])); for (const r of [0.13, 0.2]) { const b = mesh(new THREE.TorusGeometry(r, 0.012, 6, 30), shiny(0x4a4f5c, 0.4), [0, TOP + 0.03, FZ + 0.04], false); b.rotation.x = PI / 2; k.add(b); }
  sc.add(fuse(k));
}

export default class Cook {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene, blue = c.i === 1; this.sc = sc; this.lv = LEVEL[c.level]; m.touchStyle = 'both'; s.setFov(35); kitchen(s, sc);
    const me = this.me = new Avatar({ shirt: 0xffffff, pants: 0x2a3350, hair: blue ? 0x5b3a1e : 0x2b1d16, long: blue, trim: blue ? 0x1c6fe0 : 0xe8431f, shoes: 0x23262f }), hat = shiny(0xffffff, 0.7); me.head.add(mesh(new THREE.CylinderGeometry(0.15, 0.142, 0.13, 24), hat, [0, 0.17, 0.015])); for (const [x, y, z, r] of [[0, 0.31, 0.015, 0.13], [0.1, 0.27, 0.015, 0.1], [-0.1, 0.27, 0.015, 0.1], [0, 0.27, -0.08, 0.1], [0, 0.27, 0.11, 0.1]]) me.head.add(mesh(new THREE.SphereGeometry(r, 16, 12), hat, [x, y, z])); me.grounded = false; me.g.rotation.y = PI; sc.add(me.g); this.pp = newPose();
    for (const y of [1.12, 1.24, 1.36]) { const b = mesh(new THREE.SphereGeometry(0.014, 8, 8), shiny(blue ? 0x1c6fe0 : 0xe8431f, 0.4), [0, y, -0.165], false); me.g.add(b); }
    // 道具
    const steel = shiny(0xe4ebf0, 0.15, { metalness: 0.55 }), dark = shiny(0x23262f, 0.45), wood = shiny(0x9a6233, 0.6);
    this.knife = new THREE.Group(); const bl = new THREE.Shape(); bl.moveTo(0, 0); bl.lineTo(0.36, 0); bl.lineTo(0.36, 0.1); bl.quadraticCurveTo(0.34, 0.15, 0.28, 0.15); bl.lineTo(0, 0.15); const blade = mesh(new THREE.ExtrudeGeometry(bl, { depth: 0.008, bevelEnabled: false }), steel); blade.rotation.y = -PI / 2; this.knife.add(blade); const kh = mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.15, 12), wood, [0, 0.115, -0.07]); kh.rotation.x = PI / 2; this.knife.add(kh); sc.add(this.knife);
    this.pan = new THREE.Group(); this.pan.add(mesh(new THREE.LatheGeometry([[0, 0], [0.17, 0.005], [0.27, 0.06], [0.33, 0.13], [0.345, 0.13], [0.28, 0.045], [0.17, -0.012], [0, -0.015]].map(p => new THREE.Vector2(...p)), 40), shiny(0x2d313c, 0.35, { side: THREE.DoubleSide }))); const ph = mesh(new THREE.CylinderGeometry(0.02, 0.026, 0.3, 12), wood, [0.44, 0.16, -0.09]); ph.rotation.set(0, 0.4, -PI / 2 + 0.2); this.pan.add(ph); this.pan.position.set(0, TOP + 0.06, FZ); sc.add(this.pan);
    this.pot = new THREE.Group(); this.pot.add(mesh(new THREE.CylinderGeometry(0.31, 0.29, 0.24, 40, 1, true), shiny(0x2a86d8, 0.25, { side: THREE.DoubleSide }), [0, 0.12, 0])); const rim = mesh(new THREE.TorusGeometry(0.31, 0.014, 8, 40), steel, [0, 0.24, 0]); rim.rotation.x = PI / 2; this.soup = new THREE.Mesh(new THREE.CircleGeometry(0.3, 40), shiny(0xffffff, 0.2)); this.soup.rotation.x = -PI / 2; this.soup.position.y = 0.185; this.pot.add(rim, this.soup); for (const x of [-1, 1]) this.pot.add(box(0.1, 0.03, 0.12, 0x1c5fa8, [x * 0.35, 0.18, 0])); this.pot.position.set(0, TOP + 0.03, FZ); sc.add(this.pot);
    this.ladle = new THREE.Group(); this.ladle.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 10), wood, [0, 0.21, 0]), mesh(new THREE.SphereGeometry(0.05, 16, 10), wood, [0, 0, 0])); sc.add(this.ladle);
    this.shaker = new THREE.Group(); this.shaker.add(mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.13, 18), shiny(0xffffff, 0.2), [0, 0.02, 0]), mesh(new THREE.SphereGeometry(0.045, 16, 10, 0, 7, 0, 1.6), steel, [0, 0.085, 0])); this.shaker.rotation.z = PI - 0.35; sc.add(this.shaker);
    // 鍋裡的料
    this.NB = 34; this.bits = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.034, 1), shiny(0xffffff, 0.5), this.NB); this.bits.frustumCulled = false; this.bits.castShadow = true; sc.add(this.bits); this.bp = Array.from({ length: this.NB }, (_, i) => { const a = i * 2.4, r = 0.21 * Math.sqrt((i + 0.5) / this.NB); return { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0, vy: 0, r: rand(0, 6), s: rand(0.75, 1.25) }; });
    // 火候表
    this.gauge = new THREE.Group(); const zx = 0.62, bar = (w, h, col, x, z) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(col)); o.position.set(x, 0, z); this.gauge.add(o); return o; }; this.gz = zx; bar(1.06, 0.15, 0x14162b, 0, 0); bar(1, 0.09, 0xffffff, 0, 0.002); bar((1 - zx - this.lv.zone), 0.09, 0xff5a36, 0.5 - (1 - zx - this.lv.zone) / 2, 0.004); bar(this.lv.zone, 0.09, 0x2fc45a, zx - 0.5 + this.lv.zone / 2, 0.004); this.needle = bar(0.03, 0.2, 0x14162b, 0, 0.008); this.gauge.position.set(0, 0.74, 0.92); sc.add(this.gauge);
    this.board = null; this.slices = new THREE.Group(); sc.add(this.slices); this.plate = new THREE.Group(); sc.add(this.plate); this.fx = new Particles(sc, 160, 0.03); this.steam = new Particles(sc, 60, 0.06); this.steam.m.material.transparent = true; this.steam.m.material.opacity = 0.35; this.imp = new Impact(sc);
    this.t = 0; this.left = TIME; this.state = 'ready'; this.pts = 0; this.n = 0; this.queue = []; this.x = AT.chop; this.tilt = 0; this.lift = 0; this.sa = 0; this.stats = { dish: 0, perfect: 0, chop: 0, best: 0 }; this.y0 = { R: 0, L: 0 }; this.knY = 0.2; this.order(); this.camX = this.x; this.draw(0.016); this.camera(1); this.hud();
  }
  get points() { return this.pts; }
  get step() { return this.steps[this.i]; }
  hud() { const k = [this.pts, this.stats.dish, Math.ceil(this.left)]; if (k.join() === this.hk) return; this.hk = k.join(); this.c.hud.score([{ k: '上菜', v: k[1], s: '道' }, { k: '分數', v: k[0] }, { k: '時間', v: k[2], s: '秒' }]); }
  /** 下一張點單：同一輪不會重複 */
  order() {
    if (!this.queue.length) { this.queue = DISH.map((_, i) => i); for (let i = this.queue.length - 1; i > 0; i--) { const j = Math.floor(this.c.rng() * (i + 1)); [this.queue[i], this.queue[j]] = [this.queue[j], this.queue[i]]; } }
    const d = this.dish = DISH[this.queue.pop()]; this.steps = ['chop', ...d.step]; this.i = 0; this.q = 0; this.o0 = this.t; if (this.ticket) { this.sc.remove(this.ticket); this.ticket.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); }); } this.ticket = new THREE.Group(); const a = sign(d.name, 1.3, 0.42, { bg: '#ffffff', fg: '#14162b' }), b = sign(`第 ${this.n + 1} 道`, 0.62, 0.22, { bg: '#e8431f' }); b.position.set(-0.34, 0.31, 0); this.ticket.add(a, b); this.sc.add(this.ticket);
    // 要切的食材
    this.slices.clear(); const f = FOOD[d.cut], n = this.lv.n + 1, skin = shiny(f.skin, 0.4), inn = shiny(f.in, 0.5); for (let i = 0; i < n; i++) { const g = new THREE.CylinderGeometry(f.w * f.r((i + 1) / n), f.w * f.r(i / n), f.len / n * 0.98, 26); g.rotateZ(-PI / 2); const o = mesh(g, [skin, inn, inn]); o.userData = { x: AT.chop - f.len / 2 + (i + 0.5) * f.len / n, y: TOP + 0.045 + f.w, w: Math.max(f.r(i / n), f.r((i + 1) / n)) * f.w, cut: 0 }; o.position.set(o.userData.x, o.userData.y, FZ + 0.06); this.slices.add(o); }
    const c = new THREE.Color(); for (let i = 0; i < this.NB; i++) this.bits.setColorAt(i, c.set(d.bits[i % d.bits.length])); this.bits.instanceColor.needsUpdate = true; if (d.soup) this.soup.material.color.set(d.soup); this.filled = false; this.plate.clear(); this.begin();
  }
  /** 做好的菜裝盤 */
  dishUp() {
    const d = this.dish, p = this.plate; p.clear(); p.add(mesh(new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.27, d.soup && !d.rice ? 0.11 : 0.045], [0.28, d.soup && !d.rice ? 0.12 : 0.055], [0.16, 0.02], [0, 0.02]].map(q => new THREE.Vector2(...q)), 40), shiny(0xffffff, 0.2, { side: THREE.DoubleSide })));
    if (d.soup) { const s = mesh(new THREE.CylinderGeometry(d.rice ? 0.2 : 0.25, 0.18, 0.02, 30), shiny(d.soup, 0.2), [0, d.rice ? 0.04 : 0.09, 0], false); p.add(s); } if (d.rice) { const r = mesh(new THREE.SphereGeometry(0.13, 20, 12, 0, 7, 0, 1.6), shiny(0xffffff, 0.8), [-0.08, 0.035, 0]); r.scale.y = 0.75; p.add(r); }
    for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 0.17 * Math.sqrt((i + 0.5) / 30), h = d.soup ? (d.rice ? 0.055 : 0.105) : 0.04 + (0.17 - r) * 0.55; if (d.rice && Math.cos(a) * r < 0.02) continue; p.add(mesh(new THREE.IcosahedronGeometry(0.036, 1), shiny(d.bits[i % d.bits.length], 0.5), [Math.cos(a) * r, h, Math.sin(a) * r])); }
  }
  begin() {
    const s = this.step, m = this.c.motion; this.s0 = this.t; this.done = 0; this.need = { chop: this.lv.n, pan: 3, pot: 100, salt: 4, serve: 1 }[s]; this.hot = 0; this.dir = null; this.y0.R = m.R.y; this.y0.L = m.L.y; this.ready = false; this.idle = 0; this.burn = 0; if ((s === 'pan' || s === 'pot') && !this.filled) { this.filled = true; this.bp.forEach(b => { b.y = rand(0.3, 0.7); b.vy = 0; }); } if (s === 'serve') this.dishUp();
    if (this.state !== 'ready') this.tell(); this.c.hud.progress(0);
  }
  tell() { const s = this.step; this.c.hud.hint((this.c.motion.mode === 'touch' ? TOUCH : TELL)[s](FOOD[this.dish.cut].name)); }
  next(q) { this.q += q; this.i++; this.wait = this.t + 0.35; if (this.i < this.steps.length) this.begin(); }
  add(p) { this.pts += p; }
  /** 一上一下算一次：手從最高點往下掉 d 以上就算 */
  down(h, k, d, v) { const top = this.y0[k] = Math.max(this.y0[k], h.y); if (!this.up?.[k]) { this.low ??= {}; this.low[k] = Math.min(this.low[k] ?? 9, h.y); if (h.y > this.low[k] + d * 0.6) { (this.up ??= {})[k] = true; this.y0[k] = h.y; } return false; } if (top - h.y > d && h.vy < -v) { this.up[k] = false; this.low[k] = h.y; this.y0[k] = h.y; return true; } return false; }
  chop() {
    const { sfx, stage } = this.c, s = this.stats, fast = this.t - (this.lastChop || -9) < 0.55; this.lastChop = this.t; this.run = fast ? (this.run || 0) + 1 : 0; s.best = Math.max(s.best, this.run + 1); s.chop++; const o = this.slices.children[this.slices.children.length - 1 - this.done]; o.userData.cut = 1; o.userData.to = 0.03 * (this.lv.n - this.done) * 0.9 + 0.05; this.done++; this.knV = 1; sfx.chop(); stage.shake = 0.08; this.add(10 + Math.min(10, this.run * 2)); this.fx.burst(V(o.userData.x, TOP + 0.1, FZ + 0.1), 5, [FOOD[this.dish.cut].in, FOOD[this.dish.cut].skin], 1.2, { up: 0.8, life: 0.4 });
    if (this.done >= this.need) { const dt = this.t - this.s0, q = clamp(1.35 - dt / (this.need * 0.75), 0.4, 1); if (q > 0.95) { this.add(50); this.c.hud.toast('刀工俐落', '+50', 'good'); sfx.gate(); } this.next(q); }
  }
  toss() {
    const { sfx, hud, stage } = this.c, k = this.hot, z = this.gz, ok = k >= z && k <= z + this.lv.zone, early = k < z; this.hot = 0; this.burn = 0; for (const b of this.bp) b.vy = rand(2.1, 3); this.tossT = this.t; sfx.whoosh(); sfx.sizzle?.(0.6, 0.25);
    if (early && k < 0.25) return; this.done++; if (ok) { this.stats.perfect++; this.add(60); this.pq = (this.pq || 0) + 1; hud.toast('火候剛好', '+60', 'good'); sfx.gate(); this.imp.hit(V(0, TOP + 0.35, FZ), 0xffb52e, 0.8); stage.shake = 0.15; } else { this.add(20); this.pq = (this.pq || 0) + 0.45; hud.toast(early ? '太早翻了' : '有點焦', '+20', 'bad'); } if (this.done >= this.need) { const q = this.pq / this.need; this.pq = 0; this.next(q); }
  }
  serve() {
    const { sfx, hud, stage } = this.c, s = this.stats, q = this.q / (this.steps.length - 1), stars = q > 0.86 ? 3 : q > 0.62 ? 2 : 1, dt = this.t - this.o0, sp = Math.max(0, Math.round((26 - dt) * 5) * 1), p = stars * 100 + sp; this.add(p); s.dish++; this.n++; this.state = 'show'; this.at = this.t + 1.5; hud.hint(''); hud.toast(['還可以', '好吃', '太好吃了'][stars - 1], `${this.dish.name} ${stars} 顆星　+${p}`, 'good'); sfx.bell(); sfx.cheer(0.35 + stars * 0.15); stage.shake = 0.2; this.fx.burst(V(AT.serve, 2, 0.4), 40, [0xffd21f, 0xff5a36, 0x3dff7c, 0x19c8ff], 2.6, { up: 1.6, life: 1.1 }); this.imp.hit(V(AT.serve, 1.95, 0.35), 0xffd21f, 1.1);
  }
  update(dt, ev) {
    const { motion: m, sfx, hud, stage } = this.c, t = this.t += dt, touch = m.mode === 'touch', sens = m.sensitivity || 1, h = m.dom, k = m.hand;
    if (this.state === 'ready') { if (t > 0.8 && !this.said) { this.said = 1; hud.toast('第一道', this.dish.name, ''); } if (t > 2) { this.state = 'cook'; sfx.bell(); hud.toast('開始', '', 'good'); this.o0 = this.s0 = t; this.tell(); } }
    else if (this.state !== 'end' && this.state !== 'late') { const b = Math.ceil(this.left); this.left = Math.max(0, this.left - dt); if (Math.ceil(this.left) !== b && this.left < 6 && this.left > 0) sfx.tick(); if (this.left <= 0) { this.state = 'late'; this.at = t + 2; hud.hint(''); hud.progress(0); hud.toast('打烊了', `上了 ${this.stats.dish} 道菜`, ''); sfx.whistle(0.9); } }
    if (this.state === 'cook') {
      const s = this.step, there = Math.abs(this.x - AT[s]) < 0.25 && t > (this.wait || 0); this.idle += dt;
      if (s === 'chop') { const d = 0.13 / sens; for (const q of touch ? [k] : ['R', 'L']) if (this.down(m[q], q, d, 0.7) && there && t - (this.lastChop || 0) > 0.13 && this.step === 'chop') { this.cutHand = q; this.idle = 0; this.chop(); } }
      else if (s === 'pan') {
        if (there) { this.hot = Math.min(1, this.hot + dt / this.lv.T); if ((this.szT = (this.szT || 0) - dt) < 0) { this.szT = 0.55; sfx.sizzle?.(0.6, 0.08 + this.hot * 0.1); } if (this.hot >= 1) { this.burn += dt; if (Math.random() < dt * 20) this.steam.burst(V(rand(-0.2, 0.2), TOP + 0.2, FZ), 1, [0x333333, 0x666666], 0.4, { up: 1, g: -0.5, life: 1 }); } }
        const y = (m.R.y + m.L.y) / 2, vy = (m.R.vy + m.L.vy) / 2; this.lo = Math.min((this.lo ?? y) + dt * 0.25, y); if (y - this.lo > 0.2 / sens && vy > 0.9 / sens && Math.min(m.R.vy, m.L.vy) > 0.3 && there && t - (this.tossT || 0) > 0.55) { this.lo = y; this.idle = 0; this.toss(); }
      } else if (s === 'pot') {
        // 看手移動方向轉了多少，不管圓心在哪裡
        let w = 0; for (const q of touch ? [k] : ['R', 'L']) { const g = m[q], a = Math.atan2(g.vy, g.vx), p = (this.ang ??= {})[q]; if (g.speed > 0.55 && p !== undefined) { let d = a - p; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) < 1.1) w += d; } this.ang[q] = g.speed > 0.4 ? a : undefined; }
        this.turn = damp(this.turn || 0, w / dt, 7, dt); if (there) { const v = Math.min(12, Math.abs(this.turn)); if (v > 1.2) { this.idle = 0; this.done += v * dt * 100 / (PI * 2 * (4 + this.c.level)); if ((this.slT = (this.slT || 0) - dt * v) < 0) { this.slT = 3.2; sfx.stroke?.(0.25); } } if (this.done >= this.need) { const q = clamp(1.3 - (t - this.s0) / 14, 0.45, 1); this.add(120); hud.toast('攪拌均勻', '+120', 'good'); sfx.gate(); this.turn *= 0.5; this.next(q); } }
      } else if (s === 'salt') { for (const q of touch ? [k] : ['R', 'L']) if (m[q].y > (touch ? -0.05 : -0.3) && this.down(m[q], q, 0.09 / sens, 0.5) && there && t - (this.lastSalt || 0) > 0.14 && this.step === 'salt') { this.lastSalt = t; this.saltHand = q; this.idle = 0; this.done++; this.add(10); sfx.swish(); this.fx.burst(V(this.shaker.position.x, this.shaker.position.y - 0.08, FZ), 9, [0xffffff, 0xf4f4f4], 0.5, { up: -0.4, life: 0.5, size: 0.45 }); if (this.done >= this.need) this.next(clamp(1.3 - (t - this.s0) / 9, 0.5, 1)); } }
      else if (s === 'serve' && there && m.R.y > 0.38 && m.L.y > 0.38) { this.serve(); }
      if (this.state === 'cook') { hud.progress(clamp(this.done / this.need, 0, 1)); if (this.idle > 6) { this.idle = 0; hud.toast({ chop: '上下切', pan: '雙手往上甩', pot: '手畫圓圈', salt: '抖一抖', serve: '雙手舉高' }[this.step], '', ''); } }
    } else if (this.state === 'show' && t > this.at) { this.state = 'cook'; this.order(); hud.toast('下一道', this.dish.name, ''); this.wait = t + 0.3; }
    else if (this.state === 'late' && t > this.at) { this.state = 'end'; const s = this.stats, w = s.dish >= this.lv.win; this.c.finish({ win: w, title: s.dish >= this.lv.win + 2 ? '神級主廚' : w ? '大廚登場' : '廚房新手', score: this.pts, stats: [['上菜', `${s.dish} 道`], ['火候剛好', `${s.perfect} 次`], ['切菜', `${s.chop} 刀`], ['最長連切', `${s.best} 刀`]] }); return; }
    this.hud(); this.draw(dt); this.camera(dt); this.fx.update(dt); this.steam.update(dt); this.imp.update(dt, stage.camera);
  }
  /** 主廚面向鏡頭，像照鏡子：玩家的右手在畫面右邊 */
  draw(dt) {
    const t = this.t, m = this.c.motion, s = this.state === 'show' ? 'serve' : this.step || 'serve', me = this.me, live = this.state === 'cook', H = { R: null, L: null }, side = q => (q === 'R' ? 1 : -1); this.x = damp(this.x, AT[s], 7, dt); const walk = clamp(Math.abs(AT[s] - this.x) * 2, 0, 1);
    // 刀
    const ck = this.cutHand || m.hand, ch = side(ck), f = FOOD[this.dish.cut], cx = AT.chop - f.len / 2 + (this.lv.n + 1 - Math.min(this.done, this.need)) * f.len / (this.lv.n + 1) - f.len / (this.lv.n + 1); this.knV = Math.max(0, (this.knV || 0) - dt * 9);
    if (s === 'chop') { const y = clamp(0.1 + (m[ck].y + 0.35) * 0.4, 0.05, 0.36) * (1 - this.knV); this.knY = damp(this.knY, y, 30, dt); this.knX = damp(this.knX ?? cx, cx, 16, dt); this.knife.position.set(this.knX, TOP + 0.05 + this.knY, FZ - 0.1); this.knife.rotation.set(-this.knY * 0.8, 0.16 * ch, 0); H[ck] = V(this.knX, TOP + 0.16 + this.knY, FZ - 0.18); H[ck === 'R' ? 'L' : 'R'] = V(cx - 0.2, TOP + 0.08 + f.w, FZ - 0.03); if (ck === 'L') { H.L.x -= 0.03; H.R.set(cx + 0.24, TOP + 0.12, FZ - 0.06); } } else { this.knife.position.set(AT.chop + 0.3, TOP + 0.05, FZ + 0.02); this.knife.rotation.set(0, 0, PI / 2); }
    this.slices.visible = !this.filled; for (const o of this.slices.children) { const u = o.userData; if (u.cut) { o.position.x = damp(o.position.x, u.x + u.to, 12, dt); o.rotation.z = damp(o.rotation.z, -0.5, 10, dt); } }
    // 鍋子
    const soup = !!this.dish.soup, cookOn = this.filled && s !== 'serve', st = this.tossT ? t - this.tossT : 9, kick = st < 0.5 ? Math.sin(st / 0.5 * PI) : 0; this.pan.visible = !soup; this.pot.visible = soup; this.pan.position.y = TOP + 0.06 + kick * 0.17; this.pan.position.z = FZ - kick * 0.05; this.pan.rotation.x = -kick * 0.3 + (s === 'pan' ? Math.sin(t * 13) * 0.012 : 0);
    if (s === 'pan') { H.R = V(0.5, this.pan.position.y + 0.17, this.pan.position.z - 0.14); H.L = V(-0.34, this.pan.position.y + 0.14, this.pan.position.z - 0.1); }
    this.gauge.visible = s === 'pan' && live; this.needle.position.x = this.hot - 0.5; if (this.gauge.visible) { const ok = this.hot >= this.gz && this.hot <= this.gz + this.lv.zone; this.gauge.scale.setScalar(ok ? 1.12 : 1); }
    // 攪拌
    this.sa -= (s === 'pot' ? clamp(this.turn || 0, -12, 12) : 0) * dt; this.ladle.visible = soup && s === 'pot'; if (this.ladle.visible) { const a = this.sa, r = 0.16, q = m.hand, sd = side(q); this.ladle.position.set(Math.cos(a) * r, TOP + 0.2, FZ + Math.sin(a) * r); this.ladle.rotation.set(-0.3 - Math.sin(a) * 0.15, 0, sd * -0.18); const e = V(0, 0.38, 0).applyEuler(this.ladle.rotation).add(this.ladle.position); H[q] = e; H[q === 'R' ? 'L' : 'R'] = V(-sd * 0.38, TOP + 0.24, FZ - 0.06); }
    // 料
    this.bits.visible = cookOn; const M = this.M ??= new THREE.Matrix4(), Q = this.Q ??= new THREE.Quaternion(), E = this.E ??= new THREE.Euler(), base = soup ? this.pot : this.pan; if (cookOn) this.bp.forEach((b, i) => { const r = Math.hypot(b.x, b.z), fl = soup ? 0.19 + Math.sin(t * 3 + i) * 0.006 : 0.035 + Math.max(0, r - 0.15) * 0.55 + (i % 3) * 0.018; if (b.y > 0 || b.vy > 0) { b.vy -= 9.8 * dt; b.y += b.vy * dt; b.r += dt * 9; if (b.y <= 0) { b.y = 0; b.vy = 0; } } const a = soup ? -this.sa * (1.15 - r * 1.5) : 0, x = b.x * Math.cos(a) + b.z * Math.sin(a), z = -b.x * Math.sin(a) + b.z * Math.cos(a), sz = b.s * (soup ? 0.95 : 1); this.bits.setMatrixAt(i, M.compose(V(x, (b.y > 0 ? TOP + 0.06 : base.position.y) + fl + b.y, base.position.z + z), Q.setFromEuler(E.set(b.r, b.r * 0.7, 0)), V(sz, sz * 0.8, sz))); }); this.bits.instanceMatrix.needsUpdate = true;
    if (cookOn && Math.random() < dt * 9) this.steam.burst(V(rand(-0.15, 0.15), TOP + 0.32, FZ), 1, [0xffffff], 0.25, { up: 0.7, g: -0.4, life: 1.1, size: rand(0.6, 1.3) });
    // 鹽
    const sk = this.saltHand || m.hand; this.shaker.visible = s === 'salt'; if (this.shaker.visible) { const p = V(side(sk) * 0.1, TOP + 0.5 + clamp(m[sk].y, -0.3, 0.5) * 0.24, FZ - 0.04); this.shaker.position.copy(p); H[sk] = p.clone().add(V(side(sk) * 0.03, 0, -0.05)); }
    // 上菜
    const show = this.state === 'show'; this.plate.visible = this.plate.children.length > 0 && s === 'serve'; if (this.plate.visible) { const up = clamp(((m.R.y + m.L.y) / 2 + 0.4) / 0.8, 0, 1); this.lift = damp(this.lift, show ? 1.05 : up * 0.7, 9, dt); this.plate.position.set(this.x, TOP + 0.02 + this.lift * 0.98, FZ - this.lift * 0.2); this.plate.rotation.set(show ? 0.42 : 0.1, show ? Math.sin(t * 5) * 0.2 : 0, 0); for (const q of ['R', 'L']) H[q] = this.plate.position.clone().add(V(side(q) * 0.25, 0.02, -0.03)); } else this.lift = 0;
    // 人：畫面右邊的手 = 玩家的右手
    mirror(this.pp, m.pose); const px = this.x + (s === 'chop' ? -ch * 0.12 : 0), pz = -0.02, py = show ? Math.abs(Math.sin(t * 9)) * 0.06 : 0; for (let i = 25; i < 33; i++) this.pp[i].y = Math.min(this.pp[i].y, i < 27 ? -0.42 : -0.85);
    this.hold ??= { R: 0, L: 0 }; this.hp ??= { R: V(0, 1, 0.3), L: V(0, 1, 0.3) }; me.arm = J => { for (const [q, S, El, W] of [['R', 11, 13, 15], ['L', 12, 14, 16]]) { const g = H[q]; this.hold[q] = damp(this.hold[q], g && walk < 0.7 ? 1 : 0, 12, dt); if (g) this.hp[q].copy(g); if (this.hold[q] < 0.02) continue; const p = this.hp[q], loc = V(-(p.x - px), p.y - 0.9 - py, -(p.z - pz)); loc.lerpVectors(J[W], loc, this.hold[q]); ik(J[S], loc, 0.28, 0.27, V(q === 'R' ? -0.7 : 0.7, -0.7, 0.25), J[El], J[W]); } };
    me.g.position.set(px, 0, pz); me.pose(this.pp); me.g.position.y += py; me.head.rotation.set(show ? 0 : s === 'serve' ? -0.1 : -0.42, 0, 0, 'YXZ'); const wide = this.c.stage.camera.aspect > 1.1; this.ticket.visible = wide || !show; this.ticket.position.set(this.camX - (wide ? 1.12 : 0), wide ? 1.78 : 2.2, -0.6);
  }
  camera(dt) { const cam = this.c.stage.camera, tall = cam.aspect < 0.9, d = tall ? 4.6 : 3.7; this.camX = damp(this.camX, this.x * 0.92, 4.5, dt); cam.position.set(this.camX * 0.96, 2.12, d); cam.lookAt(this.camX, 1.4, 0); }
}
