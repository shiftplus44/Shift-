// 給与計算の自動テスト
// 実行: npm test  （Node.js の標準テストランナーを使用、追加インストール不要）
// js/app.js の給与計算部分をそのまま読み込んで検証するので、
// アプリ側の計算が変わって答えがずれたらテストが失敗します。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const appJs = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const start = appJs.indexOf(" // ===== 給与計算");
const end = appJs.indexOf(" const isFutureTime=");
assert.ok(start >= 0 && end > start, "給与計算コードが見つかりません");
const helpers = appJs.slice(start, end);

// テスト用のデータ。テストごとに中身を差し替えます。
let data;
const type = (id) => data.types.find((t) => t.id === id);
eval(helpers + `
  globalThis.__pay = { isPartTime, hourlyWage, transportPerDay, payPeriod, plannedPay, actualPay, payForSpan };
`);
const { isPartTime, payPeriod, plannedPay, actualPay } = globalThis.__pay;

const baseOrg = {
  hourlyWage: 1200,
  lateNightPremiumRate: 25,
  overtimePremiumRate: 25,
  transportPerDay: 500,
  closingDay: "末日",
};
const types = [
  { id: "day", name: "日勤", start: "09:00", end: "18:00", break: 60, counted: true },
  { id: "long", name: "長時間", start: "09:00", end: "20:00", break: 60, counted: true },
  { id: "night", name: "夜勤", start: "16:00", end: "09:00", break: 120, counted: true },
  { id: "off", name: "公休", start: "", end: "", break: 0, counted: false },
];
const partTimer = { id: "s1", name: "パートさん", employment: "パート", hourlyWage: 1200 };

function setup({ org = {}, shifts = [], attendance = [] } = {}) {
  data = { org: { ...baseOrg, ...org }, types, shifts, attendance };
}

test("基本: 時給1200円・9時〜18時・休憩1時間は給与9600円＋交通費500円", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "day" }] });
  const p = plannedPay(partTimer, "2026-12");
  assert.equal(p.minutes, 480);
  assert.equal(Math.round(p.amount), 9600);
  assert.equal(p.transport, 500);
  assert.equal(Math.round(p.total), 10100);
});

test("残業: 1日10時間勤務は8時間超の2時間に25%割増", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "long" }] });
  const p = plannedPay(partTimer, "2026-12");
  assert.equal(p.overtimeMinutes, 120);
  // 10時間×1200円 + 2時間×300円 = 12600円
  assert.equal(Math.round(p.amount), 12600);
});

test("深夜: 夜勤16時〜翌9時・休憩2時間は深夜割増と残業割増が付く", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "night" }] });
  const p = plannedPay(partTimer, "2026-12");
  assert.equal(p.minutes, 900); // 17時間 - 休憩2時間 = 15時間
  assert.ok(p.lateMinutes > 0, "深夜時間が計算されている");
  assert.ok(p.amount > 15 * 1200, "割増分が上乗せされている");
});

test("交通費: 勤務日数分だけ加算され、公休は数えない", () => {
  setup({
    shifts: [
      { staffId: "s1", date: "2026-12-01", typeId: "day" },
      { staffId: "s1", date: "2026-12-02", typeId: "day" },
      { staffId: "s1", date: "2026-12-03", typeId: "off" },
    ],
  });
  const p = plannedPay(partTimer, "2026-12");
  assert.equal(p.days, 2);
  assert.equal(p.transport, 1000);
});

test("職員別交通費: 0円にすると交通費なし、個別設定が優先される", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "day" }] });
  assert.equal(plannedPay({ ...partTimer, transportPerDay: 0 }, "2026-12").transport, 0);
  assert.equal(plannedPay({ ...partTimer, transportPerDay: 800 }, "2026-12").transport, 800);
});

test("締め日: 15日締めの12月分は11月16日〜12月15日で集計される", () => {
  setup({
    org: { closingDay: "15" },
    shifts: [
      { staffId: "s1", date: "2026-11-16", typeId: "day" },
      { staffId: "s1", date: "2026-12-15", typeId: "day" },
      { staffId: "s1", date: "2026-12-16", typeId: "day" }, // 翌月分なので含めない
    ],
  });
  const period = payPeriod("2026-12");
  assert.equal(period.start, "2026-11-16");
  assert.equal(period.end, "2026-12-15");
  assert.equal(plannedPay(partTimer, "2026-12").days, 2);
});

test("末日締め: その月の1日〜末日で集計される", () => {
  setup({});
  const period = payPeriod("2026-02");
  assert.equal(period.start, "2026-02-01");
  assert.equal(period.end, "2026-02-28");
});

test("実績: 出退勤打刻から給与と交通費を計算する", () => {
  setup({
    attendance: [
      { staffId: "s1", date: "2026-12-01", clockIn: "09:00", clockOut: "18:00", breakMinutes: 60 },
      { staffId: "s1", date: "2026-12-02", clockIn: "09:00", clockOut: "", breakMinutes: 60 }, // 退勤なしは数えない
    ],
  });
  const a = actualPay(partTimer, "2026-12");
  assert.equal(a.days, 1);
  assert.equal(Math.round(a.total), 10100);
});

test("対象限定: 常勤・非常勤は給与計算の対象外", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "day" }] });
  assert.equal(isPartTime({ employment: "パート" }), true);
  assert.equal(isPartTime({ employment: "アルバイト" }), true);
  assert.equal(isPartTime({ employment: "常勤" }), false);
  assert.equal(plannedPay({ ...partTimer, employment: "常勤" }, "2026-12").total, 0);
});

test("時給未設定: 事業所の基本時給が使われる", () => {
  setup({ shifts: [{ staffId: "s1", date: "2026-12-01", typeId: "day" }] });
  const noWage = { id: "s1", employment: "アルバイト" };
  assert.equal(Math.round(plannedPay(noWage, "2026-12").amount), 9600);
});
