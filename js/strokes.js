// 游泳的動作：每一式用八個關鍵姿勢繞成一圈，中間用平滑曲線補
// 座標跟著身體：+x 右手邊、+y 頭的方向、-z 胸口那一側（趴著時 -z 朝下）。手的位置從肩膀算，腳的位置從髖部算
import { THREE, mesh, shiny, flat, paint, rand, Avatar } from './stage.js';
import { P, ik, newPose } from './pose.js';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sin = Math.sin, cos = Math.cos;
/** 0 到 1 的平滑進出 */
export const ease = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** 相位離 c 多近：在 c 是 1，差 w 以上是 0 */
const near = (a, c, w) => { const d = Math.abs(((a - c + PI) % (PI * 2) + PI * 2) % (PI * 2) - PI); return ease(1 - d / w); };
/** 封閉的 Catmull-Rom：a 走 2π 剛好一圈 */
function loop(K, a) {
  const n = K.length, u = ((a / (PI * 2)) % 1 + 1) % 1 * n, i = Math.floor(u), f = u - i, k = j => K[(i + j + n) % n], [p, q, r, s] = [k(-1), k(0), k(1), k(2)];
  return q.map((_, c) => q[c] + 0.5 * f * (r[c] - p[c] + f * (2 * p[c] - 5 * q[c] + 4 * r[c] - s[c] + f * (3 * (q[c] - r[c]) + s[c] - p[c]))));
}
const flip = ([x, y, z]) => [-x, y, z];

// 右手的一圈，每列是手的位置和手肘偏向。0 = 往前伸直，0 到 π 在水裡划，π 到 2π 移回前面
const FREE = [[0, 0.53, -0.05, 0.6, -0.2, 0.8], [0.04, 0.4, -0.27, 0.7, 0, 0.8], [-0.05, 0.06, -0.45, 0.9, -0.1, 0.5], [-0.02, -0.3, -0.36, 0.6, -0.2, 0.7], [0.08, -0.5, -0.04, 0.4, -0.3, 1], [0.2, -0.24, 0.17, 0.4, -0.1, 1], [0.22, 0.12, 0.2, 0.5, -0.1, 1], [0.08, 0.42, 0.13, 0.5, -0.2, 1]];
const BACK = [[0.03, 0.53, 0.05, 0.5, -0.4, 0.2], [0.24, 0.36, 0.22, 0.5, -1, 0.3], [0.36, -0.02, 0.24, 0.3, -1, 0.4], [0.24, -0.34, 0.24, 0.5, -0.6, 0.4], [0.06, -0.53, 0.02, 0.5, 0, 0.4], [0.03, -0.38, -0.37, 0.6, 0, 0.3], [0.01, 0.02, -0.535, 0.6, 0, 0.2], [0.03, 0.39, -0.36, 0.6, 0, 0.3]];
const FLY = [[0, 0.53, -0.05, 0.7, -0.1, 0.7], [0.18, 0.42, -0.24, 0.8, 0, 0.7], [0, 0.04, -0.42, 0.9, 0, 0.5], [0.04, -0.33, -0.28, 0.8, -0.1, 0.6], [0.24, -0.46, 0.04, 0.4, -0.3, 1], [0.48, -0.16, 0.17, 0.2, -0.4, 1], [0.5, 0.14, 0.15, 0.2, -0.4, 1], [0.24, 0.47, 0.06, 0.4, -0.3, 1]];
const BREAST = [[-0.15, 0.51, -0.05, 0.9, -0.2, 0.4], [0.02, 0.5, -0.08, 0.9, -0.2, 0.4], [0.32, 0.36, -0.14, 0.9, -0.1, 0.5], [0.27, 0.1, -0.3, 1, -0.1, 0.4], [-0.05, 0.1, -0.27, 0.8, -0.9, 0], [-0.15, 0.22, -0.17, 0.7, -0.9, 0], [-0.16, 0.4, -0.08, 0.8, -0.5, 0.2], [-0.15, 0.5, -0.05, 0.9, -0.3, 0.3]];
// 蛙腳：收腿、腳掌外翻、往後夾水，最後一欄是外翻多少
const FROG = [[0.05, -0.87, 0, 0], [0.05, -0.87, 0, 0], [0.06, -0.86, 0.02, 0], [0.12, -0.72, 0.14, 0.3], [0.2, -0.5, 0.25, 1], [0.44, -0.54, 0.2, 1], [0.36, -0.78, 0.04, 0.5], [0.1, -0.87, 0, 0]];

/** 一格動作。所有欄位都是數字或數字陣列，換動作時才能直接內插 */
const frame = o => ({ hr: [0, 0.53, 0], hl: [0, 0.53, 0], er: [0.6, -0.2, 0.8], el: [-0.6, -0.2, 0.8], fr: [0.07, -0.86, 0], fl: [-0.07, -0.86, 0], kr: [0, 0, -1], kl: [0, 0, -1], chest: [0.5, 0], tilt: -PI / 2, roll: 0, lift: -0.1, nod: 0.1, face: 0, out: 0, point: 1, ...o });
const hands = (K, a, b) => { const r = loop(K, a), l = loop(K, b); return { hr: r.slice(0, 3), er: r.slice(3), hl: flip(l.slice(0, 3)), el: flip(l.slice(3)) }; };
// 踢水：腳往背側抬起時膝蓋跟著彎，往下踢時打直
const kick = (s, z, up = 0.09) => [s * 0.07, -0.86 + Math.max(0, z) * up / 0.15, z], both = z => ({ fr: kick(1, z, 0.12), fl: kick(-1, z, 0.12) });
const mixv = (a, b, k) => (typeof a === 'number' ? a + (b - a) * k : a.map((v, i) => v + (b[i] - v) * k));
const mix = (A, B, k) => { const o = {}; for (const i in B) o[i] = mixv(A[i], B[i], k); return o; };

export const MOVES = {
  free(a, k) { // 身體左右滾，換右手移臂時轉頭吸氣
    const roll = sin(a) * 0.5, b = near(a, PI * 1.32, 1.35); return frame({ ...hands(FREE, a, a + PI), fr: kick(1, sin(k) * 0.14), fl: kick(-1, -sin(k) * 0.14), roll, nod: 0.18 - b * 0.1, face: -roll - b * 1.35, tilt: -PI / 2 + 0.03 });
  },
  back(a, k) { // 頭不動，肩膀滾
    const roll = -sin(a) * 0.42; return frame({ ...hands(BACK, a, a + PI), fr: kick(1, sin(k) * 0.13 + 0.03), fl: kick(-1, 0.03 - sin(k) * 0.13), roll: PI + roll, nod: -0.22, face: -roll, tilt: -PI / 2 + 0.09, lift: -0.07 });
  },
  fly(a) { // 一次划手配兩次海豚腿，出水時換氣
    const br = near(a, PI * 1.1, 1.3), dive = near(a, 0.1, 1.1), z = -cos(2 * a - 0.5) * 0.17; return frame({ ...hands(FLY, a, a), ...both(z), chest: [0.5, 0.05 + 0.14 * br - 0.1 * dive], tilt: -PI / 2 + 0.03 + 0.2 * br - 0.16 * dive, lift: -0.11 + 0.07 * br + 0.05 * dive, nod: 0.05 + br * 0.75 - dive * 0.35 });
  },
  breast(a) { // 夾手時抬上身換氣，再把手往前送、同時夾腿滑行
    const up = near(a, PI * 1.05, 1.25), f = loop(FROG, a), o = Math.max(0, f[3]), foot = f.slice(0, 3), knee = [0.1 + o * 0.5, 0, -1]; return frame({ ...hands(BREAST, a, a), fr: foot, fl: flip(foot), kr: knee, kl: flip(knee), out: o, point: 1 - o * 0.75, chest: [0.5, 0.02 + up * 0.22], tilt: -PI / 2 + up * 0.3, lift: -0.13 + up * 0.03, nod: 0.12 + up * 0.55 });
  },
  /** 水下流線型：雙手夾頭、海豚腿；s 是往下(-)或往上(+)的角度 */
  stream(a, k, s = 0) { const z = sin(k * 0.62); return frame({ hr: [-0.15, 0.51, 0.02], hl: [0.15, 0.51, 0.02], ...both(z * 0.13), chest: [0.5, -z * 0.03], tilt: -PI / 2 + s, nod: -0.15 }); },
  stand() { return frame({ hr: [0.1, -0.5, -0.04], hl: [-0.1, -0.5, -0.04], er: [0.5, 0, 1], el: [-0.5, 0, 1], fr: [0.11, -0.86, 0], fl: [-0.11, -0.86, 0], tilt: 0, lift: 1.72, nod: 0, point: 0 }); },
  /** 各就各位：彎腰、手伸向台緣、前後腳 */
  set() { return frame({ hr: [-0.02, -0.5, -0.12], hl: [0.02, -0.5, -0.12], er: [0.6, 0, 1], el: [-0.6, 0, 1], fr: [0.1, -0.7, -0.14], fl: [-0.1, -0.66, 0.2], chest: [0.12, -0.62], tilt: 0, lift: 1.57, nod: -0.75, point: 0 }); },
  /** 騰空：j 從 0 到 1 */
  leap(a, k, j) { return frame({ hr: [-0.15, 0.51, -0.02], hl: [0.15, 0.51, -0.02], fr: [0.05, -0.87, 0.02], fl: [-0.05, -0.87, 0.02], chest: [0.5, -0.12 * (1 - j)], tilt: -0.55 - j * 1.42, lift: 1.57 * (1 - j) + 0.2 * j + sin(j * PI) * 0.42, nod: -0.2, point: Math.min(1, j * 3) }); },
  /** 轉身：縮成一團 */
  tuck() { return frame({ hr: [0.12, 0.05, -0.36], hl: [-0.12, 0.05, -0.36], fr: [0.12, -0.42, -0.12], fl: [-0.12, -0.42, -0.12], kr: [0.1, 0.4, -1], kl: [-0.1, 0.4, -1], chest: [0.42, -0.24], tilt: -0.75, lift: -0.28, nod: -0.2, point: 0.3 }); },
  /** 到終點：在水裡站直，第一名舉雙手，其他人揮手 */
  done(a, k, win) { const w = sin(k * 0.55), t = sin(k * 0.4) * 0.14; return frame({ hr: win ? [0.12 + w * 0.05, 0.5 + w * 0.03, -0.06] : [0.16 + w * 0.16, 0.48, -0.04], hl: win ? [-0.12 + w * 0.05, 0.5 - w * 0.03, -0.06] : [-0.36, -0.06, -0.26], er: [0.8, -0.3, 0], el: [-0.8, -0.3, 0], fr: [0.16, -0.78, t], fl: [-0.16, -0.78, -t], tilt: 0, lift: -0.36 + (win ? Math.abs(w) * 0.07 : 0), nod: 0.08, point: 0.6 }); },
};

/** 泳者：連身泳衣、泳帽、蛙鏡 */
export function swimmer(i, color) {
  const av = new Avatar({ shirt: color, pants: color, shorts: true, bare: true, socks: 0xf0b98d, trim: 0xffffff, shoes: 0xf0b98d, hair: 0x2b1d16 }), W = new THREE.Group(); av.grounded = false; W.add(av.g); av.ft.forEach(f => { f.clear(); f.scale.set(0.05, 0.036, 0.13); }); // 光腳
  const cap = mesh(new THREE.SphereGeometry(0.172, 24, 16, 0, 7, 0, 1.5), shiny(color, 0.25), [0, 0.018, 0.005]); cap.rotation.x = 0.28; const st = mesh(new THREE.TorusGeometry(0.157, 0.011, 8, 30), shiny(0x14162b, 0.4), [0, 0.02, 0], false); st.rotation.x = PI / 2; av.head.add(cap, st); for (const s of [-1, 1]) { const g = mesh(new THREE.SphereGeometry(0.037, 14, 10), shiny(0x19c8ff, 0.05, { metalness: 0.6 }), [s * 0.056, 0.016, -0.135], false); g.scale.z = 0.5; av.head.add(g); }
  return { av, W, pp: newPose(), F: MOVES.stand(), F0: null, move: 'stand', from: -9 };
}

const t1 = V(), t2 = V(), t3 = V(), FWD = V(0, 0, -1);
/** 換到某個動作，用 dur 秒接過去；回傳這一格的姿勢 */
export function perform(s, t, move, args, dur = 0.3) {
  if (move !== s.move) { s.F0 = s.F; s.move = move; s.from = t; s.dur = dur; } const f = MOVES[move](...args), k = ease((t - s.from) / s.dur); s.F = s.F0 && k < 1 ? mix(s.F0, f, k) : f; if (k >= 1) s.F0 = null; draw(s, s.F); return s.F;
}
function draw({ av, pp, W }, F) {
  const [cy, cz] = F.chest, o = pp; o[P.hipL].set(-0.11, 0, 0); o[P.hipR].set(0.11, 0, 0); o[P.shL].set(-0.19, cy, cz); o[P.shR].set(0.19, cy, cz); o[P.nose].set(0, cy + 0.24, cz - 0.13); o[P.earL].set(-0.08, cy + 0.26, cz); o[P.earR].set(0.08, cy + 0.26, cz);
  for (const [h, e, S, E, H] of [[F.hr, F.er, P.shR, P.elR, P.wrR], [F.hl, F.el, P.shL, P.elL, P.wrL]]) ik(o[S], t1.set(...h).add(o[S]), 0.28, 0.26, t2.set(...e), o[E], o[H]);
  for (const [f, k, S, E, H] of [[F.fr, F.kr, P.hipR, P.knR, P.anR], [F.fl, F.kl, P.hipL, P.knL, P.anL]]) ik(o[S], t1.set(...f), 0.44, 0.44, t2.set(...k), o[E], o[H]);
  av.pose(o); av.head.rotation.set(F.nod, F.face, 0, 'YXZ');
  [[P.knL, P.anL, -1], [P.knR, P.anR, 1]].forEach(([k, a, s], i) => { t3.subVectors(av.J[a], av.J[k]).normalize().lerp(FWD, 1 - F.point); t3.x += s * F.out; t3.normalize(); av.ft[i].quaternion.setFromUnitVectors(FWD, t3); av.ft[i].position.copy(av.J[a]).addScaledVector(t3, 0.075); });
  const g = av.g; g.rotation.set(F.tilt, F.roll, 0); g.position.set(0, -0.9, 0).applyEuler(g.rotation); W.position.y = F.lift;
}

/** 水面的白沫與漣漪：貼著水面慢慢散開、變淡 */
export class Foam {
  constructor(sc, n = 220) {
    const map = paint(128, 128, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 150; i++) { const a = rand(0, 7), r = 60 * Math.sqrt(Math.random()) * 0.82, x = 64 + cos(a) * r, y = 64 + sin(a) * r, s = rand(2, 9), k = g.createRadialGradient(x, y, 0, x, y, s), v = (1 - r / 58) * 0.6 + 0.08; k.addColorStop(0, `rgba(255,255,255,${v})`); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(x - s, y - s, s * 2, s * 2); } });
    this.m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-PI / 2), flat(0xffffff, { map, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }), n); this.m.frustumCulled = false; this.m.renderOrder = 2;
    this.p = Array.from({ length: n }, () => ({ life: 0 })); this.i = 0; this.M = new THREE.Matrix4(); this.c = new THREE.Color(0); this.q = new THREE.Quaternion(); for (let i = 0; i < n; i++) this.m.setColorAt(i, this.c); sc.add(this.m); this.update(0);
  }
  add(x, z, size, life = 1, a = 0.7) { this.p[this.i = (this.i + 1) % this.p.length] = { x, z, size, life, max: life, a, r: rand(0, 7) }; }
  update(dt) {
    this.p.forEach((p, i) => { p.life -= dt; const u = p.life > 0 ? p.life / p.max : 0, s = u ? p.size * (1.9 - u) : 0; this.m.setMatrixAt(i, this.M.compose(t1.set(p.x || 0, 0.03, p.z || 0), this.q.setFromAxisAngle(t2.set(0, 1, 0), p.r || 0), t3.set(s, 1, s))); this.m.setColorAt(i, this.c.setScalar(u * (p.a || 0))); });
    this.m.instanceMatrix.needsUpdate = this.m.instanceColor.needsUpdate = true;
  }
}
