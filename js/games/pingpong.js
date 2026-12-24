import { THREE, mat, shiny, box, ground, mesh, rand, clamp, crowd, grain, paint, glow, beam, sign, Avatar } from '../stage.js';
import { Net, seg, clear, aimX, v3 as V } from '../rally.js';

const TOP = 0.76, L = 1.37, W = 0.7625, R = 0.022, END = 1.78;

function paddle(color) {
  const g = new THREE.Group(), blade = (c, z) => { const o = mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.006, 36), shiny(c, 0.45), [0, 0.2, z]); o.rotation.x = Math.PI / 2; o.scale.z = 1.06; return o; };
  const wood = mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.007, 36), shiny(0xe2b67a, 0.5), [0, 0.2, 0]); wood.rotation.x = Math.PI / 2; wood.scale.z = 1.06;
  const grip = mesh(new THREE.CapsuleGeometry(0.0155, 0.085, 6, 14), shiny(0xb9783a, 0.55), [0, 0.065, 0]); grip.scale.z = 0.75; g.add(wood, blade(color, -0.0065), blade(0x1b1c24, 0.0065), grip, box(0.05, 0.022, 0.018, 0xe2b67a, [0, 0.122, 0])); return g;
}

function hall(st, sc, duo) {
  st.sky('#0e1430', '#263a78', 9, 34, { night: true, sun: null, clouds: 0 }); st.light({ sky: 0xe8f0ff, ground: 0x7a3a3a, amb: 1.35, sun: 2.5, dir: [1.5, 8, 1], area: 3.4, center: [0, 0.6, 0] });
  sc.add(ground(60, 60, 0x1a2550, [0, -0.01, 0]), ground(8, 14, 0xffffff, [0, 0, 0], grain('#c8303f', ['#a81f30', '#e2505c'], [8, 14], { n: 1500 })));
  // 球桌
  const top = mesh(new THREE.BoxGeometry(W * 2, 0.03, L * 2), shiny(0x1558c8, 0.32), [0, TOP - 0.015, 0]); top.receiveShadow = true; sc.add(top);
  const line = (w, d, x, z) => sc.add(ground(w, d, 0xffffff, [x, TOP + 0.002, z])); for (const x of [-1, 1]) line(0.02, L * 2, x * (W - 0.01), 0); for (const z of [-1, 1]) line(W * 2, 0.02, 0, z * (L - 0.01)); line(0.006, L * 2, 0, 0);
  sc.add(box(W * 1.7, 0.09, L * 1.7, 0x10316e, [0, TOP - 0.075, 0])); for (const x of [-0.55, 0.55]) for (const z of [-1, 1]) sc.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.68, 12), shiny(0x22283c, 0.3), [x, 0.34, z]), box(0.12, 0.05, 0.3, 0xffd21f, [x, 0.03, z]));
  const nt = paint(32, 32, g => { g.clearRect(0, 0, 32, 32); g.strokeStyle = '#dfe9ff'; g.lineWidth = 4; g.strokeRect(0, 0, 32, 32); }, [90, 8]), net = new THREE.Mesh(new THREE.PlaneGeometry(1.83, 0.14), mat(0xffffff, { map: nt, transparent: true, side: THREE.DoubleSide })); net.position.y = TOP + 0.075; sc.add(net, box(1.83, 0.014, 0.008, 0xffffff, [0, TOP + 0.148, 0]));
  for (const x of [-0.92, 0.92]) sc.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 10), shiny(0x22283c, 0.3), [x, TOP + 0.07, 0]));
  // 圍板、裁判桌與計分牌
  const board = (w, x, z, ry, t, bg) => { const g = new THREE.Group(), s = sign(t, w, 0.66, { bg, size: 0.62 }); s.position.z = 0.03; g.add(box(w + 0.06, 0.74, 0.04, 0xf2f4fa, [0, 0, 0]), s); g.position.set(x, 0.38, z); g.rotation.y = ry; sc.add(g); };
  for (const d of [-1, 1]) if (d < 0 || duo) [-2.7, 0, 2.7].forEach((x, i) => board(2.6, x, d * 5.6, d < 0 ? 0 : Math.PI, ['加油', '動動桌球賽', '好球'][i], ['#e8a31a', '#1558c8', '#1f9a55'][i]));
  for (const x of [-1, 1]) for (const z of [-4, -1.35, 1.35, 4]) board(2.56, x * 4.05, z, -x * Math.PI / 2, z * x > 0 ? '全民運動' : '動動運動會', z * x > 0 ? '#1558c8' : '#c8303f');
  const ump = new Avatar({ shirt: 0x1d2b55, pants: 0x20242f, trim: 0xffffff }); ump.g.position.set(-2.6, 0, 0); ump.g.rotation.y = -Math.PI / 2; ump.pose(refPose()); sc.add(ump.g, box(0.5, 0.72, 1, 0xf2f4fa, [-2.15, 0.36, 0]), box(0.05, 0.24, 0.5, 0x14161f, [-2.1, 0.86, 0]));
  // 吊燈
  for (const z of duo ? [-3, 3] : [-3]) for (const x of [-2.6, 2.6]) sc.add(box(1.5, 0.08, 0.4, 0xffffff, [x, 5, z], false), glow(0xcfe0ff, 3.2, [x, 4.9, z], 0.8), beam(0xbcd2ff, 1.8, 5, [x, 4.95, z], [x * 0.4, 0, z * 0.5], 0.12));
  const rows = (duo ? [-1, 1] : [-1]).map(d => ({ from: [-8, d * 7.6], to: [8, d * 7.6], y: 0.3, steps: 6, back: [0, d] })); for (const x of [-1, 1]) rows.push({ from: [x * 6.2, -x * 6.5], to: [x * 6.2, x * 6.5], y: 0.3, steps: 4, back: [x, 0] });
  for (const d of duo ? [-1, 1] : [-1]) { const s = sign('桌球王', 5.4, 1.6, { fg: '#ffd21f', glow: true }); s.position.set(0, 6.2, d * 13.6); if (d > 0) s.rotation.y = Math.PI; s.material.fog = false; sc.add(s); }
  return crowd(sc, rows, { base: 0x1b2c66 });
}
import { newPose, makePose } from '../pose.js';
const refPose = () => makePose(newPose(), { hr: [0.25, 0.05, -0.3], hl: [-0.25, 0.05, -0.3], crouch: 0.1 });

export const K = {
  goal: 7, turns: 2, turn: true, lane: 0.42, gap: 0.8, base: 2.15, reach: 0.32, behind: 0.42, first: true, fov: 46, ring: 0.1, r: R, rest: 0.72, kill: '殺球', kmh: [22, 45], dust: 0.014, pop: 0.32, trail: [0xffe9b0, 0.018],
  build: hall, ball: () => mesh(new THREE.SphereGeometry(R, 20, 14), shiny(0xffffff, 0.4, { emissive: 0x8a7a50 })), tool: i => paddle(i ? 0x2f8bff : 0xe8301f),
  avatar: (i, k = 0) => new Avatar({ shirt: i ? 0x1c6fe0 : 0xe8431f, pants: 0x1a2140, shorts: true, hair: [0x2b1d16, 0x5b3a1e, 0x7a4a22, 0x1a1210][i + k * 2], long: !!i !== !!k, trim: k ? 0xffd21f : 0xffffff, number: { text: `${i + 1 + k * 2}`, color: '#fff' } }),
  cam: (p, cam, n) => { cam.position.set(p.cx * n.eye, 1.62, p.d * 3.15); cam.lookAt(p.cx * n.eye * 0.58, 0.86, -p.d * 0.5); },
  floor: b => (Math.abs(b.x) < W && Math.abs(b.z) < L ? TOP : 0),
  held: (p, t) => V(p.x * 0.4 - p.side * p.d * 0.12, 1.02 + Math.abs(Math.sin(t * 4)) * 0.07, p.d * 1.6),
  serve(n, p, e) {
    const b = n.ball.position, d = p.d, k = n.lv.T, x = rand(-0.5, 0.5), o = n.other(p), own = V(b.x * 0.7, TOP + R, d * 0.75), far = V(x, TOP + R, -d * rand(0.65, 0.95));
    return { to: o, segs: [seg(b, own, 0.24 * k, 0.03), clear(seg(own, far, 0.46 * k, 0.13), TOP + 0.2), seg(far, V(clamp(x * 1.5, -0.85, 0.85), 1.02, -d * END), 0.44 * k, 0.12)], kind: 'flat' };
  },
  // 往上揮 = 拉球、往下揮 = 切球；對手回得太高時用力揮就是殺球
  shot(n, p, e, off, q, perfect) {
    const a = n.ball.position, d = p.d, o = n.other(p), ai = p.ai, x = ai ? rand(-0.52, 0.52) : aimX(n, p, off, perfect, 0.56), high = n.kind === 'high', sp = Math.hypot(e.vx || 0, e.vy || 0) || 1, up = (e.vy || 0) / sp; let k = n.lv.T * Math.max(0.78, 1 - n.rally * 0.012), kind = 'flat', press = 0, name = '平擊', T = [0.56, 0.42], h = [0.12, 0.1], y = 1.04;
    if (high && (e.power > 0.3 || ai && Math.random() < 0.6) && q > 0.25) { press = 1; name = '殺球'; T = [0.34, 0.32]; h = [0, 0.1]; y = 1.12; }
    else if (q < 0.32) { kind = 'high'; name = '回太高了'; T = [0.72, 0.6]; h = [0.42, 0.34]; y = 1.3; }
    else if (up > 0.45) { press = 0.5; name = '拉球'; T = [0.5, 0.36]; h = [0.17, 0.12]; y = 1.1; }
    else if (up < -0.45) { press = 0.35; name = '切球'; T = [0.72, 0.5]; h = [0.12, 0.05]; y = 0.96; }
    if (perfect) { k *= 0.92; press = Math.max(press, 0.6); }
    const far = V(x, TOP + R, -d * rand(0.72, 1.12)); return { to: o, segs: [clear(seg(a, far, T[0] * k, h[0]), TOP + 0.19), seg(far, V(clamp(x + (x - a.x) * 0.35, -0.9, 0.9), y, -d * END), T[1] * k, h[1])], kind, press, name, warn: kind === 'high' ? '機會球 用力殺' : '' };
  },
  sound: (s, p, o) => s.pong(o.press >= 1 ? 1 : p), joint: n => { n.c.sfx.pongTable(); n.fx.burst(n.ball.position, 3, [0xffffff], 0.5, { up: 0.4, life: 0.25 }); }, land: n => n.c.sfx.pongTable(),
};
export default class PingPong extends Net { constructor(c) { super(c, K); } }
export { PingPong as Versus };
