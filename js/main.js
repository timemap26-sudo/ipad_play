import { Motion } from './motion.js';
import { Stage, seeded } from './stage.js';
import { sfx, unlock, audio, setMute } from './audio.js';
import { NAMES, CPU, kind, sided, sideOf, modes, lineup, spare, rule, Bots, tally, placing } from './teams.js';
import { Room, WHY, cleanCode, packBody, RemotePerson } from './online.js';
import { PerspectiveCamera, Vector3, Euler } from '../vendor/three/three.module.min.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), art = id => `<img src="assets/art/${id}.webp" alt="" draggable="false">`;

// cat = 選單分類；vs = 雙人對戰的規則；net = 連線方式：duel 兩人同場、pack 最多四人同場，其餘各玩各的比分數；rally = 隔網球類，可以真的雙打
const CATS = [['all', '全部'], ['duel', '對打'], ['chal', '挑戰'], ['race', '競速'], ['aim', '瞄準'], ['fun', '同樂']];
const GAMES = [
  { id: 'tennis', cat: 'duel', net: 'duel', rally: 1, name: '網球', tag: '來回對打', how: ['拿好想像中的球拍，角色會自己跑位', '黃圈縮到白圈時揮拍', '揮早打向一側，揮晚打向另一側'], vs: '兩個人隔網對打，先拿七分', touch: '黃圈縮到白圈時，在畫面上快速滑動揮拍' },
  { id: 'pingpong', cat: 'duel', net: 'duel', rally: 1, name: '桌球', tag: '快速對抽', how: ['把手當成球拍，拍子會跟著你的手', '黃圈縮到白圈時揮拍', '時機完美會變成扣殺'], vs: '隔著球桌對打，先拿七分', touch: '黃圈縮到白圈時，在畫面上快速滑動揮拍' },
  { id: 'badminton', cat: 'duel', net: 'duel', rally: 1, name: '羽球', tag: '跳起來殺球', how: ['羽球先快後慢，看圈抓時機', '球在高處時往下揮就是殺球', '往上揮會打出高遠球'], vs: '隔網對打，先拿七分', touch: '黃圈縮到白圈時快速滑動，往下滑是殺球' },
  { id: 'volleyball', cat: 'duel', net: 'duel', rally: 1, name: '排球', tag: '沙灘二打二', how: ['隊友會把球舉給你，跳起來往下揮扣球', '對手扣過來時，雙手往上墊球', '對手要扣球時高舉雙手攔網'], vs: '各帶一位隊友，先拿七分', touch: '圈縮到最小時快速滑動擊球，手指移到最上面攔網' },
  { id: 'basketball', cat: 'duel', net: 'duel', name: '籃球', tag: '一對一鬥牛', how: ['進攻時左右傾斜，把對手晃開', '雙手從胸口往上推就投籃', '防守時跟著對手移動，他出手就舉高雙手'], vs: '輪流進攻，各五球比總分', touch: '手指左右移動晃開對手，往上滑投籃；防守時移到最上面封蓋' },
  { id: 'soccer', cat: 'duel', net: 'duel', legs: 1, name: '足球', tag: 'PK 大戰', how: ['左右傾斜瞄準球門的角落', '抬腳踢出去，踢得高球就高', '換你守門時，用雙手把球擋下來'], vs: '輪流射門和守門，各踢五球', touch: '手指左右移動瞄準，快速一滑射門；守門時移到球的落點' },
  { id: 'boxing', cat: 'duel', net: 'duel', name: '拳擊', tag: '近身對決', how: ['綠圈出現時朝鏡頭出拳', '紅拳從哪邊來，就往另一邊側身', '來不及閃就雙手護臉'], vs: '互相出拳，側身閃過後反擊更痛；連續出拳會沒力', touch: '點左半邊出左拳、右半邊出右拳，手指滑到另一側閃避' },
  { id: 'taekwondo', cat: 'duel', net: 'duel', legs: 1, name: '跆拳道', tag: '踢頭得三分', how: ['抬腳就踢，踢高三分、踢中間兩分', '看對手護哪裡，就踢另一個地方', '側身閃過後馬上踢，會變成旋風踢'], vs: '互相踢擊，六十秒比分數；差二十分提前結束', touch: '點畫面上方踢頭、下方踢身體，左右滑動閃避' },
  { id: 'derby', cat: 'chal', name: '全壘打大賽', tag: '六十秒狂轟', how: ['雙手握棒，球一顆接一顆飛來', '球飛到白圈時全力揮棒', '金球算兩支，飛超過 135 公尺加時五秒'], vs: '兩邊球路一樣，比誰打出更多支', touch: '黃圈縮到白圈時，在畫面上快速滑動揮棒' },
  { id: 'baseball', cat: 'chal', name: '棒球打擊', tag: '十球打擊練習', how: ['雙手握棒，放在慣用手那側肩膀旁', '球飛到白圈時全力揮棒', '時機越準、揮得越快，飛得越遠'], vs: '兩邊球路一樣，比誰打得多又遠', touch: '黃圈縮到白圈時，在畫面上快速滑動揮棒' },
  { id: 'pitching', cat: 'chal', name: '投球九宮格', tag: '擊落九片', how: ['手套手伸向目標，抬到肩膀高度就能瞄上排', '投球手舉過肩膀，再往前甩出去', '連成一線有加分，壓線可以一球兩片'], vs: '各投各的九宮格，比總分', touch: '手指慢慢移動瞄準，再快速一滑投出去' },
  { id: 'threept', cat: 'chal', name: '三分球大賽', tag: '五車二十七球', how: ['黃圈縮到白圈時，雙手從胸口往上推', '每車最後一顆花球算兩分', '兩個超遠投點算三分'], vs: '同時開投，比總分', touch: '圈縮到最小時往上滑' },
  { id: 'keeper', cat: 'chal', name: '守門員', tag: '十二球撲救', how: ['看黃圈在哪，雙手就擋到哪', '左右跨步可以移動', '手往外伸長會飛撲出去'], vs: '兩邊射門一樣，比誰守得多', touch: '手指移到球的落點擋下來' },
  { id: 'climb', cat: 'chal', name: '攀岩', tag: '七座岩壁登頂', maps: [{ n: '岩館' }, { n: '海岸', tip: '大浪來時蹲低，才不會被沖下來', touch: '大浪來時手指移到最下面' }, { n: '峽谷', tip: '落石掉下來時，身體往箭頭那邊側', touch: '落石時手指移到箭頭那一側' }, { n: '冰壁', tip: '包著冰的岩點要敲兩下，手收回來再抓一次', touch: '包著冰的岩點要碰兩次' }, { n: '叢林', tip: '藤蔓會左右擺盪，看準時機再抓', touch: '藤蔓會左右擺盪，看準時機再抓' }, { n: '酋長岩', tip: '落石和強風都會來，身體往箭頭那邊側', touch: '落石和強風來時，手指移到箭頭那一側' }, { n: '101', tip: '強風吹來時，身體往箭頭那邊頂住', touch: '強風來時手指移到箭頭那一側' }], how: ['手伸到亮起的岩點就會抓住，看圈上寫左手還是右手', '抓住後往下拉，身體就上升，另一隻手抓下一個', '金色岩點要雙手一起往上甩，跳上去抓；有裂縫的抓太久會碎'], vs: '兩邊路線一樣，比總分，先登頂的時間加分多', touch: '手指移到亮起的岩點；金色岩點往上快速一滑跳過去' },
  { id: 'f1', cat: 'race', net: 'pack', name: 'F1 賽車', tag: '三圈大獎賽', how: ['雙手像握方向盤，轉動雙手轉彎', '進彎前雙手往下壓就煞車', '紅燈熄滅時往前一推，起跑更快'], vs: '同一條賽道一起跑，先到終點就贏', touch: '手指左右移動轉彎，移到最下面煞車' },
  { id: 'motogp', cat: 'race', net: 'pack', name: 'MotoGP', tag: '壓車過彎', how: ['雙手握把手，身體往左右傾斜過彎', '蹲低衝更快', '雙手往下壓就煞車'], vs: '同一條賽道一起跑，先到終點就贏', touch: '手指左右移動過彎，移到上方加速，移到最下面煞車' },
  { id: 'swim', cat: 'race', net: 'pack', name: '游泳', tag: '四式混合一百公尺', how: ['聽到長哨聲就揮手跳水', '照畫面提示划水：蝶、仰、蛙、自由', '節奏穩定最快，靠近牆壁時蹲下轉身'], vs: '同一個泳池比賽，先游完一百公尺', touch: '手指上下滑動划水，節奏要穩' },
  { id: 'ski', cat: 'race', name: '滑雪', tag: '障礙滑降', how: ['身體往左右傾斜來轉彎', '蹲低衝更快', '飛起來時高舉雙手做特技'], vs: '同一條賽道比快，漏一個旗門加兩秒', touch: '手指左右移動轉彎，移到畫面下方加速，騰空時移到上方做特技' },
  { id: 'bowling', cat: 'aim', name: '保齡球', tag: '五局全倒賽', how: ['左右移動選站的位置', '手垂下往後擺，再往前往上送出去', '出手時手往旁邊帶，球會轉彎'], vs: '兩個球道同時丟，五局比總分', touch: '手指左右移動選位置，再往上快速一滑' },
  { id: 'golf', cat: 'aim', name: '高爾夫', tag: '六洞近洞賽', how: ['左右傾斜調整方向，記得抵銷風', '雙手握桿舉高，再往下揮', '揮得快打得遠，照畫面上的力道揮'], vs: '同樣的洞、同樣的風，比誰離洞近', touch: '手指左右移動瞄準，再快速一滑擊球' },
  { id: 'archery', cat: 'aim', name: '射箭', tag: '九支箭', how: ['一隻手伸出去握弓瞄準', '另一隻手舉到臉旁拉弓，等圈縮小', '拉弓手往下放，箭就射出去'], vs: '同樣的風，九支箭比環數', touch: '按住拉弓並瞄準，圈縮小後放開' },
  { id: 'darts', cat: 'aim', name: '飛鏢', tag: '五輪十五鏢', how: ['一隻手伸出去瞄準', '另一隻手舉到肩膀旁，往前一送', '外圈細環兩倍，中間細環三倍'], vs: '同時各丟十五鏢，比總分', touch: '手指慢慢移動瞄準，再快速一滑射出去' },
  { id: 'shooting', cat: 'aim', name: '射擊打靶', tag: '十五個靶', how: ['慣用手伸直瞄準靶心', '另一隻手快速一揮就開槍', '靶會倒下，越快越準分數越高'], vs: '同樣的靶，比誰又快又準', touch: '手指移到靶心，放開就開槍' },
  { id: 'clay', cat: 'aim', name: '打飛靶', tag: '二十個飛盤靶', how: ['慣用手伸直，準星會跟著動', '追著飛靶走，圈滿就自動開槍', '一次飛兩個時，兩個都打中有加分'], vs: '同樣的飛靶，比誰打中多', touch: '手指按住追著飛靶移動' },
  { id: 'frisbee', cat: 'fun', name: '飛盤', tag: '穿圈給狗狗接', how: ['手收到胸前，往外一甩丟出去', '飛盤在空中時，身體左右傾斜來轉彎', '穿過圓圈，再飛到狗狗那裡'], vs: '同樣的圓圈，比誰穿得多', touch: '快速一滑丟出去，再用手指左右控制方向' },
  { id: 'fruit', cat: 'fun', name: '切水果', tag: '六十秒快刀', one: 1, how: ['你會出現在畫面裡，兩隻手都是刀', '快速揮過水果切開', '一次切三顆以上有加分，別碰炸彈'], vs: '搶同一批水果，誰先切到算誰的', touch: '按住畫面快速滑過水果' },
  { id: 'hula', cat: 'fun', name: '呼拉圈', tag: '越搖圈越多', one: 1, hips: 1, how: ['退後到看得見腰，雙手張開別擋住', '腰左右連續搖，搖越快圈越穩', '撐越久圈越多'], vs: '一起搖，比誰分數高；搖同拍兩人都加分', touch: '手指在畫面上左右來回滑' },
  { id: 'skate', cat: 'fun', name: '滑板', tag: 'U 型池飛天', how: ['下坡時蹲低，上坡時站起來，就會飛更高', '飛起來時照提示做動作：舉手、抓板、伸手、轉圈', '落地前把手收回來，才不會摔倒'], vs: '指定的招式一樣，六十秒比總分', touch: '下坡時手指移到最下面蹲低，上坡時放回中間；飛起來時移到上方或左右做招式，快速一滑就轉圈' },
  { id: 'cook', cat: 'fun', name: '煮飯', tag: '小小主廚', how: ['照點單做菜：手上下切菜、畫圓圈攪拌、抖一抖撒鹽', '炒菜時看指針，到綠色就雙手往上甩鍋', '做好後雙手舉高上菜，越快星星越多'], vs: '點單一樣，七十五秒比總分', touch: '切菜和撒鹽上下滑，攪拌畫圓圈，翻鍋往上滑，上菜時移到最上面' },
];
const ROOMY = 4;
const SIDES = ['左邊', '右邊'];
const LEVELS = ['輕鬆', '普通', '高手'];

const video = $('#video'), motion = new Motion(video), P = motion.all, stage = new Stage($('#stage')), cam = $('#cam'), cx = cam.getContext('2d');
const app = { screen: 'landing', games: [], def: null, level: store.get('level', 0), players: store.get('players', 1), mode: store.get('mode', {}), maps: store.get('maps', {}), swap: 0, wins: [0, 0], tw: [0, 0], cat: 'all', room: null, match: null, ready: new Set(), invite: cleanCode(new URLSearchParams(location.search).get('room')) };
P[0].hand = store.get('hand', 'R'); P[1].hand = store.get('hand2', 'R'); motion.sensitivity = store.get('sens', 1);
motion.bindTouch($('#stage'));

// ---------- 畫面切換 ----------
let screenAt = 0;
function show(s) {
  if (s !== 'result') sfx.hush();
  app.screen = s; screenAt = performance.now() / 1000; document.body.dataset.screen = s; hold = 0; dwell = { el: null, t: 0 };
  $$('.screen').forEach(e => { e.hidden = !e.dataset.on.split(' ').includes(s); });
  (s === 'setup' ? $('#slot') : $('#pip')).append(cam); (s === 'hub' ? $('#hub header') : document.body).append($('#room')); roomUi();
}

// ---------- 主選單 ----------
$('#wall').innerHTML = `<button class="tile wide" id="g-online" data-game="online" data-dwell>${art('online')}<span class="cap"><b>連線對戰</b><i>跟朋友邊玩邊講話</i></span></button>` + GAMES.map(g => `<button class="tile" id="g-${g.id}" data-game="${g.id}" data-dwell>${art(g.id)}<span class="cap"><b>${g.name}</b><i>${g.tag}</i></span><span class="rec"></span></button>`).join('');
for (const g of GAMES) $(`#g-${g.id}`).onclick = () => { if (app.room && !app.room.host) { note('等房主選遊戲'); return; } sfx.select(); openSetup(g); pushSetup(); };
$('#g-online').onclick = () => { sfx.select(); show('net'); };
$('#tabs').innerHTML = CATS.map(([k, t]) => `<button data-dwell data-k="${k}">${t}</button>`).join('');
function category(k) { app.cat = k; let n = 0; $$('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); for (const g of GAMES) { const on = k === 'all' || g.cat === k; $(`#g-${g.id}`).hidden = !on; n += on; } $('#g-online').hidden = k !== 'all'; const w = $('#wall'); w.dataset.n = k === 'all' ? 'all' : n; w.style.animation = 'none'; void w.offsetWidth; w.style.animation = ''; }
$$('#tabs button').forEach(b => { b.onclick = () => { sfx.tick(); category(b.dataset.k); }; }); category('all');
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
function enterHub() {
  const r = app.room; if (r && app.match && !app.match.closed) r.send(r.host ? 'hub' : 'quit', 0); else if (r?.host && ['setup', 'result'].includes(app.screen)) r.send('hub', 0);
  closeMatch(); motion.setPlayers(1); document.body.classList.remove('duo'); if (!r) app.wins = [0, 0]; app.twKey = ''; records(); show('hub'); if (app.invite && !r) { const c = app.invite; app.invite = ''; show('net'); joinRoom(c); }
}

// ---------- 準備畫面 ----------
function seg(id, items, val, fn) { const el = $(id); el.innerHTML = items.map(([v, t]) => `<button data-dwell data-v="${v}" aria-pressed="${v === val}">${t}</button>`).join(''); el.querySelectorAll('button').forEach((b, i) => { b.onclick = () => { sfx.tick(); el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fn(items[i][0]); }; }); }
// 玩法：一個人、兩個人、連線各記一種；房間人數變了，原本的選擇不適用就換成第一個
const heads = () => (app.room ? Math.max(1, app.room.members.length) : app.players), modeKey = () => (app.room ? 'net' : `p${app.players}`);
function modeNow(g = app.def) { const l = modes(g, heads(), !!app.room), m = app.mode[modeKey()]; return l.some(o => o[0] === m) ? m : l[0][0]; }
// 關卡：有好幾張地圖的遊戲各記一個；連線時跟著房主
const mapOf = g => (g?.maps?.[app.maps[g.id]] ? app.maps[g.id] : 0), setMap = (g, v) => { if (!g.maps?.[v]) return; app.maps[g.id] = v; if (!app.room) store.set('maps', app.maps); };
function pushSetup() { const r = app.room; if (r?.host && app.def) r.send('setup', { id: app.def.id, level: app.level, map: mapOf(app.def), mode: modeNow(), swap: app.swap }); }
/** 座位順序：房主永遠第一個，「換隊友」就是讓其他人輪流往前坐 */
function crew() { const r = app.room, M = app.match; if (!r) return []; if (M) return M.order.map((i, k) => ({ k, m: r.members.find(m => m.i === i) })).filter(x => x.m); const [a, ...b] = r.members, n = b.length ? app.swap % b.length : 0; return [a, ...b.slice(n), ...b.slice(0, n)].filter(Boolean).map((m, k) => ({ k, m })); }
function modeUi() {
  const g = app.def, net = app.room, n = heads(), l = modes(g, n, !!net), mode = modeNow(), two = n === 2 && !net, touch = motion.mode === 'touch';
  $('#fMode').hidden = l.length < 2 || !!net && !net.host; seg('#oMode', l, mode, v => { app.mode[modeKey()] = v; app.wins = net ? [] : [0, 0]; if (!net) store.set('mode', app.mode); modeUi(); pushSetup(); });
  const mp = g.maps?.[mapOf(g)]; $('#fMap').hidden = !g.maps || !!net && !net.host; if (g.maps) seg('#oMap', g.maps.map((m, i) => [i, m.n]), mapOf(g), v => { setMap(g, v); app.wins = net ? [] : [0, 0]; modeUi(); pushSetup(); });
  const list = [...(touch ? [g.touch] : g.how), mp?.tip && `<b>${mp.n}</b>：${touch ? mp.touch : mp.tip}`, rule(g, mode, n, !!net), ...(two && touch ? ['左半邊和右半邊各給一個人用'] : [])].filter(Boolean).map(h => `<li>${h}</li>`);
  if (net && mode === 'team') { const who = s => crew().filter(x => x.k % 2 === s).map(x => NAMES[x.k] + (mine(x.m.i) ? '（你）' : '')).join('、') + (s && n % 2 ? '、電腦' : ''); list.push(`<li class="vs"><b class="t0">紅隊</b> ${who(0)}　<b class="t1">藍隊</b> ${who(1)}</li>`); }
  $('#sHow').innerHTML = list.join(''); $('#swap').hidden = !(net?.host && mode === 'team' && n > 2); $('#fHand span').textContent = two ? '左邊的人' : '慣用手';
}
$('#swap').onclick = () => { sfx.tick(); app.swap++; modeUi(); pushSetup(); roomUi(); };
function openSetup(g) {
  closeMatch(); app.def = g; const touch = motion.mode === 'touch', net = app.room; $('#setup').dataset.game = g.id; app.ready.clear(); app.loaded = import(`./games/${g.id}.js`).catch(() => null);
  $('#sName').textContent = g.name; $('#sArt').innerHTML = touch ? art(g.id) : '';
  seg('#oLevel', LEVELS.map((t, i) => [i, t]), app.level, v => { app.level = v; store.set('level', v); pushSetup(); });
  const players = n => {
    if (n !== app.players) { app.wins = [0, 0]; app.twKey = ''; } app.players = n; motion.setPlayers(net ? 1 : n, !!g.hips); const two = n === 2 && !net; document.body.classList.toggle('duo', two); $('#countT').textContent = two ? '兩個人左右分開站好' : '站在中間，身體站直';
    $('#fHand').hidden = !!g.hips; $('#fHand2').hidden = !!g.hips || !two; modeUi();
  };
  players(app.players); seg('#oPlayers', [[1, '一個人'], [2, '兩個人']], app.players, v => { players(v); store.set('players', v); }); $('#fPlayers').hidden = !!net; $('#fLevel').hidden = !!net && !net.host;
  [['#oHand', 0, 'hand'], ['#oHand2', 1, 'hand2']].forEach(([id, i, key]) => seg(id, [['L', '左手'], ['R', '右手']], P[i].hand, v => { P[i].hand = v; store.set(key, v); }));
  seg('#oSens', [[0.75, '低'], [1, '中'], [1.35, '高']], motion.sensitivity, v => { motion.sensitivity = v; store.set('sens', v); });
  $('#fSens').hidden = touch; show('setup');
}
$('#onward').onclick = () => { setMap(app.def, mapOf(app.def) + 1); go(true); }; $('#go').onclick = () => go(true); $$('.home').forEach(b => { b.onclick = () => { sfx.select(); enterHub(); }; });

let counting = 0;
/** 開始鍵：自己玩就倒數；連線時改成「準備好了」，全員到齊由房主發令 */
function go(tap) {
  const r = app.room; if (!r) { countdown(); return; } if (!['setup', 'result'].includes(app.screen)) return; const on = !(tap && app.ready.has(r.me)); if (on === app.ready.has(r.me)) return; sfx.select();
  app.loaded.then(m => { if (!m) { note('遊戲下載失敗，請檢查網路'); return; } app.ready[on ? 'add' : 'delete'](r.me); r.send('ready', on ? 1 : 0); roomUi(); tryStart(); });
}
/** 倒數畫面上的對戰組合：名牌顏色跟比賽裡一樣 */
function card(g, mode, M) {
  const chip = (t, c) => `<span class="${c}">${t}</span>`, vs = (a, b) => `${a.join('')}<em>對</em>${b.join('')}`, k = kind(g), cpu = chip(k === 'rally' ? '電腦' : CPU, 'cpu');
  if (M) { const l = M.order.map((i, n) => chip(NAMES[n] + (mine(i) ? '（你）' : ''), `t${n}`)), side = s => l.filter((_, n) => n % 2 === s); return mode === 'coop' ? vs(l, [cpu]) : mode === 'team' ? vs(side(0), side(1)) : l.length === 2 ? vs([l[0]], [l[1]]) : l.join(''); }
  const l = SIDES.map((t, n) => chip(t, `t${n}`)); if (app.players === 2) return mode === 'coop' ? vs(l, [cpu]) : vs([l[0]], [l[1]]); return g.net === 'duel' ? vs([chip('你', 't0')], [chip('電腦', 'cpu')]) : '';
}
async function countdown(net) {
  if (!net && app.screen !== 'setup' && app.screen !== 'result') return;
  const id = ++counting, g = app.def; show('count'); const el = $('#num');
  lock(); if (!net) app.kind = modeNow(g); const mode = net ? net.mode : app.kind;
  $('#count').dataset.game = g.id; $('#cName').textContent = g.name; $('#cMeta').textContent = `${g.maps ? g.maps[mapOf(g)].n : g.tag}　${LEVELS[net ? net.level : app.level]}`; $('#cTeams').innerHTML = card(g, mode, net);
  const loading = import(`./games/${g.id}.js`);
  const step = async (t, ms) => { el.textContent = t; const d = $('#dial'); d.className = ''; void d.offsetWidth; d.className = t > 0 ? 'run' : 'go'; await new Promise(r => setTimeout(r, ms)); return id === counting && app.screen === 'count'; };
  for (const n of [3, 2, 1]) if (!await step(n, 1000)) return;
  let mod; try { mod = await loading; } catch (e) { console.error(e); note('遊戲下載失敗，請檢查網路'); enterHub(); return; }
  if (id !== counting) return;
  // 倒數不出聲，正式的發令在比賽裡；競速類進場後還有自己的發令，這裡只請選手就位
  if (!await step(kind(g) === 'pack' ? '就位' : '開始', 650)) return;
  motion.calibrate(); if (net) startOnline(mod, g, net); else startGame(mod, g);
}

// ---------- 遊戲 ----------
class Hud {
  constructor(el) { this.el = el; el.innerHTML = '<i class="flash"></i><div class="who"></div><div class="score"></div><div class="prog" hidden><i></i></div><div class="toast" hidden></div><div class="hint" hidden></div><div class="away" hidden>請站回鏡頭前</div>'; this.q = k => el.querySelector(`.${k}`); }
  clear() { this.hint(''); this.q('toast').hidden = this.q('prog').hidden = this.q('away').hidden = true; this.q('score').innerHTML = ''; }
  away(on) { this.q('away').hidden = !on; }
  lead(on) { this.q('who').classList.toggle('lead', on); }
  score(a) { this.q('score').innerHTML = a.map(x => `<div><span>${x.k}</span><b>${x.v}${x.s ? `<small>${x.s}</small>` : ''}</b>${x.bar !== undefined ? `<u><i style="width:${Math.max(0, x.bar) * 100}%"></i></u>` : ''}${x.bar2 !== undefined ? `<u class="b2"><i style="width:${Math.max(0, x.bar2) * 100}%"></i></u>` : ''}</div>`).join(''); }
  toast(t, s = '', tone = '') { const e = this.q('toast'); e.innerHTML = `<b>${esc(t)}</b>${s ? `<span>${esc(s)}</span>` : ''}`; e.className = `toast ${tone}`; e.hidden = false; e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; clearTimeout(this.tt); this.tt = setTimeout(() => { e.hidden = true; }, 1500); }
  hint(t) { const e = this.q('hint'); e.textContent = t; e.hidden = !t; }
  progress(p) { this.q('prog').hidden = false; this.q('prog').firstChild.style.width = `${p * 100}%`; }
  flash() { const f = this.q('flash'); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
}
const huds = $$('.hud').map(e => new Hud(e)); SIDES.forEach((t, i) => { huds[i].q('who').textContent = t; });

/** 同一台裝置的玩法：one = 兩人同畫面；Versus = 同一場比賽兩個視角；其餘 = 左右各跑一份、題目相同。
 *  組隊打電腦：隔網球類坐同一邊；一對一的遊戲各打一位電腦；競速多派電腦選手；比分數的由電腦隊同步得分 */
function startGame(mod, g) {
  endGame(); huds.forEach(h => h.clear()); P.forEach(p => { p.events.length = 0; }); const n = app.players, split = n === 2 && !g.one, level = app.level, Game = mod.default, mode = app.kind, coop = mode === 'coop', k = kind(g);
  stage.reset(split ? 2 : 1); document.body.dataset.game = g.id; document.body.classList.toggle('split', split); show('play');
  const seed = Math.random() * 1e9 | 0, base = i => ({ stage: stage.views[i], motion: P[i], motions: motion.p, hud: huds[i], sfx, level, map: mapOf(g), players: n, i, rng: seeded(seed) }), done = r => { if (app.over) return; app.over = true; setTimeout(() => finish(r, g, level), 60); };
  app.over = false; app.split = split; app.out = []; app.bots = coop && k === 'score' ? new Bots(g.id, n, level, seeded(seed ^ 77), g.id === 'fruit' ? 0.7 : 1) : null;
  if (k === 'rally' && (split || mode === 'dbl')) { const s = lineup(mode, n), at = a => s.map(h => (h < 0 ? null : a[h])); app.games = [new mod.Versus({ stages: at(stage.views), motions: at(P), huds: at(huds), sfx, level, rng: seeded(seed), finish: done })]; }
  else if (split && mod.Versus && !(coop && k === 'fight')) app.games = [new mod.Versus({ stages: stage.views, motions: P, huds, sfx, level, rng: seeded(seed), finish: done, ...(coop ? { bots: spare(mode, n), colors: paints(mode, n) } : {}) })];
  else if (split) {
    app.games = []; for (const i of [0, 1]) app.games.push(new Game({ ...base(i), rival: () => app.games[1 - i], finish: r => { if (app.out[i]) return; app.out[i] = { ...r, pair: app.games[i].pair }; if (app.out[1 - i]) done(versus(app.out)); else { huds[i].hint(coop ? '完成了，等隊友' : '完成了，等對手'); sfx.gate(); } } }));
  } else app.games = [new Game({ ...base(0), finish: done })];
  if (coop && k === 'pack') huds.forEach(h => h.toast('組隊出發', '白色的是電腦隊', 'good'));
}
// 競速時的顏色：組隊打電腦時電腦一律白色；分兩隊時同一隊同色系
const paints = (mode, n) => (mode === 'coop' ? [...[0xe8431f, 0x1c6fe0, 0x1f9a55, 0x9b3fd4].slice(0, n), ...Array(n).fill(0xf2f4fa)] : [0xe8431f, 0x1c6fe0, 0xff9a3c, 0x20b8e8]);
const versus = o => { const [a, b] = o.map(r => r.rank ?? r.score); return { duo: o, win: a === b ? -1 : a > b ? 0 : 1 }; };
function closeMatch() { endGame(); app.match = null; if (app.room) app.room.busy = false; roomUi(); }
function endGame() { app.out = []; const had = app.games.length; app.games.forEach(g => g.dispose?.()); app.games = []; app.bots = null; $('#team').hidden = true; if (had) stage.reset(); delete document.body.dataset.game; document.body.classList.remove('split'); }
const stats = l => l.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('');
function finish(r, g, level) {
  if (app.screen !== 'play') return; const mode = app.kind; if (mode === 'dbl') { r = r.solo; g = { ...g, id: g.id, name: `${g.name}雙打`, key: `${g.id}-dbl` }; }
  if (mode === 'coop') {
    const k = kind(g), G = app.games[0], T = k === 'pack' ? G.times() : [], out = r.duo.map((x, i) => (k === 'pack' ? { ...x, rank: -T[i] } : k === 'rally' ? r.duo[i * 2] : x));
    teamResult(tally({ g, mode, men: SIDES.map((name, i) => ({ name, out: out[i] })), bots: app.bots, times: T.slice(2), score: r.pts }), g, 0); return;
  }
  const duo = !!r.duo; $('#rDuo').style.setProperty('--n', 2);
  $('#rOne').hidden = duo; $('#rDuo').hidden = !duo; $('#result').dataset.game = g.id;
  if (duo) {
    if (r.win >= 0) app.wins[r.win]++; $('#rTitle').textContent = r.win < 0 ? '平手' : `${SIDES[r.win]}獲勝`;
    $('#rDuo').innerHTML = r.duo.slice(0, 2).map((x, i) => `<article class="p${i}${r.win === i ? ' won' : ''}"><h3>${SIDES[i]}</h3><p>${x.show ?? x.score}</p><dl>${stats(x.stats.slice(0, 4))}</dl></article>`).join(''); $('#rBest').textContent = `累計戰績 ${app.wins[0]}:${app.wins[1]}`;
  } else {
    const all = store.get('best', {}), mp = mapOf(g), key = `${g.key || g.id}.${mp ? `m${mp}.` : ''}${level}`, best = r.score > (all[key] || 0) && r.score > 0; if (best) { all[key] = r.score; store.set('best', all); }
    $('#rTitle').textContent = r.title; $('#rScore').textContent = r.score; $('#rBest').textContent = best ? `${g.name}新紀錄` : `${g.name}最高 ${all[key] || 0}`; $('#rStats').innerHTML = stats(r.stats);
  }
  $('#onward').hidden = !(g.maps?.[mapOf(g) + 1] && (duo || r.win)); $('#rHint').hidden = motion.mode === 'touch'; huds.forEach(h => h.hint('')); app.games.forEach(x => x.dispose?.()); show('result'); applaud(duo ? (r.win < 0 ? 0 : 1) : r.win ? 1 : -1); unlockWake();
}
/** 兩隊的結果；us = 自己在哪一隊 */
function teamResult(T, g, us) {
  const key = app.match ? `${app.match.mode}${app.match.order}` : app.kind; if (key !== app.twKey) { app.twKey = key; app.tw = [0, 0]; } if (T.win >= 0) app.tw[T.win]++; const [a, b] = T.sides, won = T.win === us; $('#onward').hidden = !(!app.room && won && g.maps?.[mapOf(g) + 1]); $('#rOne').hidden = true; $('#rDuo').hidden = false; $('#rDuo').style.setProperty('--n', 2); $('#result').dataset.game = g.id;
  $('#rTitle').textContent = T.win < 0 ? '平手' : won ? '你們贏了' : `${T.sides[T.win].name}獲勝`;
  $('#rDuo').innerHTML = T.sides.map((s, i) => `<article class="team ${b.name === CPU && i ? 'cpu' : `t${i}`}${T.win === i ? ' won' : ''}"><h3>${s.name}</h3><p>${esc(s.show)}</p><dl>${stats(s.rows)}</dl></article>`).join('');
  $('#rBest').textContent = `${T.note}　累計 ${a.name} ${app.tw[0]} 勝、${b.name} ${app.tw[1]} 勝`; $('#rHint').hidden = motion.mode === 'touch' && !app.room; $('#team').hidden = true; huds.forEach(h => h.hint('')); app.games.forEach(x => x.dispose?.()); show('result'); applaud(won ? 1 : T.win < 0 ? 0 : -1); unlockWake();
}
/** 比賽中的兩隊比分。隔網球類的比分本來就在上面，不用再顯示 */
let teamAt = 0;
function teamHud(t) {
  if (t < teamAt) return; teamAt = t + 0.25; const M = app.match, g = app.def, mode = M ? M.mode : app.kind, k = kind(g), G = app.games[0], el = $('#team'); if (!sided(mode) || k === 'rally' || !G) { el.hidden = true; return; }
  const v = [0, 0], put = (s, x) => { v[s] += x; }, n = M ? M.order.length : 2, cpu = (M ? M.cpu : app.bots); let unit = '';
  if (k === 'pack') placing(G.all.map(p => p.time || 1e5 - (p.s ?? p.d))).forEach((p, i) => put(i < n ? sideOf(mode, i) : 1, p));
  else if (k === 'fight') { if (!M) app.games.forEach(q => { const p = q.pair; put(0, p[0]); put(1, p[1]); }); else M.order.forEach((_, i) => { const two = mode === 'team' && i ^ 1; if (mode === 'team' && i % 2) return; const p = i === M.me ? G.pair : two === M.me ? [...G.pair].reverse() : M.pts[i] || (M.pts[two] && [...M.pts[two]].reverse()) || (g.id === 'boxing' ? [100, 100] : [0, 0]); put(sideOf(mode, i), p[0]); put(1 - sideOf(mode, i), p[1]); }); }
  else {
    const c = [0, 0], one = (s, x) => { put(s, x); c[s]++; }; if (M) M.order.forEach((_, i) => one(sideOf(mode, i), i !== M.me ? M.pts[i] || 0 : g.id === 'ski' ? G.points : M.out[i]?.score ?? G.points)); else if (g.one) G.pl.forEach(p => one(0, p.score ?? p.pts)); else app.games.forEach(q => one(0, q.points)); cpu?.now(G).forEach(x => one(1, x));
    if (g.id === 'ski') { v[0] /= c[0] || 1; v[1] /= c[1] || 1; unit = '<small>公尺</small>'; }
  }
  const [a, b] = v.map(x => Math.max(0, Math.round(x))), nm = mode === 'coop' ? ['你們', CPU] : ['紅隊', '藍隊'], h = `<span>${nm[0]}</span><b class="${a > b ? 'up' : ''}">${a}${unit}</b><i>比</i><b class="${b > a ? 'up' : ''}">${b}${unit}</b><span>${nm[1]}</span>`; if (el.innerHTML !== h) el.innerHTML = h; el.className = mode; el.hidden = false;
}
/** 比賽結果的聲音：1 贏了，號角、全場歡呼和彩帶；0 平手，小聲一點；-1 輸了，只吹哨 */
function applaud(r) { if (r < 0) { sfx.whistle(); return; } sfx.fanfare(); sfx.cheer(r ? 1 : 0.4); if (r) confetti(); }
// 勝利彩帶
function confetti() { const c = $('#confetti'), col = ['#ffd21f', '#ff5a36', '#3dff7c', '#19c8ff', '#ff6fa8', '#fff']; c.innerHTML = Array.from({ length: 70 }, (_, i) => `<i style="left:${Math.random() * 100}%;background:${col[i % 6]};animation-delay:${Math.random() * 1.2}s;animation-duration:${2.4 + Math.random() * 2}s;--x:${(Math.random() - 0.5) * 30}vw;--r:${Math.random() * 1400 - 700}deg"></i>`).join(''); }
$('#again').onclick = () => { if (app.room) go(true); else { sfx.select(); countdown(); } };
$('#opts').onclick = () => { sfx.select(); openSetup(app.def); pushSetup(); };
const pause = () => { if (app.screen === 'play') { if (!app.match) app.games.forEach(g => g.pause?.()); show('pause'); } };
$('#pauseB').onclick = pause; $('#resume').onclick = () => { sfx.select(); lastFrame = 0; show('play'); }; $('#restart').onclick = () => { app.screen = 'setup'; countdown(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (!app.match) pause(); } else { unlock(); if (motion.mode === 'camera') video.play().catch(() => {}); } });
addEventListener('pointerdown', () => { unlock(); touchAt = performance.now() / 1000; }, true);
const mb = $('#mute'), mt = () => { mb.textContent = audio.muted ? '開啟聲音' : '關閉聲音'; }; mt(); mb.onclick = () => { setMute(!audio.muted); mt(); };
let wake; async function lock() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} } function unlockWake() { wake?.release().catch(() => {}); wake = null; }

// ---------- 連線對戰 ----------
const mine = i => app.room && i === app.room.me;
let noteT; function note(t) { const e = $('#note'); e.textContent = t; e.hidden = false; clearTimeout(noteT); noteT = setTimeout(() => { e.hidden = true; }, 3200); }
const MIC = on => `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3${on ? '' : 'M4 4l16 16'}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;
function roomUi() {
  const r = app.room, M = app.match, s = app.screen; $('#room').hidden = !r || s === 'net' || s === 'landing' || s === 'count'; $('#nOut').hidden = !!r; $('#nIn').hidden = !r; document.body.classList.toggle('online', !!r); document.body.classList.toggle('guest', !!r && !r.host); if (!r) { $('#go').textContent = '開始'; $('#again').textContent = '再玩一次'; $('#sHint').textContent = motion.mode === 'touch' ? '準備好就按開始' : '高舉雙手，或按開始'; $('#rHint').textContent = '高舉雙手再玩一次'; $('.air').textContent = '舉起一隻手，停在遊戲上就能選'; $('#restart').hidden = false; return; }
  const wait = ['setup', 'result'].includes(s), list = crew(), team = (M ? M.mode : app.def && s !== 'hub' ? modeNow() : '') === 'team', chip = ({ m, k }) => { const pt = M && !M.g.net && M.pts[k] !== undefined ? ` ${M.pts[k]}` : ''; return `<span class="t${k}${wait && app.ready.has(m.i) ? ' rdy' : ''}">${NAMES[k]}${mine(m.i) ? '（你）' : ''}${pt}${m.mic ? MIC(true) : ''}</span>`; };
  $('#mates').innerHTML = team ? [0, 1].map(q => list.filter(x => x.k % 2 === q).map(chip).join('')).join('<em>對</em>') : list.map(chip).join(''); $$('.mic').forEach(b => { b.innerHTML = `${MIC(r.micOn)}<span>${r.micOn ? '麥克風開著' : '開麥克風'}</span>`; b.setAttribute('aria-pressed', r.micOn); });
  $('#nCode').textContent = r.code; $('#nList').innerHTML = Array.from({ length: ROOMY }, (_, k) => { const m = list.find(x => x.k === k)?.m; return m ? `<li class="t${k}"><b>${NAMES[k]}</b><span>${mine(m.i) ? '你' : m.i === 0 ? '房主' : '朋友'}</span>${MIC(m.mic)}</li>` : '<li class="none"><b>空位</b></li>'; }).join('');
  $('#nGo').textContent = r.host ? '去選遊戲' : '回選單等房主選遊戲'; $('.air').textContent = r.host ? '選一個遊戲，大家會一起進去' : '等房主選遊戲'; $('#restart').hidden = true;
  const me = app.ready.has(r.me), left = r.members.filter(m => !app.ready.has(m.i)).length, alone = r.members.length < 2, tx = alone ? '還沒有人加入，先等朋友進來' : me ? `等 ${left} 位玩家準備好` : '準備好就高舉雙手，或按下面的按鈕'; $('#go').textContent = $('#again').textContent = me ? '取消準備' : s === 'result' ? '再玩一次' : '準備好了'; $('#sHint').textContent = $('#rHint').textContent = tx;
}
function hook(r) {
  r.onchange = () => { for (const i of app.ready) if (!r.members.some(m => m.i === i)) app.ready.delete(i); const M = app.match; if (M) M.order.forEach((i, k) => { if (!r.members.some(m => m.i === i)) gone(k); }); if (app.screen === 'setup' && !M) { modeUi(); pushSetup(); } roomUi(); tryStart(); };
  r.onclose = why => { app.room = null; note(WHY[why] || '連線中斷了'); app.ready.clear(); if (['setup', 'count', 'play', 'pause', 'result', 'hub'].includes(app.screen)) enterHub(); else roomUi(); };
  const seat = f => (app.match ? app.match.order.indexOf(f) : -1), host = fn => (d, f) => { if (f === 0 && !r.host) fn(d); };
  r.on.setup = host(d => { const g = GAMES.find(x => x.id === d?.id); if (!g) return; app.level = [0, 1, 2].includes(d.level) ? d.level : 0; setMap(g, d.map | 0); app.mode.net = String(d.mode); app.swap = d.swap | 0; if (app.match) return; if (app.screen === 'setup' && app.def === g) { modeUi(); roomUi(); return; } openSetup(g); sfx.select(); });
  r.on.ready = (d, f) => { app.ready[d ? 'add' : 'delete'](f); roomUi(); tryStart(); }; r.on.start = host(d => begin(d));
  r.on.hub = host(() => { if (app.screen === 'net' || app.screen === 'hub') return; if (app.match) note('房主回到選單了'); closeMatch(); app.ready.clear(); records(); show('hub'); });
  r.on.bd = (d, f) => { app.match?.remote[seat(f)]?.set(d); }; r.on.pt = (d, f) => { const k = seat(f); if (k < 0) return; if (Number.isFinite(d)) { app.match.pts[k] = Math.round(d); roomUi(); } else if (Array.isArray(d) && d.length === 2 && d.every(Number.isFinite)) app.match.pts[k] = d; };
  r.on.bots = host(d => { const M = app.match; if (M && d?.n === M.n && Array.isArray(d.t) && d.t.every(Number.isFinite)) { M.times = d.t; settle(); } });
  r.on.quit = (d, f) => { const k = seat(f); if (k >= 0) gone(k); }; r.on.done = (d, f) => { const k = seat(f); if (k >= 0 && d?.n === app.match.n) { app.match.out[k] = d; settle(); } };
}
async function openRoom(fn) {
  const b = $$('#nOut button'); b.forEach(x => { x.disabled = true; }); $('#nErr').textContent = ''; $('#nWait').hidden = false; const r = new Room();
  try { await fn(r); if (app.screen === 'landing') { r.leave(); } else { app.room = r; app.wins = []; hook(r); sfx.gate(); r.onchange(); } } catch (e) { console.warn(e); r.leave(); $('#nErr').textContent = WHY[e.message] || WHY.network; }
  b.forEach(x => { x.disabled = false; }); $('#nWait').hidden = true; roomUi();
}
const joinRoom = c => { $('#nIn6').value = c; if (c.length !== 6) { $('#nErr').textContent = '代碼是六個英文字母或數字'; return; } openRoom(r => r.join(c)); };
$('#nMake').onclick = () => { sfx.select(); openRoom(r => r.create()); }; $('#nJoin').onclick = () => { sfx.select(); joinRoom(cleanCode($('#nIn6').value)); };
$('#nIn6').oninput = e => { e.target.value = cleanCode(e.target.value); }; $('#nIn6').onkeydown = e => { if (e.key === 'Enter') $('#nJoin').click(); };
$('#nGo').onclick = $('#nBack').onclick = () => { sfx.select(); show('hub'); }; $('#nLeave').onclick = () => { app.room?.leave(); app.room = null; app.ready.clear(); app.wins = [0, 0]; sfx.select(); roomUi(); };
$('#nShare').onclick = async () => { const url = `${location.origin}${location.pathname}?room=${app.room.code}`, text = `一起玩動動運動會，房間代碼 ${app.room.code}`; try { if (navigator.share) await navigator.share({ title: '動動運動會', text, url }); else { await navigator.clipboard.writeText(url); note('已複製邀請連結'); } } catch (e) { if (e.name !== 'AbortError') note(`邀請代碼 ${app.room.code}`); } };
$('#mates').onclick = () => { if (['hub', 'setup', 'result'].includes(app.screen)) { if (app.room.host || app.screen === 'hub') { if (app.screen !== 'hub') enterHub(); show('net'); } else show('net'); } };
$$('.mic').forEach(b => { b.onclick = async () => { const r = app.room; if (!r) return; try { await r.mic(!r.micOn); } catch (e) { console.warn(e); note(e.name === 'NotAllowedError' ? '沒有麥克風權限，請到瀏覽器設定開啟' : '這台裝置打不開麥克風'); } roomUi(); }; });

/** 房主：所有人都準備好就發令 */
function tryStart() {
  const r = app.room, g = app.def; if (!r?.host || app.match || !['setup', 'result', 'net'].includes(app.screen) || r.members.length < 2 || !r.members.every(m => app.ready.has(m.i))) return;
  const d = { id: g.id, level: app.level, map: mapOf(g), seed: Math.random() * 1e9 | 0, n: Math.random() * 1e9 | 0, mode: modeNow(g), who: crew().map(x => x.m.i) }; r.send('start', d); setTimeout(() => begin(d), Math.min(200, r.rtt(1) * 500));
}
function begin(d) {
  const g = GAMES.find(x => x.id === d?.id), r = app.room; if (!g || !r || !Array.isArray(d.who) || !d.who.includes(r.me)) return; endGame(); app.def = g; setMap(g, d.map | 0); app.ready.clear(); r.busy = true;
  const l = modes(g, d.who.length, true), mode = l.some(o => o[0] === d.mode) ? d.mode : l[0][0];
  app.match = { n: d.n, g, mode, order: d.who.slice(0, ROOMY), me: d.who.indexOf(r.me), seed: d.seed | 0, level: [0, 1, 2].includes(d.level) ? d.level : 0, out: [], pts: [], gone: new Set(), remote: [], tb: 0, tp: 0 }; countdown(app.match);
}
const quiet = new Proxy({}, { get: () => () => {} });
function startOnline(mod, g, M) {
  if (app.match !== M || !app.room) return; endGame(); huds.forEach(h => h.clear()); P.forEach(p => { p.events.length = 0; }); motion.setPlayers(1, !!g.hips); stage.reset(1); document.body.dataset.game = g.id; app.over = false; app.split = false; const r = app.room, v = stage.views[0], me = M.me; M.live = true;
  // 遊戲用座位編號通訊；帶場次編號，上一場遲到的訊息就不會混進來
  const online = { me, send: (t, d) => r.send(`${M.n}:${t}`, d), on: (t, fn) => { r.on[`${M.n}:${t}`] = (d, f) => { const k = M.order.indexOf(f); if (k >= 0 && k !== me && app.match === M) fn(d, k); }; }, rtt: k => r.rtt(M.order[k ?? (me ? 0 : 1)]) }; M.online = online;
  const c = { sfx, level: M.level, map: mapOf(g), rng: seeded(M.seed), finish: x => doneOnline(M, x) }, n = M.order.length, K = kind(g), { mode } = M;
  const far = () => ({ scene: v.scene, camera: new PerspectiveCamera(50, 1.4, 0.05, 700), shake: 0, n: 1, setFov() {}, sky: (...a) => v.sky(...a), light: (...a) => v.light(...a), env: (...a) => v.env(...a) }), other = k => M.remote[k] ||= new RemotePerson();
  // 一張表排好座位：h = 坐在這裡的玩家，-1 是電腦（由房主那台計算）
  const table = (seat, more) => new mod.Versus({ ...c, online, stages: seat.map(h => (h < 0 ? null : h === me ? v : far())), motions: seat.map(h => (h < 0 ? null : h === me ? P[0] : other(h))), huds: seat.map(h => (h < 0 ? null : h === me ? huds[0] : quiet)), ...more });
  const foe = mode === 'coop' ? -1 : me ^ 1; M.foe = K === 'fight' && foe >= 0 && foe < n ? foe : -1; M.bots = K === 'pack' ? spare(mode, n) : 0; if (K === 'score' && sided(mode)) M.cpu = new Bots(g.id, spare(mode, n), M.level, seeded(M.seed ^ 77));
  if (K === 'rally') { const seat = lineup(mode, n); M.seat = seat.indexOf(me); app.games = [table(seat, { owners: seat })]; }
  else if (K === 'pack') { M.seat = me; app.games = [table(M.order.map((_, k) => k), sided(mode) ? { bots: M.bots, colors: paints(mode, n) } : {})]; if (mode === 'coop') huds[0].toast('組隊出發', '白色的是電腦隊', 'good'); }
  else if (M.foe >= 0) { const a = me & ~1, tag = t => `${a}-${t}`; M.seat = me & 1; app.games = [table([a, a + 1], { online: { me: me & 1, send: (t, d) => online.send(tag(t), d), on: (t, fn) => online.on(tag(t), (d, k) => { if (k === foe) fn(d, k & 1); }), rtt: () => online.rtt(foe) } })]; }
  else {
    let rival; if (g.id === 'ski' && n === 2) { const q = other(1 - me), o = { p: new Vector3(0, 0, 0), body: { rotation: new Euler() }, me: { g: { rotation: new Euler(0, 0, 0, 'YXZ') } }, c: { motion: q } }; rival = () => o; online.on('at', d => { if (Array.isArray(d) && d.length === 7 && d.every(Number.isFinite)) { o.p.set(d[0], d[1], d[2]); o.body.rotation.x = d[3]; o.me.g.rotation.set(d[4], d[5], d[6], 'YXZ'); } }); }
    app.games = [new mod.default({ ...c, stage: v, motion: P[0], motions: motion.p, hud: huds[0], players: 1, i: me, rival })];
  }
  show('play'); for (const k of M.gone) { if (K === 'rally') app.games[0].drop(k); else if (k === M.foe) doneOnline(M, { score: app.games[0].pair[0], stats: [] }); }
}
// 每秒送幾次自己的動作與分數
function talk(t) {
  const M = app.match, r = app.room, g = app.games[0]; if (!M?.live || !g) return; if (M.remote.length && t > M.tb) { M.tb = t + 0.066; r.send('bd', packBody(P[0])); if (M.g.id === 'ski' && g.p) { const q = g.me.g.rotation; M.online.send('at', [g.p.x, g.p.y, g.p.z, g.body.rotation.x, q.x, q.y, q.z].map(v => Math.round(v * 1000) / 1000)); } }
  const K = kind(M.g); if ((K === 'score' || K === 'fight' && sided(M.mode)) && t > M.tp) { M.tp = t + 0.5; const v = K === 'fight' ? g.pair : Math.round(g.points ?? 0); if (`${v}` !== `${M.pts[M.me]}`) { M.pts[M.me] = v; r.send('pt', v); if (K === 'score') roomUi(); } }
}
function doneOnline(M, x) {
  if (app.match !== M || M.out[M.me]) return; const q = x.duo ? { ...x.duo[M.seat], win: x.win, pts: x.pts } : { score: x.score, rank: x.rank, show: x.show, stats: x.stats.slice(0, 4) }; if (kind(M.g) === 'fight') q.pair = app.games[0].pair; app.out[0] = q; M.out[M.me] = q; app.room.send('done', { ...q, n: M.n }); setTimeout(() => { if (app.match === M && app.screen !== 'result') huds[0].hint('完成了，等其他人'); settle(); }, 60);
}
function gone(k) {
  const M = app.match; if (!M || k === M.me || M.gone.has(k) || M.closed) return; M.gone.add(k); if (app.screen === 'result') return; const K = kind(M.g), who = `${NAMES[k]}離開了`;
  if (M.g.net === 'duel' && M.mode === 'vs' && !M.out[M.me]) { note(who); closeMatch(); app.ready.clear(); show('hub'); return; }
  if (K === 'rally' && M.mode !== 'vs') { note(`${who}，由電腦接手`); if (M.live) app.games[0]?.drop(k); }
  else { note(who); if (k === M.foe && M.live && !M.out[M.me]) { const g = app.games[0]; doneOnline(M, { score: g.pair[0], stats: [] }); } }
  if (M.live) settle();
}
/** 全員完成就公布名次。同場對打以房主的判定為準，避免兩邊結果不同 */
function settle() {
  const M = app.match; if (!M || M.closed || !M.order.every((_, k) => M.out[k] || M.gone.has(k))) return; if (M.bots && !M.times) { if (M.me) return; M.times = app.games[0].times().slice(M.order.length); app.room.send('bots', { n: M.n, t: M.times }); }
  M.closed = true; if (sided(M.mode)) {
    const men = M.order.map((_, k) => ({ name: NAMES[k] + (k === M.me ? '（你）' : ''), out: M.out[k], gone: M.gone.has(k), pts: Array.isArray(M.pts[k]) ? 0 : M.pts[k], pair: Array.isArray(M.pts[k]) ? M.pts[k] : null })), T = tally({ g: M.g, mode: M.mode, men, bots: M.cpu, times: M.times, score: (M.out[0] || M.out[M.me]).pts });
    app.ready.clear(); app.room.busy = false; teamResult(T, M.g, sideOf(M.mode, M.me)); app.match = null; roomUi(); return;
  }
  const g = M.g, seats = M.order.map((_, k) => k).filter(k => M.out[k]), val = k => { const o = M.out[k]; return +(o.rank ?? o.score) || 0; }; let win = -1, list = seats;
  if (g.net === 'duel') win = [0, 1].includes(M.out[0]?.win) ? M.out[0].win : -1; else { list = [...seats].sort((a, b) => val(b) - val(a)); if (list.length < 2 || val(list[0]) !== val(list[1])) win = list[0]; }
  if (win >= 0) app.wins[M.order[win]] = (app.wins[M.order[win]] || 0) + 1; $('#rOne').hidden = true; $('#rDuo').hidden = false; $('#rDuo').style.setProperty('--n', list.length); $('#result').dataset.game = g.id; $('#rTitle').textContent = win < 0 ? '平手' : win === M.me ? '你贏了' : `${NAMES[win]}獲勝`;
  $('#rDuo').innerHTML = list.map((k, n) => { const o = M.out[k]; return `<article class="t${k}${win === k ? ' won' : ''}"><h3>${g.net === 'duel' ? '' : `第 ${n + 1} 名 `}${NAMES[k]}${k === M.me ? '（你）' : ''}</h3><p>${esc(o.show ?? o.score)}</p><dl>${stats((Array.isArray(o.stats) ? o.stats : []).filter(Array.isArray).slice(0, 4))}</dl></article>`; }).join('');
  $('#rBest').textContent = `累計 ${M.order.map((i, k) => `${NAMES[k]} ${app.wins[i] || 0} 勝`).join('、')}`; app.games.forEach(x => x.dispose?.()); huds.forEach(h => h.hint('')); app.ready.clear(); app.room.busy = false; const won = win === M.me; app.match = null; show('result'); applaud(won ? 1 : win < 0 ? 0 : -1); unlockWake();
}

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
  const on = motion.mode === 'camera' && who.some(p => p.tracked) && ['hub', 'net', 'setup', 'result', 'pause'].includes(app.screen) && now - touchAt > 2 && now - screenAt > 1;
  // 雙手舉高 → 開始
  const up = on && who.some(p => p.tracked && p.armsUp) && (app.screen === 'setup' || app.screen === 'result'); hold = up ? hold + dt : 0; $$('.armbar i').forEach(e => { e.style.width = `${Math.min(1, hold / 0.9) * 100}%`; });
  if (hold > 0.9) { hold = 0; go(); return; }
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
  const M = app.match; if (M && app.games.length && (app.screen === 'play' || app.screen === 'pause')) {
    // 連線時大家的時間要一起走：不能暫停，掉幀也要補回來
    const t = performance.now() / 1000, away = motion.mode === 'camera' && !P[0].tracked; P[0].events.forEach(e => { e.age = t - e.t; }); huds[0].away(away && !app.out[0]); M.remote.forEach(q => q?.update(Math.min(raw, 0.1)));
    const busy = () => !app.out[0] || M.bots && !M.me && !M.closed; // 房主先到終點也要繼續算電腦選手
    if (busy() && !(away && !M.g.net)) for (let left = Math.min(raw, 0.5); left > 1e-4 && app.games.length && busy(); left -= 0.05) { app.games[0].update(Math.min(left, 0.05), P[0].events); P[0].events.length = 0; }
    if (app.match) { talk(t); if (app.games.length) teamHud(t); } if (app.match && app.screen !== 'result' && app.games.length) stage.render(raw);
  } else if (app.screen === 'play' && app.games.length) {
    const cam = motion.mode === 'camera', lost = motion.p.map(p => cam && !p.tracked), any = lost.some(Boolean), t = performance.now() / 1000, solo = app.games.length === 1;
    P.forEach(p => p.events.forEach(e => { e.age = t - e.t; })); huds.forEach((h, i) => h.away(!!lost[i] && !app.out[i]));
    app.games.forEach((g, i) => { if (!app.out[i] && !(app.def.hips ? false : solo ? any : lost[i])) g.update(dt, P[i].events); });
    if (app.split && !solo && app.kind === 'coop') huds.forEach(h => h.lead(false)); else if (app.split && !solo) { const [a, b] = app.games.map(g => g.points ?? 0); huds[0].lead(a > b); huds[1].lead(b > a); } else if (!app.split) huds.forEach(h => h.lead(false));
    teamHud(t); if (app.screen === 'play') stage.render(raw);
  }
  P.forEach(p => { p.events.length = 0; });
}
function check() {
  const legs = app.def.legs, ps = motion.p, seen = ps.filter(p => p.tracked && p.raw), hips = motion.hips, need = hips ? p => p.hipsSeen : p => p.handsSeen && (!legs || p.legsSeen), ok = seen.length === ps.length && seen.every(need);
  $('#check').textContent = !seen.length ? '看不到你，請站到鏡頭前' : seen.length < ps.length ? '只看到一個人，請再站開一點' : !ok ? (hips ? '退後一點，讓腰部入鏡' : legs && seen.every(p => p.handsSeen) ? '退後一點，讓膝蓋入鏡才能踢腿' : '退後一點，讓兩隻手都入鏡') : ps.length === 2 ? '兩個人都看到了' : hips || ps[0].hipsSeen ? '位置很好' : '可以玩，再退後一步會更準';
  $('#check').className = ok ? 'ok' : '';
}
requestAnimationFrame(frame); show('landing');
document.fonts?.load('900 40px "Chiron GoRound TC"', '九宮格').catch(() => {});
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (app.invite) { $('#invite').hidden = false; $('#invite').textContent = `朋友邀請你加入房間 ${app.invite}`; }
window.__app = { app, motion, stage, GAMES, P };
