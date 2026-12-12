/*
 * 出退勤 → 給料 計算エンジン（試作 v0.1）
 *
 * このファイル1つで「打刻の記録」から「その月の総支給額と内訳」を出す。
 * - ブラウザ（index.html）・Node（test.js）・Google Apps Script のどれでもそのまま動く
 *   （import/export を使わない。GAS ではこのファイルをそのまま貼れば calcMonth() が呼べる）
 * - 法律の数字は RULES に集めてある。法改正・会社ルールの変更は RULES だけ直す
 * - 直したら `node kintai/test.js` を実行し、全部 OK になることを確かめる
 *
 * 最低賃金：minwage.js（毎週自動更新）の、勤務地の都道府県・その日に効いている金額と比べる。
 *   比べる時給＝（日給・時給・月給＋算入する手当）÷ 所定時間。割増・通勤・皆勤などは入れない（最低賃金法4条3項）
 *
 * 計算の考え方（労働基準法）
 * - 1日8時間・1週40時間（日曜はじまり）を超えた分が時間外 → 25%増し（月60時間を超えた分は50%増し）
 * - 日曜〜土曜に休みが1日も無い週は、最後の出勤日を法定休日労働とみなす → 35%増し
 * - 22:00〜5:00 は深夜 → 25%増し（時間外・休日と重なれば足し算）
 * - 日給制の時間単価＝その週の日給合計 ÷ その週の所定時間合計（労基則19条1項2号の「1週平均」）
 *   日給で100%分は払い済みなので、所定を超えて働いた時間だけ100%分を足し、割増は増し分だけ足す
 * - 割増の基礎に入れる手当（営業手当など）は allowance に入れる。除外できるのは家族・通勤・住宅など7種類だけ
 */
var KYUYO_RULES = {
  dailyLimitMin: 8 * 60,      // 1日の法定労働時間
  weeklyLimitMin: 40 * 60,    // 1週の法定労働時間
  weekStartsOn: 0,            // 週の始まり（0=日曜。就業規則に定めがなければ日曜）
  overtimeRate: 0.25,         // 時間外
  overtime60Rate: 0.5,        // 月60時間を超えた時間外（中小企業も2023年4月から）
  monthlyOvertime60Min: 60 * 60,
  holidayRate: 0.35,          // 法定休日
  nightRate: 0.25,            // 深夜
  nightRanges: [[0, 5 * 60], [22 * 60, 29 * 60]], // 0:00〜5:00、22:00〜翌5:00（分）
  breakRules: [               // 休憩の最低時間（労基法34条）
    { overMin: 8 * 60, needMin: 60 },
    { overMin: 6 * 60, needMin: 45 }
  ],
  overtimeWarnMin: 45 * 60    // 36協定の一般的な月の上限
};

function kyuyoToMin_(s) {
  if (s === null || s === undefined || s === '') return null;
  var p = String(s).trim().split(':');
  if (p.length !== 2) return null;
  var h = Number(p[0]), m = Number(p[1]);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function kyuyoParseDate_(s) {
  var p = String(s).trim().replace(/\//g, '-').split('-');
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function kyuyoFmtDate_(d) {
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (day < 10 ? '0' : '') + day;
}

function kyuyoNight_(st, en, rules) {
  var n = 0;
  for (var i = 0; i < rules.nightRanges.length; i++) {
    var a = rules.nightRanges[i][0], b = rules.nightRanges[i][1];
    n += Math.max(0, Math.min(en, b) - Math.max(st, a));
  }
  return n;
}

/*
 * staff: {
 *   name, pref: 勤務地の都道府県（最低賃金の判定に使う。例 '愛知'）, type: 'daily'（日給）| 'hourly'（時給）| 'monthly'（月給）,
 *   wage: 日給 / 時給 / 月給（円）,
 *   allowance: 割増の基礎に入る手当（日給・時給は1日あたり、月給は月額）,
 *   schedMin: 1日の所定労働時間（分）,
 *   paidLeavePay: 有給1日の支給額（日給・時給のみ。月給は月給に含む）,
 *   monthlySchedMin: 月給の月平均所定労働時間（分）,
 *   schedDays: 月給の所定出勤日数（この月）,
 *   extraDayPay: 月給で所定日数を超えた出勤1日の追加日給
 * }
 * days: [{ date:'YYYY-MM-DD', kind:'work'|'paid'|'off', start:'HH:MM', end:'HH:MM', breakMin:60 }]
 */
function minWageFor(minwage, pref, date) {
  var hist = minwage && minwage.prefs && minwage.prefs[String(pref || '').replace(/[都道府県]$/, '')];
  if (!hist && minwage && minwage.prefs && /^北海道/.test(String(pref))) hist = minwage.prefs['北海道'];
  if (!hist) return null;
  var hit = null;
  for (var i = 0; i < hist.length; i++) if (hist[i].from <= date && (!hit || hist[i].from >= hit.from)) hit = hist[i];
  return hit;
}

function calcMonth(staff, days, rules, minwage) {
  rules = rules || KYUYO_RULES;
  if (minwage === undefined) minwage = (typeof KYUYO_MINWAGE !== 'undefined') ? KYUYO_MINWAGE : null;
  var warnings = [];
  var sched = Number(staff.schedMin) || rules.dailyLimitMin;
  var allowance = Number(staff.allowance) || 0;

  // 1) 1日ごとの実働・深夜
  var rows = days.map(function (d) {
    var r = {
      date: kyuyoFmtDate_(kyuyoParseDate_(d.date)),
      kind: d.kind || 'work', start: d.start || '', end: d.end || '',
      breakMin: Number(d.breakMin) || 0,
      workedMin: 0, nightMin: 0, overtimeMin: 0, overtime60Min: 0, holidayMin: 0,
      isLegalHoliday: false, pay: 0, notes: []
    };
    r.dt = kyuyoParseDate_(r.date);
    if (r.kind === 'work') {
      var st = kyuyoToMin_(r.start), en = kyuyoToMin_(r.end);
      if (st === null || en === null) {
        r.notes.push('打刻なし');
        warnings.push(r.date + '：出勤なのに出勤・退勤の時刻がありません');
      } else {
        if (en <= st) en += 24 * 60;
        r.workedMin = Math.max(0, en - st - r.breakMin);
        r.nightMin = kyuyoNight_(st, en, rules);
        for (var i = 0; i < rules.breakRules.length; i++) {
          var br = rules.breakRules[i];
          if (en - st - r.breakMin > br.overMin && r.breakMin < br.needMin) {
            r.notes.push('休憩不足');
            warnings.push(r.date + '：実働' + kyuyoH_(r.workedMin) + 'に休憩' + r.breakMin + '分（' + br.needMin + '分以上が必要）');
            break;
          }
        }
      }
    }
    return r;
  });
  rows.sort(function (a, b) { return a.dt - b.dt; });

  // 2) 週ごとに分ける（日曜はじまり）
  var weeks = {}, order = [];
  rows.forEach(function (r) {
    var ws = new Date(r.dt.getFullYear(), r.dt.getMonth(), r.dt.getDate() - ((r.dt.getDay() - rules.weekStartsOn + 7) % 7));
    var key = kyuyoFmtDate_(ws);
    if (!weeks[key]) { weeks[key] = []; order.push(key); }
    weeks[key].push(r);
  });

  var monthOvertime = 0;
  var partialWeeks = [];
  order.forEach(function (key) {
    var w = weeks[key];
    var full = w.length === 7;
    if (!full) partialWeeks.push(key);

    // 法定休日：日〜土の7日すべて出勤なら、最後の出勤日を法定休日労働にする
    var hasOff = w.some(function (r) { return r.kind === 'off'; });
    if (full && !hasOff) {
      var allWork = w.every(function (r) { return r.kind === 'work'; });
      if (allWork) {
        w[w.length - 1].isLegalHoliday = true;
        w[w.length - 1].notes.push('法定休日労働');
        warnings.push(key + 'の週：休みが1日もありません（' + w[w.length - 1].date + 'を法定休日労働として35%増し）');
      } else {
        warnings.push(key + 'の週：有給はあるが「休」がありません（休日として扱えるかグレー。休を1日入れる運用を推奨）');
      }
    }

    // 時間単価（週ごと）
    var works = w.filter(function (r) { return r.kind === 'work' && r.workedMin > 0; });
    var rate;
    if (staff.type === 'hourly') {
      rate = Number(staff.wage) + allowance / (sched / 60);
    } else if (staff.type === 'monthly') {
      rate = (Number(staff.wage) + allowance) / ((Number(staff.monthlySchedMin) || 1) / 60);
    } else {
      var payTotal = works.length * (Number(staff.wage) + allowance);
      var schedTotal = works.reduce(function (s, r) { return s + Math.min(r.workedMin, sched); }, 0);
      rate = schedTotal > 0 ? payTotal / (schedTotal / 60) : (Number(staff.wage) + allowance) / (sched / 60);
    }

    // 時間外（1日8h超 → 1週40h超の順に数える。法定休日の時間は40hに数えない）
    var weekLegal = 0, prevOver = 0;
    w.forEach(function (r) {
      r.rate = rate;
      if (r.kind !== 'work' || r.workedMin === 0) return;
      if (r.isLegalHoliday) { r.holidayMin = r.workedMin; return; }
      var dailyOT = Math.max(0, r.workedMin - rules.dailyLimitMin);
      weekLegal += r.workedMin - dailyOT;
      var over = Math.max(0, weekLegal - rules.weeklyLimitMin);
      var ot = dailyOT + (over - prevOver);
      prevOver = over;
      var room = Math.max(0, rules.monthlyOvertime60Min - monthOvertime);
      r.overtimeMin = Math.min(ot, room);
      r.overtime60Min = ot - r.overtimeMin;
      monthOvertime += ot;
    });
  });

  // 最低賃金（勤務した日ごと。その日に効いている金額）
  var mwShort = { days: 0, yen: 0, worst: null };
  var mwUsed = null;
  if (staff.pref && minwage) {
    rows.forEach(function (r) {
      if (r.kind !== 'work' || r.workedMin === 0) return;
      var mw = minWageFor(minwage, staff.pref, r.date);
      if (!mw) return;
      mwUsed = mw;
      var hours = Math.min(r.workedMin, sched) / 60, hourly;
      if (staff.type === 'hourly') hourly = Number(staff.wage) + allowance / (sched / 60);
      else if (staff.type === 'monthly') hourly = (Number(staff.wage) + allowance) / ((Number(staff.monthlySchedMin) || 1) / 60);
      else hourly = (Number(staff.wage) + allowance) / hours;
      r.hourlyForMinWage = Math.floor(hourly * 100) / 100;
      if (hourly < mw.yen) {
        r.notes.push('最低賃金割れ');
        mwShort.days++;
        mwShort.yen += (mw.yen - hourly) * hours;
        if (!mwShort.worst || hourly < mwShort.worst.hourly) mwShort.worst = { date: r.date, hourly: hourly, min: mw.yen };
      }
    });
    if (!mwUsed && rows.some(function (r) { return r.kind === 'work'; })) warnings.push(staff.pref + 'の最低賃金のデータがありません（minwage.js の自動更新を確認）');
    if (mwShort.days) {
      warnings.push('最低賃金を下回る日が' + mwShort.days + '日あります（最も低い ' + mwShort.worst.date + '：時給換算' +
        Math.floor(mwShort.worst.hourly) + '円 ＜ ' + staff.pref + 'の最低賃金' + mwShort.worst.min + '円。不足は月約' + Math.ceil(mwShort.yen).toLocaleString() + '円）');
    }
  }
  if (minwage && minwage.ok === false) warnings.push('最低賃金の自動チェックが失敗しています（' + (minwage.checked_at || '') + '）：' + (minwage.error || ''));

  // 3) 支給額
  var t = { base: 0, extraTime: 0, paidLeave: 0, extraDays: 0, overtime: 0, overtime60: 0, holiday: 0, night: 0 };
  var workDays = rows.filter(function (r) { return r.kind === 'work'; }).length;
  var paidDays = rows.filter(function (r) { return r.kind === 'paid'; }).length;
  rows.forEach(function (r) {
    var perMin = r.rate / 60, p = 0;
    if (r.kind === 'paid') {
      if (staff.type !== 'monthly') { p = Number(staff.paidLeavePay) || 0; t.paidLeave += p; }
    } else if (r.kind === 'work') {
      if (staff.type === 'hourly') {
        p = r.workedMin * Number(staff.wage) / 60 + allowance; t.base += p;
      } else {
        if (staff.type === 'daily') { p = Number(staff.wage) + allowance; t.base += p; }
        var beyond = Math.max(0, r.workedMin - sched) * perMin; // 所定を超えた時間の100%分
        t.extraTime += beyond; p += beyond;
      }
      var ot = r.overtimeMin * perMin * rules.overtimeRate;
      var ot60 = r.overtime60Min * perMin * rules.overtime60Rate;
      var hol = r.holidayMin * perMin * rules.holidayRate;
      var ni = r.nightMin * perMin * rules.nightRate;
      t.overtime += ot; t.overtime60 += ot60; t.holiday += hol; t.night += ni;
      p += ot + ot60 + hol + ni;
    }
    r.pay = p;
  });
  if (staff.type === 'monthly') {
    t.base = Number(staff.wage) + allowance;
    var extra = Math.max(0, workDays - (Number(staff.schedDays) || 0));
    t.extraDays = extra * (Number(staff.extraDayPay) || 0);
  }

  var round = {};
  Object.keys(t).forEach(function (k) { round[k] = Math.round(t[k]); });
  var total = 0;
  Object.keys(round).forEach(function (k) { total += round[k]; });

  var sum = function (f) { return rows.reduce(function (s, r) { return s + r[f]; }, 0); };
  var otAll = sum('overtimeMin') + sum('overtime60Min');
  if (otAll > rules.overtimeWarnMin) warnings.push('時間外が月' + kyuyoH_(otAll) + '（36協定の一般的な上限45時間を超えています）');
  if (partialWeeks.length) warnings.push('月をまたぐ週（' + partialWeeks.join('・') + '始まり）は、前月・翌月の分と合わせた40時間・週休の確認が別に必要です');

  rows.forEach(function (r) { delete r.dt; });
  return {
    staff: staff.name || '',
    days: rows,
    summary: {
      workDays: workDays, paidDays: paidDays,
      workedMin: sum('workedMin'), overtimeMin: otAll, overtime60Min: sum('overtime60Min'),
      holidayMin: sum('holidayMin'), nightMin: sum('nightMin')
    },
    pay: round,
    total: total,
    minWage: mwUsed ? { pref: staff.pref, yen: mwUsed.yen, from: mwUsed.from, checkedAt: minwage && minwage.checked_at, shortDays: mwShort.days, shortYen: Math.ceil(mwShort.yen) } : null,
    warnings: warnings
  };
}

function kyuyoH_(min) {
  var h = Math.floor(min / 60), m = min % 60;
  return h + '時間' + (m ? m + '分' : '');
}

/* 1行＝1日のCSV（日付,区分,出勤,退勤,休憩分）を読む。区分は 出勤/有給/休 か work/paid/off */
function parseKintaiCsv(text) {
  var map = { '出勤': 'work', '有給': 'paid', '休': 'off', '公休': 'off', work: 'work', paid: 'paid', off: 'off' };
  return String(text).split(/\r?\n/).map(function (l) { return l.trim(); })
    .filter(function (l) { return l && /^\d{4}[-\/]\d{1,2}[-\/]\d{1,2}/.test(l); })
    .map(function (l) {
      var c = l.split(/[,\t]/).map(function (x) { return x.trim(); });
      return { date: c[0], kind: map[c[1]] || 'work', start: c[2] || '', end: c[3] || '', breakMin: Number(c[4]) || 0 };
    });
}

/* 給与ソフトや会計への受け渡し用：1人1行のCSV */
function toPayrollCsvRow(result) {
  var s = result.summary, p = result.pay;
  return [result.staff, s.workDays, s.paidDays, (s.workedMin / 60).toFixed(2), (s.overtimeMin / 60).toFixed(2),
    (s.holidayMin / 60).toFixed(2), (s.nightMin / 60).toFixed(2), p.base, p.extraTime, p.paidLeave, p.extraDays,
    p.overtime, p.overtime60, p.holiday, p.night, result.total].join(',');
}
var PAYROLL_CSV_HEADER = '氏名,出勤日数,有給日数,実働h,時間外h,休日h,深夜h,基本,所定外100%,有給,追加勤務,時間外割増,60h超割増,休日割増,深夜割増,総支給';

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { calcMonth: calcMonth, minWageFor: minWageFor, parseKintaiCsv: parseKintaiCsv, toPayrollCsvRow: toPayrollCsvRow, PAYROLL_CSV_HEADER: PAYROLL_CSV_HEADER, KYUYO_RULES: KYUYO_RULES };
}
