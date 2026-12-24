import { THREE, shiny, box, mesh, clamp, damp, sign, Avatar } from '../stage.js';
import { newPose, makePose, ik } from '../pose.js';
import { Race } from '../racing.js';
import { fuse } from '../props.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 重型機車與騎士：車頭朝 -z，原點在輪胎接地處，傾斜時繞著接地點轉 */
export function bike(color, no = 1) {
  const g = new THREE.Group(), C = shiny(color, 0.16, { metalness: 0.15 }), K = shiny(0x171a24, 0.42), W = shiny(0xffffff, 0.3), S = shiny(0xb9c2d0, 0.22, { metalness: 0.7 }), put = (geo, m, pos, rot, sc) => { const o = mesh(geo, m, pos); if (rot) o.rotation.set(...rot); if (sc) o.scale.set(...sc); g.add(o); return o; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Sp = r => new THREE.SphereGeometry(r, 24, 16);
  put(Sp(0.3), C, [0, 0.62, -0.18], null, [0.66, 1.02, 1.5]); put(Sp(0.24), C, [0, 0.86, -0.56], [0.3, 0, 0], [0.8, 0.82, 1.25]); put(Sp(0.17), shiny(0x9fd8ff, 0.05, { metalness: 0.4, transparent: true, opacity: 0.75 }), [0, 1.03, -0.56], [0.5, 0, 0], [0.8, 0.7, 1.2]); put(Sp(0.2), W, [0, 0.93, -0.02], null, [0.85, 0.65, 1.55]); put(B(0.2, 0.09, 0.62), K, [0, 0.93, 0.42], [-0.16, 0, 0]); put(Sp(0.16), C, [0, 1.0, 0.72], [-0.3, 0, 0], [0.75, 0.5, 1.9]); put(B(0.34, 0.28, 0.6), K, [0, 0.42, 0.1]); put(Sp(0.22), W, [0, 0.4, -0.12], null, [0.85, 0.7, 1.7]);
  for (const s of [-1, 1]) { const f = put(new THREE.CylinderGeometry(0.026, 0.026, 0.72, 10), S, [s * 0.12, 0.62, -0.68], [0.42, 0, 0]); put(B(0.05, 0.08, 0.72), S, [s * 0.13, 0.35, 0.48], [0.05, 0, 0]); put(new THREE.CylinderGeometry(0.02, 0.02, 0.24, 8), K, [s * 0.25, 0.95, -0.5], [0, s * 0.3, PI / 2]); put(B(0.13, 0.05, 0.2), C, [s * 0.24, 0.72, -0.62], [0.1, 0, s * 0.25]); put(new THREE.SphereGeometry(0.045, 12, 8), shiny(0xfffbe0, 0.1, { emissive: 0x998850 }), [s * 0.085, 0.86, -0.835], null, [1.3, 0.7, 0.5]); const n = sign(`${no}`, 0.26, 0.26, { fg: '#fff' }); n.position.set(s * 0.205, 0.66, -0.12); n.rotation.y = s * PI / 2; g.add(n); }
  put(new THREE.CylinderGeometry(0.055, 0.07, 0.62, 16), S, [0.2, 0.5, 0.62], [PI / 2 - 0.35, 0, 0]); put(B(0.07, 0.05, 0.03), shiny(0xff2010, 0.3, { emissive: 0xaa1000 }), [0, 1.0, 1.02]); put(new THREE.TorusGeometry(0.33, 0.03, 8, 20, 1.9), C, [0, 0.32, -0.92], [0, PI / 2, 0], null).rotation.set(0, PI / 2, 0.55, 'YXZ');
  const lean = new THREE.Group(), out = new THREE.Group(); lean.add(fuse(g)); out.add(lean);
  const wheel = z => { const t = new THREE.Group(), tire = mesh(new THREE.TorusGeometry(0.245, 0.085, 14, 34), shiny(0x15161c, 0.7), [0, 0, 0]); tire.rotation.y = PI / 2; t.add(tire); const rim = mesh(new THREE.TorusGeometry(0.18, 0.018, 8, 28), shiny(color, 0.3), [0, 0, 0], false); rim.rotation.y = PI / 2; t.add(rim); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2, o = mesh(B(0.03, 0.18, 0.03), shiny(0xd9dfeb, 0.3), [0, Math.cos(a) * 0.09, Math.sin(a) * 0.09], false); o.rotation.x = a; t.add(o); } const d = mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.07, 22), S, [0, 0, 0], false); d.rotation.z = PI / 2; t.add(d); const f = fuse(t); f.position.set(0, 0.33, z); lean.add(f); return f; };
  const wheels = [wheel(-0.86), wheel(0.72)];
  // 騎士：皮衣、安全帽
  const av = new Avatar({ shirt: color, pants: color, trim: 0xffffff, shoes: 0x171a24, gloves: 0x171a24, hair: 0x171a24, number: { text: `${no}`, color: '#fff' } }); av.grounded = false; av.hand.forEach(h => h.scale.setScalar(0.7)); const hm = shiny(0xffffff, 0.14); av.head.add(mesh(new THREE.SphereGeometry(0.192, 28, 20), hm, [0, 0.01, 0.01]), mesh(new THREE.SphereGeometry(0.196, 26, 10, 0, 7, 0, 0.8), shiny(color, 0.14), [0, 0.01, 0.01]), mesh(new THREE.SphereGeometry(0.197, 24, 10, PI * 1.1, PI * 0.8, 1.25, 0.6), shiny(0x14162b, 0.04, { metalness: 0.6 }), [0, 0.01, 0.005], false));
  av.g.position.set(0, 0.16, 0.42); lean.add(av.g); const pp = newPose();
  av.arm = J => { const H = V(0, 0, 0); for (const [h, k, a, s] of [[23, 25, 27, -1], [24, 26, 28, 1]]) { const out2 = av.knee * s > 0 ? Math.abs(av.knee) : 0; ik(J[h], V(s * (0.2 + out2 * 0.05), -0.62, 0.2), 0.42, 0.42, V(s * (0.35 + out2 * 1.3), 0.15, -1), J[k], J[a]); } for (const [h, e, w, s] of [[11, 13, 15, -1], [12, 14, 16, 1]]) ik(J[h], V(s * 0.27, -0.13, -0.9), 0.28, 0.26, V(s * 1.1, -0.3, 0.3), J[e], J[w]); }; av.knee = 0;
  return { body: out, lean, wheels, av, pp, tk: 0.6 };
}

const K = {
  name: 'MotoGP', laps: 3, vmax: 72, kmh: 4.7, acc: 25, brake: 38, grip: 15.5, push: 0.21, size: [2.6, 1.05], sound: 'bike', view: [2.05, 4.1, 10], roll: 0.13, fov: 60, par: 125, hint: '雙手握把手，身體往左右傾斜過彎，蹲低衝更快；紅燈熄滅時往前一推起跑',
  track: [[0, 0], [0, -130], [-10, -220], [-62, -262], [-116, -232], [-122, -168], [-168, -128], [-232, -146], [-290, -112], [-296, -44], [-246, -10], [-188, -26], [-140, 14], [-152, 78], [-206, 112], [-196, 172], [-128, 190], [-70, 158], [-44, 104], [-6, 92]],
  sky: ['#3a5fc8', '#ffc79a', 90, 480, { clouds: 30, sun: 0.22, sunY: 0.13, cloud: '255,226,205' }], light: { sky: 0xffe6d0, ground: 0x8a7a50, amb: 1.45, sun: 2.7, dir: [-9, 9, 5], area: 11, color: 0xffd2a0 },
  grass: ['#8fae4a', ['#6f9438', '#b8cc6a', '#a08a48']], run: ['#d9c8a0', ['#c2ad7c', '#efe0ba'], [0xd9c8a0, 0xc2ad7c, 0xfff0c8]], kerb: '#1c6fe0', trees: [0x8a9a3e, 0xd98a2c, 0x5f8f45, 0xe0a83a], house: [0xf6dcb8, 0xefc49a, 0xe8d8c4], hills: [0xc99a78, 0xdcb49a],
  car: p => bike(p.color, (p.i ?? p.slot + 4) + 1),
  input({ m }) { if (m.mode === 'touch') return { steer: clamp((m.ptr.x - 0.5) * 2.8, -1, 1), brake: m.ptr.y > 0.84, tuck: m.ptr.y < 0.35 ? 1 : 0 }; const a = m.lean * 2.3 + m.bodyX * 0.55; return { steer: clamp(Math.abs(a) < 0.06 ? 0 : a, -1, 1), brake: (m.R.y + m.L.y) / 2 < -0.66, tuck: m.crouch > 0.25 ? 1 : 0 }; },
  pose(p, dt) {
    p.wheels.forEach(w => { w.rotation.x -= p.v * dt / 0.33; }); p.roll = damp(p.roll ?? 0, p.steer * 0.88 * Math.min(1, p.v / 26), 7, dt); p.lean.rotation.z = -p.roll; const br = p.brake || p.lift; p.tk = damp(p.tk, br ? 0.15 : p.local ? 0.55 + (p.m.crouch > 0.25 ? 0.45 : 0) : 0.8, 6, dt); p.lean.rotation.x = br ? 0.02 : 0;
    p.av.knee = Math.abs(p.roll) > 0.3 ? p.roll : 0; makePose(p.pp, { pitch: 0.9 + p.tk * 0.9, lean: p.roll * 0.35, hr: [0.25, 0, -0.6], hl: [-0.25, 0, -0.6] }); p.pp[0].y += 0.12; p.av.pose(p.pp); p.av.g.position.x = p.roll * 0.13;
  },
};
export default class MotoGP extends Race { constructor(c) { super(c, K); } }
export { MotoGP as Versus };
