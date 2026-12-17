// Run: node plan/test/engine.test.js   (no dependencies)
const assert = require('assert');
const E = require('../engine.js');
const { D, M, lara } = require('./lara.js');
const P = lara.price * lara.fx;
const lots = E.lotsOf(lara.grants, P, D.labels(lara));
const person = { salary: 0, salaryUntil: 2026, points: 2.25, otherCapital: 0, savings: 0 };
let n = 0; const t = (name, fn) => { fn(); n++; console.log('ok', name); };

t('Lara holds 950 shares worth 909,150 ILS (matches the brief)', () => {
  assert.strictEqual(lots.reduce((a, l) => a + l.shares, 0), 950);
  assert.strictEqual(Math.round(lots.reduce((a, l) => a + l.gross, 0)), 909150);
});
t('133 shares in 2027 come from 2019 and 2021, tax ~27.4k (live calculator: 83+50, 27,440)', () => {
  const y = E.runPlan(lots, person, { start: 2027, sells: [133] }, P).years[0];
  assert.deepStrictEqual(y.take.map((x, k) => x ? lots[k].label + ':' + x : '').filter(Boolean), ['2019:83', '2021:50']);
  assert.ok(Math.abs(y.tax.total - 27440) < 100, y.tax.total);
});
t('allocation returns whole shares that sum to the request and never exceed a lot', () => {
  for (const N of [1, 7, 50, 333, 949, 950, 2000]) {
    const a = E.allocate(lots, lots.map(l => l.shares), N, '2027-07', P, 228000);
    const s = a.take.reduce((x, y) => x + y, 0);
    assert.strictEqual(s, Math.min(N, 950));
    a.take.forEach((x, k) => { assert.ok(Number.isInteger(x) && x >= 0 && x <= lots[k].shares); });
  }
});
t('lots under 24 months are not sold', () => {
  const a = E.allocate(lots, lots.map(l => l.shares), 950, '2027-01', P, Infinity);   // 2025 grant becomes capital in 2027-03
  assert.strictEqual(a.take[10], 0); assert.strictEqual(a.N, 925);
});
t('selling everything at once costs more tax than spreading it', () => {
  const all = E.runPlan(lots, person, { start: 2027, sells: E.preset('all', lots, person, P, 2027, 10, 1e5) }, P);
  const spread = E.runPlan(lots, person, { start: 2027, sells: E.preset('spread5', lots, person, P, 2027, 10, 1e5) }, P);
  assert.ok(all.totalTax > spread.totalTax + 30000, [all.totalTax, spread.totalTax]);
  assert.strictEqual(all.years[0].fill.overSurtax, true);
});
t('"no surtax" preset keeps every year under the threshold', () => {
  const s = E.preset('noSurtax', lots, person, P, 2027, 10, 1e5);
  const r = E.runPlan(lots, person, { start: 2027, sells: s }, P);
  r.years.forEach(y => assert.ok(!y.fill.overSurtax));
  assert.strictEqual(r.sharesLeft, 0);
});
t('"what you need" preset reaches the net need each year while shares last', () => {
  const s = E.preset('need', lots, person, P, 2027, 10, 100000);
  const r = E.runPlan(lots, person, { start: 2027, sells: s }, P);
  r.years.forEach((y, i) => { if (y.sharesLeft > 0) assert.ok(y.net >= 100000 * Math.pow(1.025, i) - 1, [y.year, y.net]); });
});
t('saleTax: no sale, no tax; salary pushes fruit into higher brackets', () => {
  assert.strictEqual(E.saleTax(0, 0, 0, 0, 2027, 2.25).total, 0);
  const lo = E.saleTax(50000, 0, 0, 0, 2027, 2.25).fruitTax, hi = E.saleTax(50000, 0, 500000, 0, 2027, 2.25).fruitTax;
  assert.ok(hi > lo * 3, [lo, hi]);
});
t('simulation is deterministic and orders the tails sensibly', () => {
  const st = { plan: E.preset('spread5', lots, person, P, 2027, 10, 1e5), hold: Array(10).fill(0) };
  const a = E.simulate(lots, person, 2027, st, P, Object.assign({}, E.SIM, { paths: 400 }));
  const b = E.simulate(lots, person, 2027, st, P, Object.assign({}, E.SIM, { paths: 400 }));
  assert.deepStrictEqual(a, b);
  assert.ok(a.hold[10].p90 > a.plan[10].p90 && a.hold[10].p10 < a.plan[10].p10);
});
t('historical volatility from market.js is in a plausible range', () => {
  const pr = []; let ym = M.START; while (ym <= M.END) { pr.push(M.priceAt(ym)); ym = E.addMonths(ym, 1); }
  const v = E.historicalVol(pr); assert.ok(v > 0.2 && v < 0.4, v);
});
console.log(`\n${n} passed`);
