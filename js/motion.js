// 鏡頭 → MediaPipe 姿勢 → 遊戲看得懂的動作（揮動、出拳、傾斜、蹲下、跳）。觸控模式會產生同樣格式的資料。
import { Vector3 } from '../vendor/three/three.module.min.js';
import { P, newPose, makePose } from './pose.js';

const BASE = new URL('../vendor/mediapipe/', import.meta.url).href;
const SIZES = { wasm: 14665716, task: 5777746 };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

class OneEuro {
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.dx = 0; }
  static a(c, dt) { const r = 2 * Math.PI * c * dt; return r / (r + 1); }
  f(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    this.dx += OneEuro.a(1.2, dt) * ((x - this.x) / dt - this.dx);
    this.x += OneEuro.a(this.min + this.beta * Math.abs(this.dx), dt) * (x - this.x);
    return this.x;
  }
  reset() { this.x = null; this.dx = 0; }
}

async function fetchBytes(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`下載失敗 ${res.status}`);
  const reader = res.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); onBytes(value.length);
  }
  return new Blob(parts, { type: url.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' });
}

const newHand = () => ({ x: 0, y: -0.8, vx: 0, vy: 0, speed: 0, ext: 0.5, extV: 0, sx: 0.5, sy: 0.8, vis: 0, high: -9, armed: true, peak: 0, crossT: 0, coolSwing: 0, coolPunch: 0, hist: [] });
// 呼拉圈用的簡化身體資料；index 0 = 畫面左邊的人。x 為骨盆左右位置（身體長度為單位），cx/cy 是骨盆在鏡頭畫面上的位置
const newBody = () => ({ seen: false, at: -9, t: 0, x: 0, sum: 0, px: null, cx: 0.5, cy: 0.6, sy: 0.35, scale: 0, hips: false, raw: null, f: { x: new OneEuro(2.5, 4), cx: new OneEuro(3, 5), cy: new OneEuro(2, 3), sy: new OneEuro(2, 3) } });

/** 一位玩家的動作資料。遊戲拿到的 motion 就是這個物件；index 0 = 畫面左邊的人 */
export class Person {
  constructor(owner, i) {
    this.owner = owner; this.i = i; this.hand = 'R'; this.R = newHand(); this.L = newHand(); this.pose = newPose(); makePose(this.pose);
    this.raw = null;            // 畫骨架用的 2D 點
    this.events = []; this.tracked = false; this.lastSeen = -9; this.cx = null;
    this.lean = 0; this.bodyX = 0; this.crouch = 0; this.rise = 0;
    this.armsUp = false; this.handsSeen = false; this.hipsSeen = false; this.legsSeen = false; this._leg = { L: { t: 0, cool: 0, set: true }, R: { t: 0, cool: 0, set: true } };
    this.scale = 0; this.base = null; this._lastT = 0; this._f = {};
    this._pf = Array.from({ length: 99 }, () => new OneEuro(1.6, 6));
    this.ptr = { x: i ? 0.5 : 0.62, y: 0.55, down: false, jumped: false };
  }
  get mode() { return this.owner.mode; }
  get video() { return this.owner.video; }
  get bodies() { return this.owner.bodies; }
  get sensitivity() { return this.owner.sensitivity; }
  get latency() { return this.mode === 'camera' ? 0.06 + clamp(1 / (this.owner.fps || 30), 0.016, 0.12) : 0; }
  get dom() { return this[this.hand]; }
  get off() { return this[this.hand === 'R' ? 'L' : 'R']; }
  get side() { return this.hand === 'R' ? 1 : -1; }

  camera(found, now, asp) {
    const lm = found?.lm, wl = found?.wl;
    if (!lm) { this.tracked = now - this.lastSeen < 0.7; if (!this.tracked) this.raw = null; return; }
    let dt = now - this._lastT; this._lastT = now;
    if (dt > 0.4) { this._resetFilters(); dt = 0.033; }
    dt = Math.max(dt, 0.008);
    this.raw = lm; this.lastSeen = now; this.tracked = true; this.cx = centre(found);
    const X = i => (1 - lm[i].x) * asp, Y = i => 1 - lm[i].y, vis = i => lm[i].visibility ?? 1;
    const sx = (X(11) + X(12)) / 2, sy = (Y(11) + Y(12)) / 2, hx = (X(23) + X(24)) / 2, hy = (Y(23) + Y(24)) / 2;
    this.hipsSeen = vis(23) > 0.5 && vis(24) > 0.5 && lm[23].y < 1.02;
    const sw = Math.hypot(X(11) - X(12), Y(11) - Y(12)), torso = this.hipsSeen ? Math.hypot(sx - hx, sy - hy) : 0;
    const want = Math.max(sw * 1.35, torso, 0.05);
    this.scale = this.scale ? this.scale + (want - this.scale) * clamp(dt / (want > this.scale ? 0.35 : 1.6), 0, 1) : want;
    const S = this.scale;

    const hipLean = this.hipsSeen ? (sx - hx) / S : 0;
    const b = this.base || { x: asp / 2, y: sy, s: S };
    const bodyX = (sx - b.x) / b.s;
    this.lean = this._filt('lean', this.hipsSeen ? hipLean : bodyX * 0.5, dt, 1.5, 3);
    this.bodyX = this._filt('bx', bodyX, dt, 1.5, 3);
    const drop = this._filt('dy', (sy - b.y) / b.s, dt, 2, 4);
    this.crouch = clamp((-drop - 0.1) / 0.35, 0, 1); this.rise = drop;

    // 世界座標 → 角色姿勢
    for (let i = 0; i < 33; i++) {
      const w = wl[i], o = this.pose[i], k = i * 3;
      o.set(this._pf[k].f(-w.x, dt), this._pf[k + 1].f(-w.y, dt), this._pf[k + 2].f(w.z, dt));
    }
    if (vis(25) < 0.5 || vis(26) < 0.5 || vis(27) < 0.4 || vis(28) < 0.4) this._defaultLegs();

    // MediaPipe 的 right (16) 是使用者右手，鏡像後在螢幕右邊
    this.handsSeen = vis(15) > 0.4 && vis(16) > 0.4;
    for (const [h, wr, ix, sh] of [[this.R, 16, 20, 12], [this.L, 15, 19, 11]]) {
      h.vis = vis(wr);
      const x = (X(wr) + X(ix)) / 2, y = (Y(wr) + Y(ix)) / 2;
      const ext = Math.hypot(wl[wr].x - wl[sh].x, wl[wr].y - wl[sh].y, wl[wr].z - wl[sh].z) / 0.52;
      this._ingest(h, h === this.R ? 'R' : 'L', (x - sx) / S, (y - sy) / S, ext, 1 - (lm[wr].x + lm[ix].x) / 2, (lm[wr].y + lm[ix].y) / 2, dt, now);
    }
    this.armsUp = this.R.y > 0.55 && this.L.y > 0.55;
    this.legsSeen = this.hipsSeen && vis(25) > 0.5 && vis(26) > 0.5 && (lm[25].y + lm[26].y) / 2 < 1;
    if (this.legsSeen) this._kicks(k => (Y(k) - hy) / S, vis, dt, now);
  }

  touch(now) {
    const dt = clamp(now - this._lastT, 0.004, 0.05); this._lastT = now;
    this.tracked = true; this.handsSeen = true; this.lastSeen = now;
    const p = this.ptr, s = this.side;
    if (p.jumped) { p.jumped = false; this.R.hist.length = this.L.hist.length = 0; this._skip = true; }
    const rel = q => [(q.x - 0.5) * 2.6, (0.5 - q.y) * 2.2];
    const [x, y] = rel(p), T = this.touchStyle;
    let r = [x, y], l = [x, y];
    if (T === 'aim') {              // 投球：慢慢移動=瞄準，快速滑=投
      const k = clamp(dt / 0.16, 0, 1); this._aim ??= [x, y];
      this._aim[0] += (x - this._aim[0]) * k; this._aim[1] += (y - this._aim[1]) * k;
      if (s > 0) l = [...this._aim]; else r = [...this._aim];
    } else if (T === 'split') {     // 拳擊：左半邊左手、右半邊右手
      const guard = [[0.28, 0.12], [-0.28, 0.12]];
      if (p.down) { if (p.x < 0.5) r = guard[0]; else l = guard[1]; } else { r = guard[0]; l = guard[1]; }
    } else if (T === 'one') {       // 只有慣用手
      if (s > 0) l = [-0.45, -0.5]; else r = [0.45, -0.5];
    } else { r = [x + 0.14, y]; l = [x - 0.14, y]; }
    this.lean = this._filt('lean', clamp((p.x - 0.5) * 1.5, -0.6, 0.6), dt, 3, 3);
    this.bodyX = this._filt('bx', (p.x - 0.5) * 2.6, dt, 4, 3);
    this.crouch = this._filt('cr', p.y > 0.72 ? 1 : 0, dt, 2, 0); this.rise = 0;
    const world = q => [q[0] * 0.5 + this.lean * 0.3, 0.5 + q[1] * 0.5, -0.24];
    makePose(this.pose, { hr: world(r), hl: world(l), lean: this.lean * 0.6, crouch: this.crouch * 0.8 });
    const seen = (q, h, n, side) => {
      const sx = p.x, sy = p.y;
      this._ingest(h, n, q[0], q[1], clamp(Math.hypot(q[0] - side * 0.35, q[1]) + 0.3, 0, 1.2), sx, sy, dt, now);
      if (this._skip) { h.vx = h.vy = h.speed = h.extV = 0; }
    };
    seen(r, this.R, 'R', 1); seen(l, this.L, 'L', -1);
    this._skip = false;
    this.armsUp = p.y < 0.16;
  }

  _filt(k, x, dt, min, beta) { return (this._f[k] ??= new OneEuro(min, beta)).f(x, dt); }
  _resetFilters() {
    for (const k in this._f) this._f[k].reset();
    this._pf.forEach(f => f.reset());
    for (const h of [this.R, this.L]) { h.hist.length = 0; h.speed = h.vx = h.vy = h.extV = 0; h.peak = 0; }
  }

  _ingest(h, name, rx, ry, ext, sx, sy, dt, now) {
    const x = this._filt(name + 'x', rx, dt, 3, 4), y = this._filt(name + 'y', ry, dt, 3, 4), e = this._filt(name + 'e', ext, dt, 3, 4);
    // 速度用約 60ms 前的樣本，避免單幀雜訊
    const lastQ = h.hist.at(-1), ref = h.hist.find(q => now - q.t <= 0.075) || (lastQ && now - lastQ.t < 0.35 ? lastQ : null);
    if (ref && now - ref.t > 0.004) {
      const d = now - ref.t; h.vx = (x - ref.x) / d; h.vy = (y - ref.y) / d; h.extV = (e - ref.e) / d;
      h.speed = Math.hypot(h.vx, h.vy);
    }
    h.hist.push({ t: now, x, y, e }); while (h.hist.length && now - h.hist[0].t > 0.7) h.hist.shift();
    h.x = x; h.y = y; h.ext = e; h.sx = sx; h.sy = sy;
    h.high = Math.max(...h.hist.map(q => q.y));

    const thr = 3.6 / this.sensitivity;
    if (!h.peak && h.speed > thr && now > h.coolSwing) { h.peak = h.speed; h.crossT = now; h.pv = [h.vx, h.vy]; }
    else if (h.peak) {
      if (h.speed > h.peak) { h.peak = h.speed; h.pv = [h.vx, h.vy]; }
      if (now - h.crossT > 0.05 || h.speed < h.peak * 0.8) {
        this.events.push({ type: 'swing', hand: name, t: h.crossT, vx: h.pv[0], vy: h.pv[1], speed: h.peak, power: clamp((h.peak * this.sensitivity - 3.4) / 6, 0.05, 1), high: h.high });
        h.peak = 0; h.coolSwing = now + 0.3;
      }
    }
    const pthr = 1 / this.sensitivity;
    if (now > h.coolPunch && y > -0.55 && ((h.extV > 1.9 * pthr && e > 0.6) || (h.speed > 2.8 * pthr && h.extV > 0.5 * pthr))) {
      this.events.push({ type: 'punch', hand: name, t: now, power: clamp((Math.max(h.speed, h.extV * 1.6) - 2) / 6, 0.1, 1), y });
      h.coolPunch = now + 0.32;
    }
  }

  // 踢腿：一邊膝蓋明顯高過另一邊。看 0.1 秒再送出，才分得出踢中段還是上段
  _kicks(h, vis, dt, now) {
    const ky = { L: this._filt('kL', h(25), dt, 4, 5), R: this._filt('kR', h(26), dt, 4, 5) };
    for (const [n, an, o] of [['L', 27, 'R'], ['R', 28, 'L']]) {
      const s = this._leg[n], up = ky[n] - ky[o], v = (ky[n] - (s.y ?? ky[n])) / dt, foot = vis(an) > 0.3 ? h(an) : -9; s.y = ky[n]; if (up < 0.14) s.set = true;
      if (s.t) { s.v = Math.max(s.v, v); s.hi = Math.max(s.hi, foot, ky[n] - 0.25); if (now - s.t > 0.1) { this.events.push({ type: 'kick', leg: n, t: s.t, power: clamp(s.v * this.sensitivity / 7, 0.1, 1), high: s.hi > -0.4 }); s.t = 0; s.cool = now + 0.5; } }
      else if (s.set && now > s.cool && up > 0.26 / this.sensitivity) { s.t = now; s.v = v; s.hi = Math.max(foot, ky[n] - 0.25); s.set = false; }
    }
  }

  _defaultLegs() {
    const p = this.pose, set = (i, h, x, y) => p[i].set(p[h].x + x, p[h].y + y, p[h].z);
    const cr = this.crouch;
    set(P.knL, 23, -0.05, -0.42); set(P.anL, 23, -0.07, -0.85); set(P.knR, 24, 0.05, -0.42); set(P.anR, 24, 0.07, -0.85);
    p[25].z -= cr * 0.25; p[26].z -= cr * 0.25; p[27].y += cr * 0.2; p[28].y += cr * 0.2;
  }

  /** 以目前站姿為中心 */
  calibrate() {
    if (this.mode !== 'camera' || !this.raw) { this.base = null; return; }
    const v = this.video, asp = v.videoWidth / v.videoHeight, lm = this.raw;
    this.base = { x: (1 - (lm[11].x + lm[12].x) / 2) * asp, y: 1 - (lm[11].y + lm[12].y) / 2, s: this.scale };
    for (const k of ['bx', 'dy']) this._f[k]?.reset();
  }
}
// 肩膀中心在鏡像畫面上的左右位置
const centre = f => 1 - (f.lm[11].x + f.lm[12].x) / 2;

export class Motion {
  constructor(video) {
    this.video = video; this.mode = null; // 'camera' | 'touch'
    this.sensitivity = 1;       // 越大越容易觸發
    this.fps = 0; this._lastT = 0; this._lastVideo = -1; this._lastRun = 0;
    this.all = [new Person(this, 0), new Person(this, 1)]; this.p = [this.all[0]]; // p = 目前在玩的人
    this.hips = false; this.bodies = []; // 呼拉圈另外追蹤骨盆
  }

  // ---------- 鏡頭 ----------
  async openCamera() {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NotSupported' });
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 } },
    }).catch(e => {
      if (e.name !== 'OverconstrainedError') throw e;
      return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user' } });
    });
    this.stream = stream;
    this.video.srcObject = stream;
    await this.video.play();
    // iPadOS 從背景回來時可能中斷鏡頭
    stream.getVideoTracks()[0].addEventListener('ended', () => this.onCameraLost?.());
  }

  async loadModel(onProgress) {
    if (this.landmarker) return;
    const total = SIZES.wasm + SIZES.task; let got = 0;
    const tick = n => { got += n; onProgress(Math.min(0.97, got / total)); };
    const [lib, wasm, task] = await Promise.all([
      import(BASE + 'vision_bundle.js'),
      fetchBytes(BASE + 'vision_wasm_internal.wasm', tick),
      fetchBytes(BASE + 'pose_landmarker_lite.task', tick),
    ]);
    const files = { wasmLoaderPath: BASE + 'vision_wasm_internal.js', wasmBinaryPath: URL.createObjectURL(wasm) };
    const model = new Uint8Array(await task.arrayBuffer());
    const make = delegate => lib.PoseLandmarker.createFromOptions(files, {
      baseOptions: { modelAssetBuffer: model.slice(), delegate }, runningMode: 'VIDEO', numPoses: this.p.length,
      minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5,
    });
    const forced = new URLSearchParams(location.search).get('delegate');
    try { this.landmarker = await make(forced || 'GPU'); this.delegate = forced || 'GPU'; }
    catch (e) { console.warn('GPU 模式不可用，改用 CPU', e); this.landmarker = await make('CPU'); this.delegate = 'CPU'; }
    this._make = make;
    onProgress(1);
  }

  /** 設定幾個人玩；hips = 是否追蹤骨盆（呼拉圈） */
  setPlayers(n, hips = false) {
    const change = n !== this.p.length; this.p = this.all.slice(0, n); if (hips !== this.hips || n !== this.bodies.length) this.bodies = hips ? Array.from({ length: n }, newBody) : []; this.hips = hips;
    if (!change) return;
    // 換人數時重新認人
    for (const p of this.all) { p.cx = p.raw = p.base = null; p.tracked = false; p.lastSeen = -9; p.events.length = 0; p._resetFilters(); p.scale = 0; }
    this.landmarker?.setOptions({ numPoses: n })?.catch(e => console.warn('無法切換人數', e));
  }
  calibrate() { this.p.forEach(p => p.calibrate()); }

  // ---------- 觸控模式：兩個人時左右半邊各控制一位 ----------
  bindTouch(el) {
    const ids = new Map(), who = e => (this.p.length > 1 && e.clientX > innerWidth / 2 ? 1 : 0);
    const move = (e, i) => { const n = this.p.length, q = this.all[i].ptr; q.x = clamp(e.clientX / innerWidth * n - (n > 1 ? i : 0), 0, 1); q.y = e.clientY / innerHeight; return q; };
    el.addEventListener('pointerdown', e => { const i = who(e); ids.set(e.pointerId, i); const q = move(e, i); q.down = q.jumped = true; });
    addEventListener('pointermove', e => { const i = ids.get(e.pointerId); if (i !== undefined) move(e, i); else if (e.pointerType === 'mouse') move(e, who(e)); });
    const up = e => { const i = ids.get(e.pointerId); if (i === undefined) return; ids.delete(e.pointerId); this.all[i].ptr.down = [...ids.values()].includes(i); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  }

  // ---------- 每幀 ----------
  update(now) {
    if (this.mode === 'camera') this._camera(now);
    else if (this.mode === 'touch') {
      this.p.forEach(p => p.touch(now));
      this.bodies.forEach((b, i) => { const q = this.p[i].ptr; if (this.p.length === 1 || q.down) b.x = clamp((q.x - 0.5) * (this.p.length === 1 ? 1.8 : 1.44), -0.8, 0.8); b.seen = true; b.at = now; b.scale = 1; });
    }
  }

  _camera(now) {
    const v = this.video;
    if (!this.landmarker || v.readyState < 2 || v.currentTime === this._lastVideo || now - this._lastRun < 0.024) return;
    this._lastVideo = v.currentTime; this._lastRun = now;
    let res;
    try { res = this.landmarker.detectForVideo(v, now * 1000); this._errs = 0; }
    catch (e) {
      // GPU 在執行中失敗時，退回 CPU 一次
      if ((this._errs = (this._errs || 0) + 1) === 5 && this.delegate === 'GPU') {
        this.delegate = 'CPU'; const old = this.landmarker; this.landmarker = null;
        try { old.close(); } catch {}
        this._make('CPU').then(l => { this.landmarker = l; return l.setOptions({ numPoses: this.p.length }); }).catch(() => this.onCameraLost?.());
      }
      return;
    }
    const dt = now - this._lastT; this._lastT = now; if (dt < 0.4) this.fps += 0.05 * (1 / Math.max(dt, 0.008) - this.fps);
    const slot = this._slots(this._people(res)), asp = v.videoWidth / v.videoHeight;
    this.p.forEach((p, i) => p.camera(slot[i], now, asp)); if (this.hips) this._bodies(slot, now);
  }

  // 肩膀看得清楚的人；模型偶爾會把同一個人回報兩次，要去掉重複
  _people(res) {
    const out = [], mid = l => [(l[11].x + l[12].x) / 2, (l[11].y + l[12].y) / 2];
    (res.landmarks || []).forEach((lm, i) => {
      const wl = res.worldLandmarks?.[i]; if (!wl || (lm[11].visibility ?? 1) < 0.4 || (lm[12].visibility ?? 1) < 0.4) return;
      const [x, y] = mid(lm), w = Math.max(0.05, Math.abs(lm[11].x - lm[12].x));
      if (!out.some(o => { const [a, b] = mid(o.lm); return Math.hypot(a - x, b - y) < w * 0.6; })) out.push({ lm, wl });
    });
    return out;
  }

  // 把看到的人分配給玩家：兩個人都在就依左右，只看到一個就給位置接近的那位
  _slots(found) {
    const list = found.sort((a, b) => centre(a) - centre(b)), P = this.p, near = (f, p) => Math.abs(centre(f) - (p.cx ?? (p.i ? 0.75 : 0.25)));
    if (P.length === 1) return [list.length > 1 && P[0].cx !== null ? list.reduce((a, b) => (near(b, P[0]) < near(a, P[0]) ? b : a)) : list[0]];
    if (list.length > 1) return [list[0], list[1]];
    return list.length ? (near(list[0], P[0]) <= near(list[0], P[1]) ? [list[0]] : [undefined, list[0]]) : [];
  }

  _bodies(slot, now) {
    const B = this.bodies;
    const asp = this.video.videoWidth / this.video.videoHeight;
    B.forEach((b, i) => {
      const lm = slot[i]?.lm; if (!lm) { b.seen = now - b.at < 0.5; if (!b.seen) b.raw = null; return; }
      const X = j => (1 - lm[j].x) * asp, sx = (X(11) + X(12)) / 2, sy = (lm[11].y + lm[12].y) / 2, hx = (X(23) + X(24)) / 2, hy = (lm[23].y + lm[24].y) / 2;
      const hips = (lm[23].visibility ?? 1) > 0.5 && (lm[24].visibility ?? 1) > 0.5 && hy < 1.02;
      let dt = now - b.t; b.t = now; if (dt > 0.4 || hips !== b.hips) { for (const k in b.f) b.f[k].reset(); b.px = null; dt = Math.min(dt, 0.033); } dt = Math.max(dt, 0.008);
      const want = Math.max(Math.hypot(X(11) - X(12), lm[11].y - lm[12].y) * 1.35, hips ? Math.hypot(sx - hx, sy - hy) : 0, 0.05);
      b.scale = b.scale ? b.scale + (want - b.scale) * clamp(dt / 0.6, 0, 1) : want;
      const px = hips ? hx : sx, py = hips ? hy : sy + b.scale; // 看不到骨盆時用肩膀推估
      b.hips = hips; b.raw = lm; b.seen = true; b.at = now;
      // 累加位移而不是直接除以身體大小，否則大小估計一抖，站在旁邊的人就會被當成在搖
      b.sum += b.px === null ? 0 : (px - b.px) / b.scale; b.px = px; b.x = b.f.x.f(b.sum, dt); b.cx = b.f.cx.f(px / asp, dt); b.cy = b.f.cy.f(py, dt); b.sy = b.f.sy.f(sy, dt);
    });
  }

}
