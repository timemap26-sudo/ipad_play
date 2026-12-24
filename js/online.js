// 連線對戰：房間代碼 + 點對點連線（WebRTC）。PeerJS 的公用伺服器只負責幫兩台裝置牽線，
// 比賽資料與語音全程加密，能直連就直連，不通才經過 PeerJS 的公用轉送伺服器；鏡頭影像不會送出去，只送骨架座標。
import { Vector3 } from '../vendor/three/three.module.min.js';

const PRE = 'dongdong-sports-v1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 4, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
let lib; const load = () => (lib ??= new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('../vendor/peerjs/peerjs.min.js', import.meta.url); s.onload = () => ok(window.Peer); s.onerror = () => { lib = null; s.remove(); no(new Error('load')); }; document.head.append(s); }));
const newCode = () => Array.from(crypto.getRandomValues(new Uint32Array(6)), n => ABC[n % ABC.length]).join('');
export const cleanCode = t => (t || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
// 本機測試時可以用 ?peer=9000 指定自己的牽線伺服器
const dev = () => { const p = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && +new URLSearchParams(location.search).get('peer'); return p ? { host: location.hostname, port: p, path: '/', secure: false, config: { iceServers: [] } } : {}; };

export const WHY = { 'peer-unavailable': '找不到這個房間，請確認代碼', full: '房間已經滿了', busy: '他們正在比賽，等一下再加入', network: '連不上連線伺服器，請檢查網路', timeout: '連線逾時。兩台裝置接同一個 Wi-Fi 再試一次', closed: '房主離開了，房間已關閉', load: '下載連線元件失敗，請檢查網路' };

/** 一個房間。me = 自己的編號（0 是房主），members = [{ i, id, mic }] */
export class Room {
  constructor() { this.members = []; this.me = 0; this.code = ''; this.on = {}; this.conns = new Map(); this.rtts = {}; this.seen = new Map(); this.calls = new Map(); this.audio = new Map(); this.micOn = false; this.open = false; this.busy = false; this.onchange = () => {}; this.onclose = () => {}; }
  get host() { return this.me === 0; }
  get others() { return this.members.filter(m => m.i !== this.me); }
  /** 和某位玩家來回一趟的秒數 */
  rtt(i) { return clamp((this.rtts[i] ?? 0.08) + (this.host || i === 0 ? 0 : this.rtts[0] ?? 0.08), 0, 0.4); }

  async start(id) {
    const Peer = await load().catch(() => { throw new Error('load'); }); const p = this.peer = new Peer(id, { debug: 0, ...dev() });
    p.on('call', c => this._answer(c)); p.on('disconnected', () => { if (!p.destroyed && !this.closed) setTimeout(() => { try { if (!p.destroyed && p.disconnected) p.reconnect(); } catch {} }, 1500); });
    await new Promise((ok, no) => { const t = setTimeout(() => no(new Error('timeout')), 15000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { clearTimeout(t); no(Object.assign(new Error(e.type), { type: e.type })); }); });
  }
  async create() {
    for (let k = 0; ; k++) { this.code = newCode(); try { await this.start(PRE + this.code); break; } catch (e) { this.peer?.destroy(); if (e.type !== 'unavailable-id' || k > 3) throw new Error(e.message === 'load' || e.message === 'timeout' ? e.message : 'network'); } }
    this.me = 0; this.members = [{ i: 0, id: this.peer.id, mic: false }]; this.open = true; this.peer.on('connection', c => this._guest(c)); this._beat();
  }
  async join(code) {
    this.code = cleanCode(code);
    try {
      await this.start(undefined); const c = this.peer.connect(PRE + this.code, { reliable: true, serialization: 'json' });
      await new Promise((ok, no) => {
        const t = setTimeout(() => no(new Error('timeout')), 15000), bad = e => { clearTimeout(t); no(new Error(e)); };
        this.peer.on('error', e => bad(e.type)); c.on('error', () => bad('timeout')); c.on('close', () => { bad('closed'); this._gone(); });
        c.on('data', m => { if (m?.t === '_no') bad(m.d); else if (m?.t === '_hi') { this.me = m.d; this.conns.set(0, c); this.open = true; clearTimeout(t); ok(); } else this._recv(0, m); });
      });
      this._beat();
    } catch (e) { this.closed = true; this.peer?.destroy(); throw new Error(WHY[e.message] ? e.message : 'network'); }
  }
  // 房主端：有人加入
  _guest(c) {
    let i = -1;
    c.on('open', () => {
      const no = this.members.length >= MAX ? 'full' : this.busy ? 'busy' : null; if (no) { c.send({ t: '_no', d: no }); setTimeout(() => c.close(), 600); return; }
      i = [1, 2, 3].find(k => !this.members.some(m => m.i === k)); this.conns.set(i, c); this.members.push({ i, id: c.peer, mic: false }); this.members.sort((a, b) => a.i - b.i); c.send({ t: '_hi', d: i }); this._roster();
    });
    c.on('data', m => { if (i > 0) this._recv(i, m); }); const out = () => { if (i < 0 || !this.conns.has(i)) return; this.conns.delete(i); this.seen.delete(i); this.members = this.members.filter(m => m.i !== i); this._hang(c.peer); i = -1; this._roster(); }; c.on('close', out); c.on('error', out);
    c.on('iceStateChanged', s => { if (s === 'failed' || s === 'closed') out(); });
  }
  _roster() { this.send('_who', this.members); this._changed(); }
  _changed() { this._dial(); this.onchange(); }
  _gone() { if (this.closed || !this.open) return; this.leave(); this.onclose('closed'); }

  /** 送給房間裡其他人 */
  send(t, d) { this._out({ t, d, f: this.me }); }
  _out(m, skip) { for (const [i, c] of this.conns) if (i !== skip && c.open) try { c.send(m); } catch {} }
  _recv(i, m) {
    if (!m || typeof m.t !== 'string') return; this.seen.set(i, performance.now()); if (this.host) m.f = i; // 房主轉送時以連線本身認人，不相信對方自稱的編號
    if (m.t === '_ping') { this.conns.get(i)?.send({ t: '_pong', d: m.d }); return; }
    if (m.t === '_pong') { const r = (performance.now() - m.d) / 1000; this.rtts[i] = this.rtts[i] === undefined ? r : this.rtts[i] + (r - this.rtts[i]) * 0.3; return; }
    if (m.t === '_who') { if (i !== 0 || this.host) return; const gone = this.members.filter(a => !m.d.some(b => b.id === a.id)); gone.forEach(a => this._hang(a.id)); this.members = m.d; this._changed(); return; }
    if (this.host) { if (m.t === '_mic') { const w = this.members.find(k => k.i === i); if (w) { w.mic = !!m.d; this._roster(); } return; } this._out(m, i); }
    this.on[m.t]?.(m.d, m.f);
  }
  // 每秒互相報平安。對方直接關掉網頁時不一定會有斷線通知，所以太久沒消息就當作離開
  _beat() {
    let last = performance.now(); this.timer = setInterval(() => {
      const now = performance.now(), m = { t: '_ping', d: now }, slept = now - last > 3000; last = now;
      for (const [i, c] of [...this.conns]) { if (slept || !this.seen.has(i)) this.seen.set(i, now); if (now - this.seen.get(i) > 9000) { this.seen.delete(i); c.close(); if (!this.host) { this._gone(); return; } continue; } if (c.open) try { c.send(m); } catch {} }
    }, 1000);
  }

  // ---------- 語音：開麥克風的人打給房間裡每一位，對方自動接聽 ----------
  async mic(on) {
    if (on && !this.stream) { this.stream = await navigator.mediaDevices.getUserMedia({ video: false, audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.stream.getAudioTracks()[0].addEventListener('ended', () => this.mic(false)); }
    if (this.closed) { this._stopMic(); return; } this.micOn = on; if (on) this._dial(); else this._stopMic();
    if (this.host) { this.members[0].mic = on; this._roster(); } else { this.send('_mic', on); this.onchange(); }
  }
  _stopMic() { this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; this.calls.forEach(c => c.close()); this.calls.clear(); }
  _dial() { if (!this.micOn || !this.stream) return; for (const m of this.others) if (!this.calls.has(m.id)) { const c = this.peer.call(m.id, this.stream); if (!c) continue; this.calls.set(m.id, c); const end = () => { if (this.calls.get(m.id) === c) this.calls.delete(m.id); }; c.on('close', end); c.on('error', end); } }
  _answer(c) {
    if (!this.members.some(m => m.id === c.peer)) { c.close(); return; } // 只接房間裡的人
    c.answer(); c.on('stream', s => { let a = this.audio.get(c.peer); if (!a) { a = new Audio(); a.autoplay = true; a.playsInline = true; this.audio.set(c.peer, a); } a.srcObject = s; a.play().catch(() => addEventListener('pointerdown', () => a.play().catch(() => {}), { once: true })); }); c.on('close', () => { const a = this.audio.get(c.peer); if (a) a.srcObject = null; });
  }
  _hang(id) { this.calls.get(id)?.close(); this.calls.delete(id); const a = this.audio.get(id); if (a) { a.srcObject = null; this.audio.delete(id); } }
  leave() { if (this.closed) return; this.closed = true; this.open = false; clearInterval(this.timer); this._stopMic(); this.audio.forEach(a => { a.srcObject = null; }); this.audio.clear(); this.peer?.destroy(); }
}

// ---------- 另一位玩家的動作 ----------
const hand = () => ({ x: 0, y: -0.8, vx: 0, vy: 0, speed: 0, ext: 0.5, extV: 0, sx: 0.5, sy: 0.8, vis: 1, high: -9 });
const NUM = ['lean', 'bodyX', 'crouch', 'rise'];
/** 把自己的動作壓成小小的整數陣列 */
export const packBody = m => ({ p: m.pose.flatMap(v => [Math.round(v.x * 400), Math.round(v.y * 400), Math.round(v.z * 400)]), n: [...NUM.map(k => m[k]), m.R.x, m.R.y, m.R.ext, m.L.x, m.L.y, m.L.ext].map(v => Math.round(v * 200)), a: (m.mode === 'touch' ? m.ptr.y < 0.16 : m.armsUp) ? 1 : 0, h: m.hand });
/** 和 Person 同樣的介面，資料來自網路，並在兩次更新之間補間 */
export class RemotePerson {
  constructor() { this.pose = Array.from({ length: 33 }, () => new Vector3()); this.to = null; this.R = hand(); this.L = hand(); this.hand = 'R'; this.events = []; this.tracked = true; this.latency = 0; this.mode = 'camera'; this.lean = this.bodyX = this.crouch = this.rise = 0; this.armsUp = false; this.ptr = { x: 0.5, y: 0.5, down: false }; this.sensitivity = 1; this.bodies = []; }
  get dom() { return this[this.hand]; } get off() { return this[this.hand === 'R' ? 'L' : 'R']; } get side() { return this.hand === 'R' ? 1 : -1; }
  set(d) { if (d?.p?.length !== 99 || d.n?.length !== 10 || !d.p.every(Number.isFinite) || !d.n.every(Number.isFinite)) return; if (!this.to) d.p.forEach((v, i) => { this.pose[i / 3 | 0].setComponent(i % 3, v / 400); }); this.to = d; this.armsUp = !!d.a; this.hand = d.h === 'L' ? 'L' : 'R'; }
  update(dt) {
    const d = this.to; if (!d) return; const k = 1 - Math.exp(-18 * dt), g = (o, key, v) => { o[key] += (v / 200 - o[key]) * k; }; this.pose.forEach((v, i) => { v.x += (d.p[i * 3] / 400 - v.x) * k; v.y += (d.p[i * 3 + 1] / 400 - v.y) * k; v.z += (d.p[i * 3 + 2] / 400 - v.z) * k; });
    NUM.forEach((key, i) => g(this, key, d.n[i])); [this.R, this.L].forEach((h, j) => { g(h, 'x', d.n[4 + j * 3]); g(h, 'y', d.n[5 + j * 3]); g(h, 'ext', d.n[6 + j * 3]); });
  }
}
