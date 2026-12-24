// 籃球與三分球大賽共用：球館、籃框、球
import { THREE, mat, shiny, flat, box, ground, mesh, rand, clamp, crowd, paint, grain, glow, beam, sign } from './stage.js';
import { fuse } from './props.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
export const RIM = V(0, 3.05, -6), BALL = 0.122, ARC = 6.75;

export function makeHoopBall(money = false) {
  const t = paint(256, 128, (g, w, h) => { if (money) ['#1c6fe0', '#ffffff', '#e8301f', '#ffffff'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * w / 4, 0, w / 4 + 1, h); }); else { g.fillStyle = '#e8762a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1800; i++) { g.fillStyle = i % 2 ? '#c95c18' : '#f59348'; g.fillRect(rand(0, w), rand(0, h), 1.6, 1.6); } } g.strokeStyle = '#2a1a14'; g.lineWidth = 4; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke(); } g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); });
  return mesh(new THREE.SphereGeometry(BALL, 26, 18), shiny(0xffffff, 0.6, { map: t }));
}

/** 球館。籃框在 z = -6，鏡頭從 +z 看過去；duo 時身後也有看台 */
export function arena(st, sc, title, both = false) {
  st.sky('#0c0f22', '#2a2350', 24, 74, { night: true, sun: null, clouds: 0 }); st.light({ sky: 0xfff4e4, ground: 0x9a6a3a, amb: 1.4, sun: 2.6, dir: [3, 13, 5], area: 9, center: [0, 0, -1] });
  const wood = paint(512, 512, (g, w, h) => { for (let x = 0; x < 16; x++) for (let y = 0; y < 5; y++) { const k = (x * 7 + y * 3) % 5; g.fillStyle = ['#e3aa62', '#dba057', '#e8b26c', '#d8994f', '#e0a55c'][k]; const o = (x * 37) % 100; g.fillRect(x * 32, y * 110 - o, 31, 109); g.fillRect(x * 32, y * 110 - o + 550, 31, 109); } g.globalAlpha = 0.1; g.fillStyle = '#7a4414'; for (let i = 0; i < 500; i++) g.fillRect(rand(0, w), rand(0, h), 1, rand(20, 80)); }, [5, 6]);
  const fl = mesh(new THREE.PlaneGeometry(20, 30), shiny(0xffffff, 0.32, { map: wood, envMapIntensity: 0.7 }), [0, 0, 2], false); fl.rotation.x = -PI / 2; fl.receiveShadow = true; sc.add(fl, ground(90, 90, 0x1a1a38, [0, -0.03, 0]));
  const G = new THREE.Group(), line = (w, d, x, z) => G.add(ground(w, d, 0xffffff, [x, 0.008, z])), arc = (r0, r1, a, len, x, z, c = 0xffffff) => { const o = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 64, 1, a, len), mat(c)); o.rotation.x = -PI / 2; o.position.set(x, 0.009, z); G.add(o); };
  const paintC = ground(4.9, 5.8, 0xd8392a, [0, 0.004, -4.7]); G.add(paintC, ground(1.9, 24, 0xd8392a, [-9, 0.004, 2]), ground(1.9, 24, 0xd8392a, [9, 0.004, 2])); line(15.2, 0.07, 0, -7.6); for (const x of [-7.6, 7.6]) line(0.07, 22, x, 3.4); for (const x of [-2.45, 2.45]) line(0.06, 5.8, x, -4.7); line(4.9, 0.06, 0, -1.8); arc(1.77, 1.83, PI, PI, 0, -1.8); arc(1.77, 1.83, 0, PI, 0, -1.8);
  const lim = 6.6, a0 = Math.acos(lim / ARC); arc(ARC - 0.035, ARC + 0.035, PI + a0, PI - 2 * a0, 0, -6); for (const s of [-1, 1]) line(0.07, 1.6 + ARC * Math.sin(a0), s * lim, -7.6 + (1.6 + ARC * Math.sin(a0)) / 2); line(15.2, 0.07, 0, 6.4); arc(1.76, 1.84, 0, PI * 2, 0, 6.4);
  const lg = sign('動動', 3, 1.4, { fg: '#d8392a', size: 0.86 }); lg.rotation.x = -PI / 2; lg.position.set(0, 0.012, 6.4); G.add(lg);
  // 籃架
  const pad = shiny(0x1c3f9f, 0.5), arm = shiny(0xdde3ee, 0.3); G.add(box(1.3, 1.1, 1.3, 0x1c3f9f, [0, 0.55, -10]), mesh(new THREE.BoxGeometry(0.34, 2.9, 0.34), pad, [0, 2, -9.5])); const a1 = mesh(new THREE.BoxGeometry(0.2, 0.2, 3), arm, [0, 3.45, -8.1]); a1.rotation.x = 0.03; G.add(a1); G.add(mesh(new THREE.TorusGeometry(0.235, 0.02, 10, 36).rotateX(PI / 2), shiny(0xff5a1f, 0.3), [0, RIM.y, RIM.z]), box(0.16, 0.05, 0.2, 0xff5a1f, [0, RIM.y - 0.02, -6.32]), box(1.9, 0.1, 0.12, 0x1c3f9f, [0, 2.86, -6.44]));
  sc.add(fuse(G)); const glass = mesh(new THREE.BoxGeometry(1.86, 1.1, 0.04), shiny(0xcfe6ff, 0.04, { transparent: true, opacity: 0.28 }), [0, 3.42, -6.43], false); sc.add(glass);
  for (const [w, h, x, y] of [[1.86, 0.05, 0, 3.95], [1.86, 0.05, 0, 2.9], [0.05, 1.1, -0.91, 3.42], [0.05, 1.1, 0.91, 3.42], [0.62, 0.045, 0, 3.6], [0.62, 0.045, 0, 3.16], [0.045, 0.46, -0.3, 3.38], [0.045, 0.46, 0.3, 3.38]]) sc.add(mesh(new THREE.PlaneGeometry(w, h), flat(0xffffff), [x, y, -6.405], false));
  // 籃網：進球時會甩
  const n = 12, rows = 6, pos = new Float32Array(n * rows * 2 * 2 * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const net = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff })); net.frustumCulled = false; net.position.copy(RIM); sc.add(net); let kick = 0, ph = 0;
  const pt = (i, r) => { const a = (i + (r % 2) * 0.5) / n * PI * 2, u = r / rows, w = Math.sin(ph * 14 - u * 3) * kick, R = 0.225 * (1 - u * 0.45) * (1 + w * 0.35 * u); return [Math.cos(a) * R, -u * 0.44 * (1 - w * 0.4), Math.sin(a) * R]; }, draw = () => { let k = 0; for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) for (const j of [r % 2 ? 0 : -1, r % 2 ? 1 : 0]) { pos.set(pt(i, r), k); pos.set(pt(i + j, r + 1), k + 3); k += 6; } geo.attributes.position.needsUpdate = true; }; draw();
  // 計分大螢幕、燈
  const ends = both ? [-1, 1] : [-1]; for (const d of ends) { const s = sign(title, 10, 2.3, { fg: '#ffd21f', glow: true }), z = d > 0 ? 21 : -19.6; s.position.set(0, 7.6, z); if (d > 0) s.rotation.y = PI; s.material.fog = false; const b = box(10.8, 2.9, 0.3, 0x14101f, [0, 7.6, z + d * 0.2], false); b.material.fog = false; sc.add(b, s); for (const x of [-6, -2, 2, 6]) { const c = Math.abs(x) > 4 ? 0x7a9aff : 0xffe6b8; sc.add(glow(c, 3, [x, 9, d * 7 - 1], 0.8), beam(c, 2.4, 9, [x, 9, d * 7 - 1], [x * 0.5, 0, d * 3 - 1], 0.13)); } ['加油', '動動籃球賽', '投進它'].forEach((t, i) => { const k = sign(t, 5.4, 0.9, { bg: ['#1c6fe0', '#14162b', '#e8431f'][i] }); k.position.set((i - 1) * 5.7, 0.46, d > 0 ? 15 : -12.2); if (d > 0) k.rotation.y = PI; sc.add(k); }); }
  const R = ends.map(d => ({ from: d > 0 ? [11, 16.4] : [-11, -13.4], to: d > 0 ? [-11, 16.4] : [11, -13.4], y: 0.4, steps: 7, back: [0, d] })); for (const x of [-1, 1]) R.push({ from: [x * 11, x * 12], to: [x * 11, -x * 12], y: 0.4, steps: 6, back: [x, 0] }); const cr = crowd(sc, R, { base: 0x3a2a66 });
  return { cheer: v => cr.cheer(v), swish() { kick = 1; ph = 0; }, update(dt, t) { cr.update(dt, t); if (kick > 0.01) { ph += dt; kick *= Math.exp(-3.2 * dt); draw(); } } };
}

/** 投籃的拋物線；make = 空心進，否則打到籃框彈開 */
export class Flight {
  constructor(a, make, T = 1.15) { this.a = a.clone(); this.make = make; this.T = T; this.t = 0; const s = rand(0, 7); this.b = make ? RIM.clone().setY(RIM.y + 0.02) : RIM.clone().add(V(Math.cos(s) * 0.24, 0.13, Math.abs(Math.sin(s)) * 0.24)); this.h = clamp(4.9 * T * T * 0.25 + 0.75, 1.1, 2.4); this.v = null; this.hit = false; }
  update(dt, p) {
    this.t += dt; const u = this.t / this.T; if (u < 1) { p.lerpVectors(this.a, this.b, u); p.y += 4 * this.h * u * (1 - u); return ''; }
    if (!this.v) { p.copy(this.b); this.v = this.make ? V(0, -2.6, 0) : V((this.b.x - RIM.x) * 7, 2.3, 1.2 + (this.b.z - RIM.z) * 5); return this.make ? 'in' : 'out'; }
    this.v.y -= 9.8 * dt; p.addScaledVector(this.v, dt); if (p.y < BALL) { p.y = BALL; this.v.y *= -0.68; this.v.x *= 0.8; this.v.z *= 0.8; return this.v.y > 0.6 ? 'floor' : ''; } return '';
  }
}
