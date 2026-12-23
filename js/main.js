import { Motion } from './motion.js';
import { Stage } from './stage.js';
import { sfx, unlock, audio, setMute } from './audio.js';
import { posters } from './posters.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };

const GAMES = [
  { id: 'tennis', name: '網球', tag: '先拿兩局', how: ['拿好想像中的球拍，角色會自己跑位', '黃圈縮到白圈時揮拍', '揮早打向一側，揮晚打向另一側'], touch: '黃圈縮到白圈時，在畫面上快速滑動揮拍' },
  { id: 'baseball', name: '棒球打擊', tag: '十球全壘打賽', how: ['雙手握棒，放在慣用手那側肩膀旁', '球飛到白圈時全力揮棒', '時機越準、揮得越快，飛得越遠'], touch: '黃圈縮到白圈時，在畫面上快速滑動揮棒' },
  { id: 'ski', name: '滑雪', tag: '障礙滑降', how: ['身體往左右傾斜來轉彎', '蹲低衝更快', '飛起來時高舉雙手做特技'], touch: '手指左右移動轉彎，移到畫面下方加速，騰空時移到上方做特技' },
  { id: 'pitching', name: '投球九宮格', tag: '擊落九片', how: ['手套手伸向目標，紅圈會跟著動', '投球手先舉過肩膀，再用力往前甩', '連成一線有加分，壓線可以一球兩片'], touch: '手指慢慢移動瞄準，再快速一滑投出去' },
  { id: 'boxing', name: '拳擊', tag: '九十秒對決', how: ['綠圈出現時朝鏡頭出拳', '紅拳從哪邊來，就往另一邊側身', '來不及閃就雙手護臉'], touch: '點左半邊出左拳、右半邊出右拳，手指滑到另一側閃避' },
  { id: 'keeper', name: '守門員', tag: '十二球撲救', how: ['看黃圈在哪，雙手就擋到哪', '左右跨步可以移動', '手往外伸長會飛撲出去'], touch: '手指移到球的落點擋下來' },
  { id: 'fruit', name: '切水果', tag: '六十秒快刀', how: ['你會出現在畫面裡，兩隻手都是刀', '快速揮過水果切開', '一次切三顆以上有加分，別碰炸彈'], touch: '按住畫面快速滑過水果' },
  { id: 'hula', name: '呼拉圈', tag: '一到兩人一起搖', duo: 1, how: ['退後到看得見腰，雙手張開別擋住', '腰左右連續搖，搖越快圈越穩', '撐越久圈越多，兩人搖同拍有默契加分'], touch: '手指在畫面上左右來回滑，兩個人就各滑一邊' },
];
const LEVELS = ['輕鬆', '普通', '高手'];

const video = $('#video'), motion = new Motion(video), stage = new Stage($('#stage')), cam = $('#cam'), cx = cam.getContext('2d');
const app = { screen: 'landing', game: null, def: null, level: store.get('level', 0), players: store.get('players', 1), t: 0 };
motion.hand = store.get('hand', 'R'); motion.sensitivity = store.get('sens', 1);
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
function enterHub() { endGame(); motion.setPlayers(0); records(); show('hub'); }

// ---------- 準備畫面 ----------
function seg(id, items, val, fn) { const el = $(id); el.innerHTML = items.map(([v, t]) => `<button data-dwell data-v="${v}" aria-pressed="${v === val}">${t}</button>`).join(''); el.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { sfx.tick(); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(items[i][0]); }; }); }
function openSetup(g) {
  endGame(); app.def = g; const touch = motion.mode === 'touch'; $('#setup').style.setProperty('--img', `var(--${g.id})`); $('#setup').dataset.game = g.id;
  $('#sName').textContent = g.name; $('#sHow').innerHTML = (touch ? [g.touch] : g.how).map(h => `<li>${h}</li>`).join(''); $('#sArt').innerHTML = touch ? posters[g.id] : '';
  $('#sHint').textContent = touch ? '準備好就按開始' : '高舉雙手，或按開始';
  seg('#oLevel', LEVELS.map((t, i) => [i, t]), app.level, v => { app.level = v; store.set('level', v); });
  const players = n => { app.players = n; motion.setPlayers(g.duo ? n : 0); $('#countT').textContent = g.duo && n === 2 ? '兩個人左右分開站好' : '站在中間，身體站直'; }; players(app.players);
  seg('#oPlayers', [[1, '一個人'], [2, '兩個人']], app.players, v => { players(v); store.set('players', v); }); $('#fPlayers').hidden = !g.duo; $('#fHand').hidden = !!g.duo;
  seg('#oHand', [['L', '左手'], ['R', '右手']], motion.hand, v => { motion.hand = v; store.set('hand', v); });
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
  sfx.go(); motion.calibrate(); startGame(mod.default, g);
}

// ---------- 遊戲 ----------
let toastT;
const hud = {
  score(a) { $('#score').innerHTML = a.map(x => `<div><span>${x.k}</span><b>${x.v}${x.s ? `<small>${x.s}</small>` : ''}</b>${x.bar !== undefined ? `<u><i style="width:${Math.max(0, x.bar) * 100}%"></i></u>` : ''}</div>`).join(''); },
  toast(t, s = '', tone = '') { const e = $('#toast'); e.innerHTML = `<b>${t}</b>${s ? `<span>${s}</span>` : ''}`; e.className = tone; e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; clearTimeout(toastT); toastT = setTimeout(() => { e.hidden = true; }, 1500); },
  hint(t) { $('#hint').textContent = t; $('#hint').hidden = !t; },
  progress(p) { $('#prog').hidden = false; $('#prog i').style.width = `${p * 100}%`; },
  flash() { const f = $('#flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); },
};
function startGame(Game, g) {
  endGame(); hud.hint(''); $('#toast').hidden = true; $('#prog').hidden = true; motion.events.length = 0; stage.reset(); document.body.dataset.game = g.id;
  show('play'); const level = app.level;
  app.game = new Game({ stage, motion, hud, sfx, level, players: app.players, finish: r => { app.done = r; setTimeout(() => finish(r, g, level), 60); } });
}
function endGame() { if (app.game) { app.game.dispose?.(); app.game = null; stage.reset(); } delete document.body.dataset.game; }
function finish(r, g, level) {
  if (app.screen !== 'play') return;
  const all = store.get('best', {}), key = `${g.id}.${level}${g.duo && app.players === 2 ? '.duo' : ''}`, best = r.score > (all[key] || 0) && r.score > 0; if (best) { all[key] = r.score; store.set('best', all); }
  $('#rTitle').textContent = r.title; $('#rScore').textContent = r.score; $('#rBest').textContent = best ? `${g.name}新紀錄` : `${g.name}最高 ${all[key] || 0}`; $('#rStats').innerHTML = r.stats.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''); $('#result').dataset.game = g.id;
  $('#rHint').hidden = motion.mode === 'touch'; hud.hint(''); show('result'); r.win ? (sfx.fanfare(), sfx.cheer(1)) : sfx.whistle(); unlockWake();
}
$('#again').onclick = () => { sfx.select(); countdown(); };
$('#opts').onclick = () => { sfx.select(); openSetup(app.def); };
const pause = () => { if (app.screen === 'play') { show('pause'); sfx.wind(0); } };
$('#pauseB').onclick = pause; $('#resume').onclick = () => { sfx.select(); lastFrame = 0; show('play'); }; $('#restart').onclick = () => { app.screen = 'setup'; countdown(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else { unlock(); if (motion.mode === 'camera') video.play().catch(() => {}); } });
addEventListener('pointerdown', () => { unlock(); touchAt = performance.now() / 1000; }, true);
const mb = $('#mute'), mt = () => { mb.textContent = audio.muted ? '開啟聲音' : '關閉聲音'; }; mt(); mb.onclick = () => { setMute(!audio.muted); mt(); };
let wake; async function lock() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} } function unlockWake() { wake?.release().catch(() => {}); wake = null; }

// ---------- 鏡頭小窗與骨架 ----------
const BONES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]]; let camAt = 0;
function drawCam(now) {
  if (motion.mode !== 'camera' || !video.videoWidth || now - camAt < 0.04 || !['setup', 'count', 'play', 'pause'].includes(app.screen)) return; camAt = now;
  const big = app.screen === 'setup', w = big ? 640 : 240, h = Math.round(w * video.videoHeight / video.videoWidth); if (cam.width !== w || cam.height !== h) { cam.width = w; cam.height = h; }
  cx.save(); cx.translate(w, 0); cx.scale(-1, 1); cx.drawImage(video, 0, 0, w, h);
  for (const p of motion.players ? motion.bodies.map(b => b.raw).filter(Boolean) : motion.raw ? [motion.raw] : []) { const k = w / 240; cx.lineCap = 'round'; cx.lineWidth = 4 * k; cx.strokeStyle = '#fff'; cx.beginPath(); for (const [a, b] of BONES) if ((p[a].visibility ?? 1) > 0.4 && (p[b].visibility ?? 1) > 0.4) { cx.moveTo(p[a].x * w, p[a].y * h); cx.lineTo(p[b].x * w, p[b].y * h); } cx.stroke(); for (const [i, c] of [[15, '#19c8ff'], [16, '#ffcf1a']]) if ((p[i].visibility ?? 1) > 0.3) { cx.fillStyle = c; cx.beginPath(); cx.arc(p[i].x * w, p[i].y * h, 7 * k, 0, 7); cx.fill(); } }
  cx.restore();
}

// ---------- 隔空操作：手停在按鈕上，或高舉雙手 ----------
let dwell = { el: null, t: 0 }, hold = 0, touchAt = -9; const cur = $('#cursor');
function airControl(dt, now) {
  const on = motion.mode === 'camera' && motion.tracked && ['hub', 'setup', 'result', 'pause'].includes(app.screen) && now - touchAt > 2 && now - screenAt > 1;
  // 雙手舉高 → 開始
  const up = on && motion.armsUp && (app.screen === 'setup' || app.screen === 'result'); hold = up ? hold + dt : 0; $$('.armbar i').forEach(e => { e.style.width = `${Math.min(1, hold / 0.9) * 100}%`; });
  if (hold > 0.9) { hold = 0; sfx.select(); countdown(); return; }
  const h = motion.R.y > motion.L.y ? motion.R : motion.L, s = h === motion.R ? 1 : -1, act = on && !motion.armsUp && h.vis > 0.5 && h.y > -0.35; cur.hidden = !act;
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
  if (app.screen === 'setup' && motion.mode === 'camera' && motion.players) {
    const seen = motion.bodies.filter(b => b.seen), all = seen.length === motion.players, ok = all && seen.every(b => b.hips);
    $('#check').textContent = !seen.length ? '看不到你，請站到鏡頭前' : !all ? '只看到一個人，請再站開一點' : !ok ? '退後一點，讓腰部入鏡' : motion.players === 2 ? '兩個人都看到了' : '位置很好'; $('#check').className = ok ? 'ok' : '';
  } else if (app.screen === 'setup' && motion.mode === 'camera') { const m = motion, ok = m.tracked && m.raw && m.handsSeen; $('#check').textContent = !m.tracked || !m.raw ? '看不到你，請站到鏡頭前' : !m.handsSeen ? '退後一點，讓兩隻手都入鏡' : m.hipsSeen ? '位置很好' : '可以玩，再退後一步會更準'; $('#check').className = ok ? 'ok' : ''; }
  if (app.screen === 'play' && app.game) {
    const lost = motion.mode === 'camera' && !motion.tracked; $('#away').hidden = !lost;
    const n = performance.now() / 1000; motion.events.forEach(e => { e.age = n - e.t; });
    if (!lost) app.game.update(dt, motion.events);
    if (app.screen === 'play') stage.render(raw);
  }
  motion.events.length = 0;
}
requestAnimationFrame(frame); show('landing');
document.fonts?.load('900 40px "Chiron GoRound TC"', '九宮格').catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
window.__app = { app, motion, stage, GAMES };
