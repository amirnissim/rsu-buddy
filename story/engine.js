/* ==========================================================================
   engine.js: the tax and selling model behind "the story of your shares"
   --------------------------------------------------------------------------
   One engine for every figure in the essay. It mirrors the verified model of
   the current calculator (calculator/index.html, version 0.5.2):
     - 2026 Israeli brackets, credit points, 25% capital gains tax, surtax
       (3% on all income above 721,560 + 2% more on capital income above it),
     - national insurance and health tax at the full possible 12.17% on the
       fruit component, up to one annual ceiling (12 x 51,910),
     - lot selection that keeps each sale's fruit share equal to the holding
       average ("blend"), with the fruit capped at the end of the 20% bracket.
   Simplifications made for the essay (stated on the page too):
     - no bracket indexation: every year is taxed with 2026 rules,
     - no other capital income, no spouse, no carried losses.
   Nothing here touches the network. Inputs stay in this browser tab.
   ========================================================================== */
(function () {
  const TAX = {
    brackets: [[84120, 0.10], [120720, 0.14], [228000, 0.20], [301200, 0.31], [560280, 0.35], [Infinity, 0.47]],
    pointValue: 2904, capitalRate: 0.25,
    surtaxThreshold: 721560, surtaxAll: 0.03, surtaxCapital: 0.02,
    niRate: 0.1217, niYearCap: 12 * 51910,
    fruitCeiling: 228000,  // the calculator's default: keep each year's fruit inside the 20% bracket
  };
  const pos = x => Math.max(0, x);

  /** Progressive income tax on work income y, after credits. */
  function incomeTax(y, points) {
    let t = 0, lo = 0;
    for (const [hi, rate] of TAX.brackets) {
      if (y > lo) t += (Math.min(y, hi) - lo) * rate;
      if (y <= hi) break;
      lo = hi;
    }
    return pos(t - points * TAX.pointValue);
  }
  /** Bracket rate that the next shekel of work income lands in (before credits). */
  function bracketAt(y) { for (const [hi, rate] of TAX.brackets) if (y < hi) return rate; return 0.47; }
  /** Work income that the credit points fully cover (tax before credits = credits). */
  function creditCovered(points) {
    const credits = points * TAX.pointValue; let lo = 0, acc = 0;
    for (const [hi, rate] of TAX.brackets) {
      const band = (hi - lo) * rate;
      if (acc + band >= credits) return lo + (credits - acc) / rate;
      acc += band; lo = hi;
    }
    return Infinity;
  }

  /** Tax caused by a sale with fruit F and capital gain G, on top of salary L. */
  function saleTax(F, G, L, points) {
    const T = TAX.surtaxThreshold;
    const fruitTax = incomeTax(L + F, points) - incomeTax(L, points);
    const ni = TAX.niRate * Math.max(0, Math.min(F, TAX.niYearCap));
    const capTax = TAX.capitalRate * G;
    const surtax = TAX.surtaxAll * (pos(L + F + G - T) - pos(L - T)) + TAX.surtaxCapital * (pos(G - T));
    return { fruitTax, ni, capTax, surtax, total: fruitTax + ni + capTax + surtax };
  }

  function addMonths(ym, n) { const [y, m] = ym.split('-').map(Number); const t = y * 12 + (m - 1) + n; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); }

  /** The holding as lots, for a sale in month saleMonth ('YYYY-MM'). left = shares still held per lot. */
  function lots(h, saleMonth, left) {
    const P = h.price * h.fx;
    return h.grants.map((g, k) => {
      const eligibleFrom = addMonths(g.date, 24);
      const eligible = eligibleFrom <= saleMonth;
      return { k, label: g.label, date: g.date, shares: left ? left[k] : g.shares, fps: g.fps,
               r: Math.min(g.fps, P) / P, eligible, eligibleFrom };
    });
  }

  /**
   * Which shares to sell for a gross amount S.
   * strategy: 'blend' (the calculator's rule), 'oldest', 'newest', or 'all' (every lot pro rata,
   * including lots younger than 24 months, which are then taxed entirely as work income).
   * Returns { take[], S, F, G } with fractional shares (shown rounded).
   */
  function allocate(h, left, S, saleMonth, strategy) {
    const P = h.price * h.fx, info = lots(h, saleMonth, left);
    const take = info.map(() => 0);
    const done = () => {
      let Sa = 0, F = 0;
      take.forEach((x, k) => { if (!x) return; Sa += x * P; F += x * P * (info[k].eligible ? info[k].r : 1); });
      return { take, S: Sa, F, G: Sa - F };
    };
    if (S <= 0) return done();
    let need = S / P;
    if (strategy === 'all') {
      const tot = info.reduce((a, g) => a + g.shares, 0); if (tot <= 0) return done();
      const frac = Math.min(1, need / tot);
      info.forEach(g => { take[g.k] = g.shares * frac; });
      return done();
    }
    const avail = info.filter(g => g.eligible && g.shares > 1e-9);
    if (!avail.length) return done();
    if (strategy === 'oldest' || strategy === 'newest') {
      const order = avail.slice().sort((a, b) => strategy === 'oldest' ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date));
      for (const g of order) { if (need <= 1e-9) break; const x = Math.min(need, g.shares); take[g.k] = x; need -= x; }
      return done();
    }
    // blend: target fruit share = average of what is left (all lots), capped by the 20% bracket
    const V = info.reduce((a, g) => a + g.shares * P, 0);
    const rStar = V > 0 ? info.reduce((a, g) => a + g.shares * g.r * P, 0) / V : 0;
    let F = rStar * S;
    const cap = pos(TAX.fruitCeiling - (h.labor || 0));
    if (F > cap) F = cap;
    let rho = F / S;
    const rMin = Math.min(...avail.map(g => g.r)), rMax = Math.max(...avail.map(g => g.r));
    rho = Math.min(Math.max(rho, rMin), rMax);
    const lows = avail.filter(g => g.r <= rho).sort((a, b) => b.r - a.r);
    const highs = avail.filter(g => g.r > rho).sort((a, b) => a.r - b.r);
    const rem = info.map(g => g.shares);
    let li = 0, hi = 0;
    while (need > 1e-9 && (li < lows.length || hi < highs.length)) {
      const a = lows[li], b = highs[hi];
      if (a && b) {
        const wB = (rho - a.r) / (b.r - a.r), nB = need * wB, nA = need - nB;
        const scale = Math.min(1, nB > 0 ? rem[b.k] / nB : 1, nA > 0 ? rem[a.k] / nA : 1);
        take[b.k] += nB * scale; take[a.k] += nA * scale; rem[b.k] -= nB * scale; rem[a.k] -= nA * scale; need -= need * scale;
        if (rem[b.k] < 1e-9) hi++;
        if (rem[a.k] < 1e-9) li++;
      } else {
        const g = a || b, x = Math.min(need, rem[g.k]);
        take[g.k] += x; rem[g.k] -= x; need -= x;
        if (a) li++; else hi++;
      }
    }
    return done();
  }

  function evaluate(h, left, S, saleMonth, strategy) {
    const a = allocate(h, left, S, saleMonth, strategy);
    const tax = saleTax(a.F, a.G, h.labor || 0, h.points ?? 2.25);
    return Object.assign(a, { tax, net: a.S - tax.total });
  }
  function eligibleValue(h, left, saleMonth, strategy) {
    const P = h.price * h.fx;
    return lots(h, saleMonth, left).reduce((a, g) => a + ((strategy === 'all' || g.eligible) ? g.shares * P : 0), 0);
  }
  /** The gross sale that leaves `net` after tax (binary search). */
  function solveForNet(h, left, net, saleMonth, strategy) {
    const Smax = eligibleValue(h, left, saleMonth, strategy);
    const top = evaluate(h, left, Smax, saleMonth, strategy);
    if (net >= top.net) return Object.assign(top, { capped: true });
    let lo = 0, hi = Smax;
    for (let i = 0; i < 48; i++) { const m = (lo + hi) / 2; if (evaluate(h, left, m, saleMonth, strategy).net < net) lo = m; else hi = m; }
    return evaluate(h, left, hi, saleMonth, strategy);
  }

  const total = h => h.grants.reduce((a, g) => a + g.shares, 0);
  const grossValue = h => total(h) * h.price * h.fx;
  const fruitTotal = h => { const P = h.price * h.fx; return h.grants.reduce((a, g) => a + g.shares * Math.min(g.fps, P), 0); };

  function summarize(rows) {
    const t = { S: 0, F: 0, G: 0, net: 0, fruitTax: 0, ni: 0, capTax: 0, surtax: 0, tax: 0 };
    rows.forEach(r => { t.S += r.S; t.F += r.F; t.G += r.G; t.net += r.net; t.fruitTax += r.tax.fruitTax; t.ni += r.tax.ni; t.capTax += r.tax.capTax; t.surtax += r.tax.surtax; t.tax += r.tax.total; });
    return t;
  }

  /** Sell `netPerYear` every year (in July) with a strategy, until nothing is left. Constant price. */
  function planNeed(h, netPerYear, strategy, startYear = 2027) {
    const left = h.grants.map(g => g.shares), rows = [];
    for (let y = startYear; y < startYear + 60 && left.reduce((a, b) => a + b, 0) > 1e-6; y++) {
      const m = y + '-07';
      if (eligibleValue(h, left, m, strategy) <= 0) { rows.push(empty(y)); continue; }
      const r = solveForNet(h, left, netPerYear, m, strategy);
      r.take.forEach((x, k) => { left[k] = Math.max(0, left[k] - x); });
      rows.push(Object.assign(r, { year: y }));
    }
    return { rows, total: summarize(rows) };
  }
  function empty(y) { return { year: y, S: 0, F: 0, G: 0, net: 0, take: [], tax: { fruitTax: 0, ni: 0, capTax: 0, surtax: 0, total: 0 } }; }

  /** Sell everything in N equal gross slices, one per year (July), with the blend rule. N=1 sells it all at once. */
  function planEqual(h, N, startYear = 2027, strategy = 'blend') {
    const left = h.grants.map(g => g.shares), rows = [], P = h.price * h.fx;
    const slice = grossValue(h) / N;
    for (let i = 0; i < N + 3 && left.reduce((a, b) => a + b, 0) > 1e-6; i++) {
      const y = startYear + i, m = y + '-07';
      const last = i >= N - 1;
      const strat = N === 1 ? 'all' : strategy;
      const S = last ? eligibleValue(h, left, m, strat) : Math.min(slice, eligibleValue(h, left, m, strat));
      const r = evaluate(h, left, S, m, strat);
      r.take.forEach((x, k) => { left[k] = Math.max(0, left[k] - x); });
      rows.push(Object.assign(r, { year: y }));
      if (left.reduce((a, b) => a + b, 0) * P < 1) break;
    }
    return { rows, total: summarize(rows), N };
  }
  /** The fewest years of equal selling that reach (within 500 NIS) the lowest total tax, up to 10. */
  function bestSpread(h) {
    const all = [];
    for (let N = 1; N <= 10; N++) all.push(planEqual(h, N));
    const min = Math.min(...all.map(p => p.total.tax));
    const best = all.find(p => p.total.tax <= min + 500);
    return { best, all };
  }

  /* ---------------- futures (simulated, seeded) ---------------- */
  function mulberry32(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function gauss(rand) { let u = 0; while (u === 0) u = rand(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rand()); }
  const MARKET = {
    googMean: 0.0975, googVol: 0.34,   // expected return the current site calibrates to; 1-year implied volatility, 30/11/2026
    fundMedian: 0.07, fundVol: 0.16, rho: 0.6,  // world index fund, same assumptions as the current "future" tool
  };
  /** paths x (years+1) multipliers for GOOG and a world fund. Same seed, same futures. */
  function futures(years = 10, paths = 2000, seed = 11, mk = MARKET) {
    const rand = mulberry32(seed), g = [], f = [];
    const muG = Math.log(1 + mk.googMean) - mk.googVol * mk.googVol / 2, muF = Math.log(1 + mk.fundMedian);
    for (let p = 0; p < paths; p++) {
      const gp = [1], fp = [1];
      for (let t = 1; t <= years; t++) {
        const z1 = gauss(rand), z2 = gauss(rand);
        gp.push(gp[t - 1] * Math.exp(muG + mk.googVol * z1));
        fp.push(fp[t - 1] * Math.exp(muF + mk.fundVol * (mk.rho * z1 + Math.sqrt(1 - mk.rho * mk.rho) * z2)));
      }
      g.push(gp); f.push(fp);
    }
    return { g, f, years, paths };
  }
  function quantile(sorted, q) { const i = (sorted.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i); return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo); }

  /**
   * Run a selling plan on every simulated future (or on one flat future: flatFuture()).
   * plan = { spend(t): net NIS to spend in year t, slice(t): shares (from today's holding) to sell at least in year t }
   * Each year (July): the fund moves with the market; we sell max(slice, what the spending still needs after
   * using the fund) with the blend rule at that year's price and pay the real tax; spending comes from the cash,
   * then from the fund; any surplus goes into the world fund (its cost tracked for the 25% tax).
   * End value = fund after 25% tax on its gain + the shares left, after the tax of selling them over 3 years.
   */
  function runPolicy(h, fut, plan, opts = {}) {
    const years = opts.years || fut.years, nPaths = opts.paths || fut.paths;
    const out = { end: [], googShare5: [], tax: [], deferred: [], short: 0 };
    for (let p = 0; p < nPaths; p++) {
      const left = h.grants.map(g => g.shares);
      let fund = 0, basis = 0, taxPaid = 0, short = false, googAt5 = 0;
      for (let t = 1; t <= years; t++) {
        const hp = Object.assign({}, h, { price: h.price * fut.g[p][t] });
        const P = hp.price * hp.fx, m = (2026 + t) + '-07';
        if (fut.f[p][t - 1] > 0) fund *= fut.f[p][t] / fut.f[p][t - 1];
        const spend = plan.spend(t), sliceS = (plan.slice(t) || 0) * P;
        const Smax = eligibleValue(hp, left, m, 'blend');
        let S = sliceS;
        const stillNeed = pos(spend - fund);
        if (stillNeed > 0) { const r0 = solveFast(hp, left, stillNeed * 1.002, m); if (r0) S = Math.max(S, r0.S); }
        S = Math.min(S, Smax);
        let cash = 0;
        if (S > 0) { const r = evaluate(hp, left, S, m, 'blend'); r.take.forEach((x, k) => { left[k] = Math.max(0, left[k] - x); }); cash = r.net; taxPaid += r.tax.total; }
        cash -= spend;
        if (cash >= 0) { fund += cash; basis += cash; }
        else if (fund + cash >= -1) { const frac = Math.min(1, -cash / fund); basis *= (1 - frac); fund = pos(fund + cash); }
        else { if (fund + cash < -Math.max(50, 0.01 * spend)) short = true; fund = 0; basis = 0; }   // a few shekels short is rounding, not a shortfall
        if (t === 5) { const gv = left.reduce((a, x) => a + x, 0) * P; googAt5 = gv + fund > 0 ? gv / (gv + fund) : 0; }
      }
      const hp = Object.assign({}, h, { price: h.price * fut.g[p][years] });
      let googNet = 0, deferred = 0;
      if (left.reduce((a, x) => a + x, 0) > 1e-6) {
        const hl = Object.assign({}, hp, { grants: h.grants.map((g, k) => Object.assign({}, g, { shares: left[k] })) });
        const fin = planEqual(hl, 3, 2026 + years + 1).total;
        googNet = fin.net; deferred = fin.tax;
      }
      out.deferred.push(deferred);
      out.end.push(googNet + fund - TAX.capitalRate * pos(fund - basis)); out.googShare5.push(googAt5); out.tax.push(taxPaid);
      if (short) out.short++;
    }
    const s = a => a.slice().sort((x, y) => x - y);
    const e = s(out.end), c = s(out.googShare5), tx = s(out.tax);
    return { p10: quantile(e, 0.1), p25: quantile(e, 0.25), p50: quantile(e, 0.5), p75: quantile(e, 0.75), p90: quantile(e, 0.9),
             googShare5: quantile(c, 0.5), taxMedian: quantile(tx, 0.5), deferredMedian: quantile(s(out.deferred), 0.5), shortRate: out.short / nPaths, paths: nPaths };
  }
  /** One future where nothing moves: today's price and a flat fund, to show a plan at today's numbers. */
  function flatFuture(years = 10) { const one = Array(years + 1).fill(1); return { g: [one], f: [one], years, paths: 1 }; }
  /** Gross for a net amount, two fixed-point steps (fast enough to run on thousands of paths). */
  function solveFast(h, left, net, m) {
    const Smax = eligibleValue(h, left, m, 'blend'); if (Smax <= 0) return null;
    let S = Math.min(Smax, net / 0.75), r = evaluate(h, left, S, m, 'blend');
    for (let i = 0; i < 3; i++) { const rate = r.S > 0 ? r.tax.total / r.S : 0.25; S = Math.min(Smax, net / (1 - rate)); r = evaluate(h, left, S, m, 'blend'); }
    return r;
  }

  window.StoryEngine = { TAX, MARKET, incomeTax, bracketAt, creditCovered, saleTax, addMonths, lots, allocate, evaluate, solveForNet,
    eligibleValue, planNeed, planEqual, bestSpread, futures, flatFuture, quantile, runPolicy, total, grossValue, fruitTotal };
})();
