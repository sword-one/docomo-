// 毎朝の自動チェック結果（daily_update.py が書き出し）
const UPDATES = {
 "checked_at": "2027-01-01 02:49",
 "ok": true,
 "message": "",
 "news": [
  {
   "date": "2027-01-01",
   "kind": "gone",
   "text": "シミュレーションから消えた機種（販売終了など）：iPhone 15 Pro Max (256GB)（店頭のみ）、iPhone 15 Pro Max (512GB)（店頭のみ）、iPhone 15 Pro Max (1TB)、Google Pixel 9a（128GB）、Google Pixel 9a（256GB）（店頭のみ）、13インチiPad Pro（M4）(256GB)、13インチiPad Pro（M4）(512GB)（店頭のみ）、13インチiPad Pro（M4）(1TB)、13インチiPad Pro（M4）(2TB)、13インチiPad Pro（M4）Nano-textureガラス(1TB)、13インチiPad Pro（M4）Nano-textureガラス(2TB)、11インチiPad Pro（M4）(256GB)（店頭のみ）、11インチiPad Pro（M4）(512GB)、11インチiPad Pro（M4）(1TB)、11インチiPad Pro（M4）(2TB)、11インチiPad Pro（M4）Nano-textureガラス(1TB)、11インチiPad Pro（M4）Nano-textureガラス(2TB)"
  },
  {
   "date": "2026-12-26",
   "kind": "price",
   "text": "機種代金の変更 1件：Samsung Galaxy S26 SC-51G（256GB）（のりかえ）129,888円→120,153円"
  },
  {
   "date": "2026-12-26",
   "kind": "store",
   "text": "店頭の割引の変更 13件：Samsung Galaxy S26 SC-51G（256GB）（のりかえ）34,232円→43,967円／iPad mini（A20 Pro）(128GB)（新規）33,000円→なし／iPad mini（A20 Pro）(128GB)（機種変更）33,000円→なし／iPad mini（A20 Pro）(256GB)（新規）33,000円→なし／iPad mini（A20 Pro）(256GB)（機種変更）33,000円→なし／iPad mini（A20 Pro）(512GB)（新規）33,000円→なし／iPad mini（A20 Pro）(512GB)（機種変更）33,000円→なし／iPad（A16）(128GB)（新規）33,000円→なし／iPad（A16）(128GB)（機種変更）33,000円→なし／iPad（A16）(256GB)（新規）33,000円→なし／iPad（A16）(256GB)（機種変更）33,000円→なし／iPad（A16）(512GB)（新規）33,000円→なし ほか"
  },
  {
   "date": "2026-12-25",
   "kind": "docs",
   "text": "必要書類の公式ページが更新されました：のりかえ（MNP）、機種変更（店頭）。見積書の「お手続きに必要なもの」の内容を確認してください"
  },
  {
   "date": "2026-12-23",
   "kind": "store",
   "text": "店頭の割引の変更 1件：iPhone 17 (256GB)（機種変更）なし→13,200円"
  }
 ]
};
const AUTO_PLANS = [];
const PLAN_OVERRIDES = {"max": {"0": 5698, "1": 6798, "2": 8448}, "poimax": {"0": 11748}, "poi20": {"0": 7898, "1": 9570}, "u15": {"0": 2508, "1": 3278}};
