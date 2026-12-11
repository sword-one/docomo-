# -*- coding: utf-8 -*-
"""
地域別最低賃金の自動チェック（GitHub Actions から毎週実行）

厚生労働省「地域別最低賃金の全国一覧」を読み、47都道府県の時間額と発効日を kintai/minwage.js に反映する。
- 改定が出たら、発効日つきで履歴に足す（発効日前は旧金額、発効日から新金額で計算される）
- ページの作りが変わっても動くよう、表の形には頼らず「都道府県名のあとに出てくる金額と令和の日付」を拾う
- 次のどれかに当たったら何も書き換えず、minwage.js の ok を false にしてエラーだけ残す（画面に赤く出る）
  ・47都道府県がそろわない ・金額が 900〜3000 円の外 ・今の金額より下がっている（最低賃金は下がらない）

外部ライブラリ不要（Python 3.9+ 標準ライブラリのみ）。
"""
import datetime, html, json, os, re, sys, unicodedata, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "kintai", "minwage.js")
URL = "https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/koyou_roudou/roudoukijun/minimumichiran/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"}
JST = datetime.timezone(datetime.timedelta(hours=9))
NOW = datetime.datetime.now(JST).strftime("%Y-%m-%d %H:%M")
PREFS = ["北海道", "青森", "岩手", "宮城", "秋田", "山形", "福島", "茨城", "栃木", "群馬", "埼玉", "千葉", "東京", "神奈川",
         "新潟", "富山", "石川", "福井", "山梨", "長野", "岐阜", "静岡", "愛知", "三重", "滋賀", "京都", "大阪", "兵庫",
         "奈良", "和歌山", "鳥取", "島根", "岡山", "広島", "山口", "徳島", "香川", "愛媛", "高知", "福岡", "佐賀", "長崎",
         "熊本", "大分", "宮崎", "鹿児島", "沖縄"]
DATE = re.compile(r"令和\s*(元|\d+)\s*年\s*(\d+)\s*月\s*(\d+)\s*日")
YEN = re.compile(r"(?<![\d,.])(\d,\d{3}|\d{3,4})(?![\d,.])")


def load():
    with open(OUT, encoding="utf-8") as f:
        t = f.read()
    return json.loads(t[t.index("{"):t.rindex("};") + 1])


def save(data):
    body = json.dumps(data, ensure_ascii=False, indent=2)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write("// 地域別最低賃金（時間額）。update/minwage.py が毎週自動で書き換える（手で直してもよい）\n"
                "// prefs: 都道府県 → 発効日つきの履歴。計算する日に効いている金額（その日以前で一番新しい from）を使う\n"
                "var KYUYO_MINWAGE = " + body + ";\n"
                "if (typeof module !== 'undefined' && module.exports) module.exports = KYUYO_MINWAGE;\n")


def fetch():
    b = urllib.request.urlopen(urllib.request.Request(URL, headers=UA), timeout=60).read()
    m = re.search(rb'charset=["\']?([A-Za-z0-9_-]+)', b[:3000])
    return b.decode(m.group(1).decode() if m else "utf-8", errors="ignore")


def to_text(page):
    page = re.sub(r"(?is)<(script|style)[^>]*>.*?</\1>", " ", page)
    page = re.sub(r"(?s)<[^>]+>", " ", page)
    t = unicodedata.normalize("NFKC", html.unescape(page))
    return re.sub(r"\s+", " ", t)


def parse(text):
    """都道府県名を北から順に探し、次の都道府県名までの間にある金額と日付を拾う"""
    start = max(text.find("発効年月日"), 0)
    pos, spans = start, []
    for p in PREFS:
        m = re.compile(re.escape(p) + r"(?:都|道|府|県)?").search(text, pos)
        if not m:
            raise ValueError("「%s」が見つからない" % p)
        spans.append((p, m.start(), m.end()))
        pos = m.end()
    out = {}
    for i, (p, _, s) in enumerate(spans):
        e = spans[i + 1][1] if i + 1 < len(spans) else min(len(text), s + 400)
        seg = re.split(r"全国|加重|平均|合計", text[s:e])[0]   # 表の下の「全国加重平均」などを拾わない
        yens = [int(y.replace(",", "")) for y in YEN.findall(seg)]
        yens = [y for y in yens if 900 <= y <= 3000]
        dates = []
        for g in DATE.findall(seg):
            y = 1 if g[0] == "元" else int(g[0])
            dates.append(datetime.date(2018 + y, int(g[1]), int(g[2])).isoformat())
        if not yens or not dates:
            raise ValueError("「%s」の金額か発効日が読めない：%s" % (p, seg[:80]))
        out[p] = {"yen": max(yens), "from": max(dates)}   # 改定前後が並んでいても、新しい方（金額も日付も大きい方）を採る
    return out


def main():
    data = load()
    data["checked_at"] = NOW
    try:
        got = parse(to_text(fetch()))
        for p, v in got.items():
            hist = data["prefs"].get(p, [])
            if hist and v["yen"] < hist[-1]["yen"]:
                raise ValueError("「%s」が %d円→%d円 に下がっている（読み違いの可能性）" % (p, hist[-1]["yen"], v["yen"]))
        news = []
        for p, v in got.items():
            hist = data["prefs"].setdefault(p, [])
            if hist and hist[-1]["yen"] == v["yen"]:
                continue
            old = hist[-1]["yen"] if hist else None
            if hist and hist[-1]["from"] == v["from"]:
                hist[-1] = v
            else:
                hist.append(v)
            if old is not None:
                news.append("%s：%d円→%d円（%sから）" % (p, old, v["yen"], v["from"]))
        if news:
            data["news"] = [{"date": NOW[:10], "text": n} for n in news] + data.get("news", [])[:50]
        data["ok"], data["error"] = True, ""
        print("OK 47都道府県", "／改定：" + "、".join(news) if news else "／変更なし")
    except Exception as e:   # noqa
        data["ok"], data["error"] = False, str(e)[:300]
        print("NG", e, file=sys.stderr)
    save(data)


if __name__ == "__main__":
    main()
