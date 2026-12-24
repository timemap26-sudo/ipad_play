import { THREE, mat, shiny, box, ground, mesh, rand, clamp, crowd, grain, paint, glow, beam, sign, Avatar } from '../stage.js';
import { newPose, makePose } from '../pose.js';
import { Net, seg, clear, aimX, v3 as V } from '../rally.js';

const HW = 2.59, HL = 6.7, NET = 1.55, D = 4.1;

function racket(color) {
  const g = new THREE.Group(), hoop = mesh(new THREE.TorusGeometry(0.115, 0.009, 8, 32), shiny(color, 0.2), [0, 0.56, 0]); hoop.scale.y = 1.24;
  const tx = paint(64, 64, c => { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.strokeRect(0, 0, 64, 64); }, [9, 11]), net = new THREE.Mesh(new THREE.CircleGeometry(0.112, 28), mat(0xffffff, { map: tx, transparent: true, opacity: 0.75, side: THREE.DoubleSide })); net.position.y = 0.56; net.scale.y = 1.24;
  g.add(hoop, net, mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.26, 8), shiny(0xe8edf5, 0.2), [0, 0.3, 0]), mesh(new THREE.CylinderGeometry(0.017, 0.02, 0.19, 10), shiny(0x20242f, 0.7), [0, 0.09, 0]), mesh(new THREE.ConeGeometry(0.016, 0.05, 10), shiny(color, 0.3), [0, 0.205, 0])); return g;
}
// 羽球：軟木頭朝 -z（飛行方向），羽毛在後面。畫得比真的大一點才看得清楚
function shuttle() {
  const g = new THREE.Group(), cork = mesh(new THREE.SphereGeometry(0.036, 18, 12), shiny(0xfff6e2, 0.5, { emissive: 0x55503f }), [0, 0, -0.03]), band = mesh(new THREE.CylinderGeometry(0.0365, 0.0365, 0.016, 18), shiny(0xe8301f, 0.4), [0, 0, -0.014]); band.rotation.x = Math.PI / 2; g.add(cork, band);
  const f = mat(0xffffff, { side: THREE.DoubleSide, emissive: 0x777777 }), s = new THREE.Shape(); s.moveTo(-0.006, 0); s.lineTo(-0.021, 0.12); s.quadraticCurveTo(0, 0.165, 0.021, 0.12); s.lineTo(0.006, 0); const geo = new THREE.ShapeGeometry(s);
  for (let i = 0; i < 12; i++) { const h = new THREE.Group(), m = new THREE.Mesh(geo, f); m.rotation.x = Math.PI / 2 - 0.42; m.position.set(0, 0.026, 0); h.add(m); h.rotation.z = i / 12 * Math.PI * 2; g.add(h); }
  g.add(mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 24), mat(0xdfe6ee), [0, 0, 0.062], false)); return g;
}

function gym(st, sc, duo) {
  st.sky('#0b1a24', '#1c4a4a', 18, 62, { night: true, sun: null, clouds: 0 }); st.light({ sky: 0xf2fbff, ground: 0x3a7a58, amb: 1.45, sun: 2.4, dir: [3, 12, 3], area: duo ? 9 : 8, center: [0, 0, 0] });
  const wood = paint(256, 256, (g, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 2; x++) { g.fillStyle = ['#d99a55', '#cf8d49', '#e0a562', '#d6934e'][(x * 3 + y * 5) % 4]; g.fillRect((x - (y % 2) * 0.5) * 128, y * 32, 128, 31); g.fillRect((x + 2 - (y % 2) * 0.5) * 128, y * 32, 128, 31); } g.globalAlpha = 0.12; g.fillStyle = '#6a3a12'; for (let i = 0; i < 240; i++) g.fillRect(rand(0, w), rand(0, h), rand(12, 60), 1); }, [16, 16]);
  sc.add(ground(60, 60, 0xffffff, [0, -0.02, 0], wood), ground(8.2, 16.4, 0xffffff, [0, 0, 0], grain('#1d8a5a', ['#177048', '#2ea872'], [8, 16], { n: 1500 })));
  const line = (w, d, x, z) => sc.add(ground(w, d, 0xffffff, [x, 0.012, z])); for (const x of [-3.05, -HW, HW, 3.05]) line(0.045, HL * 2, x, 0); for (const z of [-HL, -5.94, -1.98, 1.98, 5.94, HL]) line(6.1, 0.045, 0, z); for (const z of [-1, 1]) line(0.045, 4.72, 0, z * 4.34);
  const nt = paint(32, 32, g => { g.clearRect(0, 0, 32, 32); g.strokeStyle = '#1b1410'; g.lineWidth = 4; g.strokeRect(0, 0, 32, 32); }, [110, 13]), net = new THREE.Mesh(new THREE.PlaneGeometry(6.1, 0.72), mat(0xffffff, { map: nt, transparent: true, side: THREE.DoubleSide })); net.position.y = NET - 0.38; sc.add(net, box(6.1, 0.06, 0.02, 0xffffff, [0, NET - 0.02, 0]));
  for (const x of [-3.1, 3.1]) sc.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, NET, 14), shiny(0xe8edf5, 0.2), [x, NET / 2, 0]), box(0.5, 0.09, 0.34, 0xe8301f, [x * 1.05, 0.045, 0]));
  // 裁判椅
  const ump = new Avatar({ shirt: 0x14324a, pants: 0x20242f }); ump.pose(makePose(newPose(), { hr: [0.2, 0, -0.3], hl: [-0.2, 0, -0.3], crouch: 1, stepL: -0.4, stepR: -0.4 })); ump.g.position.set(4.35, 1, 0); ump.g.rotation.y = Math.PI / 2; sc.add(ump.g, box(0.6, 0.07, 0.7, 0xffffff, [4.4, 1.36, 0])); for (const [x, z] of [[4.15, -0.3], [4.15, 0.3], [4.65, -0.3], [4.65, 0.3]]) sc.add(box(0.05, 1.36, 0.05, 0xc9d3dd, [x, 0.68, z]));
  const ends = duo ? [-1, 1] : [-1];
  for (const d of ends) {
    ['快狠準', '動動羽球賽', '加油'].forEach((t, i) => { const s = sign(t, 4.1, 0.8, { bg: ['#e8a31a', '#0f5f86', '#d8392a'][i] }); s.position.set((i - 1) * 4.2, 0.42, d * 9.3); if (d > 0) s.rotation.y = Math.PI; sc.add(s); });
    const b = sign('羽球公開賽', 9, 1.9, { fg: '#ffffff', bg: '#0f5f86', size: 0.6 }); b.position.set(0, 7.3, d * 18.4); if (d > 0) b.rotation.y = Math.PI; b.material.fog = false; sc.add(b);
    for (const x of [-6, -2, 2, 6]) sc.add(box(2.2, 0.1, 0.5, 0xffffff, [x, 9, d * 7], false), glow(0xe8fbff, 4.4, [x, 8.85, d * 7], 0.75), beam(0xd8f6ff, 2.6, 9, [x, 8.9, d * 7], [x * 0.6, 0, d * 4], 0.1));
  }
  const rows = ends.map(d => ({ from: [-10, d * 10.6], to: [10, d * 10.6], y: 0.5, steps: 6, back: [0, d * 1.05] })); for (const x of [-1, 1]) rows.push({ from: [x * 7.2, -x * 9.5], to: [x * 7.2, x * 9.5], y: 0.4, steps: 5, back: [x, 0] });
  return crowd(sc, rows, { base: 0x15484c });
}

const UP = V(0, 0, 0), Q = new THREE.Quaternion();
export const K = {
  goal: 7, lane: 1.35, gap: 1.1, base: D, reach: 0.42, behind: 0.15, fov: 42, ring: 0.26, r: 0.05, rest: 0.12, drag: 1.3, float: 0.7, kill: '殺球', kmh: [60, 150], pop: 0.9, trail: [0xffffff, 0.045], leap: 0.42, serveHint: '揮拍發球',
  build: gym, ball: shuttle, tool: i => racket(i ? 0x2f8bff : 0xff5a36),
  avatar: (i, k = 0) => new Avatar({ shirt: i ? 0x1c6fe0 : 0xe8431f, pants: 0xffffff, shorts: true, hair: [0x2b1d16, 0x5b3a1e, 0x7a4a22, 0x1a1210][i + k * 2], long: !!i !== !!k, trim: i ? 0xffffff : 0xffd21f, number: { text: `${i + 1 + k * 2}`, color: '#fff' } }),
  cam: (p, cam, n) => { cam.position.set(p.cx * (n.dbl ? 0.75 : 0.55), 3.0, p.d * (D + 5.1)); cam.lookAt(p.cx * (n.dbl ? 0.6 : 0.4), 1.15, -p.d * 0.6); },
  jump: (n, p) => (n.state === 'rally' && n.to === p ? n.kind === 'high' : p.swung === 'high'),
  held: p => V(p.x - p.side * p.d * 0.3, 1.15, p.d * (p.z - 0.45)),
  serve: (n, p, e) => ({ to: n.other(p), segs: [clear(seg(n.ball.position, V(rand(-1.6, 1.6), 2.3, -p.d * 4.6), 1.55 * n.lv.T, 2.7, 1.45), NET + 0.2)], kind: 'high', name: '發球' }),
  // 球在高處：用力揮殺球、輕揮吊球、中間打高遠球。球在低處：用力挑高、輕輕放小球
  shot(n, p, e, off, q, perfect) {
    const a = n.ball.position, d = p.d, ai = p.ai, x = ai ? rand(-2, 2) : aimX(n, p, off, perfect, n.dbl ? 2.6 : 2.1), high = n.kind === 'high', k = n.lv.T * Math.max(0.8, 1 - n.rally * 0.01), pw = e.power, r = Math.random(), to = n.other(p), go = (y, z, T, h, w, o) => ({ to, segs: [clear(seg(a, V(x, y, -d * z), T * k, h, w), NET + 0.08)], ...o });
    if (q < 0.3) return go(2.3, 3.2, 1.55, 2.4, 1.4, { kind: 'high', press: 0, name: '回太淺了', warn: '機會球 用力殺' });
    if (high && (ai ? r < 0.35 + n.c.level * 0.12 : pw > 0.38)) return go(0.75, rand(3.6, 4.6), perfect ? 0.62 : 0.72, 0, 1.25, { kind: 'low', press: perfect ? 1.3 : 1, name: '殺球' });
    if (high && (ai ? r < 0.55 : pw < 0.14)) return go(0.8, 2.1, 1.05, 0.5, 1.5, { kind: 'low', press: 0.7, name: '吊球' });
    if (!high && (ai ? r < 0.25 : pw < 0.14)) return go(0.85, 1.9, 0.98, 0.5, 1.4, { kind: 'low', press: 0.6, name: '放小球' });
    if (!high && perfect && pw > 0.5) return go(1.3, 4, 0.8, 0.2, 1.25, { kind: 'low', press: 0.9, name: '平抽球' });
    return go(2.35, rand(4.3, 5), 1.55, high ? 2 : 2.8, 1.45, { kind: 'high', press: perfect ? 0.4 : 0.1, name: high ? '高遠球' : '挑高球' });
  },
  sound: (s, p, o) => s.shuttle(o.press >= 1 ? 1 : p), land: n => n.c.sfx.bounce(),
  // 軟木頭朝飛行方向
  spin(n) { const g = n.ball; if (n.state === 'serve') { g.quaternion.setFromUnitVectors(V(0, 0, -1), V(0, -1, 0)); return; } UP.subVectors(g.position, n.prev); if (UP.lengthSq() > 1e-6) g.quaternion.slerp(Q.setFromUnitVectors(V(0, 0, -1), UP.normalize()), 0.5); },
};
export default class Badminton extends Net { constructor(c) { super(c, K); } }
export { Badminton as Versus };
