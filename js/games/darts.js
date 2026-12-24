import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, paint, glow, beam, sign, FONT, Particles, Impact } from '../stage.js';
import { Aim, Throw } from '../aim.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), BZ = -5, BY = 1.75, ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];
const LEVEL = [{ sc: 0.035, sway: 0.01 }, { sc: 0.065, sway: 0.025 }, { sc: 0.085, sway: 0.045 }], TOTAL = 15;
/** 半徑 1 = 兩倍環外緣。回傳 [分數, 名稱] */
export function scoreAt(x, y) {
  const r = Math.hypot(x, y); if (r < 0.055) return [50, '紅心']; if (r < 0.12) return [25, '外紅心']; if (r > 1) return [0, '脫靶'];
  const n = ORDER[Math.floor(((Math.atan2(x, y) / (Math.PI * 2) + 1 + 0.025) % 1) * 20)]; return r > 0.93 ? [n * 2, `兩倍 ${n}`] : r > 0.57 && r < 0.645 ? [n * 3, `三倍 ${n}`] : [n, `${n} 分`];
}
const board = () => paint(1024, 1024, g => {
  const C = 512, R = 400, arc = (a, r0, r1, c) => { g.fillStyle = c; g.beginPath(); g.arc(C, C, r1 * R, a - Math.PI / 20, a + Math.PI / 20); g.arc(C, C, r0 * R, a + Math.PI / 20, a - Math.PI / 20, true); g.fill(); g.strokeStyle = '#c9ccd4'; g.lineWidth = 2.5; g.stroke(); };
  g.fillStyle = '#101014'; g.beginPath(); g.arc(C, C, 510, 0, 7); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 72px ${FONT}`;
  ORDER.forEach((n, i) => { const a = i / 20 * Math.PI * 2 - Math.PI / 2, o = i % 2; arc(a, 0.12, 1, o ? '#f3e3bd' : '#1b1b20'); arc(a, 0.57, 0.645, o ? '#15924e' : '#d8232a'); arc(a, 0.93, 1, o ? '#15924e' : '#d8232a'); g.fillStyle = '#fff'; g.fillText(n, C + Math.cos(a) * R * 1.13, C + Math.sin(a) * R * 1.13 + 4); });
  for (const [r, c] of [[0.12, '#15924e'], [0.055, '#d8232a']]) { g.fillStyle = c; g.beginPath(); g.arc(C, C, r * R, 0, 7); g.fill(); g.stroke(); }
});
export function dart(color) {
  const g = new THREE.Group(), cyl = (a, b, l, m, z) => { const o = mesh(new THREE.CylinderGeometry(a, b, l, 12), m, [0, 0, z]); o.rotation.x = Math.PI / 2; g.add(o); }; // 針尖在原點，朝 -z
  cyl(0.007, 0.001, 0.14, shiny(0xd9dde6, 0.2, { metalness: 0.7 }), 0.06); cyl(0.022, 0.018, 0.2, shiny(0xc9a24a, 0.2, { metalness: 0.7 }), 0.22); cyl(0.01, 0.01, 0.18, shiny(0x22242c, 0.4), 0.4);
  const sh = new THREE.Shape([[0, 0], [0.085, 0.05], [0.085, 0.16], [0, 0.17]].map(p => new THREE.Vector2(...p))), fm = shiny(color, 0.35, { side: THREE.DoubleSide }); for (let i = 0; i < 4; i++) { const f = mesh(new THREE.ShapeGeometry(sh), fm), h = new THREE.Group(); f.rotation.x = Math.PI / 2; h.add(f); h.rotation.z = i * Math.PI / 2; h.position.z = 0.43; g.add(h); } return g;
}

export default class Darts {
  constructor(c) {
    this.c = c; const { stage: s, motion: m } = c, sc = s.scene; this.lv = LEVEL[c.level]; m.touchStyle = 'aim'; this.color = c.i ? 0x2f8bff : 0xff5a36;
    s.light({ sky: 0xffe6c8, ground: 0x5a2f22, amb: 1.25, sun: 2.4, dir: [2.5, 4, 5], area: 4, center: [0, 1.5, BZ] }); s.scene.background = new THREE.Color(0x1d0d10); s.setFov(36);
    const brick = paint(512, 512, (g, w, h) => { g.fillStyle = '#3a1a17'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { g.fillStyle = `hsl(${rand(6, 14)},${rand(44, 58)}%,${rand(27, 38)}%)`; g.fillRect(x * 128 + (y % 2) * 64 + 4, y * 64 + 4, 120, 56); g.fillStyle = '#ffffff12'; g.fillRect(x * 128 + (y % 2) * 64 + 4, y * 64 + 4, 120, 8); } }, [4, 2.4]);
    const wall = mesh(new THREE.PlaneGeometry(14, 8), mat(0xffffff, { map: brick }), [0, 2.6, BZ - 0.18], false); wall.receiveShadow = true; sc.add(wall, box(14, 0.9, 0.2, 0x4a2616, [0, -0.35, BZ - 0.1]), ground(14, 14, 0x5b3320, [0, -0.8, 0]));
    const back = mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.1, 56), shiny(0x2a1712, 0.35), [0, BY, BZ - 0.12]); back.rotation.x = Math.PI / 2; const rim = mesh(new THREE.TorusGeometry(1.55, 0.06, 14, 72), shiny(0xc9a24a, 0.22, { metalness: 0.7 }), [0, BY, BZ - 0.06]); const face = new THREE.Mesh(new THREE.CircleGeometry(1.28, 72), shiny(0xffffff, 0.75, { map: board() })); face.position.set(0, BY, BZ); face.receiveShadow = true; sc.add(back, rim, face);
    // 招牌、壁燈、酒吧小物
    const n1 = sign('飛鏢館', 1.9, 0.62, { fg: '#ffd21f', glow: true }); n1.position.set(0, -0.2, BZ + 0.36); sc.add(n1);
    for (const x of [-2.7, 2.7]) sc.add(mesh(new THREE.ConeGeometry(0.28, 0.34, 22, 1, true), shiny(0xd8232a, 0.3, { side: THREE.DoubleSide }), [x, 3.3, BZ + 0.4]), glow(0xffe0a0, 1.5, [x, 3.12, BZ + 0.4], 0.9), beam(0xffdca0, 0.95, 3.4, [x, 3.3, BZ + 0.3], [x, 0, BZ + 0.2], 0.2));
    for (const [x, col] of [[-2.2, 0x15924e], [-1.95, 0xc9a24a], [2.05, 0xd8232a], [2.3, 0x2f6fd0]]) sc.add(mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.34, 14), shiny(col, 0.12), [x, 0.29, BZ + 0.1]), mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.17, 12), shiny(col, 0.12), [x, 0.54, BZ + 0.1])); sc.add(box(6.6, 0.07, 0.5, 0x6b3a1f, [0, 0.1, BZ + 0.1]));
    this.cur = new THREE.Group(); const cm = this.cm = flat(0xffffff, { depthTest: false, transparent: true }); [[0.075, 0.095], [0, 0.018]].forEach(([a, b]) => { const o = new THREE.Mesh(a ? new THREE.RingGeometry(a, b, 36) : new THREE.CircleGeometry(b, 16), cm); o.renderOrder = 9; this.cur.add(o); }); sc.add(this.cur);
    this.aim = new Aim(m, 'off', { k: 3.4, reach: 0.38 }); this.arm = new Throw(m, { min: 1.7, high: -0.12 }); this.hand = dart(this.color); sc.add(this.hand); this.stuck = []; this.fx = new Particles(sc, 80, 0.03); this.imp = new Impact(sc);
    this.t = 0; this.n = 0; this.pts = 0; this.turn = 0; this.stats = { best: 0, bull: 0, tri: 0 }; this.state = 'ready'; this.at = 0.6; this.hud(); c.hud.hint('一手瞄準，另一手舉到肩旁往前送');
  }
  get points() { return this.pts; }
  hud() { this.c.hud.score([{ k: '輪', v: `${Math.min(5, Math.floor(this.n / 3) + 1)}/5` }, { k: '這輪', v: this.turn }, { k: '總分', v: this.pts }]); }
  update(dt, events) {
    const { motion: m, stage, sfx, hud } = this.c, t = this.t += dt, cam = stage.camera, ready = this.state === 'ready' && t > this.at, sh = this.arm.update(dt, ready ? events : []); this.aim.update(dt, this.arm.moving);
    const a = this.arm.moving ? this.aim.at(0.25) : this.aim, w = this.lv.sway, x = a.x * 1.2 + Math.sin(t * 1.7) * w, y = a.y * 1.2 + Math.cos(t * 2.3) * w; this.cur.visible = this.state === 'ready'; this.cur.position.set(x, BY + y, BZ + 0.06); this.cm.color.set(this.arm.ready || m.mode === 'touch' ? 0x3dff7c : 0xffffff);
    const h = m.dom, s = m.side;
    if (this.state === 'ready') {
      this.hand.visible = true; this.hand.position.set(s * (this.c.players > 1 ? 0.2 : 0.34) + clamp(h.x * 0.1, -0.12, 0.12), BY - 0.36 + clamp(h.y, -0.8, 0.6) * 0.16, 1.2); this.hand.lookAt(this.hand.position.clone().multiplyScalar(2).sub(V(x, BY + y, BZ))); this.hand.scale.setScalar(0.8);
      if (sh && ready) { const p = m.mode === 'touch' ? this.aim.at(0.22) : this.aim.at(0.26), g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75 * this.lv.sc; this.to = V(p.x * 1.2 + g(), BY + p.y * 1.2 + g() - (sh.power < 0.07 ? 0.1 : 0), BZ); this.from = this.hand.position.clone(); this.state = 'fly'; this.t0 = t; sfx.whoosh(); hud.hint(''); }
    } else if (this.state === 'fly') {
      const k = Math.min(1, (t - this.t0) / 0.26); this.hand.position.lerpVectors(this.from, this.to, k); this.hand.position.y += Math.sin(k * Math.PI) * 0.12; this.hand.rotation.set((0.5 - k) * 0.12, 0, k * 5); this.hand.scale.setScalar(0.8 + k * 0.6);
      if (k >= 1) {
        const [p, name] = scoreAt(this.to.x, this.to.y - BY), st = this.stats; this.n++; this.pts += p; this.turn += p; st.best = Math.max(st.best, p); if (p === 50) st.bull++; if (name.startsWith('三倍')) st.tri++; const d = dart(this.color); d.position.copy(this.to); d.rotation.set(rand(-0.1, 0.16), rand(-0.15, 0.15), rand(0, 1)); d.scale.setScalar(1.3); stage.scene.add(d); this.stuck.push(d);
        sfx.thud(); if (p >= 40) { sfx.gate(); stage.shake = 0.3; } this.imp.hit(this.to, p >= 25 ? 0xffd21f : 0xffffff, p >= 25 ? 0.7 : 0.35); this.fx.burst(this.to, p >= 25 ? 20 : 6, [0xffd21f, 0xffffff], 1.6); hud.toast(name, p && !name.includes('分') ? `+${p}` : '', p >= 25 ? 'good' : p ? '' : 'bad'); this.hud(); this.state = 'after'; this.at = t + (this.n % 3 ? 0.75 : 1.6); this.hand.visible = false;
        if (this.n % 3 === 0) setTimeout(() => { if (this.state === 'after') hud.toast(`這輪 ${this.turn} 分`, '', this.turn >= 60 ? 'good' : ''); }, 800);
      }
    } else if (this.state === 'after' && t > this.at) {
      if (this.n >= TOTAL) { this.state = 'end'; const st = this.stats; this.c.finish({ win: this.pts >= 180, title: this.pts >= 320 ? '飛鏢神射手' : this.pts >= 180 ? '準頭不錯' : '多練幾鏢', score: this.pts, stats: [['單鏢最高', st.best], ['紅心', `${st.bull} 次`], ['三倍', `${st.tri} 次`], ['平均', (this.pts / TOTAL).toFixed(1)]] }); return; }
      if (this.n % 3 === 0) { this.stuck.forEach(d => stage.scene.remove(d)); this.stuck = []; this.turn = 0; this.hud(); } this.state = 'ready'; this.at = t + 0.2;
    }
    cam.position.set(a.x * 0.12, BY + 0.05 + a.y * 0.06, 2.4); cam.lookAt(a.x * 0.1, BY + 0.05, BZ); this.fx.update(dt); this.imp.update(dt, cam);
  }
}
