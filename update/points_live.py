# -*- coding: utf-8 -*-
"""公式ページの文字から、dポイントの率・上限・還元ポイント数を読み取る（update/points.py から呼ぶ）。

読み取った値（live）は points.js に入り、見積ツールが data.js の POINTSIM に上書きする。
＝公式が変わると、次の朝にツールの数字も変わる。

読み取りは「見出しを目印に、その直後の数字を取る」。そのうえで
  ・カードの見出しの並び（PLATINUM → GOLD → GOLD U → dカード）
  ・値の範囲（還元率は上位のカードほど高い、上限は500〜20,000pt、など）
  ・サブスクは「税抜の料金 × 率（小数切り上げ）」が公式のポイント数と合うか
を確かめ、1つでも外れたらその分野は返さない。返さなかった分野は、ツールは前の数字のままになり、画面に注意が出る。

自動にしていないもの（文字として読めない・読み分けにくい）：
  ポイ活 MAX／ポイ活 20 の率（画像とPDFだけ）、ドコモ光、dカード積立、ドコモ ガスの率、年会費、Greenの料金
"""
import re

CARDS = ["platinum", "gold", "goldu", "general"]            # 公式の表の列の並び
CARD_HEAD = ["dカード PLATINUM", "dカード GOLD", "dカード GOLD U", "dカード"]
PCT = re.compile(r"^[＋+]?\s*([0-9]+(?:\.[0-9]+)?)\s*[%％]")
SUBS_NAMES = {"dplus": "ディズニープラススタンダード", "dplusp": "ディズニープラスプレミアム", "nfp": "Netflixプレミアム", "nfs": "Netflixスタンダード",
              "nfa": "Netflix広告つきスタンダード", "lemino": "Leminoプレミアム", "spotify": "SpotifyPremiumStandardプラン", "youtube": "YouTubePremium",
              "danime": "dアニメストア", "gone": "GoogleOneベーシック（100GB）", "aone": "AppleOne個人"}


def _num(x):
    x = float(x)
    return int(x) if x == int(x) else x


def _find(ls, pat, start=0):
    for i in range(start, len(ls)):
        if re.search(pat, ls[i]): return i
    raise ValueError("目印が見つかりません: " + pat)


def _pcts(ls, start, n, span=14):
    """start の次の行から、％の値を n 個取る（「ー」や注記の行は飛ばす。span 行のうちに n 個無ければ失敗）"""
    out = []
    for l in ls[start + 1:start + 1 + span]:
        m = PCT.match(l)
        if m: out.append(_num(m.group(1)))
        if len(out) == n: return out
    raise ValueError("数字が足りません（%d行目の後）" % start)


def _head_ok(ls, upto):
    """upto 行より前の近くに、カード名の見出しが PLATINUM→GOLD→GOLD U→dカード の順で並んでいるか"""
    seen = []
    for l in ls[max(0, upto - 14):upto]:
        if l in CARD_HEAD and (not seen or seen[-1] != l): seen.append(l)
    return seen == CARD_HEAD


def _desc(v, top=30):
    """全部 0〜top の間で、左（上位のカード・利用額が多い側）ほど大きいか同じ"""
    return all(0 <= x <= top for x in v) and all(a >= b for a, b in zip(v, v[1:]))


def _cap(s):
    c = int(s.replace(",", ""))
    if not 500 <= c <= 20000: raise ValueError("上限が想定の範囲外です: %d" % c)
    return c


def x_bank(t):
    """ドコモの銀行 引落特典：上限、1年目の率、2年目以降の率（月のご利用額ごと）"""
    ls = t.split("\n")
    cap = _cap(re.search(r"ドコモの銀行引落特典[\s\S]{0,60}?上限：([0-9,]+)pt", t).group(1))
    i = _find(ls, r"^特典利用初年度$")
    if not _head_ok(ls, i): raise ValueError("カードの並びが変わっています")
    y1 = _pcts(ls, i, 4)
    a = _pcts(ls, _find(ls, r"^50万円以上の場合", i), 4, 5)
    b = _pcts(ls, _find(ls, r"^20万以上50万円未満の場合", i), 3, 4)
    c = _pcts(ls, _find(ls, r"^10万円以上20万円未満の場合", i), 3, 4)
    d = _pcts(ls, _find(ls, r"^10万円未満の場合", i), 4, 5)
    if not all(_desc(v, 5) for v in (y1, a, b, c, d)): raise ValueError("率が想定の範囲外です")
    return {"cap": cap, "y1": dict(zip(CARDS, y1)),
            "y2": {k: [[500000, a[j]], [200000, b[j]], [100000, c[j]], [0, d[j]]] for j, k in enumerate(CARDS[:3])}}


def x_bill(t):
    """ケータイ料金のポイント：dカード／GOLD U／GOLD の率と、PLATINUM のご利用額ごとの率"""
    ls = t.split("\n")
    i = _find(ls, r"^入会初年度$")
    if not _head_ok(ls, i): raise ValueError("カードの並びが変わっています")
    v = _pcts(ls, i, 4, 6)
    lo = _pcts(ls, _find(ls, r"^10万円未満$", i), 1, 3)[0]
    mid = _pcts(ls, _find(ls, r"^10万円以上.{0,3}20万円未満$", i), 1, 3)[0]
    hi = _pcts(ls, _find(ls, r"^20万円以上$", i), 1, 3)[0]
    if not (_desc(v) and _desc([hi, mid, lo]) and v[0] == hi and v[3] > 0): raise ValueError("率が想定の範囲外です")
    return {"rate": {"gold": v[1], "goldu": v[2], "general": v[3]}, "plat": [[200000, hi], [100000, mid], [0, lo]]}


def x_denki(t):
    """ドコモでんき Green（中部）：カードごとの率、PLATINUM のご利用額ごとの率、ガスセットの上乗せ"""
    ls = t.split("\n")
    i = _find(ls, r"^ドコモでんきポイント還元率$")
    if "中部電力エリア" not in ls[i + 1]: raise ValueError("中部電力エリアの表ではありません")
    j = _find(ls, r"^2か月目まで$", i)
    first = _pcts(ls, j, 1, 4)[0]
    plus = _num(re.match(r"^[+＋]\s*([0-9.]+)", ls[_find(ls, r"^[+＋]\s*[0-9.]+\s*[%％]", j)]).group(1))   # ガスセット特典の上乗せ
    hi = _pcts(ls, _find(ls, r"^20万円以上$", j), 1, 3)[0]
    mid = _pcts(ls, _find(ls, r"^20万円未満$", j), 1, 3)[0]
    lo = _pcts(ls, _find(ls, r"^10万円未満$", j), 1, 3)[0]
    g = _find(ls, r"^/GOLD U$", j)
    gold = _pcts(ls, g, 1, 6)[0]
    k = next(n for n in range(g, min(len(ls) - 1, g + 30)) if ls[n] == "上記以外" and ls[n + 1] == "dカード")
    general = _pcts(ls, k + 1, 1, 5)[0]
    none = _pcts(ls, _find(ls, r"^上記以外$", k + 2), 1, 5)[0]
    if not (_desc([hi, mid, lo]) and first == hi and _desc([gold, general, none]) and none > 0 and 0 < plus <= 10): raise ValueError("率が想定の範囲外です")
    return {"green": {"none": none, "general": general, "goldu": gold, "gold": gold}, "plat": [[200000, hi], [100000, mid], [0, lo]], "gasPlus": plus}


def x_ahamopoi(t):
    """ahamo ポイ活：カードごとの率と上限"""
    ls = t.split("\n")
    p = _pcts(ls, _find(ls, r"^dカード PLATINUM（定期クレジット"), 1, 4)[0]
    i = _find(ls, r"^dカード GOLD U/dカード GOLD（定期クレジット")
    g = _pcts(ls, i, 1, 4)[0]
    o = _pcts(ls, _find(ls, r"^上記以外$", i), 1, 3)[0]
    cap = _cap(re.search(r"進呈上限([0-9,]+)ポイント/月", t).group(1))
    if not (_desc([p, g, o]) and o > 0): raise ValueError("率が想定の範囲外です")
    return {"cap": cap, "rate": {"general": o, "goldu": g, "gold": g, "platinum": p}}


def x_cap(t):
    """ポイ活 MAX／ポイ活 20：上限だけ（画像の説明文から。率は画像なので読めない）"""
    return {"cap": _cap(re.search(r"上限([0-9,]+)pt進呈", t).group(1))}


def x_subs(t):
    """爆アゲ セレクション：サービスごとの料金と還元ポイント数（a＝MAX・ポイ活 MAX・ahamo／b＝ポイ活 20 など）"""
    ls = t.split("\n")
    key = lambda s: re.sub(r"[\s　]|\*[0-9]+", "", s)
    row = re.compile(r"^([0-9]+)[%％]／([0-9,]+)ポイント$")
    # 表の1件は「サービス名（1〜2行）→ 料金 → MAX系の率／ポイント → ポイ活20系の率／ポイント」の並び。
    # 料金の行を起点に、すぐ上の1行か2行をサービス名として読む（同じ名前がメニューにも出るので、名前からは探さない）
    found = {}
    for p in range(2, len(ls) - 2):
        if re.match(r"^[0-9,]+円$", ls[p]) and row.match(ls[p + 1]) and row.match(ls[p + 2]):
            for nm in (key(ls[p - 1]), key(ls[p - 2] + ls[p - 1])):
                found.setdefault(nm, p)
    out = {}
    for sid, nm in SUBS_NAMES.items():
        i = found[nm] - 1   # 料金の行の1つ上
        price = int(re.match(r"^([0-9,]+)円$", ls[i + 1]).group(1).replace(",", ""))
        a, b = row.match(ls[i + 2]), row.match(ls[i + 3])
        ra, pa, rb, pb = int(a.group(1)), int(a.group(2).replace(",", "")), int(b.group(1)), int(b.group(2).replace(",", ""))
        calc = lambda r: -(-round(price / 1.1) * r // 100)   # 公式の計算：税抜の料金×率、小数切り上げ
        if not (100 <= price <= 10000 and abs(calc(ra) - pa) <= 1 and abs(calc(rb) - pb) <= 1 and pa >= pb > 0):
            raise ValueError("料金とポイント数が計算と合いません: " + nm)
        out[sid] = {"price": price, "a": pa, "b": pb}
    return out


# (POINTSIM の中の場所, 読むページの key, 読み取り方)
EXTRACT = [
    ("bank", "bank", x_bank), ("bill", "dcardpresent", x_bill), ("denki", "denki", x_denki),
    ("poi.ahamopoi", "ahamopoi", x_ahamopoi), ("poi.poimax", "poimax", x_cap), ("poi.poi20", "poi20", x_cap), ("subs", "bakuage", x_subs),
]
# 載っている数字がすべて自動で反映されるページ。ここが変わっても、読み取れていれば注意は出さない
# （poimax・poi20 は上限だけ自動。率は画像なので、変わったら注意を出す側に残す）
AUTO_KEYS = {"bank", "dcardpresent", "denki", "ahamopoi", "bakuage"}


def extract(full, names):
    """full＝{ページの key: 全文}。読めた分野の値（live）と、読み取りに失敗したページ名の一覧を返す"""
    live, bad = {}, []
    for path, key, fn in EXTRACT:
        if not full.get(key): continue   # その日は取りに行けなかったページ（failed に入っている）
        try:
            v = fn(full[key])
        except Exception as e:   # noqa
            if names[key] not in bad: bad.append(names[key])
            print("[points] 読み取れません", path, repr(e)); continue
        d = live
        parts = path.split(".")
        for q in parts[:-1]: d = d.setdefault(q, {})
        d[parts[-1]] = v
    return live, bad


def describe(old, new, prefix=""):
    """前の日の live と比べて、変わった所を「場所 前→今」の文字で返す（お知らせ用）"""
    out = []
    if isinstance(new, dict):
        for k, v in new.items():
            out += describe((old or {}).get(k) if isinstance(old, dict) else None, v, prefix + "/" + str(k))
    elif old is not None and old != new:
        out.append("%s %s→%s" % (prefix.lstrip("/"), json_s(old), json_s(new)))
    return out


def json_s(v):
    import json
    return json.dumps(v, ensure_ascii=False, separators=(",", ":"))
