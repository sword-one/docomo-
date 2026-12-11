# -*- coding: utf-8 -*-
"""dポイントシミュレーションの数字の出どころ（公式ページ）を毎朝チェックする。

見積ツールのポイントの数字（data.js の POINTSIM）は、下の公式ページを読んで確かめた内容。
このスクリプトは毎朝そのページを取りに行き、確かめた時（points_baseline.json）から
「率・上限・金額が書いてある行」が変わっていないかを調べて、points.js（POINTS_STATUS）に書き出す。
変わっていたら、見積ツールのポイントの画面とお知らせに注意が出て、
どの行が変わったかが update/points_text/<key>.diff.txt に残る。

ページごとの見方（mode）:
  num   … 「数字＋％／pt／ポイント／円」を含む行だけを比べる（キャンペーンの文言の書きかえで鳴らないように）
  all   … 本文全体を比べる（数字が画像で、文字としては少ないお知らせページ）
  pdf   … ファイルそのものを比べる（PDF。ポイ活の率 10%・5%・3% は画像で描かれているため、正本の提供条件書を見る）
whole=True は <main> に絞らずページ全体から行を取る（表が <main> の外にあるページ）。

基準を取り直す（数字を確認し直した後）:  python update/points.py --baseline
"""
import datetime, difflib, hashlib, html, io, json, os, re, ssl, sys, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import points_live

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
BASELINE = os.path.join(HERE, "points_baseline.json")
TEXTDIR = os.path.join(HERE, "points_text")
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36"
# dカード・ahamo・ドコモでんきのサーバーは古い方式の再接続しか受けないため、それを許す（証明書の確認はそのまま行う）
CTX = ssl.create_default_context()
CTX.options |= getattr(ssl, "OP_LEGACY_SERVER_CONNECT", 0x4)

# (key, 画面に出す名前, URL, mode, whole)
PAGES = [
    ("poimax", "ドコモ ポイ活 MAX", "https://www.docomo.ne.jp/charge/docomo_poikatsu_max/", "num", False),
    ("poi20", "ドコモ ポイ活 20", "https://www.docomo.ne.jp/charge/docomo_poikatsu_20/", "num", False),
    ("poimaxpdf", "ドコモ ポイ活 MAX の提供条件書（PDF）", "https://www.docomo.ne.jp/binary/pdf/support/utilization_notice/document/docomo_poikatsu_max.pdf", "pdf", False),
    ("poi20pdf", "ドコモ ポイ活 20 の提供条件書（PDF）", "https://www.docomo.ne.jp/binary/pdf/support/utilization_notice/document/docomo_poikatsu_20.pdf", "pdf", False),
    ("ahamopoi", "ahamo ポイ活", "https://ahamo.com/special/poikatsu/", "num", False),
    ("kaitei", "ポイ活プランの料金ポイントの改定", "https://www.docomo.ne.jp/charge/dpoint_kaitei/", "all", False),
    ("dcardkaitei", "dカードの改定のお知らせ", "https://dcard.docomo.ne.jp/std/info/correction20260901.html", "num", False),
    ("dcardpresent", "dカードの料金ポイント", "https://dcard.docomo.ne.jp/st/dpoint_present/index.html", "num", False),
    ("bank", "ドコモの銀行 引落特典", "https://dcard.docomo.ne.jp/st/dneobank_monex_benefits/index.html", "num", False),
    ("hikari", "ドコモ光・でんきのポイント改定のお知らせ", "https://www.docomo.ne.jp/info/notice/page/260901_00.html", "num", False),
    ("denki", "ドコモでんき Green（中部）", "https://denki.docomo.ne.jp/plan/green_chubu/", "num", False),
    ("denkipdf", "ドコモでんき ポイントの提供条件（PDF）", "https://denki.docomo.ne.jp/assets_brand/pdf/terms/docomodenki_point_2026_0401.pdf", "pdf", False),
    ("gas", "ドコモ ガス", "https://denki.docomo.ne.jp/gas/", "num", False),
    ("bakuage", "爆アゲ セレクション", "https://ssw.web.docomo.ne.jp/bakuage/", "num", True),
    ("tsumi", "dカード積立", "https://monex.docomo.ne.jp/service/nisa/dcard/index.html", "num", False),
]
NUM = re.compile(r"[0-9０-９][0-9０-９,，\.．]*\s*(%|％|pt|ｐｔ|ポイント|円)")


def fetch_raw(url, tries=3):
    err = None
    for _ in range(tries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "ja"})
            with urllib.request.urlopen(req, timeout=40, context=CTX) as r:
                return r.read()
        except Exception as e:   # noqa
            err = e
    raise RuntimeError("取得失敗 %s : %r" % (url, err))


def to_text(b, whole=False):
    t = b.decode("utf-8", errors="ignore")
    if not whole:
        m = re.search(r"<main\b.*?</main>", t, re.S | re.I)
        if m: t = m.group(0)
    t = re.sub(r"<(script|style|noscript)\b.*?</\1>", " ", t, flags=re.S | re.I)
    t = re.sub(r"<!--.*?-->", " ", t, flags=re.S)
    # 率や上限が画像で描かれているページがあるので、画像の説明文（alt）も文字として拾う
    t = re.sub(r"<img\b[^>]*?\balt=\"([^\"]*)\"[^>]*>", lambda m: "\n" + m.group(1) + "\n", t, flags=re.I)
    t = re.sub(r"<(br|/p|/li|/div|/tr|/h\d|/td|/th|/dt|/dd)\b[^>]*>", "\n", t, flags=re.I)
    t = html.unescape(re.sub(r"<[^>]+>", " ", t))
    t = re.sub(r"[ \t　\xa0]+", " ", t)
    return "\n".join(x.strip() for x in t.split("\n") if x.strip())


def snapshot(url, mode, whole):
    """そのページの「比べる中身」を返す。(文字列, 指紋, 読み取り用の全文)。読めなかった時は例外。"""
    b = fetch_raw(url)
    if mode == "pdf":
        if not b.startswith(b"%PDF"): raise RuntimeError("PDFではありません")
        h = hashlib.sha256(b).hexdigest()[:16]
        return "PDFファイル %d バイト／指紋 %s" % (len(b), h), h, ""
    t = to_text(b, whole)
    full = t
    if mode == "num":
        lines = [x for x in t.split("\n") if NUM.search(x)]
        if len(lines) < 3: raise RuntimeError("数字の行が読み取れません（%d行）" % len(lines))
        t = "\n".join(lines)
    elif len(t) < 300:
        raise RuntimeError("本文が短すぎます（%d文字）" % len(t))
    return t, hashlib.sha256(re.sub(r"\s+", "", t).encode("utf-8")).hexdigest()[:16], full


def run(now=None):
    now = now or datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
    base = json.load(open(BASELINE, encoding="utf-8")) if os.path.exists(BASELINE) else {}
    pages, changed, failed, full, auto_changed = [], [], [], {}, []
    for key, name, url, mode, whole in PAGES:
        try:
            t, h, full[key] = snapshot(url, mode, whole)
            same = base.get(key, {}).get("hash") == h
            if not same and key in base:
                (auto_changed if key in points_live.AUTO_KEYS else changed).append(name)
                try:   # どの行が変わったかを残す（確認する人・クロ用。画面には出さない）
                    old = io.open(os.path.join(TEXTDIR, key + ".txt"), encoding="utf-8").read().rstrip("\n").split("\n")
                    d = list(difflib.unified_diff(old, t.split("\n"), "確認した時", "今", lineterm="", n=0))
                    io.open(os.path.join(TEXTDIR, key + ".diff.txt"), "w", encoding="utf-8", newline="\n").write("\n".join(d[:400]) + "\n")
                except Exception as e:   # noqa
                    print("[points] 差分を書き出せません", key, e)
            pages.append({"key": key, "name": name, "url": url, "ok": True, "same": same})
        except Exception as e:   # noqa  読めなかった日は「変更」とはしない
            failed.append(name); pages.append({"key": key, "name": name, "url": url, "ok": False, "same": None})
            print("[points]", key, e)
    # 公式ページの数字を読み取る。読めた分は見積ツールが POINTSIM に上書きする（＝公式と連動）
    live, live_failed = points_live.extract(full, {k: n for k, n, *_ in PAGES})
    # 自動で反映できるページが変わっていても、数字が読み取れていれば注意は出さない（auto_changed に記録だけ）。
    # 読み取れなかったページは、数字が古いままかもしれないので、注意を出す側（changed）に回す
    auto_changed = [n for n in auto_changed if n not in live_failed]
    for n in live_failed:
        if n not in changed: changed.append(n)
    status = {"checked_at": now.strftime("%Y-%m-%d %H:%M"), "verified": base.get("_verified", ""), "changed": changed, "auto_changed": auto_changed,
              "failed": failed, "live_failed": live_failed, "pages": pages, "live": live}
    js = "// dポイントシミュレーションの数字の出どころ：公式ページの毎朝チェック結果（update/points.py が書き出し）\nconst POINTS_STATUS = " + json.dumps(status, ensure_ascii=False, indent=1) + ";\n"
    open(os.path.join(ROOT, "points.js"), "w", encoding="utf-8", newline="\n").write(js)
    return status


def make_baseline():
    now = datetime.datetime.now(datetime.timezone(datetime.timedelta(hours=9)))
    old = json.load(open(BASELINE, encoding="utf-8")) if os.path.exists(BASELINE) else {}
    base = {"_verified": now.strftime("%Y-%m-%d")}
    os.makedirs(TEXTDIR, exist_ok=True)
    for key, name, url, mode, whole in PAGES:
        try:
            t, h, _ = snapshot(url, mode, whole)
        except Exception as e:   # noqa  読めないページは前の基準を残す（消さない）
            print("[points] 基準を取れません（前の基準を残します）", key, e)
            if key in old: base[key] = old[key]
            continue
        base[key] = {"name": name, "url": url, "mode": mode, "hash": h, "lines": t.count("\n") + 1}
        io.open(os.path.join(TEXTDIR, key + ".txt"), "w", encoding="utf-8", newline="\n").write(t + "\n")
        dp = os.path.join(TEXTDIR, key + ".diff.txt")
        if os.path.exists(dp): os.remove(dp)
    json.dump(base, open(BASELINE, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("baseline", {k: (v if k == "_verified" else v["lines"]) for k, v in base.items()})


if __name__ == "__main__":
    if "--baseline" in sys.argv: make_baseline()
    print(json.dumps(run(), ensure_ascii=False, indent=1))
