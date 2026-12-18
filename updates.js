// 毎朝の自動チェック結果（daily_update.py が書き出し）
const UPDATES = {
 "checked_at": "2026-12-19 04:39",
 "ok": true,
 "message": "",
 "news": [
  {
   "date": "2026-12-17",
   "kind": "point",
   "text": "dポイントの公式ページが更新されました：ドコモ ポイ活 MAX、dカードの料金ポイント。ご提案「dポイント」の数字を確認してください"
  },
  {
   "date": "2026-12-16",
   "kind": "point",
   "text": "dポイントの公式ページが更新されました：ドコモ ポイ活 20、dカード積立。ご提案「dポイント」の数字を確認してください"
  },
  {
   "date": "2026-12-15",
   "kind": "point",
   "text": "dポイントの公式ページが更新されました：ドコモ ポイ活 MAX の提供条件書（PDF）、ドコモ ポイ活 20 の提供条件書（PDF）。ご提案「dポイント」の数字を確認してください"
  },
  {
   "date": "2026-12-13",
   "kind": "price",
   "text": "機種代金の変更 2件：motorola razr 60d M-51F（のりかえ）66,033円→93,445円／motorola razr 60d M-51F（機種変更）87,945円→93,445円"
  },
  {
   "date": "2026-12-13",
   "kind": "store",
   "text": "店頭の割引の変更 6件：motorola razr 60d M-51F（のりかえ）43,912円→なし／motorola razr 60d M-51F（新規）43,912円→なし／motorola razr 60d M-51F（機種変更）22,000円→なし／Galaxy S25 SC-51F（256GB）（のりかえ）23,507円→なし／Galaxy S25 SC-51F（256GB）（新規）23,507円→なし／Galaxy S25 SC-51F（256GB）（機種変更）13,200円→なし"
  },
  {
   "date": "2026-12-07",
   "kind": "store",
   "text": "店頭の割引の変更 12件：iPad mini（A20 Pro）(128GB)（新規）なし→33,000円／iPad mini（A20 Pro）(128GB)（機種変更）なし→33,000円／iPad mini（A20 Pro）(256GB)（新規）なし→33,000円／iPad mini（A20 Pro）(256GB)（機種変更）なし→33,000円／iPad mini（A20 Pro）(512GB)（新規）なし→33,000円／iPad mini（A20 Pro）(512GB)（機種変更）なし→33,000円／iPad（A16）(128GB)（新規）なし→33,000円／iPad（A16）(128GB)（機種変更）なし→33,000円／iPad（A16）(256GB)（新規）なし→33,000円／iPad（A16）(256GB)（機種変更）なし→33,000円／iPad（A16）(512GB)（新規）なし→33,000円／iPad（A16）(512GB)（機種変更）なし→33,000円"
  }
 ]
};
const AUTO_PLANS = [];
const PLAN_OVERRIDES = {"max": {"0": 5698, "1": 6798, "2": 8448}, "poimax": {"0": 11748}, "poi20": {"0": 7898, "1": 9570}, "u15": {"0": 2508, "1": 3278}};
