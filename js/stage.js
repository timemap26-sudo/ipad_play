// three.js 舞台與共用零件：角色、天空、觀眾、粒子
import * as THREE from '../vendor/three/three.module.min.js';
import { P } from './pose.js';
export { THREE };

export const mat = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });
export const flat = (color, o = {}) => new THREE.MeshBasicMaterial({ color, ...o });
export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
export const pick = a => a[Math.floor(Math.random() * a.length)];

export class Stage {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.ratio = Math.min(devicePixelRatio || 1, 1.75);
    this.slow = 0;
    this.reset();
    addEventListener('resize', () => this.resize());
  }
  reset() {
    this.scene?.traverse(o => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) if (m) { m.map?.dispose(); m.dispose(); }
      if (o.isInstancedMesh || o.isLight) o.dispose?.();
    });
    this.scene?.background?.dispose?.();
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(50, 1, 0.05, 600);
    this.fov = 50; this.shake = 0;
    this.r.setClearColor(0, 0);
    this.resize();
  }
  // 直向時拉寬視角，讓左右不被切掉
  setFov(f) { this.fov = f; this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.r.setPixelRatio(this.ratio); this.r.setSize(w, h, false);
    const c = this.camera; c.aspect = w / h;
    const t = Math.tan(this.fov * Math.PI / 360), minH = t * 1.25;
    c.fov = c.aspect * t < minH ? Math.atan(minH / c.aspect) * 360 / Math.PI : this.fov;
    c.updateProjectionMatrix();
  }
  light({ sky = 0xffffff, ground = 0x88775a, amb = 1.5, sun = 2.2, dir = [6, 12, 6], area = 6, center = [0, 0, 0] } = {}) {
    this.scene.add(new THREE.HemisphereLight(sky, ground, amb));
    const s = this.sun = new THREE.DirectionalLight(0xfff4e0, sun);
    s.offset = new THREE.Vector3(...dir); s.position.set(center[0] + dir[0], center[1] + dir[1], center[2] + dir[2]); s.target.position.set(...center);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -0.002; s.shadow.normalBias = 0.03;
    Object.assign(s.shadow.camera, { left: -area, right: area, top: area, bottom: -area, near: 0.5, far: 50 });
    this.scene.add(s, s.target);
  }
  sky(top, bottom, fogNear, fogFar) {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 256);
    l.addColorStop(0, top); l.addColorStop(0.62, bottom); l.addColorStop(1, bottom); g.fillStyle = l; g.fillRect(0, 0, 4, 256);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    this.scene.background = t;
    if (fogFar) this.scene.fog = new THREE.Fog(bottom, fogNear, fogFar);
  }
  render(dt) {
    // 幀率太低就降低解析度
    if (dt > 0.03) this.slow += dt; else this.slow = Math.max(0, this.slow - dt * 0.6);
    if (this.slow > 4 && this.ratio > 1) { this.ratio = Math.max(1, this.ratio - 0.25); this.slow = 0; this.resize(); }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 1.6); const s = this.shake * 0.12;
      this.camera.position.x += rand(-s, s); this.camera.position.y += rand(-s, s);
    }
    this.r.render(this.scene, this.camera);
  }
}

export function mesh(geo, material, pos, shadow = true) {
  const m = new THREE.Mesh(geo, material); if (pos) m.position.set(...pos);
  m.castShadow = shadow; m.receiveShadow = false; return m;
}
export const box = (w, h, d, color, pos, shadow = true) => mesh(new THREE.BoxGeometry(w, h, d), mat(color), pos, shadow);
export function ground(w, d, color, pos = [0, 0, 0]) {
  const m = mesh(new THREE.PlaneGeometry(w, d), mat(color), pos, false); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m;
}

const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), q = new THREE.Quaternion();
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();

/** 依姿勢擺動的角色。骨頭長度固定，只取方向，所以不會因偵測誤差變形 */
export class Avatar {
  constructor({ shirt = 0xffffff, pants = 0x24304a, skin = 0xf0b98d, hair = 0x2b1d16, cap = null, gloves = null, shoes = 0xffffff, number = null } = {}) {
    this.g = new THREE.Group();
    this.J = Array.from({ length: 33 }, () => new THREE.Vector3());
    const ms = mat(shirt), mp = mat(pants), mk = mat(skin), mh = mat(hair), msh = mat(shoes), mg = gloves ? mat(gloves) : mk;
    const limb = (r1, r2, m) => { const o = mesh(new THREE.CylinderGeometry(r1, r2, 1, 10), m); this.g.add(o); return o; };
    const ball = (r, m) => { const o = mesh(new THREE.SphereGeometry(r, 14, 10), m); this.g.add(o); return o; };
    this.torso = mesh(new THREE.CylinderGeometry(1, 0.76, 1, 14), ms); this.g.add(this.torso);
    this.hips = ball(1, mp); this.hips.scale.set(0.172, 0.14, 0.135);
    this.shoulders = [ball(0.082, ms), ball(0.082, ms)];
    this.up = [limb(0.056, 0.078, ms), limb(0.056, 0.078, ms)];
    this.elb = [ball(0.052, mk), ball(0.052, mk)];
    this.fore = [limb(0.04, 0.052, mk), limb(0.04, 0.052, mk)];
    this.hand = [ball(gloves ? 0.11 : 0.066, mg), ball(gloves ? 0.11 : 0.066, mg)];
    this.th = [limb(0.07, 0.098, mp), limb(0.07, 0.098, mp)];
    this.kn = [ball(0.071, mp), ball(0.071, mp)];
    this.sh = [limb(0.048, 0.07, mp), limb(0.048, 0.07, mp)];
    this.ft = [0, 1].map(() => { const f = mesh(new THREE.SphereGeometry(1, 12, 8), msh); f.scale.set(0.065, 0.055, 0.135); this.g.add(f); return f; });
    this.neck = limb(0.05, 0.055, mk);
    this.head = new THREE.Group(); this.g.add(this.head);
    this.head.add(mesh(new THREE.SphereGeometry(0.15, 20, 16), mk));
    const hairM = mesh(new THREE.SphereGeometry(0.158, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.56), mh); hairM.rotation.x = 0.55; hairM.position.y = 0.008; this.head.add(hairM);
    for (const s of [-1, 1]) {
      this.head.add(mesh(new THREE.SphereGeometry(0.019, 8, 8), mat(0x1c1612), [s * 0.055, 0.005, -0.143], false));
      this.head.add(mesh(new THREE.SphereGeometry(0.03, 8, 8), mk, [s * 0.15, -0.01, 0], false));
    }
    if (cap !== null) {
      const mc = mat(cap);
      this.head.add(mesh(new THREE.SphereGeometry(0.166, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), mc, [0, 0.022, 0]));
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
  const c = new THREE.Color(), m = new THREE.Matrix4();
  const skins = [0xf0c09a, 0xd9a06f, 0x9a6642, 0xf5d0ae];
  people.forEach((_, i) => { body.setColorAt(i, c.set(pick(colors))); head.setColorAt(i, c.set(pick(skins))); });
  const phase = people.map(() => Math.random() * 6);
  scene.add(body, head); body.frustumCulled = head.frustumCulled = false;
  let hype = 0, acc = 1;
  const api = {
    cheer(v = 1) { hype = Math.max(hype, v); },
    update(dt, t) {
      hype = Math.max(0, hype - dt * 0.45); acc += dt; if (acc < 0.05) return; acc = 0;
      people.forEach((p, i) => {
        const j = Math.max(0, Math.sin(t * (hype > 0 ? 9 : 1.6) + phase[i])) * (0.03 + hype * 0.4);
        body.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 0.42 + j, p[2])); head.setMatrixAt(i, m.makeTranslation(p[0], p[1] + 1.02 + j, p[2]));
      });
      body.instanceMatrix.needsUpdate = head.instanceMatrix.needsUpdate = true;
    },
  };
  api.update(1, 0); return api;
}

export class Particles {
  constructor(scene, n = 160, size = 0.09) {
    this.m = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(size, 0), mat(0xffffff), n); this.m.frustumCulled = false;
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
  constructor(scene, r = 0.3) {
    this.g = new THREE.Group(); this.r = r;
    this.inner = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r, 40), flat(0xffffff, { transparent: true, opacity: 0.9, depthTest: false, fog: false }));
    this.outer = new THREE.Mesh(new THREE.RingGeometry(r * 0.9, r * 1.02, 40), flat(0xffe14a, { transparent: true, depthTest: false, fog: false }));
    this.g.add(this.inner, this.outer); this.g.visible = false; this.g.renderOrder = 9; scene.add(this.g);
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
  [[0.95, 1.5, 1.35], [0.75, 1.3, 2.15], [0.5, 1.1, 2.95]].forEach(([r, h, y]) => {
    g.add(mesh(new THREE.ConeGeometry(r, h, 8), mat(color), [0, y, 0]));
    if (snow) g.add(mesh(new THREE.ConeGeometry(r * 0.72, h * 0.66, 8), mat(0xffffff), [0, y + h * 0.2, 0], false));
  });
  g.scale.setScalar(s); return g;
}
