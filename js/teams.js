// 組隊：每個遊戲有哪些玩法、座位怎麼排、電腦隊的分數、兩隊怎麼算輸贏。
// 這裡只有規則，不碰畫面；連線時每一台算出來的結果必須一樣。
export const NAMES = ['小紅', '小藍', '小綠', '小紫'], CPU = '電腦隊';

/** 四種計分方式：rally 隔網對打（真的同場雙打）、fight 一對一加總、pack 名次積分、score 分數加總 */
export const kind = g => (g.rally ? 'rally' : g.net === 'duel' ? 'fight' : g.net === 'pack' ? 'pack' : 'score');
export const sided = mode => mode === 'coop' || mode === 'team';
/** 座位 k 在哪一隊：組隊打電腦時大家都是第 0 隊；分兩隊時一人一邊輪流排 */
export const sideOf = (mode, k) => (mode === 'coop' ? 0 : k % 2);

/** 玩法選項，第一個是預設。n = 人數 */
export function modes(g, n, online) {
  const r = g.rally, solo = ['solo', '單打'], dbl = ['dbl', '雙打'];
  if (n < 2 && !online) return r && g.id !== 'volleyball' ? [solo, dbl] : [solo];
  if (n < 3) return r && g.id !== 'volleyball' ? [['vs', '單打對戰'], ['dvs', '雙打對戰'], ['coop', '組隊打電腦']] : [['vs', '互相對戰'], ['coop', '組隊打電腦']];
  if (r) return [['team', '兩人一隊']];
  if (g.net === 'duel') return [['team', '分兩隊'], ['coop', '一起打電腦']];
  return [['vs', '各自比'], ['team', '分兩隊'], ['coop', '一起打電腦']];
}
/** 隔網球類的座位：0、2 一隊，1、3 一隊；-1 是電腦 */
export const lineup = (mode, n) => (mode === 'dbl' ? [0, -1, -1, -1] : mode === 'dvs' ? [0, 1, -1, -1] : mode === 'coop' ? [0, -1, 1, -1] : mode === 'team' ? [0, 1, 2, n > 3 ? 3 : -1] : [0, 1]);
/** 需要幾位電腦選手，兩隊人數才一樣 */
export const spare = (mode, n) => (mode === 'coop' ? n : mode === 'team' ? n % 2 : 0);

export function rule(g, mode, n, online) {
  const k = kind(g), many = n > 2 ? '大家' : '兩個人';
  if (mode === 'solo') return '';
  if (k === 'rally') {
    const turn = g.id === 'pingpong' ? '，同一隊要輪流打' : '';
    if (mode === 'dbl') return `你和電腦隊友一隊，對面兩個也是電腦，先拿七分${turn}`;
    if (mode === 'dvs') return `兩邊各帶一位電腦隊友，先拿七分${turn}`;
    const v = g.id === 'volleyball' ? '。一個人接球，隊友舉球，再扣過去' : turn;
    if (mode === 'coop') return `兩個人同一隊，對面兩個都是電腦，先拿七分${v}`;
    if (mode === 'team') return `二打二，先拿七分${n % 2 ? '，少的那個人由電腦補上' : ''}${v}`;
  }
  const what = g.id === 'boxing' ? '剩下的體力' : g.id === 'soccer' ? '進球數' : '得分';
  if (mode === 'coop') return k === 'fight' ? `每個人各打一位電腦，${what}全隊加起來比` : k === 'pack' ? '電腦隊派出一樣多的選手，名次換成積分，全隊加起來比' : g.id === 'ski' ? `${many}的平均時間跟電腦隊比` : `${many}的分數加起來，跟電腦隊比總分`;
  if (mode === 'team') return k === 'fight' ? `兩隊各派人一對一，${what}全隊加起來比${n % 2 ? '，多的那個人打電腦' : ''}` : k === 'pack' ? `名次換成積分，兩隊加起來比${n % 2 ? '，少的那個人由電腦補上' : ''}` : `${g.id === 'ski' ? '比兩隊的平均時間' : '兩隊比總分'}${n % 2 ? '，少的那個人由電腦補上' : ''}`;
  return !online ? g.vs : g.net === 'duel' ? g.vs : g.net === 'pack' ? '大家在同一條賽道上，先到終點就贏' : '大家題目一樣，各玩各的比分數';
}

// 電腦隊員的實力：avg 三種難度的平均成績、n 分成幾次、u 最小單位、max 單次上限、at 目前進度（0 到 1）
const by = (t, k = 'n') => g => (g[k] - 0.5) / t, clock = t => g => 1 - g.left / t;
const SPEC = {
  derby: { avg: [4, 7, 10], n: 14, u: 1, max: 1, at: clock(60) }, baseball: { avg: [2200, 4200, 7000], n: 10, u: 10, at: by(10) }, pitching: { avg: [1100, 2000, 3400], n: 9, u: 10, at: g => 1 - g.left / g.lv.balls },
  threept: { avg: [11, 16, 22], n: 27, u: 1, max: 2, at: g => g.stats.shot / 27 }, keeper: { avg: [700, 1100, 1600], n: 12, u: 10, at: by(12) }, climb: { avg: [1000, 1400, 1800], n: 30, u: 10, at: clock(60) }, ski: { avg: [90, 82, 74], time: 1, len: 1250 },
  bowling: { avg: [45, 70, 105], n: 5, u: 1, max: 30, at: g => g.rolls.length / 10 }, golf: { avg: [1100, 1600, 2300], n: 6, u: 10, at: by(6) }, archery: { avg: [46, 60, 74], n: 9, u: 1, max: 10, at: by(9) },
  darts: { avg: [140, 200, 300], n: 15, u: 1, max: 60, at: by(15) }, shooting: { avg: [800, 1200, 1650], n: 15, u: 10, at: by(15) }, clay: { avg: [2000, 3100, 4400], n: 20, u: 10, at: by(20) },
  frisbee: { avg: [1400, 2100, 3200], n: 8, u: 50, at: by(8) }, fruit: { avg: [550, 850, 1250], n: 40, u: 5, at: clock(60) }, hula: { avg: [1000, 1600, 2300], n: 60, u: 5, at: clock(60) }, skate: { avg: [2600, 4200, 6000], n: 16, u: 10, at: clock(60) }, cook: { avg: [1700, 2500, 3300], n: 25, u: 5, at: clock(75) },
};
/** 電腦隊：用同一組亂數先算好每一次的得分，再隨玩家的進度一次一次亮出來 */
export class Bots {
  constructor(id, n, level, rng, scale = 1) {
    const s = this.s = SPEC[id], a = s.avg[level] * scale; this.top = 0;
    this.each = Array.from({ length: n }, () => (s.time ? [a * (0.95 + rng() * 0.1)] : Array.from({ length: s.n }, () => Math.min(s.max ?? 1e9, Math.floor(a / s.n * (0.35 + rng() * 1.3) / s.u + rng()) * s.u))));
  }
  total(i) { return this.each[i].reduce((x, y) => x + y, 0); }
  /** 目前分數；滑雪是目前滑了幾公尺。g = 自己正在玩的那一局 */
  now(g) {
    if (this.s.time) return this.each.map(e => Math.min(this.s.len, this.s.len * Math.max(0, g.t) / e[0]));
    const p = this.s.at(g); this.top = Math.min(1, Math.max(this.top, Number.isFinite(p) ? p : 0)); return this.each.map(e => e.slice(0, Math.floor(this.top * e.length + 1e-6)).reduce((x, y) => x + y, 0));
  }
}

const sum = a => a.reduce((x, y) => x + y, 0), names = mode => (mode === 'coop' ? ['你們', CPU] : ['紅隊', '藍隊']);
/** 名次換積分：第一名拿的分數等於總人數，往後少一分 */
export const placing = times => times.map(t => times.length - times.filter(o => o < t).length);

/** 兩隊的最後結果。
 *  men：每位玩家 { name, out, pts, gone }；bots：Bots；times：賽車游泳的電腦完賽秒數；score：隔網球類的比分 */
export function tally({ g, mode, men, bots, times = [], score }) {
  const k = kind(g), S = names(mode).map(name => ({ name, rows: [] })), side = i => sideOf(mode, i), add = (s, n, v) => S[s].rows.push([n, v]); let v, show = x => `${x}`, note = '總分', first = -1;
  if (k === 'rally') { v = score; note = '比分'; men.forEach((m, i) => add(side(i), m.name, `完美 ${parseInt(m.out?.stats?.[1]?.[1], 10) || 0} 次`)); }
  else if (k === 'fight') {
    v = [0, 0]; note = g.id === 'boxing' ? '剩餘體力加總' : g.id === 'soccer' ? '進球加總' : '得分加總'; let c = 0;
    men.forEach((m, i) => { const s = side(i), foe = mode === 'team' ? men[i ^ 1] : null; if (foe && i % 2) return; // 一對一的兩個人只算一次，以前面那位回報的為準
      const p = m.out?.pair || (foe?.out?.pair ? [...foe.out.pair].reverse() : m.pair || [0, 0]); v[s] += p[0]; v[1 - s] += p[1]; add(s, m.name, p[0]); add(1 - s, foe ? foe.name : men.length > 1 && mode === 'coop' ? `電腦 ${++c}` : '電腦', p[1]); });
  } else if (k === 'pack') {
    const all = [...men.map((m, i) => ({ n: m.name, s: side(i), t: m.out ? -m.out.rank : 1e6 + i })), ...times.map((t, i) => ({ n: times.length > 1 ? `電腦 ${i + 1}` : '電腦', s: 1, t }))], pt = placing(all.map(a => a.t)); v = [0, 0]; note = '名次積分';
    all.map((a, i) => ({ ...a, p: pt[i] })).sort((a, b) => a.t - b.t).forEach((a, i) => { v[a.s] += a.p; if (!i) first = a.s; add(a.s, `${a.n}　第 ${all.length + 1 - a.p} 名`, `${a.p} 分`); });
  } else {
    const time = g.id === 'ski', val = [[], []]; men.forEach((m, i) => { const x = time ? (m.out ? -m.out.rank : null) : m.out?.score ?? m.pts ?? 0; if (x === null) return; val[side(i)].push(x); add(side(i), m.name, time ? `${x.toFixed(1)} 秒` : x); });
    bots?.each.forEach((_, i) => { const x = bots.total(i); val[1].push(x); add(1, bots.each.length > 1 ? `電腦 ${i + 1}` : '電腦', time ? `${x.toFixed(1)} 秒` : x); });
    if (time) { note = '平均時間'; v = val.map(a => (a.length ? -sum(a) / a.length : -999)); show = x => (x < -900 ? '–' : `${(-x).toFixed(1)} 秒`); v = v.map(x => Math.round(x * 10) / 10); } else v = val.map(sum);
  }
  if (k === 'pack' && v[0] === v[1]) note = '積分相同，看誰拿第一名';
  return { sides: S.map((s, i) => ({ ...s, v: v[i], show: show(v[i]) })), note, win: v[0] === v[1] ? first : v[0] > v[1] ? 0 : 1 };
}
