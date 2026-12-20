// 地域別最低賃金（時間額）。update/minwage.py が毎週自動で書き換える（手で直してもよい）
// prefs: 都道府県 → 発効日つきの履歴。計算する日に効いている金額（その日以前で一番新しい from）を使う
var KYUYO_MINWAGE = {
  "checked_at": "2026-12-21 06:32",
  "ok": false,
  "error": "「北海道」が見つからない",
  "source": "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/minimumichiran/",
  "news": [],
  "prefs": {
    "愛知": [
      {
        "yen": 1140,
        "from": "2025-10-18"
      },
      {
        "yen": 1195,
        "from": "2026-10-01"
      }
    ],
    "三重": [
      {
        "yen": 1087,
        "from": "2025-11-21"
      },
      {
        "yen": 1143,
        "from": "2026-10-01"
      }
    ],
    "岐阜": [
      {
        "yen": 1065,
        "from": "2025-10-18"
      },
      {
        "yen": 1121,
        "from": "2026-10-01"
      }
    ]
  }
};
if (typeof module !== 'undefined' && module.exports) module.exports = KYUYO_MINWAGE;
