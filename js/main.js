import { Motion } from './motion.js';
import { Stage, seeded } from './stage.js';
import { sfx, unlock, audio, setMute } from './audio.js';
import { posters } from './posters.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

// vs = 雙人對戰的規則說明
const GAMES = [
  { id: 'tennis', name: '網球', tag: '來回對打', how: ['拿好想像中的球拍，角色會自己跑位', '黃圈縮到白圈時揮拍', '揮早打向一側，揮晚打向另一側'], vs: '兩個人隔網對打，先拿七分', touch: '黃圈縮到白圈時，在畫面上快速滑動揮拍' },
  { id: 'baseball', name: '棒球打擊', tag: '十球全壘打賽', how: ['雙手握棒，放在慣用手那側肩膀旁', '球飛到白圈時全力揮棒', '時機越準、揮得越快，飛得越遠'], vs: '兩邊球路一樣，比誰打得多又遠', touch: '黃圈縮到白圈時，在畫面上快速滑動揮棒' },
  { id: 'pitching', name: '投球九宮格', tag: '擊落九片', how: ['手套手伸向目標，抬到肩膀高度就能瞄上排', '投球手舉過肩膀，再往前甩出去', '連成一線有加分，壓線可以一球兩片'], vs: '各投各的九宮格，比總分', touch: '手指慢慢移動瞄準，再快速一滑投出去' },
  { id: 'boxing', name: '拳擊', tag: '近身對決', how: ['綠圈出現時朝鏡頭出拳', '紅拳從哪邊來，就往另一邊側身', '來不及閃就雙手護臉'], vs: '互相出拳，側身閃過後反擊更痛；連續出拳會沒力', touch: '點左半邊出左拳、右半邊出右拳，手指滑到另一側閃避' },
  { id: 'keeper', name: '守門員', tag: '十二球撲救', how: ['看黃圈在哪，雙手就擋到哪', '左右跨步可以移動', '手往外伸長會飛撲出去'], vs: '兩邊射門一樣，比誰守得多', touch: '手指移到球的落點擋下來' },
  { id: 'bowling', name: '保齡球', tag: '五局全倒賽', how: ['左右移動選站的位置', '手垂下往後擺，再往前往上送出去', '出手時手往旁邊帶，球會轉彎'], vs: '兩個球道同時丟，五局比總分', touch: '手指左右移動選位置，再往上快速一滑' },
  { id: 'golf', name: '高爾夫', tag: '六洞近洞賽', how: ['左右傾斜調整方向，記得抵銷風', '雙手握桿舉高，再往下揮', '揮得快打得遠，照畫面上的力道揮'], vs: '同樣的洞、同樣的風，比誰離洞近', touch: '手指左右移動瞄準，再快速一滑擊球' },
  { id: 'frisbee', name: '飛盤', tag: '穿圈給狗狗接', how: ['手收到胸前，往外一甩丟出去', '飛盤在空中時，身體左右傾斜來轉彎', '穿過圓圈，再飛到狗狗那裡'], vs: '同樣的圓圈，比誰穿得多', touch: '快速一滑丟出去，再用手指左右控制方向' },
  { id: 'darts', name: '飛鏢', tag: '五輪十五鏢', how: ['一隻手伸出去瞄準', '另一隻手舉到肩膀旁，往前一送', '外圈細環兩倍，中間細環三倍'], vs: '同時各丟十五鏢，比總分', touch: '手指慢慢移動瞄準，再快速一滑射出去' },
  { id: 'archery', name: '射箭', tag: '九支箭', how: ['一隻手伸出去握弓瞄準', '另一隻手舉到臉旁拉弓，等圈縮小', '拉弓手往下放，箭就射出去'], vs: '同樣的風，九支箭比環數', touch: '按住拉弓並瞄準，圈縮小後放開' },
  { id: 'shooting', name: '射擊打靶', tag: '十五個靶', how: ['慣用手伸直瞄準靶心', '另一隻手快速一揮就開槍', '靶會倒下，越快越準分數越高'], vs: '同樣的靶，比誰又快又準', touch: '手指移到靶心，放開就開槍' },
  { id: 'clay', name: '打飛靶', tag: '二十個飛盤靶', how: ['慣用手伸直，準星會跟著動', '追著飛靶走，圈滿就自動開槍', '一次飛兩個時，兩個都打中有加分'], vs: '同樣的飛靶，比誰打中多', touch: '手指按住追著飛靶移動' },
  { id: 'ski', name: '滑雪', tag: '障礙滑降', how: ['身體往左右傾斜來轉彎', '蹲低衝更快', '飛起來時高舉雙手做特技'], vs: '同一條賽道比快，漏一個旗門加兩秒', touch: '手指左右移動轉彎，移到畫面下方加速，騰空時移到上方做特技' },
  { id: 'fruit', name: '切水果', tag: '六十秒快刀', one: 1, how: ['你會出現在畫面裡，兩隻手都是刀', '快速揮過水果切開', '一次切三顆以上有加分，別碰炸彈'], vs: '搶同一批水果，誰先切到算誰的', touch: '按住畫面快速滑過水果' },
  { id: 'hula', name: '呼拉圈', tag: '越搖圈越多', one: 1, hips: 1, how: ['退後到看得見腰，雙手張開別擋住', '腰左右連續搖，搖越快圈越穩', '撐越久圈越多'], vs: '一起搖，比誰分數高；搖同拍兩人都加分', touch: '手指在畫面上左右來回滑' },
];
const SIDES = ['左邊', '右邊'];
const LEVELS = ['輕鬆', '普通', '高手'];

const video = $('#video'), motion = new Motion(video), P = motion.all, stage = new Stage($('#stage')), cam = $('#cam'), cx = cam.getContext('2d');
const app = { screen: 'landing', games: [], def: null, level: store.get('level', 0), players: store.get('players', 1), wins: [0, 0] };
P[0].hand = store.get('hand', 'R'); P[1].hand = store.get('hand2', 'R'); motion.sensitivity = store.get('sens', 1);
motion.bindTouch($('#stage'));

// ---------- 畫面切換 ----------
let screenAt = 0;
function show(s) {
  app.screen = s; screenAt = performance.now() / 1000; document.body.dataset.screen = s; hold = 0; dwell = { el: null, t: 0 };
  $$('.screen').forEach(e => { e.hidden = !e.dataset.on.split(' ').includes(s); });
  (s === 'setup' ? $('#slot') : $('#pip')).append(cam);
}

// ---------- 主選單 ----------
$('#wall').innerHTML = GAMES.map(g => `<button class="tile" id="g-${g.id}" data-dwell>${posters[g.id]}<span class="cap"><b>${g.name}</b><i>${g.tag}</i></span><span class="rec"></span></button>`).join('');
for (const g of GAMES) $(`#g-${g.id}`).onclick = () => { sfx.select(); openSetup(g); };
$('#art').innerHTML = posters.ski + posters.tennis + posters.boxing;
function records() { const r = store.get('best', {}); for (const g of GAMES) { const b = Math.max(0, ...Object.keys(r).filter(k => k.startsWith(`${g.id}.`)).map(k => r[k])); $(`#g-${g.id} .rec`).textContent = b ? `最高 ${b}` : ''; } }

// ---------- 開啟鏡頭 ----------
const ERR = {
  NotAllowedError: ['沒有鏡頭權限', '到「設定 › App › Safari › 相機」改成「允許」，或點網址列左邊的選單 ›「網站設定」開啟相機，再重新整理。'],
  NotFoundError: ['找不到鏡頭', '這台裝置沒有可用的前鏡頭，可以先用手指玩。'],
  NotReadableError: ['鏡頭被其他 App 佔用', '關掉 FaceTime 或其他使用鏡頭的 App，再試一次。'],
  NotSupported: ['這個瀏覽器不能開鏡頭', '請用 Safari 開啟 https 網址。'],
};
async function startCamera() {
  unlock(); const b = $('#start'); b.disabled = true; $('#err').hidden = true; $('#load').hidden = false; const say = t => { $('#loadT').textContent = t; };
  try {
    say('等待鏡頭權限'); await motion.openCamera();
    say('下載動作辨識模型'); await motion.loadModel(p => { $('#bar').style.width = `${p * 100}%`; if (p >= 0.97) say('啟動動作辨識'); });
    motion.mode = 'camera'; document.body.classList.add('camera'); enterHub();
  } catch (e) {
    console.error(e); const m = ERR[e.name] || ['啟動失敗', '請檢查網路後再試一次。']; $('#errT').textContent = m[0]; $('#errD').textContent = m[1]; $('#err').hidden = false;
    motion.stream?.getTracks().forEach(t => t.stop());
  }
  b.disabled = false; $('#load').hidden = true;
}
motion.onCameraLost = () => { if (app.screen === 'play') pause(); $('#lost').hidden = false; };
$('#start').onclick = startCamera;
$('#touch').onclick = () => { unlock(); motion.mode = 'touch'; document.body.classList.remove('camera'); enterHub(); };
$('#reopen').onclick = async () => { $('#lost').hidden = true; try { motion.stream?.getTracks().forEach(t => t.stop()); await motion.openCamera(); } catch { show('landing'); } };
$('#toLanding').onclick = () => show('landing');
function enterHub() { endGame(); motion.setPlayers(1); app.wins = [0, 0]; records(); show('hub'); }

// ---------- 準備畫面 ----------
function seg(id, items, val, fn) { const el = $(id); el.innerHTML = items.map(([v, t]) => `<button data-dwell data-v="${v}" aria-pressed="${v === val}">${t}</button>`).join(''); el.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { sfx.tick(); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(items[i][0]); }; }); }
function openSetup(g) {
  endGame(); app.def = g; const touch = motion.mode === 'touch'; $('#setup').style.setProperty('--img', `var(--${g.id})`); $('#setup').dataset.game = g.id;
  $('#sName').textContent = g.name; $('#sArt').innerHTML = touch ? posters[g.id] : '';
  $('#sHint').textContent = touch ? '準備好就按開始' : '高舉雙手，或按開始';
  seg('#oLevel', LEVELS.map((t, i) => [i, t]), app.level, v => { app.level = v; store.set('level', v); });
  const players = n => {
    if (n !== app.players) app.wins = [0, 0]; app.players = n; motion.setPlayers(n, !!g.hips); document.body.classList.toggle('duo', n === 2); $('#countT').textContent = n === 2 ? '兩個人左右分開站好' : '站在中間，身體站直';
    $('#sHow').innerHTML = [...(touch ? [g.touch] : g.how), ...(n === 2 ? [g.vs, ...(touch ? ['左半邊和右半邊各給一個人用'] : [])] : [])].map(h => `<li>${h}</li>`).join('');
    $('#fHand').hidden = !!g.hips; $('#fHand2').hidden = !!g.hips || n === 1; $('#fHand span').textContent = n === 2 ? '左邊的人' : '慣用手';
  };
  players(app.players); seg('#oPlayers', [[1, '一個人'], [2, '雙人對戰']], app.players, v => { players(v); store.set('players', v); });
  [['#oHand', 0, 'hand'], ['#oHand2', 1, 'hand2']].forEach(([id, i, key]) => seg(id, [['L', '左手'], ['R', '右手']], P[i].hand, v => { P[i].hand = v; store.set(key, v); }));
  seg('#oSens', [[0.75, '低'], [1, '中'], [1.35, '高']], motion.sensitivity, v => { motion.sensitivity = v; store.set('sens', v); });
  $('#fSens').hidden = touch; show('setup');
}
$('#go').onclick = () => countdown(); $$('.home').forEach(b => { b.onclick = () => { sfx.select(); enterHub(); }; });

let counting = 0;
async function countdown() {
  if (app.screen !== 'setup' && app.screen !== 'result') return;
  const id = ++counting, g = app.def; show('count'); const el = $('#num');
  lock();
  const loading = import(`./games/${g.id}.js`);
  for (const n of [3, 2, 1]) { el.textContent = n; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; sfx.tick(); await new Promise(r => setTimeout(r, 750)); if (id !== counting || app.screen !== 'count') return; }
  let mod; try { mod = await loading; } catch (e) { console.error(e); enterHub(); return; }
  if (id !== counting) return;
  sfx.go(); motion.calibrate(); startGame(mod, g);
}

// ---------- 遊戲 ----------
class Hud {
  constructor(el) { this.el = el; el.innerHTML = '<i class="flash"></i><div class="who"></div><div class="score"></div><div class="prog" hidden><i></i></div><div class="toast" hidden></div><div class="hint" hidden></div><div class="away" hidden>請站回鏡頭前</div>'; this.q = k => el.querySelector(`.${k}`); }
  clear() { this.hint(''); this.q('toast').hidden = this.q('prog').hidden = this.q('away').hidden = true; this.q('score').innerHTML = ''; }
  away(on) { this.q('away').hidden = !on; }
  lead(on) { this.q('who').classList.toggle('lead', on); }
  score(a) { this.q('score').innerHTML = a.map(x => `<div><span>${x.k}</span><b>${x.v}${x.s ? `<small>${x.s}</small>` : ''}</b>${x.bar !== undefined ? `<u><i style="width:${Math.max(0, x.bar) * 100}%"></i></u>` : ''}${x.bar2 !== undefined ? `<u class="b2"><i style="width:${Math.max(0, x.bar2) * 100}%"></i></u>` : ''}</div>`).join(''); }
  toast(t, s = '', tone = '') { const e = this.q('toast'); e.innerHTML = `<b>${t}</b>${s ? `<span>${s}</span>` : ''}`; e.className = `toast ${tone}`; e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; clearTimeout(this.tt); this.tt = setTimeout(() => { e.hidden = true; }, 1500); }
  hint(t) { const e = this.q('hint'); e.textContent = t; e.hidden = !t; }
  progress(p) { this.q('prog').hidden = false; this.q('prog').firstChild.style.width = `${p * 100}%`; }
  flash() { const f = this.q('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
}
const huds = $$('.hud').map(e => new Hud(e)); SIDES.forEach((t, i) => { huds[i].q('who').textContent = t; });

/** 三種玩法：one = 兩人同畫面；Versus = 同一場比賽兩個視角；其餘 = 左右各跑一份、題目相同 */
function startGame(mod, g) {
  endGame(); huds.forEach(h => h.clear()); P.forEach(p => { p.events.length = 0; }); const n = app.players, split = n === 2 && !g.one, level = app.level, Game = mod.default;
  stage.reset(split ? 2 : 1); document.body.dataset.game = g.id; document.body.classList.toggle('split', split); show('play');
  const seed = Math.random() * 1e9 | 0, base = i => ({ stage: stage.views[i], motion: P[i], motions: motion.p, hud: huds[i], sfx, level, players: n, i, rng: seeded(seed) }), done = r => { if (app.over) return; app.over = true; setTimeout(() => finish(r, g, level), 60); };
  app.over = false; app.split = split; app.out = [];
  if (split && mod.Versus) app.games = [new mod.Versus({ stages: stage.views, motions: P, huds, sfx, level, finish: done })];
  else if (split) {
    app.games = []; for (const i of [0, 1]) app.games.push(new Game({ ...base(i), rival: () => app.games[1 - i], finish: r => { if (app.out[i]) return; app.out[i] = r; if (app.out[1 - i]) done(versus(app.out)); else { huds[i].hint('完成了，等對手'); sfx.gate(); } } }));
  } else app.games = [new Game({ ...base(0), finish: done })];
}
const versus = o => { const [a, b] = o.map(r => r.rank ?? r.score); return { duo: o, win: a === b ? -1 : a > b ? 0 : 1 }; };
function endGame() { const had = app.games.length; app.games.forEach(g => g.dispose?.()); app.games = []; if (had) stage.reset(); delete document.body.dataset.game; document.body.classList.remove('split'); }
function finish(r, g, level) {
  if (app.screen !== 'play') return; const duo = !!r.duo, stats = l => l.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  $('#rOne').hidden = duo; $('#rDuo').hidden = !duo; $('#result').dataset.game = g.id;
  if (duo) {
    if (r.win >= 0) app.wins[r.win]++; $('#rTitle').textContent = r.win < 0 ? '平手' : `${SIDES[r.win]}獲勝`;
    $('#rDuo').innerHTML = r.duo.map((x, i) => `<article class="p${i}${r.win === i ? ' won' : ''}"><h3>${SIDES[i]}</h3><p>${x.show ?? x.score}</p><dl>${stats(x.stats.slice(0, 4))}</dl></article>`).join(''); $('#rBest').textContent = `累計戰績 ${app.wins[0]}:${app.wins[1]}`;
  } else {
    const all = store.get('best', {}), key = `${g.id}.${level}`, best = r.score > (all[key] || 0) && r.score > 0; if (best) { all[key] = r.score; store.set('best', all); }
    $('#rTitle').textContent = r.title; $('#rScore').textContent = r.score; $('#rBest').textContent = best ? `${g.name}新紀錄` : `${g.name}最高 ${all[key] || 0}`; $('#rStats').innerHTML = stats(r.stats);
  }
  $('#rHint').hidden = motion.mode === 'touch'; huds.forEach(h => h.hint('')); show('result'); duo || r.win ? sfx.fanfare() : sfx.whistle(); if (duo || r.win) confetti(); unlockWake();
}
// 勝利彩帶
function confetti() { const c = $('#confetti'), col = ['#ffd21f', '#ff5a36', '#3dff7c', '#19c8ff', '#ff6fa8', '#fff']; c.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${col[i % 6]};animation-delay:${Math.random() * 1.2}s;animation-duration:${2.4 + Math.random() * 2}s;--x:${(Math.random() - 0.5) * 30}vw;--r:${Math.random() * 1400 - 700}deg"></i>`).join(''); }
$('#again').onclick = () => { sfx.select(); countdown(); };
$('#opts').onclick = () => { sfx.select(); openSetup(app.def); };
const pause = () => { if (app.screen === 'play') { show('pause'); } };
$('#pauseB').onclick = pause; $('#resume').onclick = () => { sfx.select(); lastFrame = 0; show('play'); }; $('#restart').onclick = () => { app.screen = 'setup'; countdown(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else { unlock(); if (motion.mode === 'camera') video.play().catch(() => {}); } });
addEventListener('pointerdown', () => { unlock(); touchAt = performance.now() / 1000; }, true);
const mb = $('#mute'), mt = () => { mb.textContent = audio.muted ? '開啟聲音' : '關閉聲音'; }; mt(); mb.onclick = () => { setMute(!audio.muted); mt(); };
let wake; async function lock() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} } function unlockWake() { wake?.release().catch(() => {}); wake = null; }

// ---------- 鏡頭小窗與骨架 ----------
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]; const COLORS = ['#ff5a36', '#2f8bff']; let camAt = 0;
function drawCam(now) {
  if (motion.mode !== 'camera' || !video.videoWidth || now - camAt < 0.04 || !['setup', 'count', 'play', 'pause'].includes(app.screen)) return; camAt = now;
  const big = app.screen === 'setup', w = big ? 640 : 240, h = Math.round(w * video.videoHeight / video.videoWidth); if (cam.width !== w || cam.height !== h) { cam.width = w; cam.height = h; }
  cx.save(); cx.translate(w, 0); cx.scale(-1, 1); cx.drawImage(video, 0, 0, w, h);
  motion.p.forEach((q, n) => {
    const p = q.raw, k = w / 240; if (!p) return; const see = i => (p[i].visibility ?? 1); cx.lineCap = 'round'; cx.lineWidth = 4 * k; cx.strokeStyle = motion.p.length > 1 ? COLORS[n] : '#fff'; cx.beginPath();
    for (const [a, b] of BONES) if (see(a) > 0.4 && see(b) > 0.4) { cx.moveTo(p[a].x * w, p[a].y * h); cx.lineTo(p[b].x * w, p[b].y * h); } cx.stroke();
    for (const [i, c] of [[15, '#19c8ff'], [16, '#ffcf1a']]) if (see(i) > 0.3) { cx.fillStyle = c; cx.beginPath(); cx.arc(p[i].x * w, p[i].y * h, 7 * k, 0, 7); cx.fill(); }
  });
  cx.restore();
}

// ---------- 隔空操作：手停在按鈕上，或高舉雙手 ----------
let dwell = { el: null, t: 0 }, hold = 0, touchAt = -9; const cur = $('#cursor');
function airControl(dt, now) {
  const who = motion.p, m = who.find(p => p.tracked && Math.max(p.R.y, p.L.y) > -0.35) || who[0];
  const on = motion.mode === 'camera' && who.some(p => p.tracked) && ['hub', 'setup', 'result', 'pause'].includes(app.screen) && now - touchAt > 2 && now - screenAt > 1;
  // 雙手舉高 → 開始
  const up = on && who.some(p => p.tracked && p.armsUp) && (app.screen === 'setup' || app.screen === 'result'); hold = up ? hold + dt : 0; $$('.armbar i').forEach(e => { e.style.width = `${Math.min(1, hold / 0.9) * 100}%`; });
  if (hold > 0.9) { hold = 0; sfx.select(); countdown(); return; }
  const h = m.R.y > m.L.y ? m.R : m.L, s = h === m.R ? 1 : -1, act = on && !m.armsUp && h.vis > 0.5 && h.y > -0.35; cur.hidden = !act;
  if (!act) { dwell.el?.classList.remove('hot'); dwell = { el: null, t: 0 }; return; }
  const x = Math.min(0.985, Math.max(0.015, 0.5 + (h.x - s * 0.45) * 0.62)) * innerWidth, y = Math.min(0.98, Math.max(0.02, 0.5 - (h.y - 0.3) * 0.85)) * innerHeight; cur.style.transform = `translate(${x}px,${y}px)`;
  const el = document.elementFromPoint(x, y)?.closest('[data-dwell]');
  if (el !== dwell.el) { dwell.el?.classList.remove('hot'); dwell = { el, t: 0 }; el?.classList.add('hot'); } else if (el) { dwell.t += dt; if (dwell.t > 1.3) { el.classList.remove('hot'); dwell = { el: null, t: -1 }; el.click(); } }
  cur.style.setProperty('--p', Math.max(0, Math.min(1, dwell.t / 1.3)));
}

// ---------- 主迴圈 ----------
let lastFrame = 0;
function frame(ms) {
  requestAnimationFrame(frame); const now = ms / 1000, raw = lastFrame ? now - lastFrame : 0.016, dt = Math.min(0.05, raw); lastFrame = now;
  motion.update(performance.now() / 1000); drawCam(now); airControl(dt, performance.now() / 1000);
  if (app.screen === 'setup' && motion.mode === 'camera') check();
  if (app.screen === 'play' && app.games.length) {
    const cam = motion.mode === 'camera', lost = motion.p.map(p => cam && !p.tracked), any = lost.some(Boolean), t = performance.now() / 1000, solo = app.games.length === 1;
    P.forEach(p => p.events.forEach(e => { e.age = t - e.t; })); huds.forEach((h, i) => h.away(!!lost[i] && !app.out[i]));
    app.games.forEach((g, i) => { if (!app.out[i] && !(app.def.hips ? false : solo ? any : lost[i])) g.update(dt, P[i].events); });
    if (app.split && !solo) { const [a, b] = app.games.map(g => g.points ?? 0); huds[0].lead(a > b); huds[1].lead(b > a); } else huds.forEach(h => h.lead(false));
    if (app.screen === 'play') stage.render(raw);
  }
  P.forEach(p => { p.events.length = 0; });
}
function check() {
  const ps = motion.p, seen = ps.filter(p => p.tracked && p.raw), hips = motion.hips, need = hips ? p => p.hipsSeen : p => p.handsSeen, ok = seen.length === ps.length && seen.every(need);
  $('#check').textContent = !seen.length ? '看不到你，請站到鏡頭前' : seen.length < ps.length ? '只看到一個人，請再站開一點' : !ok ? (hips ? '退後一點，讓腰部入鏡' : '退後一點，讓兩隻手都入鏡') : ps.length === 2 ? '兩個人都看到了' : hips || ps[0].hipsSeen ? '位置很好' : '可以玩，再退後一步會更準';
  $('#check').className = ok ? 'ok' : '';
}
requestAnimationFrame(frame); show('landing');
document.fonts?.load('900 40px "Chiron GoRound TC"', '九宮格').catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { app, motion, stage, GAMES };
