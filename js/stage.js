// three.js 舞台與共用零件：角色、天空、觀眾、粒子
import * as THREE from '../vendor/three/three.module.min.js';
export { THREE };

export const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
/** 有光澤的材質，會反射天空；用在角色、球、道具 */
export const shiny = (color, roughness = 0.5, o = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...o });
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, toneMapped: false, ...o });
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const pick = a => a[Math.floor(Math.random() * a.length)];
/** 固定種子的亂數：對戰時兩邊拿到一樣的題目 */
export const seeded = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const FONT = '"Chiron GoRound TC", "PingFang TC", sans-serif';

/** 畫在 canvas 上的貼圖 */
export function paint(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
/** 帶細顆粒的地面貼圖（草、紅土、雪） */
export const grain = (base, dots, repeat, { n = 2600, size = 2, stripes } = {}) => paint(256, 256, (g, w, h) => {
  g.fillStyle = base; g.fillRect(0, 0, w, h); if (stripes) { g.fillStyle = stripes; g.fillRect(0, 0, w / 2, h); }
  for (let i = 0; i < n; i++) { g.fillStyle = pick(dots); g.globalAlpha = rand(0.1, 0.45); g.fillRect(rand(0, w), rand(0, h), rand(1, size), rand(1, size * 1.6)); }
}, repeat);
export function sign(text, w, h, { fg = '#fff', bg = null, size = 0.7, glow = false } = {}) {
  const H = 160, W = Math.round(H * w / h), map = paint(W, H, g => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${H * size}px ${FONT}`; if (glow) { g.shadowColor = fg; g.shadowBlur = 22; } g.fillText(text, W / 2, H * 0.54, W * 0.94);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), flat(0xffffff, { map, transparent: !bg }));
}
const glowMap = paint(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(0.25, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
export function glow(color, size, pos, opacity = 0.8) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })); s.scale.setScalar(size); if (pos) s.position.set(...pos); return s;
}
/** 聚光燈的光柱 */
export function beam(color, r, h, pos, target, opacity = 0.16) {
  const map = paint(4, 128, (g, w, H) => { const l = g.createLinearGradient(0, 0, 0, H); l.addColorStop(0, 'rgba(255,255,255,1)'); l.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = l; g.fillRect(0, 0, w, H); });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r, h, 28, 1, true), flat(color, { map, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.geometry.translate(0, -h / 2, 0); m.position.set(...pos); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), new THREE.Vector3(...target).sub(m.position).normalize()); return m;
}
export const only = (o, layer) => { o.traverse(k => k.layers.set(layer)); return o; };

/** 一個視窗：自己的場景與相機。單人一個，分割畫面兩個 */
class View {
  constructor(stage, i, n) {
    this.stage = stage; this.i = i; this.n = n; this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 700);
    this.fov = 50; this.shake = 0; this.resize();
  }
  // 視窗太窄時拉寬視角，讓左右不被切掉
  setFov(f) { this.fov = f; this.resize(); }
  resize() {
    const c = this.camera, t = Math.tan(this.fov * Math.PI / 360), minH = t * (this.n > 1 ? 0.95 : 1.25); c.aspect = innerWidth / this.n / innerHeight;
    c.fov = c.aspect * t < minH ? Math.atan(minH / c.aspect) * 360 / Math.PI : this.fov; c.updateProjectionMatrix();
  }
  light({ sky = 0xffffff, ground = 0x88775a, amb = 1.5, sun = 2.2, dir = [6, 12, 6], area = 6, center = [0, 0, 0], color = 0xfff0d6 } = {}) {
    this.scene.add(new THREE.HemisphereLight(sky, ground, amb));
    const s = this.sun = new THREE.DirectionalLight(color, sun);
    s.offset = new THREE.Vector3(...dir); s.position.set(center[0] + dir[0], center[1] + dir[1], center[2] + dir[2]); s.target.position.set(...center);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; s.shadow.normalBias = 0.03;
    Object.assign(s.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far: 50 });
    this.scene.add(s, s.target); if (!this.scene.environment) this.env(STUDIO());
  }
  env(tex, k = 0.45) { this.pm?.dispose(); this.pm = this.stage.pmrem.fromEquirectangular(tex); this.scene.environment = this.pm.texture; this.scene.environmentIntensity = k; if (this.scene.background !== tex) tex.dispose(); }
  /** 天空：漸層、太陽光暈、雲；night 時改成星星與月亮 */
  sky(top, bottom, fogNear, fogFar, { clouds = 26, sun = 0.1, sunY = 0.3, night = false, cloud = '255,255,255' } = {}) {
    const t = paint(2048, 1024, (g, W, H) => {
      const l = g.createLinearGradient(0, 0, 0, H / 2); l.addColorStop(0, top); l.addColorStop(0.55, top); l.addColorStop(1, bottom); g.fillStyle = bottom; g.fillRect(0, 0, W, H); g.fillStyle = l; g.fillRect(0, 0, W, H / 2);
      const blob = (x, y, r, a, c) => { for (const o of [-W, 0, W]) { const k = g.createRadialGradient(x + o, y, 0, x + o, y, r); k.addColorStop(0, `rgba(${c},${a})`); k.addColorStop(0.5, `rgba(${c},${a * 0.55})`); k.addColorStop(1, `rgba(${c},0)`); g.fillStyle = k; g.fillRect(x + o - r, y - r, r * 2, r * 2); } };
      if (night) for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${rand(0.2, 0.95)})`; const r = rand(0.6, 1.8); g.fillRect(rand(0, W), rand(0, H * 0.46), r, r); }
      if (sun !== null) { const x = sun * W, y = (0.5 - sunY / 2) * H; blob(x, y, night ? 120 : 230, night ? 0.35 : 0.42, night ? '200,215,255' : '255,244,205'); blob(x, y, night ? 40 : 60, 1, '255,252,235'); if (night) { g.fillStyle = '#fdfbe9'; g.beginPath(); g.arc(x, y, 24, 0, 7); g.fill(); } }
      for (let i = 0; i < clouds; i++) { const x = rand(0, W), y = H * rand(0.27, 0.465), s = rand(0.5, 1.25) * (0.35 + (0.5 - y / H) * 4), n = 9; for (let k = 0; k < n; k++) { const u = k / (n - 1) - 0.5; blob(x + u * 210 * s, y + rand(-5, 5) * s - (0.25 - u * u) * 70 * s, rand(24, 42) * s, 0.85, cloud); } }
    });
    t.mapping = THREE.EquirectangularReflectionMapping; this.scene.background = t; this.env(t);
    if (fogFar) this.scene.fog = new THREE.Fog(bottom, fogNear, fogFar);
  }
  dispose() {
    this.scene.traverse(o => { o.geometry?.dispose(); for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); } if (o.isInstancedMesh || o.isLight) o.dispose?.(); });
    this.scene.background?.dispose?.(); this.pm?.dispose();
  }
}
// 沒有天空時（鏡頭畫面當背景）的攝影棚反射
const STUDIO = () => { const t = paint(512, 256, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#fff'); l.addColorStop(0.5, '#b9c3d4'); l.addColorStop(1, '#5d5a66'); g.fillStyle = l; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (const x of [40, 210, 380]) g.fillRect(x, 40, 70, 56); }); t.mapping = THREE.EquirectangularReflectionMapping; return t; };

export class Stage {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; this.pmrem = new THREE.PMREMGenerator(r);
    this.ratio = Math.min(devicePixelRatio || 1, 1.75); this.slow = 0; this.views = []; this.reset(); addEventListener('resize', () => this.resize());
  }
  reset(n = 1) { this.views.forEach(v => v.dispose()); this.views = Array.from({ length: n }, (_, i) => new View(this, i, n)); this.r.setClearColor(0, 0); this.resize(); }
  resize() { this.r.setPixelRatio(this.ratio); this.r.setSize(innerWidth, innerHeight, false); this.views.forEach(v => v.resize()); }
  render(dt) {
    // 幀率太低就降低解析度
    if (dt > 0.03) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.6);
    if (this.slow > 4 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.resize(); }
    const n = this.views.length, w = innerWidth / n, h = innerHeight; this.r.setScissorTest(n > 1);
    this.views.forEach((v, i) => {
      if (v.shake > 0) { v.shake = Math.max(0, v.shake - dt * 1.6); const s = v.shake * 0.12; v.camera.position.x += rand(-s, s); v.camera.position.y += rand(-s, s); }
      this.r.setViewport(i * w, 0, w, h); this.r.setScissor(i * w, 0, w, h); this.r.render(v.scene, v.camera);
    });
  }
}

export function mesh(geo, material, pos, shadow = true) {
  const m = new THREE.Mesh(geo, material); if (pos) m.position.set(...pos);
  m.castShadow = shadow; m.receiveShadow = false; return m;
}
export const box = (w, h, d, color, pos, shadow = true) => mesh(new THREE.BoxGeometry(w, h, d), mat(color), pos, shadow);
export function ground(w, d, color, pos = [0, 0, 0], map = null) {
  const m = mesh(new THREE.PlaneGeometry(w, d), mat(color, { map }), pos, false); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}

const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();

/** 依姿勢擺動的角色。骨頭長度固定，只取方向，所以不會因偵測誤差變形 */
export class Avatar {
  constructor({ shirt = 0xffffff, pants = 0x24304a, skin = 0xf0b98d, hair = 0x2b1d16, cap = null, gloves = null, shoes = 0xffffff, number = null, shorts = false, socks = 0xffffff, trim = 0xffffff, long = false, bare = false } = {}) {
    this.g = new THREE.Group();
    this.J = Array.from({ length: 33 }, () => new THREE.Vector3());
    const ms = shiny(shirt, 0.72), mp = shiny(pants, 0.75), mk = shiny(skin, 0.6), mh = shiny(hair, 0.45), msh = shiny(shoes, 0.4), mg = gloves !== null ? shiny(gloves, 0.35) : mk, mt = shiny(trim, 0.6), ml = shorts ? mk : mp;
    const limb = (r1, r2, m) => { const o = mesh(new THREE.CylinderGeometry(r1, r2, 1, 16), m); this.g.add(o); return o; };
    const ball = (r, m) => { const o = mesh(new THREE.SphereGeometry(r, 20, 14), m); this.g.add(o); return o; };
    const v2 = ([x, y]) => new THREE.Vector2(x, y);
    this.torso = mesh(new THREE.LatheGeometry([[0, -0.5], [0.76, -0.5], [0.74, -0.25], [0.84, 0.05], [0.98, 0.3], [0.93, 0.42], [0.66, 0.5], [0.3, 0.55], [0, 0.55]].map(v2), 28), ms); this.g.add(this.torso);
    if (!bare) { const col = mesh(new THREE.TorusGeometry(0.31, 0.07, 8, 24), mt, [0, 0.53, 0], false); col.rotation.x = Math.PI / 2; this.torso.add(col); }
    this.torso.add(mesh(new THREE.CylinderGeometry(0.775, 0.775, 0.07, 24), mt, [0, -0.46, 0], false));
    this.hips = ball(1, mp); this.hips.scale.set(0.172, 0.14, 0.135);
    const mu = bare ? mk : ms;
    this.shoulders = [ball(0.082, mu), ball(0.082, mu)];
    this.up = [limb(0.056, 0.078, mu), limb(0.056, 0.078, mu)];
    if (!bare) this.up.forEach(o => o.add(mesh(new THREE.CylinderGeometry(0.062, 0.063, 0.08, 16), mt, [0, 0.4, 0], false)));
    this.elb = [ball(0.052, mk), ball(0.052, mk)];
    this.fore = [limb(0.04, 0.052, mk), limb(0.04, 0.052, mk)];
    this.hand = [ball(gloves !== null ? 0.11 : 0.066, mg), ball(gloves !== null ? 0.11 : 0.066, mg)];
    this.th = [limb(0.07, 0.098, mp), limb(0.07, 0.098, mp)];
    this.kn = [ball(0.071, ml), ball(0.071, ml)];
    this.sh = [limb(0.048, 0.07, ml), limb(0.048, 0.07, ml)];
    if (shorts) this.sh.forEach(o => { const k = mesh(new THREE.CylinderGeometry(0.056, 0.068, 0.55, 16), shiny(socks, 0.8), [0, 0.22, 0], false); o.add(k); });
    this.ft = [0, 1].map(() => { const f = mesh(new THREE.SphereGeometry(1, 18, 12), msh); f.scale.set(0.065, 0.055, 0.135); f.add(mesh(new THREE.CylinderGeometry(1.02, 1.02, 0.35, 20), shiny(0xf4f4f4, 0.8), [0, -0.72, 0], false)); this.g.add(f); return f; });
    this.neck = limb(0.05, 0.055, mk);
    this.head = new THREE.Group(); this.g.add(this.head);
    const add = (g, m, pos, sc) => { const o = mesh(g, m, pos, false); if (sc) o.scale.set(...sc); this.head.add(o); return o; }, S = (r, n = 14) => new THREE.SphereGeometry(r, n, n);
    this.head.add(mesh(S(0.15, 26), mk));
    const hairM = mesh(new THREE.SphereGeometry(0.16, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.56), mh); hairM.rotation.x = 0.55; hairM.position.y = 0.01; this.head.add(hairM);
    if (long) { add(S(0.075), mh, [0, 0.06, 0.18]); add(S(0.055), mh, [0, -0.03, 0.2], [0.8, 1.9, 0.8]); }
    const dark = shiny(0x1c1612, 0.15), wht = shiny(0xffffff, 0.3), blush = flat(0xff7d6b, { transparent: true, opacity: 0.3 });
    for (const s of [-1, 1]) {
      add(S(0.03), wht, [s * 0.056, 0.012, -0.129], [0.9, 1.15, 0.6]); add(S(0.0195), dark, [s * 0.054, 0.01, -0.143], [0.9, 1.15, 0.5]); add(S(0.0055, 8), flat(0xffffff), [s * 0.054 + 0.006, 0.019, -0.153]);
      const br = add(new THREE.BoxGeometry(0.05, 0.011, 0.012), mh, [s * 0.057, 0.064, -0.137]); br.rotation.z = s * -0.14; br.rotation.y = s * 0.35;
      add(S(0.026, 10), blush, [s * 0.088, -0.034, -0.119], [1, 0.7, 0.3]); add(S(0.032), mk, [s * 0.15, -0.01, 0], [0.6, 1.1, 0.9]);
    }
    add(S(0.017), mk, [0, -0.018, -0.152]); const mouth = add(new THREE.TorusGeometry(0.034, 0.0065, 8, 16, 2.1), shiny(0x9c3b33, 0.5), [0, -0.044, -0.136]); mouth.rotation.z = Math.PI + 0.52; mouth.rotation.x = 0.25;
    if (cap !== null) {
      const mc = shiny(cap, 0.6);
      this.head.add(mesh(new THREE.SphereGeometry(0.166, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), mc, [0, 0.022, 0]), mesh(new THREE.SphereGeometry(0.014, 8, 8), mc, [0, 0.19, 0], false));
      const brim = mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.016, 18), mc, [0, 0.052, -0.14]); brim.scale.z = 0.95; this.head.add(brim);
    }
    if (number) {
      const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
      x.font = '900 92px "Chiron GoRound TC", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = number.color || '#fff'; x.fillText(number.text, 64, 68);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      this.num = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), mat(0xffffff, { map: t, transparent: true })); this.g.add(this.num);
    }
    this.footY = 0.05; this.grounded = true;
  }
  static between(o, a, b) {
    tmp.subVectors(b, a); const len = tmp.length() || 0.001; o.position.addVectors(a, b).multiplyScalar(0.5);
    o.quaternion.setFromUnitVectors(UP, tmp.divideScalar(len)); o.scale.y = len;
  }
  pose(p) {
    const J = this.J, dir = (a, b, len, out, from) => out.subVectors(p[b], p[a]).normalize().multiplyScalar(len).add(from);
    const hip = tmp.addVectors(p[23], p[24]).multiplyScalar(0.5).clone(), chest = new THREE.Vector3().addVectors(p[11], p[12]).multiplyScalar(0.5);
    // 站立時手機/平板鏡頭常把上身估得偏斜，略為壓低前後傾
    const spine = chest.clone().sub(hip); spine.z *= 0.6; spine.normalize();
    const hx = X.subVectors(p[24], p[23]).normalize().clone(), sx = X.subVectors(p[12], p[11]).normalize().clone();
    const H = new THREE.Vector3(0, 0, 0), C = H.clone().addScaledVector(spine, 0.47);
    J[23].copy(H).addScaledVector(hx, -0.095); J[24].copy(H).addScaledVector(hx, 0.095);
    J[11].copy(C).addScaledVector(sx, -0.195); J[12].copy(C).addScaledVector(sx, 0.195);
    dir(11, 13, 0.28, J[13], J[11]); dir(13, 15, 0.26, J[15], J[13]); dir(12, 14, 0.28, J[14], J[12]); dir(14, 16, 0.26, J[16], J[14]);
    dir(23, 25, 0.42, J[25], J[23]); dir(25, 27, 0.42, J[27], J[25]); dir(24, 26, 0.42, J[26], J[24]); dir(26, 28, 0.42, J[28], J[26]);
    if (this.arm) this.arm(J); // 遊戲可在此覆寫手臂（例如雙手握棒）
    const lift = this.grounded ? this.footY - Math.min(J[27].y, J[28].y) : 0.9;
    for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) J[i].y += lift;
    H.y += lift; C.y += lift; this.hipY = lift;

    Y.copy(spine); Z.crossVectors(sx, Y).normalize(); X.crossVectors(Y, Z).normalize();
    this.torso.position.copy(H).lerp(C, 0.5); this.torso.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); this.torso.scale.set(0.215, 0.56, 0.13);
    if (this.num) { this.num.position.copy(this.torso.position).addScaledVector(Z, 0.128).addScaledVector(Y, 0.05); this.num.quaternion.copy(this.torso.quaternion); }
    this.hips.position.copy(H);
    [[11, 13, 15, 23, 25, 27], [12, 14, 16, 24, 26, 28]].forEach(([s, e, w, h, k, a], i) => {
      this.shoulders[i].position.copy(J[s]); this.elb[i].position.copy(J[e]); this.hand[i].position.copy(J[w]); this.kn[i].position.copy(J[k]);
      Avatar.between(this.up[i], J[s], J[e]); Avatar.between(this.fore[i], J[e], J[w]); Avatar.between(this.th[i], J[h], J[k]); Avatar.between(this.sh[i], J[k], J[a]);
      this.ft[i].position.copy(J[a]).add(tmp.set(0, -0.005, -0.05));
    });
    const ears = X.addVectors(p[7], p[8]).multiplyScalar(0.5), face = Y.subVectors(p[0], ears); face.y = clamp(face.y, -0.08, 0.06);
    const top = Z.copy(C).addScaledVector(spine, 0.27).clone();
    this.head.position.copy(top); this.head.quaternion.setFromUnitVectors(tmp.set(0, 0, -1), face.normalize());
    Avatar.between(this.neck, C, top);
  }
  world(i, out = new THREE.Vector3()) { return this.g.localToWorld(out.copy(this.J[i])); }
}

/** 觀眾席：方塊人 instancing */
export function crowd(scene, rows, { colors = [0xe4572e, 0xffffff, 0x2f7fd1, 0xf5c22b, 0x2a2f45, 0xf28db2], base = 0xb9c4cc } = {}) {
  const people = [];
  for (const r of rows) { // {from:[x,z], to:[x,z], y, n, steps, back:[dx,dz]}
    for (let s = 0; s < r.steps; s++) {
      const ox = r.back[0] * s, oz = r.back[1] * s, y = r.y + s * 0.75;
      const len = Math.hypot(r.to[0] - r.from[0], r.to[1] - r.from[1]);
      const st = box(len, 0.75 * (s + 1) + r.y, Math.hypot(...r.back), base, [(r.from[0] + r.to[0]) / 2 + ox, (y + 0) / 2, (r.from[1] + r.to[1]) / 2 + oz], false);
      st.rotation.y = -Math.atan2(r.to[1] - r.from[1], r.to[0] - r.from[0]); scene.add(st);
      const n = Math.floor(len / 0.85);
      for (let i = 0; i < n; i++) if (Math.random() < 0.8) {
        const k = (i + 0.5) / n; people.push([r.from[0] + (r.to[0] - r.from[0]) * k + ox, y, r.from[1] + (r.to[1] - r.from[1]) * k + oz]);
      }
    }
  }
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.24, 0.4, 3, 7), mat(0xffffff), people.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 7, 6), mat(0xffffff), people.length);
  const hair = new THREE.InstancedMesh(new THREE.SphereGeometry(0.185, 7, 5, 0, 7, 0, 1.5), mat(0xffffff), people.length);
  const arms = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.065, 0.5, 2, 5).translate(0, 0.28, 0), mat(0xffffff), people.length * 2);
  const c = new THREE.Color(), m = new THREE.Matrix4(), e = new THREE.Euler(), hid = new THREE.Matrix4().makeScale(0, 0, 0);
  const skins = [0xf0c09a, 0xd9a06f, 0x9a6642, 0xf5d0ae];
  people.forEach((_, i) => { body.setColorAt(i, c.set(pick(colors))); arms.setColorAt(i * 2, c); arms.setColorAt(i * 2 + 1, c); head.setColorAt(i, c.set(pick(skins))); hair.setColorAt(i, c.set(pick([0x1d1512, 0x3a2418, 0x5e3a20, 0x111111, 0xe8453c, 0xffd21f]))); });
  const phase = people.map(() => Math.random() * 6);
  const all = [body, head, hair, arms]; scene.add(...all); const mid = new THREE.Vector3(); people.forEach(p => mid.add(new THREE.Vector3(...p))); mid.divideScalar(Math.max(1, people.length)); const far = Math.max(0, ...people.map(p => mid.distanceTo(new THREE.Vector3(...p)))) + 2; all.forEach(o => { o.boundingSphere = new THREE.Sphere(mid, far); }); // 看不到的看台不用畫
  let hype = 0, acc = 1;
  const api = {
    cheer(v = 1) { hype = Math.max(hype, v); },
    update(dt, t) {
      hype = Math.max(0, hype - dt * 0.45); acc += dt; if (acc < 0.05) return; acc = 0; arms.visible = hype > 0.15;
      people.forEach((p, i) => {
        const j = Math.max(0, Math.sin(t * (hype > 0 ? 9 : 1.6) + phase[i])) * (0.03 + hype * 0.4);
        body.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 0.42 + j, p[2])); head.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 1.02 + j, p[2])); hair.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 1.05 + j, p[2]));
        const up = hype > 0.15 && phase[i] < 4.5; for (const s of [0, 1]) arms.setMatrixAt(i * 2 + s, up ? m.makeRotationFromEuler(e.set(0, 0, (s ? -1 : 1) * (0.35 + Math.sin(t * 9 + phase[i]) * 0.25))).setPosition(p[0] + (s ? 0.2 : -0.2), p[1] + 0.62 + j, p[2]) : hid);
      });
      all.forEach(o => { o.instanceMatrix.needsUpdate = true; });
    },
  };
  api.update(1, 0); return api;
}

export class Particles {
  constructor(scene, n = 160, size = 0.09) {
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), flat(0xffffff), n); this.m.frustumCulled = false;
    this.p = Array.from({ length: n }, () => ({ life: 0, pos: new THREE.Vector3(), v: new THREE.Vector3(), s: 1 })); this.i = 0;
    const c = new THREE.Color(0xffffff); for (let i = 0; i < n; i++) this.m.setColorAt(i, c);
    scene.add(this.m); this.update(0);
  }
  burst(pos, n, colors, speed = 4, { up = 2, g = 9, life = 0.9, size = 1 } = {}) {
    const c = new THREE.Color();
    for (let k = 0; k < n; k++) {
      const i = this.i = (this.i + 1) % this.p.length, a = this.p[i];
      a.pos.copy(pos); a.v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize().multiplyScalar(speed * rand(0.3, 1)); a.v.y += up;
      a.life = a.max = life * rand(0.6, 1.2); a.g = g; a.s = size * rand(0.6, 1.3); this.m.setColorAt(i, c.set(pick(colors)));
    }
    this.m.instanceColor.needsUpdate = true;
  }
  update(dt) {
    this.p.forEach((a, i) => {
      if (a.life > 0) { a.life -= dt; a.v.y -= a.g * dt; a.pos.addScaledVector(a.v, dt); }
      const s = a.life > 0 ? a.s * Math.min(1, a.life / a.max * 2) : 0;
      this.m.setMatrixAt(i, M.makeScale(s, s, s).setPosition(a.pos));
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}

/** 擊中時擴散的光環與閃光 */
export class Impact {
  constructor(scene, layer = 0) { this.p = Array.from({ length: 4 }, () => { const r = new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40), flat(0xffffff, { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })), f = glow(0xffffff, 1); r.visible = f.visible = false; r.layers.set(layer); f.layers.set(layer); scene.add(r, f); return { r, f, t: 1, s: 1 }; }); this.i = 0; }
  hit(pos, color = 0xffffff, size = 1) { const a = this.p[this.i = (this.i + 1) % 4]; a.t = 0; a.s = size; a.r.position.copy(pos); a.f.position.copy(pos); a.r.material.color.set(color); a.f.material.color.set(color); }
  update(dt, cam) { for (const a of this.p) { a.r.visible = a.f.visible = a.t < 1; if (a.t >= 1) continue; a.t += dt * 2.8; const k = 1 - (1 - Math.min(1, a.t)) ** 3; a.r.scale.setScalar(a.s * (0.2 + k)); a.r.quaternion.copy(cam.quaternion); a.r.material.opacity = 1 - k; a.f.scale.setScalar(a.s * 2.4 * (0.5 + k * 0.5)); a.f.material.opacity = 0.9 * (1 - k); } }
}

/** 面向鏡頭的帶狀拖尾 */
export class Trail {
  constructor(scene, color, width = 0.08, n = 18, opacity = 0.7) {
    this.n = n; this.w = width; this.pts = [];
    const g = this.g = new THREE.BufferGeometry(); this.a = new Float32Array(n * 6); g.setAttribute('position', new THREE.BufferAttribute(this.a, 3));
    const idx = []; for (let i = 0; i < n - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(idx);
    this.m = new THREE.Mesh(g, flat(color, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, fog: false })); this.m.frustumCulled = false; scene.add(this.m);
  }
  clear() { this.pts.length = 0; }
  push(p) { this.pts.unshift(p.clone()); if (this.pts.length > this.n) this.pts.pop(); }
  update(cam) {
    const { pts, n, a } = this; this.m.visible = pts.length > 1; if (!this.m.visible) return;
    for (let i = 0; i < n; i++) {
      const p = pts[Math.min(i, pts.length - 1)], o = pts[Math.min(i + 1, pts.length - 1)], b = pts[Math.max(0, Math.min(i, pts.length - 1) - 1)];
      X.subVectors(b, o); Y.subVectors(cam.position, p); Z.crossVectors(X, Y); if (Z.lengthSq() < 1e-9) Z.set(0, 1, 0); Z.normalize().multiplyScalar(this.w * (1 - Math.min(i, pts.length - 1) / (pts.length - 1)));
      a.set([p.x + Z.x, p.y + Z.y, p.z + Z.z, p.x - Z.x, p.y - Z.y, p.z - Z.z], i * 6);
    }
    this.g.attributes.position.needsUpdate = true;
  }
}

/** 收縮的時機圈：縮到內圈時就是出手時機 */
export class TimingRing {
  constructor(scene, r = 0.3, layer = 0) {
    this.g = new THREE.Group(); this.r = r;
    this.inner = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 40), flat(0xffffff, { transparent: true, opacity: 0.9, depthTest: false, fog: false }));
    this.outer = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r * 1.02, 40), flat(0xffe14a, { transparent: true, depthTest: false, fog: false }));
    this.g.add(this.inner, this.outer); this.g.visible = false; this.g.renderOrder = 9; only(this.g, layer); scene.add(this.g);
  }
  show(pos, left, lead, cam) {
    this.g.visible = left < lead && left > -0.22; if (!this.g.visible) return;
    this.g.position.copy(pos); this.g.quaternion.copy(cam.quaternion);
    const k = clamp(left / lead, 0, 1); this.outer.scale.setScalar(1 + k * 1.9); this.outer.material.opacity = 1 - k * 0.75;
    this.outer.material.color.set(Math.abs(left) < 0.13 ? 0x3dff7c : 0xffe14a);
  }
  hide() { this.g.visible = false; }
}

export function tree(s = 1, color = 0x2c6b45, snow = false) {
  const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.12, 0.17, 0.8, 6), mat(0x6b4a2f), [0, 0.4, 0]));
  [[1.05, 1.3, 1.15], [0.88, 1.2, 1.8], [0.68, 1.1, 2.45], [0.44, 1, 3.05]].forEach(([r, h, y]) => {
    g.add(mesh(new THREE.ConeGeometry(r, h, 9), mat(new THREE.Color(color).offsetHSL(0, 0, (y - 1.8) * 0.035), { flatShading: true }), [0, y, 0]));
    if (snow) g.add(mesh(new THREE.ConeGeometry(r * 0.72, h * 0.66, 8), mat(0xffffff), [0, y + h * 0.2, 0], false));
  });
  g.scale.setScalar(s); return g;
}
/** 圓形的闊葉樹 */
export function bush(s = 1, color = 0x4f9a45) {
  const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.13, 0.2, 1.4, 7), mat(0x6b4a2f), [0, 0.7, 0]));
  for (const [x, y, z, r] of [[0, 2.1, 0, 0.95], [0.6, 1.7, 0.2, 0.65], [-0.6, 1.75, 0.1, 0.7], [0.1, 1.7, 0.6, 0.6]]) g.add(mesh(new THREE.IcosahedronGeometry(r, 1), mat(new THREE.Color(color).offsetHSL(0, 0, (y - 1.9) * 0.12), { flatShading: true }), [x, y, z]));
  g.scale.setScalar(s); return g;
}
