// 產生 assets/art/*.webp：先在專案根目錄開 python3 -m http.server 8123，再執行 node tools/art.cjs [id,id]
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('錯誤', e.message, e.stack.split('\n')[1])); p.on('console', m => { if (m.type() === 'error') console.log(m.text()); });
  await p.goto('http://localhost:8123/tools/art.html'); await p.waitForFunction(() => window.shot); const dir = path.join(__dirname, '../assets/art'); fs.mkdirSync(dir, { recursive: true });
  for (const id of process.argv[2] ? process.argv[2].split(',') : await p.evaluate(() => IDS)) { const [w, h] = id === 'hero' ? [1280, 1080] : id === 'online' ? [800, 420] : [600, 480]; try { const d = await p.evaluate(([i, w, h]) => shot(i, w * 2, h * 2), [id, w, h]); const f = Buffer.from(d.split(',')[1], 'base64'); fs.writeFileSync(path.join(dir, `${id}.webp`), f); console.log(id, f.length); } catch (e) { console.log(id, '失敗', e.message.split('\n')[0]); } }
  await b.close();
})();
