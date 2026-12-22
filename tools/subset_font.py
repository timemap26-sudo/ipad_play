"""把網站用到的字從 Chiron GoRound TC 取出成小檔。
用法：pip install fonttools brotli && python3 tools/subset_font.py <ChironGoRoundTC[wght].ttf>
新增或修改文字後重新執行一次。"""
import pathlib, sys
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

root = pathlib.Path(__file__).resolve().parent.parent
files = [root / 'index.html', *(root / 'js').rglob('*.js')]
chars = {c for f in files for c in f.read_text('utf-8') if ord(c) > 0x7f} | {chr(c) for c in range(0x20, 0x7f)}
opt = subset.Options(); opt.flavor = 'woff2'; opt.layout_features = ['kern', 'tnum']
font = TTFont(sys.argv[1])
s = subset.Subsetter(opt); s.populate(unicodes=[ord(c) for c in chars]); s.subset(font)
font = instancer.instantiateVariableFont(font, {'wght': (500, 900)})
out = root / 'assets' / 'chiron-subset.woff2'
subset.save_font(font, str(out), opt)
print(len(chars), 'chars', out.stat().st_size, 'bytes')
