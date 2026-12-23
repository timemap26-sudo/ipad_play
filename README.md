# 動動運動會

用 iPad 前鏡頭玩的體感遊戲，直接在 Safari 開啟：<https://timemap26-sudo.github.io/ipad_play/>

| 遊戲 | 動作 |
| --- | --- |
| 網球 | 黃圈縮到白圈時揮拍，先拿兩局 |
| 棒球打擊 | 雙手揮棒，十球全壘打賽 |
| 滑雪 | 左右傾斜轉彎、蹲低加速、騰空舉雙手做特技 |
| 投球九宮格 | 手套手瞄準、投球手甩出去，擊落九片 |
| 拳擊 | 對鏡頭出拳，側身閃避，雙手護臉 |
| 守門員 | 用雙手擋球，左右移動 |
| 切水果 | 出現在畫面裡，用雙手切開水果 |
| 呼拉圈 | 左右搖腰讓圈不掉下來，可以兩個人一起搖 |

## 怎麼玩

1. 把 iPad 立在桌上（橫放較佳），退後約兩步，讓上半身和雙手入鏡。
2. 按「開啟鏡頭，開始玩」並允許使用相機。
3. 舉起一隻手停在遊戲上選擇，高舉雙手開始。也可以直接點螢幕。

沒有鏡頭時可以選「用手指玩」。用 Safari 的「加入主畫面」可以全螢幕玩。

影像只在裝置上辨識，不會上傳或錄影。

## 開發

純靜態網站，沒有建置步驟：

```bash
python3 -m http.server 8000
```

- `js/motion.js`：鏡頭、MediaPipe 姿勢偵測、揮動與出拳判斷
- `js/stage.js`：three.js 舞台、角色與特效
- `js/games/`：每個遊戲一個檔案
- 新增中文字後要重跑 `tools/subset_font.py`，否則新字會用系統字型
- 更新 `vendor/` 後要改 `sw.js` 裡的版本號
- 網址加上 `?delegate=CPU` 可強制用 CPU 辨識

使用 [MediaPipe Tasks Vision](https://github.com/google-ai-edge/mediapipe) 1.2.3（Apache-2.0）、[three.js](https://threejs.org) r170（MIT）、[Chiron GoRound TC](https://github.com/chiron-fonts/chiron-go-round-tc)（OFL-1.1）。
