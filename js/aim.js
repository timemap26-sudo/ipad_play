// 共用的瞄準與出手判斷。所有座標都以肩膀為中心、身體長度為單位，所以不受站的遠近影響。
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** 用一隻手瞄準，輸出 -1..1。手伸到肩膀上下左右約 0.4 個身長就到邊，不用把手舉到很高 */
export class Aim {
  constructor(m, which = 'off', { reach = 0.4, cy = 0.06, k = 5 } = {}) { this.m = m; this.which = which; this.reach = reach; this.cy = cy; this.k = k; this.x = 0; this.y = 0; this.t = 0; this.hist = []; this.calm = 0; }
  update(dt, frozen = false) {
    const m = this.m, h = m[this.which], touch = m.mode === 'touch', s = this.which === 'dom' ? m.side : -m.side; this.t += dt;
    if (!frozen && (touch || h.vis > 0.25)) {
      const x = touch ? clamp((m.ptr.x - 0.5) * 2.5, -1, 1) : clamp((h.x - s * 0.32) / this.reach, -1, 1), y = touch ? clamp((0.5 - m.ptr.y) * 2.7, -1, 1) : clamp((h.y - this.cy) / this.reach, -1, 1);
      // 小幅抖動時跟得慢（穩），大幅移動時跟得快
      const d = Math.hypot(x - this.x, y - this.y), a = 1 - Math.exp(-(this.k + d * 34) * dt); this.x += (x - this.x) * a; this.y += (y - this.y) * a; this.calm += (d - this.calm) * (1 - Math.exp(-6 * dt));
    }
    this.hist.push({ t: this.t, x: this.x, y: this.y }); while (this.hist[0].t < this.t - 1) this.hist.shift();
  }
  /** 出手前 ago 秒的瞄準點：甩手時身體會晃，不能用當下的位置 */
  at(ago) { return this.hist.find(h => h.t >= this.t - ago) || this; }
}

/** 過肩投擲：手舉到肩膀以上算準備好，往前往下甩、速度到頂的那一刻放手 */
export class Throw {
  constructor(m, { min = 2.3, high = 0.05 } = {}) { this.m = m; this.min = min; this.high = high; this.top = -9; this.ready = false; this.peak = 0; this.t = 0; this.cool = 0; }
  /** 正在甩手：這時瞄準點要凍結 */
  get moving() { return this.peak > 0; }
  update(dt, events) {
    const m = this.m, h = m.dom; this.t += dt; if (this.t < this.cool) return null;
    if (m.mode === 'touch') { const e = events.find(e => e.type === 'swing' && e.hand === m.hand); return e ? this.fire(e.power) : null; }
    if (h.vis < 0.2) return null;
    if (h.y > this.high) { this.ready = true; this.top = Math.max(this.top, h.y); this.readyT = this.t; } else if (this.ready && this.t - this.readyT > 0.6) this.reset();
    if (!this.ready) return null;
    const min = this.min / m.sensitivity, go = Math.max(-h.vy, h.extV * 1.2, -h.vx * m.side * 0.8), fell = this.top - h.y;
    if (!this.peak) { if (go > min && (fell > 0.06 || h.extV > min)) { this.peak = go; this.p0 = this.t; } return null; }
    this.peak = Math.max(this.peak, go);
    return go < this.peak * 0.82 || fell > 0.55 || this.t - this.p0 > 0.13 ? this.fire(clamp((this.peak * m.sensitivity - 2.2) / 6, 0.05, 1)) : null;
  }
  reset() { this.ready = false; this.top = -9; this.peak = 0; }
  fire(power) { this.reset(); this.cool = this.t + 0.45; return { power }; }
}

/** 低手擺臂（保齡球）：手先垂下，再往前往上擺，擺到腰部以上放手 */
export class Underarm {
  constructor(m) { this.m = m; this.low = -9; this.t = 0; this.peak = 0; this.vx = 0; this.cool = 0; }
  update(dt, events) {
    const m = this.m, h = m.dom; this.t += dt; if (this.t < this.cool) return null;
    if (m.mode === 'touch') { const e = events.find(e => e.type === 'swing' && e.hand === m.hand && e.vy > 0); return e ? this.fire(e.power, clamp(e.vx / e.speed, -1, 1)) : null; }
    if (h.vis < 0.2) return null;
    if (h.y < -0.62) { this.low = this.t; this.peak = 0; }
    if (this.t - this.low > 0.8) { this.peak = 0; return null; }
    const v = Math.max(h.vy, h.extV); if (v > this.peak) { this.peak = v; this.vx = h.vx; }
    return this.peak > 1.9 / m.sensitivity && h.y > -0.5 && (h.vy < this.peak * 0.85 || h.y > -0.1) ? this.fire(clamp((this.peak * m.sensitivity - 1.6) / 5, 0.05, 1), clamp(this.vx / 4, -1, 1)) : null;
  }
  fire(power, side) { this.low = -9; this.peak = 0; this.cool = this.t + 0.6; return { power, side }; }
}

/** 扣扳機：另一隻手快速一揮；觸控是放開手指 */
export class Trigger {
  constructor(m) { this.m = m; this.cool = 0.4; this.t = 0; this.down = false; }
  update(dt) {
    const m = this.m, h = m.off; this.t += dt;
    if (m.mode === 'touch') { const up = this.down && !m.ptr.down; this.down = m.ptr.down; if (!up || this.t < this.cool) return false; }
    else if (this.t < this.cool || h.vis < 0.2 || h.speed < 2.2 / m.sensitivity) return false;
    this.cool = this.t + 0.45; return true;
  }
}

/** 風：x 為橫向 m/s，正值往右 */
export const windText = x => (Math.abs(x) < 0.3 ? '無風' : `${x > 0 ? '往右' : '往左'} ${Math.abs(x).toFixed(1)}`);

/** 投籃：手從胸口往上推過肩膀。兩手或單手都可以；觸控是往上滑 */
export class Shot {
  constructor(m) { this.m = m; this.cool = 0; this.t = 0; }
  update(dt, events) {
    const m = this.m; this.t += dt; if (this.t < this.cool) return null;
    if (m.mode === 'touch') { const e = events.find(e => e.type === 'swing' && e.vy > 0); return e ? this.fire(e.power) : null; }
    for (const h of [m.dom, m.off]) { if (h.vis < 0.25 || h.y < 0.34) continue; const low = h.hist?.some(q => h.hist.at(-1).t - q.t < 0.55 && q.y < 0.12); if (low && h.vy > 1.5 / m.sensitivity) return this.fire(clamp(h.vy / 6, 0.1, 1)); } return null;
  }
  fire(power) { this.cool = this.t + 0.7; return { power }; }
}
