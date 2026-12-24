import { THREE, mat, shiny, box, ground, mesh, rand, clamp, crowd, grain, paint, glow, sign, tree, bush, pick, Avatar } from '../stage.js';
import { newPose, makePose } from '../pose.js';
import { Net, seg, clear, aimX, v3 as V } from '../rally.js';

const HW = 4, HL = 8, NET = 2.12, R = 0.125, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

function ballTex() { // 三色條紋的沙灘排球
  return paint(256, 128, (g, w, h) => { const c = ['#ffd21f', '#1c6fe0', '#ffffff']; for (let i = 0; i < 6; i++) { g.fillStyle = c[i % 3]; g.beginPath(); g.moveTo(i * w / 6, 0); g.bezierCurveTo(i * w / 6 + 30, h * 0.35, i * w / 6 - 30, h * 0.65, i * w / 6, h); g.lineTo((i + 1) * w / 6, h); g.bezierCurveTo((i + 1) * w / 6 - 30, h * 0.65, (i + 1) * w / 6 + 30, h * 0.35, (i + 1) * w / 6, 0); g.fill(); } g.strokeStyle = '#0003'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(i * w / 6, 0); g.bezierCurveTo(i * w / 6 + 30, h * 0.35, i * w / 6 - 30, h * 0.65, i * w / 6, h); g.stroke(); } });
}
function palm(s) {
  const g = new THREE.Group(), trunk = mat(0xa9794a); let x = 0; for (let i = 0; i < 7; i++) { const o = mesh(new THREE.CylinderGeometry(0.13 - i * 0.008, 0.16 - i * 0.008, 0.78, 8), trunk, [x, 0.36 + i * 0.7, 0]); o.rotation.z = -0.05 * i; g.add(o); x += 0.036 * i; }
  const leaf = new THREE.SphereGeometry(1, 8, 5), lm = [mat(0x3c9a46, { flatShading: true }), mat(0x5cb84e, { flatShading: true })]; for (let i = 0; i < 9; i++) { const h = new THREE.Group(), l = mesh(leaf, lm[i % 2], [1.05, -0.12, 0]), l2 = mesh(leaf, lm[i % 2], [2, -0.62, 0]); l.scale.set(0.85, 0.05, 0.24); l.rotation.z = -0.25; l2.scale.set(0.6, 0.045, 0.17); l2.rotation.z = -0.8; h.add(l, l2); h.position.set(x, 5.05, 0); h.rotation.y = i / 9 * Math.PI * 2; g.add(h); }
  for (let i = 0; i < 3; i++) g.add(mesh(new THREE.SphereGeometry(0.15, 10, 8), mat(0x7a4a22), [x + Math.cos(i * 2.1) * 0.2, 4.85, Math.sin(i * 2.1) * 0.2])); g.scale.setScalar(s); return g;
}
function parasol(x, z, c) {
  const g = new THREE.Group(), n = 10; for (let i = 0; i < n; i++) g.add(mesh(new THREE.ConeGeometry(1.35, 0.62, 3, 1, true, i / n * Math.PI * 2, Math.PI * 2 / n), mat(i % 2 ? 0xffffff : c, { side: THREE.DoubleSide }), [0, 2.2, 0])); g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.4, 8), mat(0xffffff), [0, 1.2, 0]));
  const chair = new THREE.Group(), a = box(0.65, 0.08, 1.2, c, [0, 0.3, 0]), b = box(0.65, 0.08, 0.8, c, [0, 0.56, 0.78]); b.rotation.x = -0.9; chair.add(a, b, box(0.6, 0.25, 0.08, 0xffffff, [0, 0.14, -0.4]), box(0.6, 0.25, 0.08, 0xffffff, [0, 0.14, 0.4])); chair.position.x = 0.75; g.add(chair); g.position.set(x, 0, z); g.rotation.z = -0.06; return g;
}
function beach(st, sc, duo) {
  st.sky('#1f8fe8', '#c9ecfa', 60, 230, { clouds: 22, sun: 0.17, sunY: 0.45 }); st.light({ sky: 0xffffff, ground: 0xe0b878, amb: 1.55, sun: 2.7, dir: [-6, 12, 5], area: 10.5, center: [0, 0, 0] });
  const sand = r => grain('#f2d6a0', ['#e0bd80', '#fff0c8', '#cfa86c'], r, { n: 3600 }); sc.add(ground(260, 90, 0xffffff, [0, -0.04, 10], sand([90, 32])));
  const ends = duo ? [-1, 1] : [-1], sea = mesh(new THREE.PlaneGeometry(420, 170), shiny(0x18a5cf, 0.12), [0, -0.1, -119], false); sea.rotation.x = -Math.PI / 2; sc.add(sea);
  const foam = [0, 1, 2].map(i => { const f = ground(260, 0.9 - i * 0.15, 0xffffff, [0, -0.02 + i * 0.004, -34 - i * 2.4]); f.material.transparent = true; sc.add(f); return f; });
  sc.add(ground(120, 5, 0xe0bf86, [0, -0.03, -34.5])); for (const [x, z, s] of [[-52, -150, 1], [40, -170, 1.4], [70, -140, 0.8]]) { const h = mesh(new THREE.SphereGeometry(16 * s, 20, 10, 0, 7, 0, 1.4), mat(0x5fae7a, { flatShading: true }), [x, -7 * s, z], false); h.scale.set(1.7, 0.9, 1); sc.add(h); }
  // 帆船
  const boats = [[-16, -62, 0xff5a36], [22, -78, 0xffd21f], [4, -100, 0xffffff]].map(([x, z, c]) => { const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(0, 4.6); s.lineTo(2.4, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(c, { side: THREE.DoubleSide })); m.position.set(0.1, 1, 0); const m2 = new THREE.Mesh(new THREE.ShapeGeometry(s), mat(0xffffff, { side: THREE.DoubleSide })); m2.position.set(-0.1, 1, 0); m2.scale.set(-0.6, 0.8, 1); const hull = mesh(new THREE.SphereGeometry(1, 14, 8, 0, 7, 1.57, 1.57), mat(0xffffff), [0.2, 0.7, 0], false); hull.scale.set(2.3, 0.8, 0.7); g.add(m, m2, hull); g.position.set(x, 0, z); sc.add(g); return g; });
  // 場地：藍色邊線、球網、柱子
  sc.add(ground(HW * 2, HL * 2, 0xffffff, [0, -0.015, 0], grain('#f7e0b0', ['#e6c88e', '#fff6d8'], [5, 10], { n: 2600 }))); const line = (w, d, x, z) => sc.add(ground(w, d, 0x1c6fe0, [x, 0.01, z])); for (const x of [-HW, HW]) line(0.09, HL * 2, x, 0); for (const z of [-HL, HL]) line(HW * 2, 0.09, 0, z);
  const nt = paint(32, 32, g => { g.clearRect(0, 0, 32, 32); g.strokeStyle = '#22304a'; g.lineWidth = 3; g.strokeRect(0, 0, 32, 32); }, [76, 8]), net = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 0.86), mat(0xffffff, { map: nt, transparent: true, side: THREE.DoubleSide })); net.position.y = NET - 0.45; sc.add(net, box(8.4, 0.08, 0.03, 0xff5a36, [0, NET, 0]), box(8.4, 0.07, 0.03, 0xff5a36, [0, NET - 0.9, 0]));
  for (const x of [-1, 1]) { sc.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.9, 18), shiny(0xffd21f, 0.5), [x * 4.55, 0.95, 0]), mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 14), shiny(0xffffff, 0.3), [x * 4.55, 1.2, 0])); for (let i = 0; i < 5; i++) sc.add(box(0.03, 0.18, 0.03, i % 2 ? 0xffffff : 0xe8301f, [x * 4, NET + 0.1 + i * 0.18, 0])); }
  for (const d of ends) { for (const x of [-9.5, 9.5, -14, 14.5]) { const p = palm(rand(1.05, 1.4)); p.position.set(x + rand(-0.6, 0.6), 0, d * (12 + Math.abs(x) * 0.25)); p.rotation.y = rand(0, 6); sc.add(p); } [[-7.4, 0xff5a36], [-11.6, 0x19b5d8], [7.6, 0xffb01f], [11.8, 0xff6fa8]].forEach(([x, c]) => sc.add(parasol(x, d * 11, c))); ['動動沙灘盃', '一起跳'].forEach((t, i) => { const s = sign(t, 5.2, 0.85, { bg: i ? '#ff5a36' : '#1c6fe0' }); s.position.set((i - 0.5) * 5.6, 0.44, d * 10.4); if (d > 0) s.rotation.y = Math.PI; sc.add(s); }); }
  if (duo) for (let i = 0; i < 26; i++) { const t = i % 3 ? bush(rand(2, 3.4), pick([0x4f9a45, 0x6fae4a])) : palm(rand(1.3, 1.8)); t.position.set(-50 + i * 4, 0, 27 + rand(0, 6)); sc.add(t); }
  const cr = crowd(sc, [{ from: [-7.2, -8], to: [-7.2, 8], y: 0.35, steps: 4, back: [-1, 0] }, { from: [7.2, 8], to: [7.2, -8], y: 0.35, steps: 4, back: [1, 0] }], { base: 0xe8d6b0 });
  return { cheer: v => cr.cheer(v), update(dt, t) { cr.update(dt, t); foam.forEach((f, i) => { const k = Math.sin(t * 0.7 - i * 1.1); f.position.z = -34 - i * 2.4 + k * 0.8; f.material.opacity = 0.5 + k * 0.35; }); boats.forEach((b, i) => { b.position.y = Math.sin(t + i * 2) * 0.15; b.rotation.z = Math.sin(t * 0.8 + i) * 0.05; }); } };
}

const kit = [[0xe8431f, 0xffd21f], [0x1c6fe0, 0xffffff]];
export const K = {
  goal: 7, both: true, lane: 1.7, gap: 1.5, base: 5, serveZ: 7.6, reach: 0.02, behind: 0.42, fov: 44, ring: 0.3, r: R, rest: 0.25, kill: '扣球', kmh: [30, 60], pop: 1.1, dust: 0.05, trail: [0xffffff, 0.09], leap: 0.62, serveHint: '高舉手往前揮，發球', miss: '沒接到',
  build: beach, ball: () => mesh(new THREE.SphereGeometry(R, 26, 18), shiny(0xffffff, 0.5, { map: ballTex(), emissive: 0x222222 })),
  avatar: (i, k = 0) => new Avatar({ shirt: kit[i][0], pants: i ? 0x14346e : 0x1a2140, shorts: true, trim: kit[i][1], shoes: 0xe8b98c, socks: 0xf0b98d, hair: [0x2b1d16, 0x5b3a1e, 0x7a4a22, 0x20140f][i + k * 2], long: !!i !== !!k, number: { text: `${i + 1 + k * 2}`, color: '#fff' } }),
  cam: (p, cam) => { cam.position.set(p.cx * 0.5, 3.5, p.d * 12.2); cam.lookAt(p.cx * 0.35, 1.5, -p.d * 0.5); },
  jump: (n, p) => (n.state === 'rally' && n.to === p ? n.kind === 'spike' : p.swung === 'spike'),
  setup(n) { // 每隊一位電腦隊友負責舉球；兩人一隊時由真的隊友舉球
    if (n.dbl) return;
    for (const p of n.pl) { const a = new Avatar({ shirt: kit[p.i][0], pants: p.i ? 0x14346e : 0x1a2140, shorts: true, trim: kit[p.i][1], shoes: 0xe8b98c, socks: 0xf0b98d, hair: p.i ? 0x20140f : 0x7a4a22, long: !p.i, cap: p.i ? 0xffffff : null, number: { text: `${p.i + 3}`, color: '#fff' } }); a.g.rotation.y = p.i ? Math.PI : 0; n.sc.add(a.g); p.mate = { av: a, x: -1.7 * p.d, z: 2.3, tx: -1.7 * p.d, pp: newPose(), at: -9 }; }
  },
  held: (p, t) => V(p.x - p.side * p.d * 0.22, 1.25 + Math.max(0, Math.sin(t * 3)) * 0.25, p.d * (p.z - 0.4)),
  serve(n, p) { const a = n.ball.position.clone().setY(2.1); n.ball.position.copy(a); return { to: n.other(p), segs: [clear(seg(a, V(rand(-2.4, 2.4), 0.8, -p.d * rand(4.6, 5.6)), 1.75 * n.lv.T, 2.1), NET + 0.35)], kind: 'dig', name: '發球' }; },
  // 接球 → 隊友舉球 → 跳起扣球
  shot(n, p, e, off, q, perfect) {
    const a = n.ball.position, d = p.d, k = n.lv.T, ai = p.ai, o = n.foes(p).find(k => k.m && k.m.armsUp && n.t - k.upAt < 0.75) || n.other(p);
    if (n.kind === 'dig' && n.dbl) { const good = q > 0.35, mx = clamp(a.x * 0.35 - 1.1 * d, -2.4, 2.4); return { to: n.mate(p), segs: [seg(a, V(mx, 1.95, d * (good ? 2.1 : 2.9)), 1.2 * k, 1.9)], kind: 'set', press: 0, easy: 0.3, name: perfect ? '完美接球' : good ? '接起來了' : '接歪了' }; }
    if (n.kind === 'set') { const good = q > 0.3 && Math.abs(a.z) < 2.5; return { to: n.mate(p), segs: [seg(a, V(clamp(a.x + d * rand(1.4, 2.3), -2.8, 2.8), good ? 2.62 : 2.45, d * (good ? 0.95 : 1.9)), 1.25 * k, 1.5)], kind: 'spike', press: 0, easy: 0.5, name: perfect ? '漂亮舉球' : good ? '舉球' : '舉歪了' }; }
    if (n.dbl) n.poor = Math.abs(a.z) > 1.4; if (n.kind === 'dig') {
      const good = q > 0.35, mx = clamp(a.x * 0.35 - 1.1 * d, -2.4, 2.4), sx = clamp(mx + d * rand(1.5, 2.4), -2.8, 2.8), sz = good ? 0.95 : 1.9; n.poor = !good;
      return { to: p, segs: [seg(a, V(mx, 1.75, d * 2.1), 1.05 * k, 1.9), seg(V(mx, 1.75, d * 2.1), V(sx, good ? 2.62 : 2.45, d * sz), 1.12 * k, 1.35)], kind: 'spike', press: 0, easy: 0.5, name: perfect ? '完美接球' : good ? '接起來了' : '接歪了' };
    }
    const x = ai ? rand(-3.2, 3.2) : aimX(n, p, off, perfect, 3.3), up = o.m ? n.t - o.upAt < 0.75 && o.m.armsUp : Math.random() < 0.08 + n.c.level * 0.05;
    if (up && !(e.power < 0.14)) { // 攔網：球彈回扣球的這一邊，要趕快接
      if (o.m) n.toast(o, '攔到了', '', 'good'); o.block = n.t; n.c.sfx.block(); n.place.cheer(0.8); return { to: p, segs: [seg(a, V(clamp(a.x + rand(-1, 1), -3, 3), 0.75, d * rand(3.6, 4.8)), 1.05 * k, 0.9)], kind: 'dig', press: 0.6, name: '被攔回來' };
    }
    if (!ai && e.power < 0.14) return { to: o, segs: [clear(seg(a, V(x * 0.8, 0.8, -d * 3), 1.2 * k, 0.6), NET + 0.2)], kind: 'dig', press: 0.6, name: '輕吊' };
    if (q < 0.3 || n.poor && !perfect) return { to: o, segs: [clear(seg(a, V(x, 0.8, -d * 5), 1.4 * k, 1.1), NET + 0.2)], kind: 'dig', press: 0.1, name: '推過去' };
    return { to: o, segs: [clear(seg(a, V(x, 0.72, -d * rand(4.2, 6)), (perfect ? 0.72 : 0.84) * k, 0), NET + 0.08)], kind: 'dig', press: perfect ? 1.4 : 1, name: perfect ? '重扣' : '扣球' };
  },
  sent(n, p, o) { if (!n.dbl && o.segs.length > 1) { const M = p.mate; M.tx = o.segs[0].b.x; M.at = n.t + o.segs[0].T; } },
  joint(n) { n.c.sfx.volley(0.1); }, sound: (s, p, o) => s.volley(o.press >= 1 ? 1 : 0.35),
  land(n) { n.c.sfx.sand(); n.fx.burst(n.ball.position, 16, [0xf2d6a0, 0xe0bd80, 0xfff0c8], 2.2, { up: 1.6, life: 0.6 }); },
  spin(n, dt) {
    n.ball.rotation.x += dt * (n.state === 'serve' ? 0 : 7); n.ball.rotation.y += dt * 2;
    for (const p of n.pl) { // 隊友
      if (p.m && n.state === 'rally') { const def = n.to.team !== p.team && n.kind === 'spike'; if (def !== p.def) { p.def = def; n.hint(p, def && n.pts.every(k => k < 3) ? '對手要扣球，舉高雙手攔網' : ''); } }
      if (n.dbl) continue; const M = p.mate, t = n.t, mine = n.state === 'rally' && n.to === p && n.kind === 'spike', to = M.at - t, s = mine && to < 0.5 && to > -0.35 ? clamp((0.5 - to) / 0.85, 0, 1) : 0, x0 = M.x, bob = Math.sin(t * 5 + p.i) * 0.03, lift = Math.sin(s * Math.PI); if (!mine && n.state !== 'over') M.tx = -1.7 * p.d; M.x += (M.tx - M.x) * (1 - Math.exp(-4.5 * dt)); const r = clamp(Math.abs(M.x - x0) / dt / 2, 0, 1), hr = mix([0.22, 0.12 + bob, -0.36], [0.12, 1, -0.2], lift);
      const win = n.state === 'over' && n.win === p.i; M.av.g.position.set(M.x, win ? Math.abs(Math.sin(t * 7)) * 0.3 : 0, p.d * M.z); M.av.pose(makePose(M.pp, { hr: win ? [0.35, 1, 0] : hr, hl: win ? [-0.35, 1, 0] : [-hr[0], hr[1], hr[2]], crouch: 0.4 - lift * 0.35 + bob, stance: 0.24, stepL: Math.sin(t * 13) * 0.25 * r, stepR: -Math.sin(t * 13) * 0.25 * r }));
    }
  },
};
export default class Volleyball extends Net { constructor(c) { super(c, K); } }
export { Volleyball as Versus };
