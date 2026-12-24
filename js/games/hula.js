import { THREE, mat, shiny, flat, paint, glow, beam, ground, rand, mesh, clamp, damp, Particles, Avatar } from '../stage.js';
import { P, newPose, makePose, ik } from '../pose.js';

// 每次左右換邊會補充能量，能量歸零圈就掉。撐越久圈越多，也越耗能量。
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z), D = 12, TIME = 60, MAX = 5, TAU = Math.PI * 2;
const LEVEL = [{ decay: 0.2, add: 8 }, { decay: 0.3, add: 8 }, { decay: 0.42, add: 7 }];
const COLORS = [['#ffd21f', '#ff4a1c'], ['#ff6fa8', '#ffffff'], ['#19c8ff', '#14213d'], ['#3dff7c', '#ffffff'], ['#b98bff', '#ffd21f']];
const SIDE = ['左邊', '右邊'], KNEE = V(0, 0, -1), SYNC = 0.09;

const stripes = ([a, b]) => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 4; const g = c.getContext('2d'); g.fillStyle = a; g.fillRect(0, 0, 64, 4); g.fillStyle = b; g.fillRect(0, 0, 26, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = 10; t.colorSpace = THREE.SRGBColorSpace; return t;
};

class Player {
  constructor(i, sc, ar) {
    this.i = i; this.sc = sc; this.pts = 0; this.ar = ar; this.e = 0.7; this.phi = i * Math.PI; this.turns = 0; this.n = 0; this.best = 1; this.drops = 0; this.steady = 0; this.down = 0;
    this.pos = V(0, 0); this.s = 1.7; this.fall = 0; this.kickAt = -9; this.dir = 0; this.ext = 0; this.last = 0; this.dev = 0; this.placed = false;
    this.hoops = COLORS.map((_, k) => {
      const g = new THREE.Group(), r = mesh(new THREE.TorusGeometry(1, 0.05, 16, 96), shiny(0xffffff, 0.18, { map: stripes(COLORS[(k + i) % MAX]) }), null, false); r.rotation.x = Math.PI / 2; g.add(r); g.ring = r; g.visible = false; sc.add(g); return g;
    });
    if (ar) { // 看不見的身體，用來遮住圈的後半邊
      this.body = mesh(new THREE.CylinderGeometry(0.25, 0.27, 3, 20), flat(0xffffff, { colorWrite: false }), null, false); this.body.renderOrder = -1; sc.add(this.body);
    } else {
      this.me = new Avatar(i ? { shirt: 0xff6fa8, pants: 0x3a2a5a, hair: 0x5a3018 } : { shirt: 0xffd21f, pants: 0x14213d }); this.p = newPose(); sc.add(this.me.g);
    }
    this.show(1);
  }
  show(n) { this.n = n; this.hoops.forEach((h, k) => { h.visible = k < n; }); }
  // 找左右擺動的折返點；回傳這次擺動的幅度（0 = 沒有折返）
  swing(x, min) {
    if (!this.dir) { this.dir = 1; this.ext = this.last = x; return 0; }
    if ((x - this.ext) * this.dir > 0) { this.ext = x; return 0; }
    if (Math.abs(x - this.ext) < min * 0.4) return 0;
    const d = Math.abs(this.ext - this.last); this.last = this.ext; this.dir *= -1; this.ext = x; return d >= min ? d : 0;
  }
}

export default class Hula {
  get points() { return this.pl[0].pts; }
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; this.duo = c.players === 2; c.motions.forEach(p => { p.touchStyle = 'both'; }); this.ar = m.mode === 'camera';
    s.light({ amb: 2.1, sun: 1.8, dir: [-3, 9, 7], area: 8 }); s.setFov(45); s.camera.position.set(0, 0, D); s.camera.lookAt(0, 0, 0);
    if (!this.ar) {
      s.sky('#0c5f7c', '#7fe3d0', 0, 0, { sun: null, clouds: 0 }); const cols = ['#ff6fa8', '#ffd21f', '#19c8ff', '#3dff7c', '#b98bff', '#ff8a3c'];
      sc.add(ground(60, 24, 0xffffff, [0, -3.62, -4], paint(512, 512, (g, w) => { for (let x = 0; x < 8; x++) for (let y = 0; y < 8; y++) { g.fillStyle = cols[(x * 5 + y * 3) % 6]; g.fillRect(x * 64 + 3, y * 64 + 3, 58, 58); g.fillStyle = '#ffffff44'; g.fillRect(x * 64 + 3, y * 64 + 3, 58, 24); } }, [4, 2])));
      for (let i = 0; i < 7; i++) sc.add(beam(cols[i % 6], 2.6, 14, [(i - 3) * 3.2, 7, -5], [(i - 3) * 2 + (i % 2 ? 1.5 : -1.5), -3.6, -5], 0.3)); for (let i = 0; i < 40; i++) sc.add(glow(cols[i % 6], rand(0.3, 1), [rand(-13, 13), rand(-2.5, 6), rand(-10, -6)], 0.55));
    } else s.sun.castShadow = false;
    this.pl = Array.from({ length: c.players }, (_, i) => new Player(i, sc, this.ar)); this.fx = new Particles(sc, 200, 0.09);
    this.t = 0; this.left = TIME; this.lastSec = TIME; this.sync = 0; this.syncs = 0; this.hudAt = 0; this.tip = null; this.hud();
  }
  hud() {
    const time = { k: '時間', v: Math.ceil(Math.max(0, this.left)), s: '秒' }, cell = (p, k) => ({ k, v: p.turns, s: '圈', bar: p.e });
    const [a, b] = this.pl; this.c.hud.score(this.duo ? [{ k: SIDE[0], v: a.pts, bar: a.e }, time, { k: SIDE[1], v: b.pts, bar: b.e }] : [cell(a, '轉了'), time, { k: '總分', v: a.pts }]);
  }
  say(t) { if (t !== this.tip) { this.tip = t; this.c.hud.hint(t); } }
  // 鏡頭畫面（0–1）→ 遊戲平面，和 object-fit: cover 的裁切一致
  place(p, b, dt) {
    const cam = this.c.stage.camera, H = Math.tan(cam.fov * Math.PI / 360) * D, W = H * cam.aspect;
    if (this.ar) {
      if (!b.scale) return; const v = this.c.motion.video, va = v.videoWidth / v.videoHeight, sa = innerWidth / innerHeight, kx = Math.max(1, va / sa), ky = Math.max(1, sa / va);
      const to = V((b.cx - 0.5) * kx * 2 * W, (0.5 - b.cy) * ky * 2 * H), k = p.placed ? 1 - Math.exp(-30 * dt) : 1; p.pos.lerp(to, k); p.s += (b.scale * ky * 2 * H - p.s) * (p.placed ? 1 - Math.exp(-6 * dt) : 1); p.placed = true;
      p.body.position.copy(p.pos).add(V(0, -0.6 * p.s, 0)); p.body.scale.set(p.s, p.s, p.s * 0.7); return;
    }
    const g = p.me.g, sc = 3.3, x = this.duo ? (p.i ? 1 : -1) * Math.min(3.4, W * 0.5) : 0; p.s = 0.47 * sc; p.dev = damp(p.dev, clamp(b.x, -0.32, 0.32), 22, dt);
    const o = p.p, d = p.dev * 0.5, a = Math.sin(this.t * 3 + p.i) * 0.05; makePose(o, { hr: [0.62 - d, 0.5 + a, -0.05], hl: [-0.62 - d, 0.5 - a, -0.05], lean: -d * 1.6 });
    ik(o[P.hipL], V(-0.17 - d, -0.85), 0.44, 0.44, KNEE, o[P.knL], o[P.anL]); ik(o[P.hipR], V(0.17 - d, -0.85), 0.44, 0.44, KNEE, o[P.knR], o[P.anR]);
    p.me.pose(o); g.scale.setScalar(sc); g.position.set(x + d * sc, -3.6, 0); p.pos.set(g.position.x, -3.6 + p.me.hipY * sc, 0);
  }
  update(dt) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, live = this.left > 0; this.left -= dt;
    const missing = this.pl.find(p => !m.bodies[p.i].seen);
    for (const p of this.pl) {
      const b = m.bodies[p.i]; this.place(p, b, dt);
      if (!b.seen || !live) { if (!b.seen) p.dir = 0; this.draw(p, b.seen ? 0.6 : 0, dt); continue; }
      const amp = p.swing(b.x, (this.ar ? 0.07 : 0.1) / (this.ar ? m.sensitivity : 1));
      if (amp && t - p.kickAt > 0.1) { if (!p.down) p.e = Math.min(1, p.e + clamp(amp / 0.22, 0.4, 1) * 0.2); p.kickAt = t; if (this.duo) this.beat(p, t); }
      if (p.down) { p.down -= dt; if (p.down <= 0) { p.down = 0; p.e = 0.6; p.steady = 0; p.show(1); sfx.select(); } this.draw(p, 0, dt); continue; }
      p.e -= this.lv.decay * (1 + 0.35 * t / TIME) * (1 + (p.n - 1) * 0.06) * clamp((t - 1) / 2, 0, 1) * dt; p.steady += dt;
      if (p.e <= 0) { this.drop(p); continue; }
      const w = this.draw(p, 0.7 + 1.3 * p.e, dt);
      if (w) { p.turns += w; p.pts += 5 * p.n * w; sfx.hoop(p.n); }
      if (p.n < MAX && p.steady > this.lv.add && p.e > 0.35) {
        p.steady = 0; p.show(p.n + 1); p.best = Math.max(p.best, p.n); sfx.gate(); hud.toast(`${p.n} 個圈`, this.duo ? `${SIDE[p.i]}加一圈` : '再加一圈', 'good'); this.fx.burst(p.pos, 26, [0xffd21f, 0xff6fa8, 0xffffff], 5, { size: 1.2 });
      }
    }
    if (live) {
      const weak = this.pl.find(p => !p.down && p.e < 0.3);
      this.say(missing ? (this.duo ? `${SIDE[missing.i]}的人請站回鏡頭前` : '請站回鏡頭前') : t < 5 ? (this.ar ? '腰左右搖起來' : this.duo ? '兩個人各用一根手指，在自己那邊左右滑' : '手指左右來回滑') : weak ? `${this.duo ? SIDE[weak.i] : ''}快搖，圈要掉了` : '');
    } else this.say('');
    const sec = Math.ceil(this.left); if (sec !== this.lastSec) { this.lastSec = sec; if (sec <= 5 && sec > 0) sfx.tick(); if (sec === 0) sfx.whistle(); }
    if (t > this.hudAt) { this.hudAt = t + 0.15; this.hud(); }
    this.fx.update(dt); stage.camera.position.set(0, 0, D);
    if (this.left <= -1 && !this.over) this.end();
  }
  // 兩人幾乎同時換邊就累積默契
  beat(p, t) {
    const o = this.pl[1 - p.i]; if (t - o.kickAt > SYNC) { if (t - o.kickAt > 0.2) this.sync = Math.max(0, this.sync - 1); return; }
    if (++this.sync < 6) return; this.sync = 0; this.syncs++; this.pl.forEach(q => { q.pts += 50; }); this.c.sfx.gate(); this.c.hud.toast('默契十足', '兩人各 +50', 'good');
    for (const q of this.pl) this.fx.burst(q.pos, 14, [0x3dff7c, 0xffffff], 4);
  }
  drop(p) { const { sfx, hud } = this.c; p.e = 0; p.drops++; p.down = 1.5; p.fall = 0.01; sfx.crash(); sfx.aww(); hud.toast('圈掉了', this.duo ? `${SIDE[p.i]}馬上再來` : '馬上再來', 'bad'); }
  // 畫出圈並推進轉動；回傳這一幀完成幾圈
  draw(p, speed, dt) {
    const a = p.phi; p.phi += speed * TAU * dt; const s = p.s, low = 1 - p.e, r = 0.86 * s;
    p.fall = p.down ? Math.min(1, p.fall + dt * 2.6) : Math.max(0, p.fall - dt * 3);
    p.hoops.forEach((h, k) => {
      if (!h.visible) return; const f = p.fall * p.fall, ph = p.phi - k * 0.55, off = r * 0.34 * (1 - f), y = (0.2 + (k - (p.n - 1) / 2) * 0.17 - low * low * 0.35) * s, tilt = (0.06 + low * 0.16) * (1 - f);
      h.position.set(p.pos.x + Math.cos(ph) * off, p.pos.y + y + (-1.75 * s + k * 0.1 * s - y) * f, Math.sin(ph) * off * 0.7); h.scale.setScalar(r);
      h.rotation.set(0.3 + Math.sin(ph) * tilt, 0, Math.cos(ph) * tilt); h.ring.rotation.z = p.phi * 0.8 + k;
    });
    return Math.floor(p.phi / TAU) - Math.floor(a / TAU);
  }
  end() {
    this.over = true; const [a, b] = this.pl, s = a.pts, win = s >= 650, rows = p => [['轉了', `${p.turns} 圈`], ['同時最多', `${p.best} 個`], ['掉圈', `${p.drops} 次`]];
    this.c.finish(this.duo
      ? { win: a.pts === b.pts ? -1 : a.pts > b.pts ? 0 : 1, duo: this.pl.map(p => ({ score: p.pts, stats: [...rows(p), ['默契', `${this.syncs} 次`]] })) }
      : { win, score: s, title: s >= 1200 ? '呼拉圈達人' : win ? '越搖越順' : '腰還沒熱開', stats: rows(a) });
  }
}
