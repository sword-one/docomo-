// 計算エンジンの確認テスト。kyuyo.js を直したら必ず実行する： node kintai/test.js
const assert = require('assert');
const { calcMonth, minWageFor, parseKintaiCsv, toPayrollCsvRow } = require('./kyuyo.js');
const MW = require('./minwage.js');

const daily = { name: 'テスト日給', type: 'daily', wage: 10000, allowance: 3000, schedMin: 480, paidLeavePay: 10000 };
const W = (date, start, end, br = 60) => ({ date, kind: 'work', start, end, breakMin: br });
const OFF = date => ({ date, kind: 'off' });
const PAID = date => ({ date, kind: 'paid' });
let n = 0;
const ok = (name, fn) => { fn(); n++; console.log('OK  ' + name); };

ok('例題：日給13,000円×6日・週44h → 40h超4hの25%＝1,773円（週平均の単価1,772.73円）', () => {
  const r = calcMonth(daily, [
    OFF('2026-10-11'),
    W('2026-10-12', '11:00', '19:00'), W('2026-10-13', '11:00', '19:00'),
    W('2026-10-14', '11:00', '19:00'), W('2026-10-15', '11:00', '19:00'),
    W('2026-10-16', '10:00', '19:00'), W('2026-10-17', '10:00', '19:00')
  ]);
  assert.strictEqual(r.summary.workedMin, 44 * 60);
  assert.strictEqual(r.summary.overtimeMin, 4 * 60);
  assert.strictEqual(r.pay.base, 78000);
  assert.strictEqual(r.pay.overtime, 1773);
  assert.strictEqual(r.total, 79773);
});

ok('40h以内の週は割増なし', () => {
  const r = calcMonth(daily, [OFF('2026-10-04'), W('2026-10-05', '10:00', '19:00'), W('2026-10-06', '10:00', '19:00'), OFF('2026-10-07')]);
  assert.strictEqual(r.summary.overtimeMin, 0);
  assert.strictEqual(r.total, 26000);
});

ok('7日連続出勤の週 → 最後の日（土曜）を法定休日労働として35%', () => {
  const days = ['04', '05', '06', '07', '08', '09', '10'].map(d => W('2026-10-' + d, '10:00', '18:00'));
  const r = calcMonth(daily, days);
  const sat = r.days[6];
  assert.ok(sat.isLegalHoliday);
  assert.strictEqual(r.summary.holidayMin, 7 * 60);
  // 残り6日×7h＝42h → 40h超2h が時間外。単価＝91,000÷49h
  assert.strictEqual(r.summary.overtimeMin, 2 * 60);
  const rate = 91000 / 49;
  assert.strictEqual(r.pay.holiday, Math.round(7 * rate * 0.35));
  assert.strictEqual(r.pay.overtime, Math.round(2 * rate * 0.25));
  assert.ok(r.warnings.some(w => w.includes('休みが1日もありません')));
});

ok('有給をはさんで休が無い週は、割増せず注意だけ出す', () => {
  const days = ['04', '05', '06', '07', '08', '09'].map(d => W('2026-10-' + d, '10:00', '17:00'));
  days.push(PAID('2026-10-10'));
  const r = calcMonth(daily, days);
  assert.strictEqual(r.summary.holidayMin, 0);
  assert.strictEqual(r.pay.paidLeave, 10000);
  assert.ok(r.warnings.some(w => w.includes('グレー')));
});

ok('1日9h（所定8h）→ 1hの100%分＋25%', () => {
  const r = calcMonth(daily, [OFF('2026-10-04'), W('2026-10-05', '09:00', '19:00')]);
  assert.strictEqual(r.summary.overtimeMin, 60);
  assert.strictEqual(r.pay.extraTime, Math.round(13000 / 8));
  assert.strictEqual(r.pay.overtime, Math.round(13000 / 8 * 0.25));
});

ok('深夜（22時以降）は25%増し', () => {
  const r = calcMonth({ name: '時給', type: 'hourly', wage: 1200, schedMin: 300 }, [W('2026-10-05', '18:00', '23:00', 0)]);
  assert.strictEqual(r.summary.nightMin, 60);
  assert.strictEqual(r.pay.base, 6000);
  assert.strictEqual(r.pay.night, 300);
  assert.strictEqual(r.total, 6300);
});

ok('休憩不足の注意（実働6h超で45分未満）', () => {
  const r = calcMonth(daily, [W('2026-10-05', '10:00', '17:30', 30)]);
  assert.ok(r.warnings.some(w => w.includes('休憩')));
});

ok('月給：所定日数を超えた出勤は追加日給', () => {
  const staff = { name: '月給', type: 'monthly', wage: 250000, allowance: 0, schedMin: 480, monthlySchedMin: 168 * 60, schedDays: 2, extraDayPay: 12000 };
  const r = calcMonth(staff, [OFF('2026-10-04'), W('2026-10-05', '10:00', '18:00'), W('2026-10-06', '10:00', '18:00'), W('2026-10-07', '10:00', '18:00')]);
  assert.strictEqual(r.pay.base, 250000);
  assert.strictEqual(r.pay.extraDays, 12000);
  assert.strictEqual(r.total, 262000);
});

ok('月60h超の時間外は50%', () => {
  const days = [];
  for (let d = 1; d <= 28; d++) {
    const ds = '2026-02-' + String(d).padStart(2, '0');
    const dow = new Date(2026, 1, d).getDay();
    days.push(dow === 0 ? OFF(ds) : W(ds, '08:00', '20:00')); // 実働11h（3h時間外/日）
  }
  const r = calcMonth({ name: '長時間', type: 'hourly', wage: 1000, schedMin: 480 }, days);
  assert.ok(r.summary.overtime60Min > 0);
  assert.strictEqual(r.summary.overtimeMin - r.summary.overtime60Min, 60 * 60);
  assert.ok(r.warnings.some(w => w.includes('45時間')));
});

ok('CSVの読み込みと給与CSVの出力', () => {
  const days = parseKintaiCsv('日付,区分,出勤,退勤,休憩分\n2026/10/05,出勤,10:00,19:00,60\n2026-10-06,有給\n2026-10-07,休');
  assert.strictEqual(days.length, 3);
  assert.deepStrictEqual(days.map(d => d.kind), ['work', 'paid', 'off']);
  const r = calcMonth(daily, days);
  assert.strictEqual(r.total, 23000);
  assert.ok(toPayrollCsvRow(r).endsWith(',23000'));
});

ok('最低賃金：発効日の前日までは旧金額、当日から新金額', () => {
  assert.strictEqual(minWageFor(MW, '愛知県', '2026-09-30').yen, 1140);
  assert.strictEqual(minWageFor(MW, '愛知', '2026-10-01').yen, 1195);
  assert.strictEqual(minWageFor(MW, '三重県', '2026-12-11').yen, 1143);
  assert.strictEqual(minWageFor(MW, '沖縄', '2026-12-11'), null);
});

ok('最低賃金：日給10,000円・8h（時給1,250円）は愛知1,195円を上回る → 注意なし', () => {
  const r = calcMonth({ ...daily, allowance: 0, pref: '愛知' }, [W('2026-10-05', '10:00', '19:00')], undefined, MW);
  assert.ok(!r.warnings.some(w => w.includes('最低賃金')));
  assert.strictEqual(r.minWage.yen, 1195);
});

ok('最低賃金：日給9,000円・8h（時給1,125円）は10/1から愛知1,195円を下回る（9/30は1,140円でも下回る）', () => {
  const staff = { name: '割れ', type: 'daily', wage: 9000, allowance: 0, schedMin: 480, pref: '愛知' };
  const r = calcMonth(staff, [W('2026-09-30', '10:00', '19:00'), W('2026-10-01', '10:00', '19:00')], undefined, MW);
  assert.strictEqual(r.minWage.shortDays, 2);
  assert.strictEqual(r.minWage.shortYen, Math.ceil((1140 - 1125) * 8 + (1195 - 1125) * 8));
  assert.ok(r.warnings.some(w => w.includes('最低賃金を下回る日が2日')));
});

ok('最低賃金：時給1,150円は三重（1,143円）なら可、愛知（1,195円）なら割れ', () => {
  const s = pref => ({ name: '時給', type: 'hourly', wage: 1150, schedMin: 480, pref });
  const d = [W('2026-11-02', '10:00', '19:00')];
  assert.strictEqual(calcMonth(s('三重'), d, undefined, MW).minWage.shortDays, 0);
  assert.strictEqual(calcMonth(s('愛知'), d, undefined, MW).minWage.shortDays, 1);
});

ok('最低賃金：自動チェックが失敗していたら注意を出す', () => {
  const bad = { ...MW, ok: false, error: 'テスト' };
  const r = calcMonth({ ...daily, pref: '愛知' }, [W('2026-10-05', '10:00', '19:00')], undefined, bad);
  assert.ok(r.warnings.some(w => w.includes('自動チェックが失敗')));
});

console.log(`\n全${n}件 OK`);
