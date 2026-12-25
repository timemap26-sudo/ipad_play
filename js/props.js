// 新運動共用的布景與道具
import { THREE, mat, shiny, flat, box, ground, mesh, rand, pick, grain, tree, bush } from './stage.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** 戶外布景：草地、遠山、樹林。clear = 中間留空的半寬 */
export function meadow(sc, { clear = 14, near = -10, far = -120, trees = 50, grass = '#4fae4a', autumn = false, hills = [0x6fae7a, 0x8fc0a0, 0xa9cfc0] } = {}) {
  sc.add(ground(500, 500, 0xffffff, [0, -0.05, -120], grain(grass, ['#2f8a3a', '#8fd070', '#3c9a40'], [90, 90])));
  hills.forEach((c, i) => { for (let k = 0; k < 7; k++) { const r = rand(34, 60) + i * 14, h = mesh(new THREE.SphereGeometry(r, 26, 12, 0, 7, 0, 1.5), mat(c, { fog: false }), [(k - 3) * 62 + rand(-14, 14) + i * 20, -r * 0.62, far - 70 - i * 46], false); h.scale.z = 0.5; sc.add(h); } });
  const col = autumn ? [0xe07a2c, 0xd94f2a, 0xe8b23a, 0x6f9a3e] : [0x4f9a45, 0x6fae4a, 0x3c8a50, 0x8abf4f];
  for (let i = 0; i < trees; i++) { const s = i % 2 ? 1 : -1, z = near + (far - near) * (i / trees), t = Math.random() < 0.35 ? tree(rand(1.8, 3.2), 0x2f7347) : bush(rand(1.6, 3), pick(col)); t.position.set(s * (clear + rand(0, 16)), 0, z + rand(-2, 2)); t.rotation.y = rand(0, 6); sc.add(t); }
}
export function flowers(sc, n, w, z0, z1) {
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5), mat(0xffffff), n), c = new THREE.Color(), M = new THREE.Matrix4();
  for (let i = 0; i < n; i++) { m.setMatrixAt(i, M.makeTranslation(rand(-w, w), 0.03, rand(z1, z0))); m.setColorAt(i, c.set(pick([0xffffff, 0xffd21f, 0xff8fb8, 0xff6a5a]))); } sc.add(m);
}

/** 準星：固定在鏡頭前的平面上，p.x / p.y 為 -1..1 */
export class Crosshair {
  constructor(sc, color = 0xff3b30) {
    this.m = flat(color, { transparent: true, depthTest: false, fog: false }); this.w = flat(0xffffff, { transparent: true, depthTest: false, fog: false, opacity: 0.95 }); this.g = new THREE.Group();
    const add = (g, m, x = 0, y = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, 0); o.renderOrder = 20; this.g.add(o); return o; };
    this.ring = add(new THREE.RingGeometry(0.075, 0.084, 44), this.w); add(new THREE.CircleGeometry(0.008, 14), this.m);
    this.ticks = []; for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) this.ticks.push(add(new THREE.PlaneGeometry(x ? 0.035 : 0.008, y ? 0.035 : 0.008), this.m, x * 0.08, y * 0.08));
    this.arc = null; this.add = add; sc.add(this.g);
  }
  /** 鎖定進度 0..1 */
  fill(k) { if (this.arc) { this.arc.geometry.dispose(); this.g.remove(this.arc); this.arc = null; } if (k > 0.02) { this.arc = this.add(new THREE.RingGeometry(0.088, 0.112, 40, 1, Math.PI / 2, -Math.PI * 2 * Math.min(1, k)), flat(0x3dff7c, { transparent: true, depthTest: false, fog: false, side: THREE.DoubleSide })); } }
  /** 放大圈，十字刻度跟著移到圈上 */
  spread(s) { this.ring.scale.setScalar(s); this.ticks.forEach((o, i) => o.position.set([1, -1, 0, 0][i] * 0.08 * s, [0, 0, 1, -1][i] * 0.08 * s, 0)); }
  place(cam, x, y, t) { cam.updateMatrixWorld(); this.g.position.set(x * t * 2, y * t * 2, -2).applyMatrix4(cam.matrixWorld); this.g.quaternion.copy(cam.quaternion); }
}
/** 從準星位置射出的方向（世界座標） */
export const ray = (cam, x, y, t) => V(x * t, y * t, -1).normalize().applyQuaternion(cam.quaternion);

/** 玩具風的槍；long = 獵槍。槍口朝 -z */
export function gun(long = false) {
  const g = new THREE.Group(), body = shiny(long ? 0x8a4f26 : 0xff7a1a, 0.35), metal = shiny(0x39445c, 0.25, { metalness: 0.4 }), cyl = (r, l, m, x, y, z) => { const o = mesh(new THREE.CylinderGeometry(r, r, l, 16), m, [x, y, z], false); o.rotation.x = Math.PI / 2; g.add(o); return o; };
  if (long) { cyl(0.022, 0.95, metal, -0.021, 0.02, -0.5); cyl(0.022, 0.95, metal, 0.021, 0.02, -0.5); const f = box(0.075, 0.06, 0.36, 0x8a4f26, [0, -0.02, -0.42], false); f.material = body; const s = box(0.06, 0.12, 0.42, 0x8a4f26, [0, -0.06, 0.18], false); s.material = body; s.rotation.x = -0.25; const c = box(0.075, 0.085, 0.16, 0xffd21f, [0, 0, -0.02], false); c.material = shiny(0xc9a24a, 0.2, { metalness: 0.6 }); g.add(f, s, c); g.muzzle = V(0, 0.02, -1); }
  else { const s = mesh(new THREE.BoxGeometry(0.06, 0.075, 0.3), body, [0, 0.02, -0.12], false), h = mesh(new THREE.BoxGeometry(0.052, 0.17, 0.075), metal, [0, -0.08, 0], false); h.rotation.x = 0.22; const tg = mesh(new THREE.TorusGeometry(0.026, 0.006, 8, 18), metal, [0, -0.035, -0.07], false); tg.rotation.y = Math.PI / 2; g.add(s, h, tg, box(0.012, 0.018, 0.02, 0xffffff, [0, 0.067, -0.25], false)); cyl(0.02, 0.05, metal, 0, 0.025, -0.28); g.muzzle = V(0, 0.025, -0.32); }
  return g;
}

/** 把一組零件依材質合併成少數幾個網格，減少繪製次數（賽車、看台布景） */
export function fuse(src) {
  src.updateMatrixWorld(true); const inv = src.matrixWorld.clone().invert(), bag = new Map(), M = new THREE.Matrix4();
  src.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const m = o.material, k = [m.type, m.color?.getHex(), m.roughness, m.metalness, m.map?.uuid, m.opacity, m.side, m.fog, m.flatShading, m.emissive?.getHex(), o.castShadow].join(); if (!bag.has(k)) bag.set(k, { m, s: o.castShadow, r: o.receiveShadow, g: [] }); const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()); g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); bag.get(k).g.push(g); });
  const out = new THREE.Group();
  for (const b of bag.values()) { const n = b.g.reduce((a, g) => a + g.attributes.position.count, 0), geo = new THREE.BufferGeometry(); for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * size); let i = 0; for (const g of b.g) { const s = g.attributes[name]; if (s) a.set(s.array, i); i += g.attributes.position.count * size; } geo.setAttribute(name, new THREE.BufferAttribute(a, size)); } b.g.forEach(g => g.dispose()); const m = new THREE.Mesh(geo, b.m); m.castShadow = b.s; m.receiveShadow = b.r; out.add(m); }
  return out;
}

/** 把單人、分割畫面、連線三種情況統一成座位清單。local = 這台裝置上的人 */
export const seats = c => (c.stages ? c.stages.map((stage, i) => ({ i, stage, m: c.motions[i], hud: c.huds[i], local: !c.online || i === c.online.me })) : [{ i: 0, stage: c.stage, m: c.motion, hud: c.hud, local: true }]);
export const TEAM = [0xe8431f, 0x1c6fe0, 0x1f9a55, 0x9b3fd4];

const SWAP = Array.from({ length: 33 }, (_, i) => (i < 11 ? i : i % 2 ? i + 1 : i - 1)); SWAP[7] = 8; SWAP[8] = 7;
/** 左右對調的姿勢：角色轉過來面向鏡頭時，玩家的右手會在畫面右邊 */
export const mirror = (out, pose) => { for (let i = 0; i < 33; i++) { const a = pose[SWAP[i]]; out[i].set(-a.x, a.y, a.z); } return out; };
