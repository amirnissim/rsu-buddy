/* ==========================================================================
   engine.js: the whole calculation behind "התוכנית שלי", in one place
   --------------------------------------------------------------------------
   No DOM here. The page (app.js) and the tests (test/engine.test.js) both use it.

   1. Tax parameters (2026) and the tax on one year's sale.
   2. Lots: each grant at today's price, split into fruit and capital.
   3. allocate(): which lots to sell from, so the fruit share of the sale
      equals the holding average (the site's "blend" rule), capped so the
      fruit stays inside the 20% bracket.
   4. runPlan(): a year-by-year schedule (shares per year) -> per-year
      gross, tax, net, lots used, bracket fill, and what is left.
   5. Presets: ready-made schedules.
   6. simulate(): a range of outcomes (bad / median / good) for the plan
      against "sell everything in the first year" and "hold everything".
      Simulated, not a forecast.

   All amounts are in ILS. The plan view uses today's price for every year
   (stated on the page); only simulate() moves the price.
   ========================================================================== */
(function (root) {
  'use strict';

  /* ---------- 1. Tax (Israel, 2026 values; frozen through 2027, +2.5%/year from 2028) ---------- */
  const TAX = {
    brackets: [[84120, 0.10], [120720, 0.14], [228000, 0.20], [301200, 0.31], [560280, 0.35], [Infinity, 0.47]],
    pointValue: 2904,              // one credit point, per year
    capitalRate: 0.25,
    surtaxThreshold: 721560, surtaxAll: 0.03, surtaxCapital: 0.02,
    niRate: 0.1217, niYearCap: 12 * 51910,   // NI + health: full possible rate up to one annual ceiling (same as the live site)
    frozenThrough: 2027, indexRate: 0.025,
    capBracket: 2,                 // default cap for the fruit: top of the 20% bracket
  };
  const indexFactor = year => year <= TAX.frozenThrough ? 1 : Math.pow(1 + TAX.indexRate, year - TAX.frozenThrough);
  const pos = x => Math.max(0, x);

  function incomeTax(y, f, credits) {
    let t = 0, lo = 0;
    for (const [cap, rate] of TAX.brackets) {
      const hi = cap * f;
      if (y > lo) t += (Math.min(y, hi) - lo) * rate;
      if (y <= hi) break;
      lo = hi;
    }
    return Math.max(0, t - credits);
  }

  /** Tax caused by one year's sale. F = fruit (taxed as work income), G = capital gain, L/K = other work/capital income that year. */
  function saleTax(F, G, L, K, year, points) {
    const f = indexFactor(year), credits = points * TAX.pointValue * f, T = TAX.surtaxThreshold * f;
    const fruitTax = incomeTax(L + F, f, credits) - incomeTax(L, f, credits);
    const ni = TAX.niRate * Math.max(0, Math.min(F, TAX.niYearCap));
    const capTax = TAX.capitalRate * G;
    const surtax = TAX.surtaxAll * (pos(L + K + F + G - T) - pos(L + K - T))
                 + TAX.surtaxCapital * (pos(K + G - T) - pos(K - T));
    return { fruitTax, ni, capTax, surtax, total: fruitTax + ni + capTax + surtax };
  }

  /** Where the year's work income (salary + fruit) lands in the brackets, and how close total income is to the surtax line. */
  function bracketFill(L, F, G, K, year) {
    const f = indexFactor(year);
    const work = L + F, total = L + F + G + K;
    let lo = 0, top = 0;
    const bands = TAX.brackets.map(([cap, rate], i) => {
      const hi = cap * f;
      const filled = Math.max(0, Math.min(work, hi) - lo);
      if (work > lo) top = i;
      const b = { rate, lo, hi, filled };
      lo = hi;
      return b;
    });
    const capHi = TAX.brackets[TAX.capBracket][0] * f;
    return { bands, topRate: TAX.brackets[top][1], work, total, threshold: TAX.surtaxThreshold * f, capHi, roomIn20: pos(capHi - work), overSurtax: total > TAX.surtaxThreshold * f + 0.5 };
  }

  /* ---------- 2. Lots ---------- */
  function addMonths(ym, n) { const [y, m] = String(ym).split('-').map(Number); const t = y * 12 + (m - 1) + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); }

  /** grants: [{date:'YYYY-MM', shares, fps}] (fps = fruit per share, ILS). P = today's price in ILS. */
  function lotsOf(grants, P, labels) {
    return grants.map((g, k) => {
      const fps = Math.max(0, Number(g.fps) || 0), shares = Math.max(0, Math.floor(Number(g.shares) || 0));
      return {
        k, label: labels ? labels[k] : String(g.date).slice(0, 4), date: g.date, shares, fps,
        capitalFrom: addMonths(g.date, 24),
        r: P > 0 ? Math.min(fps, P) / P : 0,
        gross: shares * P, fruit: shares * Math.min(fps, P), capital: shares * pos(P - fps),
      };
    });
  }

  /* ---------- 3. Which lots to sell ---------- */
  /**
   * Sell N whole shares out of `left` (shares remaining per lot), in month saleYM, at price P.
   * Rule: the sale's fruit share = the average of what is left (so the fruit is spread evenly
   * over the years), but not more fruit than `fruitRoom` (top of the 20% bracket minus salary).
   * Only lots past their 24 months are used. Returns integer shares per lot.
   */
  function allocate(lots, left, N, saleYM, P, fruitRoom) {
    const take = lots.map(() => 0);
    const avail = lots.filter(l => l.capitalFrom <= saleYM && left[l.k] > 0);
    const availShares = avail.reduce((a, l) => a + left[l.k], 0);
    N = Math.max(0, Math.min(Math.floor(N), availShares));
    if (!N) return { take, N: 0, availShares, rho: 0, rStar: 0, capped: false };

    const totalLeft = lots.reduce((a, l) => a + left[l.k], 0);
    const rStar = totalLeft ? lots.reduce((a, l) => a + left[l.k] * l.r, 0) / totalLeft : 0;
    const S = N * P;
    let rho = rStar, capped = false;
    if (Number.isFinite(fruitRoom) && rStar * S > fruitRoom) { rho = pos(fruitRoom) / S; capped = true; }
    const rMin = Math.min(...avail.map(l => l.r)), rMax = Math.max(...avail.map(l => l.r));
    rho = Math.min(rMax, Math.max(rMin, rho));

    // Fractional blend of the nearest lot below and above the target, moving outward as lots run out.
    const frac = lots.map(() => 0), rem = left.slice();
    const lows = avail.filter(l => l.r <= rho).sort((a, b) => b.r - a.r);
    const highs = avail.filter(l => l.r > rho).sort((a, b) => a.r - b.r);
    let need = N, li = 0, hi = 0;
    while (need > 1e-9 && (li < lows.length || hi < highs.length)) {
      const a = lows[li], b = highs[hi];
      if (a && b) {
        const wB = (rho - a.r) / (b.r - a.r), nB = need * wB, nA = need - nB;
        const scale = Math.min(1, nB > 0 ? rem[b.k] / nB : 1, nA > 0 ? rem[a.k] / nA : 1);
        frac[b.k] += nB * scale; frac[a.k] += nA * scale; rem[b.k] -= nB * scale; rem[a.k] -= nA * scale; need -= need * scale;
        if (rem[b.k] < 1e-9) hi++;
        if (rem[a.k] < 1e-9) li++;
      } else {
        const g = a || b, x = Math.min(need, rem[g.k]);
        frac[g.k] += x; rem[g.k] -= x; need -= x;
        if (a) li++; else hi++;
      }
    }
    // Whole shares: floor, then hand out the remainder by largest fraction (never above what is left).
    let sum = 0;
    frac.forEach((x, k) => { take[k] = Math.min(left[k], Math.floor(x + 1e-9)); sum += take[k]; });
    const order = frac.map((x, k) => ({ k, d: x - take[k] })).filter(o => o.d > 1e-9).sort((a, b) => b.d - a.d);
    for (const o of order) { if (sum >= N) break; if (take[o.k] < left[o.k]) { take[o.k]++; sum++; } }
    // Rounding can leave a share or two; take them from the lot closest to the target.
    if (sum < N) for (const l of avail.slice().sort((a, b) => Math.abs(a.r - rho) - Math.abs(b.r - rho))) {
      while (sum < N && take[l.k] < left[l.k]) { take[l.k]++; sum++; }
    }
    return { take, N: sum, availShares, rho, rStar, capped };
  }

  /* ---------- 4. The plan ---------- */
  /**
   * person: { salary, salaryUntil, points, otherCapital, savings }
   * plan:   { start: 2027, sells: [shares in year start, start+1, ...] }
   * P: price per share in ILS, used for every year of the plan (today's price).
   */
  function laborFor(person, year) { return year <= (person.salaryUntil || 0) ? (person.salary || 0) : 0; }

  function runPlan(lots, person, plan, P, opts = {}) {
    const left = lots.map(l => l.shares);
    const years = [];
    const saleMonth = opts.saleMonth || '07';
    let cumNet = 0, cumTax = 0, cumGross = 0;
    plan.sells.forEach((want, i) => {
      const year = plan.start + i, ym = year + '-' + saleMonth;
      const L = laborFor(person, year), K = person.otherCapital || 0, f = indexFactor(year);
      const fruitRoom = pos(TAX.brackets[TAX.capBracket][0] * f - L);
      const a = allocate(lots, left, want || 0, ym, P, fruitRoom);
      let F = 0, G = 0;
      a.take.forEach((n, k) => {
        if (!n) return;
        const l = lots[k];
        F += n * Math.min(l.fps, P); G += n * pos(P - l.fps);
        left[k] -= n;
      });
      const gross = a.N * P;
      const tax = saleTax(F, G, L, K, year, person.points ?? 2.25);
      const net = gross - tax.total;
      cumNet += net; cumTax += tax.total; cumGross += gross;
      const sharesLeft = left.reduce((x, y) => x + y, 0);
      const stockLeft = sharesLeft * P;
      const wealth = stockLeft + cumNet + (person.savings || 0);
      years.push({
        year, want: want || 0, shares: a.N, availShares: a.availShares, short: (want || 0) > a.N,
        take: a.take.slice(), rho: a.rho, rStar: a.rStar, capped: a.capped,
        gross, F, G, labor: L, tax, net, rate: gross ? tax.total / gross : 0,
        fill: bracketFill(L, F, G, K, year),
        sharesLeft, stockLeft, cumNet, cumTax, concentration: wealth ? stockLeft / wealth : 0,
      });
    });
    const sharesLeft = left.reduce((x, y) => x + y, 0);
    return { years, left, sharesLeft, totalGross: cumGross, totalTax: cumTax, totalNet: cumNet, rate: cumGross ? cumTax / cumGross : 0 };
  }

  /** Shares needed in one year to reach `netWanted`, given what was sold before (binary search on whole shares). */
  function sharesForNet(lots, person, plan, P, yearIndex, netWanted) {
    const base = plan.sells.slice(0, yearIndex);
    const probe = n => runPlan(lots, person, { start: plan.start, sells: base.concat([n]) }, P).years[yearIndex];
    const maxN = probe(1e9).shares;
    if (probe(maxN).net <= netWanted) return maxN;
    let lo = 0, hi = maxN;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (probe(m).net >= netWanted) hi = m; else lo = m; }
    return hi;
  }

  /** Largest number of shares in one year that keeps the year under a condition (monotone in n). */
  function maxSharesWhere(lots, person, plan, P, yearIndex, ok) {
    const base = plan.sells.slice(0, yearIndex);
    const probe = n => runPlan(lots, person, { start: plan.start, sells: base.concat([n]) }, P).years[yearIndex];
    const maxN = probe(1e9).shares;
    if (ok(probe(maxN))) return maxN;
    let lo = 0, hi = maxN;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (ok(probe(m))) lo = m; else hi = m; }
    return lo;
  }

  /** Sell N shares as early as possible: each year, whatever is past its 24 months, until N are sold. */
  function asap(lots, person, P, start, years, N) {
    const sells = new Array(years).fill(0);
    let left = N;
    for (let i = 0; i < years && left > 0; i++) {
      sells[i] = left;
      const y = runPlan(lots, person, { start, sells }, P).years[i];
      sells[i] = y.shares; left -= y.shares;
    }
    return sells;
  }

  /* ---------- 5. Presets ---------- */
  const PRESETS = {
    all: { name: 'הכל בהקדם' },
    noSurtax: { name: 'מהר, בלי מס יסף' },
    spread5: { name: 'פריסה ל-5 שנים' },
    need: { name: 'רק מה שצריך' },
    half: { name: 'למכור חצי, להחזיק חצי' },
  };

  function preset(id, lots, person, P, start, years, cashNeed) {
    const total = lots.reduce((a, l) => a + l.shares, 0);
    const sells = new Array(years).fill(0);
    const plan = { start, sells };
    // Even split over k years; whatever a year can't sell yet (lots under 24 months) moves to the next year.
    const even = (n, k) => {
      let carry = 0;
      for (let i = 0; i < years; i++) {
        const want = (i < k ? Math.floor(n / k) + (i < n % k ? 1 : 0) : 0) + carry;
        if (!want) continue;
        sells[i] = want;
        const got = runPlan(lots, person, plan, P).years[i].shares;
        sells[i] = got; carry = want - got;
      }
    };
    if (id === 'all') asap(lots, person, P, start, years, total).forEach((n, i) => { sells[i] = n; });
    else if (id === 'spread5') even(total, 5);
    else if (id === 'half') even(Math.round(total / 2), 3);
    else if (id === 'noSurtax') {
      // Each year: as much as possible while total income stays under the surtax line (whole shares; at least one share of progress).
      for (let i = 0; i < years; i++) {
        sells[i] = maxSharesWhere(lots, person, plan, P, i, y => !y.fill.overSurtax);
        if (runPlan(lots, person, plan, P).sharesLeft === 0) break;
      }
    } else if (id === 'need') {
      for (let i = 0; i < years; i++) {
        const want = cashNeed * Math.pow(1.025, i);    // the need grows with inflation (assumed 2.5%)
        sells[i] = sharesForNet(lots, person, plan, P, i, want);
      }
    }
    // Ensure nothing is planned that the lots can't supply in that year.
    const r = runPlan(lots, person, plan, P);
    r.years.forEach((y, i) => { sells[i] = y.shares; });
    return sells;
  }

  /* ---------- 6. Range of outcomes (simulated) ---------- */
  function mulberry32(seed) {
    let a = seed | 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function gauss(rand) { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); }

  /** Annualised volatility of monthly log returns from a price series. */
  function historicalVol(prices) {
    const r = [];
    for (let i = 1; i < prices.length; i++) if (prices[i] > 0 && prices[i - 1] > 0) r.push(Math.log(prices[i] / prices[i - 1]));
    const m = r.reduce((a, b) => a + b, 0) / r.length;
    const v = r.reduce((a, b) => a + (b - m) * (b - m), 0) / (r.length - 1);
    return Math.sqrt(v * 12);
  }

  const SIM = {
    paths: 2000, seed: 7,
    stockMean: 0.0975,   // expected (mean) yearly return of the stock: the "market-required" return used by the live site's calibration
    stockVol: 0.30,      // replaced by the historical value from market.js on the page
    fundMedian: 0.07, fundVol: 0.16, rho: 0.6,   // a global index fund, same as the live site
    checkpoints: [5, 10],
  };

  /** Value after tax of selling everything left, as one sale in `year`. */
  function liquidationNet(lots, left, Pt, person, year) {
    let F = 0, G = 0, V = 0;
    const ym = year + '-07';
    lots.forEach(l => {
      const n = left[l.k]; if (!n) return;
      const v = n * Pt; V += v;
      if (l.capitalFrom > ym) F += v; else { const fr = n * Math.min(l.fps, Pt); F += fr; G += v - fr; }
    });
    if (!V) return 0;
    return V - saleTax(F, G, laborFor(person, year), person.otherCapital || 0, year, person.points ?? 2.25).total;
  }

  /**
   * strategies: { id: sells[] } with the same start year. Each path draws one price path for the stock and
   * one for a global fund; every strategy runs on the same paths. Sales happen mid-year at that year's price;
   * the plan's share counts are kept, so the cash they bring moves with the price. Net proceeds go into the fund.
   * Net worth at a checkpoint = fund after 25% tax on its gain + stock left, valued after tax as if sold the
   * following year + other savings (grown like the fund, untaxed).
   */
  function simulate(lots, person, start, strategies, P0, sim = SIM) {
    const rand = mulberry32(sim.seed);
    const ids = Object.keys(strategies);
    const out = {}; ids.forEach(id => { out[id] = { 5: [], 10: [], conc5: [] }; });
    const muS = Math.log(1 + sim.stockMean) - sim.stockVol * sim.stockVol / 2;
    const muF = Math.log(1 + sim.fundMedian);
    const years = 10, endYear = start + years - 1;            // start..endYear; checkpoint t is end of year start+t-1
    for (let p = 0; p < sim.paths; p++) {
      // Time grid (years from "now" = end of start-1): sale of year y at t = (y - start) + 0.5; checkpoint k at t = k.
      const pts = [];                                           // stock and fund index at t = 0, .5, 1, 1.5, ... 10
      let s = 1, fnd = 1; pts.push([s, fnd]);
      for (let h = 1; h <= years * 2; h++) {
        const z1 = gauss(rand), z2 = sim.rho * z1 + Math.sqrt(1 - sim.rho * sim.rho) * gauss(rand);
        s *= Math.exp(muS * 0.5 + sim.stockVol * Math.sqrt(0.5) * z1);
        fnd *= Math.exp(muF * 0.5 + sim.fundVol * Math.sqrt(0.5) * z2);
        pts.push([s, fnd]);
      }
      for (const id of ids) {
        const sells = strategies[id], left = lots.map(l => l.shares);
        let units = 0, cost = 0;                                 // fund units (in fund-index terms) and cost basis
        for (let i = 0; i < years; i++) {
          const year = start + i, [si, fi] = pts[2 * i + 1], Pt = P0 * si;
          const L = laborFor(person, year), f = indexFactor(year);
          const a = allocate(lots, left, sells[i] || 0, year + '-07', Pt, pos(TAX.brackets[TAX.capBracket][0] * f - L));
          if (a.N) {
            let F = 0, G = 0;
            a.take.forEach((n, k) => { if (n) { const l = lots[k]; F += n * Math.min(l.fps, Pt); G += n * pos(Pt - l.fps); left[k] -= n; } });
            const net = a.N * Pt - saleTax(F, G, L, person.otherCapital || 0, year, person.points ?? 2.25).total;
            units += net / fi; cost += net;
          }
          const k = i + 1;
          if (sim.checkpoints.includes(k)) {
            const [sk, fk] = pts[2 * k], Pk = P0 * sk;
            const fundV = units * fk, fundNet = fundV - TAX.capitalRate * pos(fundV - cost);
            const stockNet = liquidationNet(lots, left, Pk, person, year + 1);
            const sav = (person.savings || 0) * fk;
            out[id][k].push(fundNet + stockNet + sav);
            if (k === 5) { const sg = left.reduce((a, b, j) => a + b, 0) * Pk; out[id].conc5.push(sg / (sg + fundV + sav || 1)); }
          }
        }
      }
    }
    const q = (arr, p) => { const a = arr.slice().sort((x, y) => x - y); const i = (a.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return a[lo] + (a[hi] - a[lo]) * (i - lo); };
    const res = {};
    ids.forEach(id => {
      res[id] = {};
      for (const k of sim.checkpoints) res[id][k] = { p10: q(out[id][k], 0.1), p50: q(out[id][k], 0.5), p90: q(out[id][k], 0.9) };
    });
    return res;
  }

  const E = { TAX, SIM, indexFactor, incomeTax, saleTax, bracketFill, addMonths, lotsOf, allocate, runPlan, laborFor, sharesForNet, maxSharesWhere, PRESETS, preset, asap, historicalVol, simulate, liquidationNet };
  if (typeof module !== 'undefined' && module.exports) module.exports = E; else root.PlanEngine = E;
})(typeof window !== 'undefined' ? window : this);
