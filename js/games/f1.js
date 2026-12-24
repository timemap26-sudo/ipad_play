import { THREE, shiny, mat, box, mesh, clamp, sign } from '../stage.js';
import { Race } from '../racing.js';
import { fuse } from '../props.js';

const PI = Math.PI;
/** 一級方程式賽車：車頭朝 -z */
export function car(color, no = 1) {
  const g = new THREE.Group(), C = shiny(color, 0.18, { metalness: 0.15 }), K = shiny(0x171a24, 0.4), W = shiny(0xffffff, 0.3), put = (geo, m, pos, rot, sc) => { const o = mesh(geo, m, pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); g.add(o); return o; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  put(B(1.5, 0.06, 3.3), K, [0, 0.12, 0.1]); put(new THREE.CylinderGeometry(0.24, 0.42, 1.9, 20), C, [0, 0.36, -0.7], [-PI / 2, 0, 0], [1, 1, 0.72]); put(new THREE.CylinderGeometry(0.1, 0.24, 1.25, 20), W, [0, 0.31, -2.2], [-PI / 2 - 0.04, 0, 0], [1.1, 1, 0.65]); // 車鼻
  put(new THREE.SphereGeometry(0.44, 24, 16), C, [0, 0.42, 0.45], null, [1, 0.78, 1.9]); put(new THREE.CylinderGeometry(0.07, 0.3, 1.7, 18), C, [0, 0.62, 1.15], [PI / 2 + 0.1, 0, 0], [0.8, 1, 1.25]); put(new THREE.CylinderGeometry(0.13, 0.17, 0.32, 14), K, [0, 0.92, 0.42], [PI / 2, 0, 0]); put(B(0.03, 0.42, 0.85), W, [0, 0.86, 1.3], [-0.16, 0, 0]);
  for (const s of [-1, 1]) {
    put(new THREE.SphereGeometry(0.36, 20, 14), C, [s * 0.52, 0.34, 0.55], null, [0.85, 0.72, 2.5]); put(B(0.2, 0.2, 0.05), K, [s * 0.55, 0.4, -0.32]); put(B(0.05, 0.12, 1.5), W, [s * 0.79, 0.24, 0.55]);
    put(B(0.03, 0.26, 0.55), C, [s * 0.98, 0.2, -2.62]); put(B(0.04, 0.62, 0.62), C, [s * 0.52, 0.78, 2.08]); // 前後翼端板
    for (const [z, y] of [[-1.55, 0.34], [1.62, 0.36]]) for (const d of [-0.16, 0.16]) put(new THREE.CylinderGeometry(0.018, 0.018, 0.72, 6), K, [s * 0.5, y, z + d], [0, 0, PI / 2 + s * 0.05]);
    put(B(0.16, 0.08, 0.05), K, [s * 0.52, 0.66, -0.42]); put(new THREE.CylinderGeometry(0.012, 0.012, 0.25, 6), K, [s * 0.42, 0.6, -0.42], [0, 0, PI / 2]);
  }
  put(B(1.96, 0.035, 0.34), W, [0, 0.12, -2.7]); put(B(1.9, 0.03, 0.2), C, [0, 0.2, -2.5], [0.25, 0, 0]); put(B(1.02, 0.05, 0.34), C, [0, 1.06, 2.05], [0.2, 0, 0]); put(B(1.02, 0.04, 0.2), W, [0, 0.95, 1.9], [0.1, 0, 0]); put(B(0.1, 0.5, 0.1), K, [0, 0.7, 2]); put(B(0.12, 0.1, 0.05), shiny(0xff2010, 0.3, { emissive: 0xaa1000 }), [0, 0.36, 2.2]);
  // 駕駛、護頸、光環（Halo）
  put(new THREE.SphereGeometry(0.17, 24, 18), shiny(0xffd21f, 0.12), [0, 0.76, 0.02]); put(new THREE.SphereGeometry(0.174, 22, 10, PI * 1.1, PI * 0.8, 1.2, 0.55), shiny(0x14162b, 0.05, { metalness: 0.5 }), [0, 0.765, 0]); const halo = put(new THREE.TorusGeometry(0.3, 0.03, 10, 28, PI), K, [0, 0.86, 0.05], [PI / 2, 0, PI]); halo.scale.set(1, 1.35, 1); put(new THREE.CylinderGeometry(0.02, 0.028, 0.36, 8), K, [0, 0.7, -0.38], [-0.35, 0, 0]);
  for (const s of [-1, 1]) { const n = sign(`${no}`, 0.42, 0.42, { fg: '#fff' }); n.position.set(s * 0.835, 0.4, 0.6); n.rotation.y = s * PI / 2; g.add(n); } const body = fuse(g), out = new THREE.Group(); out.add(body);
  const wheel = (x, z, r, w) => { const h = new THREE.Group(), t = new THREE.Group(), R = (geo, m, px) => { const o = mesh(geo, m, [px, 0, 0]); o.rotation.z = PI / 2; t.add(o); }; R(new THREE.CylinderGeometry(r, r, w, 28), shiny(0x15161c, 0.75), 0); for (const s of [-1, 1]) { R(new THREE.TorusGeometry(r * 0.78, 0.014, 6, 30).rotateX(PI / 2), shiny(0xffd21f, 0.5), s * w * 0.505); R(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.02, 24), shiny(0x4a5061, 0.25, { metalness: 0.6 }), s * w * 0.5); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, o = mesh(new THREE.BoxGeometry(0.02, r * 1, 0.05), shiny(0xd9dfeb, 0.25), [s * w * 0.52, Math.cos(a) * r * 0.26, Math.sin(a) * r * 0.26], false); o.rotation.x = a; o.scale.y = 0.5; t.add(o); } } const f = fuse(t); h.add(f); h.position.set(x, r, z); out.add(h); return { h, f, r }; };
  return { body: out, wheels: [wheel(-0.86, -1.6, 0.34, 0.32), wheel(0.86, -1.6, 0.34, 0.32), wheel(-0.84, 1.62, 0.36, 0.42), wheel(0.84, 1.62, 0.36, 0.42)] };
}

const K = {
  name: 'F1', laps: 3, vmax: 74, kmh: 4.4, acc: 24, brake: 42, grip: 15, push: 0.215, size: [5, 2], sound: 'car', view: [2.5, 6.4, 11], roll: 0.035, par: 130, hint: '雙手像握方向盤，轉動雙手轉彎；紅燈熄滅時往前一推起跑',
  track: [[0, 0], [0, -150], [6, -250], [50, -300], [104, -276], [120, -214], [166, -180], [228, -206], [282, -180], [288, -110], [244, -66], [196, -40], [190, 20], [226, 70], [212, 132], [150, 152], [98, 118], [70, 150], [30, 160], [4, 110]],
  sky: ['#1f7fe0', '#cfeafb', 90, 520, { clouds: 26, sun: 0.1, sunY: 0.36 }], light: { sky: 0xffffff, ground: 0x7a9a5a, amb: 1.5, sun: 2.6, dir: [-8, 14, 6], area: 13 },
  grass: ['#5cb84a', ['#3f9a3a', '#86d068', '#4fae44']], run: ['#e6d2a2', ['#cfb880', '#f4e6c0'], [0xe6d2a2, 0xcfb880, 0xfff0c8]], kerb: '#e8301f', trees: [0x3f8f45, 0x5aa550, 0x2f7a48, 0x78b84a], house: [0xf4ead2, 0xf0d0b0, 0xdfe6ee, 0xf6c9a8], hills: [0x7fb890, 0xa4cfc0],
  car: p => car(p.color, (p.i ?? p.slot + 4) + 1),
  // 兩隻手的連線就是方向盤：右手往下 = 右轉
  input({ m }) { if (m.mode === 'touch') return { steer: clamp((m.ptr.x - 0.5) * 2.8, -1, 1), brake: m.ptr.y > 0.84 }; const dx = Math.max(0.3, m.R.x - m.L.x), a = Math.atan2(m.L.y - m.R.y, dx); return { steer: clamp((Math.abs(a) < 0.05 ? 0 : a) / 0.72, -1, 1), brake: (m.R.y + m.L.y) / 2 < -0.62 }; },
  pose(p, dt) { p.wheels.forEach((w, i) => { w.f.rotation.x -= p.v * dt / w.r; if (i < 2) w.h.rotation.y = -p.steer * 0.42; }); const b = p.body.children[0]; b.position.y = Math.sin(p.s * 0.9) * 0.008 * Math.min(1, p.v / 30); b.rotation.z = p.steer * 0.025 * Math.min(1, p.v / 40); b.rotation.x = p.brake || p.lift ? 0.012 : 0; },
};
export default class F1 extends Race { constructor(c) { super(c, K); } }
export { F1 as Versus };
