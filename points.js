// dポイントシミュレーションの数字の出どころ：公式ページの毎朝チェック結果（update/points.py が書き出し）
const POINTS_STATUS = {
 "checked_at": "2026-12-16 01:12",
 "verified": "2026-12-11",
 "changed": [
  "ドコモ ポイ活 20",
  "ドコモ ポイ活 MAX の提供条件書（PDF）",
  "ドコモ ポイ活 20 の提供条件書（PDF）",
  "dカード積立"
 ],
 "auto_changed": [
  "爆アゲ セレクション"
 ],
 "failed": [],
 "live_failed": [],
 "pages": [
  {
   "key": "poimax",
   "name": "ドコモ ポイ活 MAX",
   "url": "https://www.docomo.ne.jp/charge/docomo_poikatsu_max/",
   "ok": true,
   "same": true
  },
  {
   "key": "poi20",
   "name": "ドコモ ポイ活 20",
   "url": "https://www.docomo.ne.jp/charge/docomo_poikatsu_20/",
   "ok": true,
   "same": false
  },
  {
   "key": "poimaxpdf",
   "name": "ドコモ ポイ活 MAX の提供条件書（PDF）",
   "url": "https://www.docomo.ne.jp/binary/pdf/support/utilization_notice/document/docomo_poikatsu_max.pdf",
   "ok": true,
   "same": false
  },
  {
   "key": "poi20pdf",
   "name": "ドコモ ポイ活 20 の提供条件書（PDF）",
   "url": "https://www.docomo.ne.jp/binary/pdf/support/utilization_notice/document/docomo_poikatsu_20.pdf",
   "ok": true,
   "same": false
  },
  {
   "key": "ahamopoi",
   "name": "ahamo ポイ活",
   "url": "https://ahamo.com/special/poikatsu/",
   "ok": true,
   "same": true
  },
  {
   "key": "kaitei",
   "name": "ポイ活プランの料金ポイントの改定",
   "url": "https://www.docomo.ne.jp/charge/dpoint_kaitei/",
   "ok": true,
   "same": true
  },
  {
   "key": "dcardkaitei",
   "name": "dカードの改定のお知らせ",
   "url": "https://dcard.docomo.ne.jp/std/info/correction20260901.html",
   "ok": true,
   "same": true
  },
  {
   "key": "dcardpresent",
   "name": "dカードの料金ポイント",
   "url": "https://dcard.docomo.ne.jp/st/dpoint_present/index.html",
   "ok": true,
   "same": true
  },
  {
   "key": "bank",
   "name": "ドコモの銀行 引落特典",
   "url": "https://dcard.docomo.ne.jp/st/dneobank_monex_benefits/index.html",
   "ok": true,
   "same": true
  },
  {
   "key": "hikari",
   "name": "ドコモ光・でんきのポイント改定のお知らせ",
   "url": "https://www.docomo.ne.jp/info/notice/page/260901_00.html",
   "ok": true,
   "same": true
  },
  {
   "key": "denki",
   "name": "ドコモでんき Green（中部）",
   "url": "https://denki.docomo.ne.jp/plan/green_chubu/",
   "ok": true,
   "same": true
  },
  {
   "key": "denkipdf",
   "name": "ドコモでんき ポイントの提供条件（PDF）",
   "url": "https://denki.docomo.ne.jp/assets_brand/pdf/terms/docomodenki_point_2026_0401.pdf",
   "ok": true,
   "same": true
  },
  {
   "key": "gas",
   "name": "ドコモ ガス",
   "url": "https://denki.docomo.ne.jp/gas/",
   "ok": true,
   "same": true
  },
  {
   "key": "bakuage",
   "name": "爆アゲ セレクション",
   "url": "https://ssw.web.docomo.ne.jp/bakuage/",
   "ok": true,
   "same": false
  },
  {
   "key": "tsumi",
   "name": "dカード積立",
   "url": "https://monex.docomo.ne.jp/service/nisa/dcard/index.html",
   "ok": true,
   "same": false
  }
 ],
 "live": {
  "bank": {
   "cap": 3000,
   "y1": {
    "platinum": 2,
    "gold": 1,
    "goldu": 1,
    "general": 0.25
   },
   "y2": {
    "platinum": [
     [
      500000,
      2
     ],
     [
      200000,
      0.75
     ],
     [
      100000,
      0.25
     ],
     [
      0,
      0
     ]
    ],
    "gold": [
     [
      500000,
      1
     ],
     [
      200000,
      0.5
     ],
     [
      100000,
      0.25
     ],
     [
      0,
      0
     ]
    ],
    "goldu": [
     [
      500000,
      1
     ],
     [
      200000,
      0.5
     ],
     [
      100000,
      0.25
     ],
     [
      0,
      0
     ]
    ]
   }
  },
  "bill": {
   "rate": {
    "gold": 10,
    "goldu": 5,
    "general": 1
   },
   "plat": [
    [
     200000,
     20
    ],
    [
     100000,
     15
    ],
    [
     0,
     10
    ]
   ]
  },
  "denki": {
   "green": {
    "none": 4,
    "general": 5,
    "goldu": 10,
    "gold": 10
   },
   "plat": [
    [
     200000,
     12
    ],
    [
     100000,
     11
    ],
    [
     0,
     10
    ]
   ],
   "gasPlus": 2
  },
  "poi": {
   "ahamopoi": {
    "cap": 4000,
    "rate": {
     "general": 3,
     "goldu": 5,
     "gold": 5,
     "platinum": 10
    }
   },
   "poimax": {
    "cap": 5000
   },
   "poi20": {
    "cap": 2500
   }
  },
  "subs": {
   "dplus": {
    "price": 1250,
    "a": 228,
    "b": 114
   },
   "dplusp": {
    "price": 1670,
    "a": 304,
    "b": 152
   },
   "nfp": {
    "price": 2290,
    "a": 417,
    "b": 209
   },
   "nfs": {
    "price": 1590,
    "a": 290,
    "b": 145
   },
   "nfa": {
    "price": 890,
    "a": 122,
    "b": 81
   },
   "lemino": {
    "price": 1540,
    "a": 280,
    "b": 140
   },
   "spotify": {
    "price": 1080,
    "a": 246,
    "b": 148
   },
   "youtube": {
    "price": 1280,
    "a": 117,
    "b": 59
   },
   "danime": {
    "price": 660,
    "a": 60,
    "b": 30
   },
   "gone": {
    "price": 290,
    "a": 53,
    "b": 27
   },
   "aone": {
    "price": 1350,
    "a": 123,
    "b": 62
   }
  }
 }
};
