import { THREE, rand, clamp, pick, flat, mesh, shiny, glow, beam } from '../stage.js';
import Baseball, { stadium } from './baseball.js';

const TIME = 60, V = (x, y, z) => new THREE.Vector3(x, y, z);
/** 全壘打大賽：60 秒內能打幾支就幾支。飛超過 135 公尺加時，金球算兩支 */
export default class Derby extends Baseball {
  constructor(c) {
    super(c); this.wind = 0.95; this.left = TIME; this.bonus = 0; this.hr2 = 0; this.pit.g.position.y = 0.24; this.at = 1.4; this.total = 1e9;
    this.gold = shiny(0xffc81f, 0.18, { metalness: 0.7, emissive: 0x7a5200 }); this.plain = this.ball.material; this.halo = glow(0xffd21f, 0.9, null, 0); this.ball.add(this.halo); this.hud(); c.hud.hint('60 秒，把每一球都打出牆外');
  }
  scenery(s, sc) {
    s.sky('#0d1540', '#3a3f8a', 130, 470, { night: true, clouds: 6, cloud: '90,100,170', sun: 0.33, sunY: 0.3 }); s.light({ sky: 0xe0e8ff, ground: 0x6a7a5a, amb: 1.35, sun: 2.5, dir: [8, 12, 5], area: 6, color: 0xf4f6ff }); this.crowd = stadium(sc, { night: true, title: '全壘打大賽' });
    this.spots = [-1, 1].map(k => { const b = beam(k < 0 ? 0xff7ab8 : 0x7ad8ff, 14, 130, [k * 70, 0, -120], [k * 40, 100, -100], 0.2); sc.add(b); return b; });
    // 飄在外野上空的熱氣球
    this.balloons = [[-46, 34, -132, 0xff5a36], [40, 42, -140, 0x1c8fe0], [14, 52, -160, 0xffd21f]].map(([x, y, z, col]) => { const g = new THREE.Group(); for (let i = 0; i < 8; i++) { const o = mesh(new THREE.SphereGeometry(6, 5, 14, i * Math.PI / 4, Math.PI / 4), shiny(i % 2 ? 0xffffff : col, 0.5, { fog: false }), null, false); o.scale.y = 1.15; g.add(o); } g.add(mesh(new THREE.BoxGeometry(2, 1.5, 2), shiny(0x9a6a3a, 0.8, { fog: false }), [0, -9.5, 0], false)); for (const a of [-0.8, 0.8]) for (const b of [-0.8, 0.8]) g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 4, 5), flat(0xdddddd, { fog: false }), [a, -7, b], false)); g.position.set(x, y, z); g.y0 = y; sc.add(g); return g; });
  }
  get points() { return this.stats.hr; }
  hud() { if (this.left === undefined) return; const s = this.stats; this.c.hud.score([{ k: '全壘打', v: s.hr, s: '支' }, { k: '時間', v: Math.max(0, Math.ceil(this.left)), s: '秒' }, { k: '最遠', v: s.far, s: '公尺' }]); this.c.hud.progress(clamp(this.left / TIME, 0, 1)); }
  done() { return this.left <= 0; }
  windup() { super.windup(); this.T = Math.max(0.72, this.T); this.isGold = this.n % 5 === 0; this.ball.material = this.isGold ? this.gold : this.plain; this.halo.material.opacity = this.isGold ? 0.9 : 0; if (this.isGold) this.c.hud.toast('金球', '打出去算兩支', 'good'); }
  after(d) { super.after(Math.min(d, 0.95)); }
  settle() {
    const s = this.stats, hr = s.hr; super.settle(); if (s.hr === hr) return; const d = Math.round(Math.hypot(this.first.x, this.first.z)); if (this.isGold) s.hr++; let more = this.isGold ? '金球兩支' : ''; if (d >= 135 && this.bonus < 20) { this.left += 5; this.bonus += 5; more = '加時 5 秒'; } if (more) this.c.hud.toast('全壘打', `${d} 公尺，${more}`, 'good'); this.boom = 7; this.hud();
  }
  end() { const s = this.stats; this.c.finish({ win: s.hr >= 5, title: s.hr >= 10 ? '全壘打王' : s.hr >= 5 ? '重砲手' : '再來一輪', score: s.hr, rank: s.hr * 1000 + s.far, show: `${s.hr} 支`, stats: [['最遠距離', `${s.far} 公尺`], ['最長連發', `${s.bestStreak} 支`], ['平均距離', `${Math.round(s.sum / Math.max(1, s.hits + s.hr))} 公尺`], ['加時', `${this.bonus} 秒`]] }); }
  update(dt, ev) {
    const b = Math.ceil(this.left); if (this.state !== 'end' && this.t > 1.4 && this.left > 0) { this.left -= dt; if (Math.ceil(this.left) !== b) { this.hud(); if (this.left < 6 && this.left > 0) this.c.sfx.tick(); if (this.left <= 0) { this.c.sfx.whistle(); this.c.hud.toast('時間到', '', ''); if (this.state === 'wait' || this.state === 'windup') { this.ball.visible = false; this.after(1); } } } }
    super.update(dt, ev); if (this.t > 6) this.c.hud.hint(''); const t = this.t; this.balloons.forEach((g, i) => { g.position.y = g.y0 + Math.sin(t * 0.4 + i * 2) * 2; g.rotation.y = t * 0.1 + i; }); this.spots.forEach((s, i) => { s.rotation.z = Math.PI + Math.sin(t * 0.5 + i * 2) * 0.35; });
  }
}
