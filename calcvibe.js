/* CalcVibe shared helpers — single source of truth for all calculators.
   Loaded on every page before the page-specific <script>. */
(function () {
  'use strict';

  /* ---- Number formatting (SA convention: space thousands separator) ---- */

  // Format a Rand amount, e.g. fmtR(1234.5) -> "R 1 234.50", fmtR(1234.5, 0) -> "R 1 235"
  function fmtR(n, dp) {
    dp = (dp === undefined) ? 2 : dp;
    var num = Number(n);
    if (!isFinite(num)) num = 0;
    var sign = num < 0 ? '− ' : ''; // proper minus sign
    var parts = Math.abs(num).toFixed(dp).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return sign + 'R ' + parts.join('.');
  }

  // Same as fmtR but always prefixed with a minus (for deduction rows)
  function fmtRdeduct(n, dp) { return '− ' + fmtR(Math.abs(Number(n) || 0), dp); }
  // Same as fmtR but always prefixed with a plus (for credit rows)
  function fmtRcredit(n, dp) { return '+ ' + fmtR(Math.abs(Number(n) || 0), dp); }

  // Parse a user-typed money string ("R 1 500 000", "1,500,000") into a number
  function parseVal(s) {
    return parseFloat(String(s == null ? '' : s).replace(/[^0-9.\-]/g, '')) || 0;
  }

  // Format a number for display inside an input field (grouped, no R, keeps decimals)
  function fmtVal(n) {
    var num = Number(n) || 0;
    var parts = String(num).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    return parts.join('.');
  }

  /* ---- SARS figures: ONE table for every calculator ----
     2026/27 tax year (1 March 2026 – 28 February 2027), checked on sars.gov.za
     on 3 December 2026; retirement deduction cap corrected to R430 000 on
     5 December 2026 (SARS "Budget 2026 Frequently Asked Questions"). Update
     this block every year after the Budget (late February) and every page
     picks it up. Also read SARS's Budget FAQ page: not every change is on
     the tax-rates pages. */
  var TAX = {
    year: '2026/27',
    yearLong: '2026/2027',
    yearSpaced: '2026 / 2027',
    checked: 'December 2026',
    // Individuals: tax = base + rate × (taxable income − from)
    brackets: [
      { from: 0,       upTo: 245100,   base: 0,      rate: 0.18 },
      { from: 245100,  upTo: 383100,   base: 44118,  rate: 0.26 },
      { from: 383100,  upTo: 530200,   base: 79998,  rate: 0.31 },
      { from: 530200,  upTo: 695800,   base: 125599, rate: 0.36 },
      { from: 695800,  upTo: 887000,   base: 185215, rate: 0.39 },
      { from: 887000,  upTo: 1878600,  base: 259783, rate: 0.41 },
      { from: 1878600, upTo: Infinity, base: 666339, rate: 0.45 }
    ],
    rebates: { primary: 17820, secondary: 9765, tertiary: 3249 },
    thresholds: { under65: 99000, '65to74': 153250, '75plus': 171300 },
    // Medical scheme fees tax credit, per month
    medCredit: { main: 376, firstDependant: 376, additional: 254 },
    // UIF: 1% employee (+1% employer), monthly remuneration ceiling since 1 June 2021
    uif: { rate: 0.01, ceiling: 17712 },
    // Retirement fund contributions: deductible up to 27.5% of income, capped per year
    retirementDeduction: { pct: 0.275, cap: 430000 }, // cap raised from R350 000 in Budget 2026
    // Transfer duty on property: table in force from 1 April 2025, unchanged from 1 April 2026
    // Tax-free savings accounts: annual limit raised from R36 000 on 1 March 2026 (SARS Tax Free
    // Investments page); 40% tax on contributions above either limit. Growth doesn't count.
    tfsa: { annual: 46000, lifetime: 500000, penaltyRate: 0.40 },
    // Two-pot retirement system (from 1 September 2024): savings-component withdrawals are added
    // to your income and taxed at your marginal rate; at least R2 000, once per tax year.
    twoPot: { minWithdrawal: 2000, seedPct: 0.10, seedMax: 30000, start: '1 September 2024' },
    // Retirement fund lump sums (SARS "Retirement Lump Sum Benefits" page, 2027 tax year: no
    // changes; checked 5 December 2026). Cumulative: tax on a lump sum = table(it + all earlier
    // lump sums) - table(earlier lump sums). These tables don't apply to two-pot savings withdrawals.
    lumpSum: {
      // On retirement, death, retrenchment (and severance pay from an employer)
      retirement: [
        { from: 0,       upTo: 550000,   base: 0,      rate: 0 },
        { from: 550000,  upTo: 770000,   base: 0,      rate: 0.18 },
        { from: 770000,  upTo: 1155000,  base: 39600,  rate: 0.27 },
        { from: 1155000, upTo: Infinity, base: 143550, rate: 0.36 }
      ],
      // On withdrawal before retirement (resigning, leaving the fund, divorce assignment)
      withdrawal: [
        { from: 0,       upTo: 27500,    base: 0,      rate: 0 },
        { from: 27500,   upTo: 726000,   base: 0,      rate: 0.18 },
        { from: 726000,  upTo: 1089000,  base: 125730, rate: 0.27 },
        { from: 1089000, upTo: Infinity, base: 223740, rate: 0.36 }
      ]
    },
    transferDutyFrom: '1 April 2025',
    transferDuty: [
      { from: 0,        upTo: 1210000,  base: 0,       rate: 0 },
      { from: 1210000,  upTo: 1663800,  base: 0,       rate: 0.03 },
      { from: 1663800,  upTo: 2329300,  base: 13614,   rate: 0.06 },
      { from: 2329300,  upTo: 2994800,  base: 53544,   rate: 0.08 },
      { from: 2994800,  upTo: 13310000, base: 106784,  rate: 0.11 },
      { from: 13310000, upTo: Infinity, base: 1241456, rate: 0.13 }
    ],

    /* The tax year before, ONLY for "compared with last year" figures (the
       /salary-after-tax pages). 2025/26 (1 March 2025 – 28 February 2026),
       checked on sars.gov.za on 5 December 2026. Each Budget: move the current
       year's figures down here, then put the new year's figures above. */
    previous: {
      year: '2025/26',
      yearLong: '2025/2026',
      brackets: [
        { from: 0,       upTo: 237100,   base: 0,      rate: 0.18 },
        { from: 237100,  upTo: 370500,   base: 42678,  rate: 0.26 },
        { from: 370500,  upTo: 512800,   base: 77362,  rate: 0.31 },
        { from: 512800,  upTo: 673000,   base: 121475, rate: 0.36 },
        { from: 673000,  upTo: 857900,   base: 179147, rate: 0.39 },
        { from: 857900,  upTo: 1817000,  base: 251258, rate: 0.41 },
        { from: 1817000, upTo: Infinity, base: 644489, rate: 0.45 }
      ],
      rebates: { primary: 17235, secondary: 9444, tertiary: 3145 },
      thresholds: { under65: 95750, '65to74': 148217, '75plus': 165689 },
      medCredit: { main: 364, firstDependant: 364, additional: 246 },
      uif: { rate: 0.01, ceiling: 17712 },
      retirementDeduction: { pct: 0.275, cap: 350000 },
      tfsa: { annual: 36000, lifetime: 500000, penaltyRate: 0.40 }
    }
  };

  function bandFor(table, amount) {
    for (var i = table.length - 1; i >= 0; i--) {
      if (amount > table[i].from) return table[i];
    }
    return table[0];
  }

  /* The tax helpers below use the current year (TAX). Pass TAX.previous as the
     last argument to get last year's figures instead. */

  // Tax on a year's taxable income, before rebates
  function taxBeforeRebates(annualTaxable, t) {
    t = t || TAX;
    var a = Math.max(0, Number(annualTaxable) || 0);
    var b = bandFor(t.brackets, a);
    return b.base + (a - b.from) * b.rate;
  }

  // Total rebate for an age bracket: 'under65' | '65to74' | '75plus'
  function rebateFor(age, t) {
    t = t || TAX;
    var r = t.rebates.primary;
    if (age === '65to74' || age === '75plus') r += t.rebates.secondary;
    if (age === '75plus') r += t.rebates.tertiary;
    return r;
  }

  // Medical aid tax credit per MONTH for the number of people on the medical aid
  function medCreditMonthly(members, t) {
    t = t || TAX;
    var m = parseInt(members, 10) || 0;
    if (m <= 0) return 0;
    if (m === 1) return t.medCredit.main;
    return t.medCredit.main + t.medCredit.firstDependant + t.medCredit.additional * (m - 2);
  }

  // Deductible retirement contributions for a year (27.5% of income, capped)
  function retirementDeductible(annualContribution, annualIncome, t) {
    t = t || TAX;
    var limit = Math.min(t.retirementDeduction.pct * Math.max(0, annualIncome), t.retirementDeduction.cap);
    return Math.min(Math.max(0, annualContribution), limit);
  }

  // Tax on a retirement fund lump sum. kind: 'retirement' or 'withdrawal'. earlier: the total of
  // lump sums (and severance benefits) already taxed, which push this one into higher rates.
  function lumpSumTax(amount, earlier, kind, t) {
    t = t || TAX;
    var table = t.lumpSum[kind === 'withdrawal' ? 'withdrawal' : 'retirement'];
    var onTable = function (a) { a = Math.max(0, a); var b = bandFor(table, a); return b.base + (a - b.from) * b.rate; };
    var prev = Math.max(0, Number(earlier) || 0), x = Math.max(0, Number(amount) || 0);
    return onTable(prev + x) - onTable(prev);
  }

  function uifMonthly(monthlyGross, t) {
    t = t || TAX;
    return Math.min(Math.max(0, monthlyGross), t.uif.ceiling) * t.uif.rate;
  }

  /* Everything about one monthly salary: PAYE, UIF and take-home, plus each step
     of the sum (per month unless the name says annual). Used by the Salary Tax
     Calculator and the /salary-after-tax pages, so they always agree.
     opts: { age: 'under65' | '65to74' | '75plus', members: people on medical aid,
             retirementPct: % of salary to a retirement fund, premium: medical aid
             premium per month (lowers take-home, not tax) } */
  /* Income tax for a whole tax year on a given taxable income, after the age rebate
     and the medical aid tax credits (which can bring tax down to R 0, not below).
     age: 'under65' | '65to74' | '75plus'; members: people on the medical aid. */
  function annualTax(annualTaxable, age, members, t) {
    t = t || TAX;
    var afterRebate = Math.max(0, taxBeforeRebates(annualTaxable, t) - rebateFor(age || 'under65', t));
    return Math.max(0, afterRebate - medCreditMonthly(members, t) * 12);
  }

  /* ---- South African public holidays (Public Holidays Act 36 of 1994) ----
     Twelve holidays a year; Good Friday and Family Day follow Easter. Whenever a public
     holiday falls on a Sunday, the Monday after it is a public holiday too. One-off days
     declared by the President (elections, special days) must be added to SPECIAL_HOLIDAYS
     when they are announced. Checked against gov.za/about-sa/public-holidays, 5 Dec 2026. */
  var SPECIAL_HOLIDAYS = [
    { date: '2016-08-03', name: 'Local government elections' },
    { date: '2019-05-08', name: 'National and provincial elections' },
    { date: '2021-11-01', name: 'Local government elections' },
    { date: '2022-12-27', name: 'Special public holiday' },
    { date: '2023-12-15', name: 'Special public holiday' },
    { date: '2024-05-29', name: 'National and provincial elections' }
  ];
  var FIXED_HOLIDAYS = [
    [1, 1, "New Year's Day"], [3, 21, 'Human Rights Day'], [4, 27, 'Freedom Day'],
    [5, 1, "Workers' Day"], [6, 16, 'Youth Day'], [8, 9, "National Women's Day"],
    [9, 24, 'Heritage Day'], [12, 16, 'Day of Reconciliation'], [12, 25, 'Christmas Day'],
    [12, 26, 'Day of Goodwill']
  ];

  // Dates as 'YYYY-MM-DD' strings; arithmetic in UTC so time zones never shift a day
  function isoDate(t) { return new Date(t).toISOString().slice(0, 10); }
  function utc(y, m, d) { return Date.UTC(y, m - 1, d); }
  var DAY_MS = 86400000;

  // Easter Sunday (Gregorian calendar, "anonymous" algorithm) as a UTC timestamp
  function easterSunday(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
    var f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return utc(y, month, day);
  }

  // All public holidays in a calendar year: [{ date: 'YYYY-MM-DD', name, observed }], sorted
  function publicHolidays(year) {
    var list = FIXED_HOLIDAYS.map(function (h) { return { t: utc(year, h[0], h[1]), name: h[2], observed: false }; });
    var easter = easterSunday(year);
    list.push({ t: easter - 2 * DAY_MS, name: 'Good Friday', observed: false });
    list.push({ t: easter + DAY_MS, name: 'Family Day', observed: false });
    var taken = {};
    list.forEach(function (h) { taken[h.t] = true; });
    list.slice().forEach(function (h) {
      if (new Date(h.t).getUTCDay() === 0) {
        var monday = h.t + DAY_MS;
        if (!taken[monday]) { list.push({ t: monday, name: h.name + ' (observed)', observed: true }); taken[monday] = true; }
      }
    });
    SPECIAL_HOLIDAYS.forEach(function (s) {
      if (s.date.slice(0, 4) === String(year)) {
        var p = s.date.split('-');
        var t = utc(+p[0], +p[1], +p[2]);
        if (!taken[t]) { list.push({ t: t, name: s.name, observed: false }); taken[t] = true; }
      }
    });
    list.sort(function (x, y) { return x.t - y.t; });
    return list.map(function (h) { return { date: isoDate(h.t), name: h.name, observed: h.observed }; });
  }

  // Age in years -> the rebate bracket SARS uses
  function ageBracket(years) {
    var y = Number(years) || 0;
    return y >= 75 ? '75plus' : y >= 65 ? '65to74' : 'under65';
  }

  function monthlyPay(monthlyGross, opts, t) {
    t = t || TAX;
    opts = opts || {};
    var age = opts.age || 'under65';
    var members = opts.members || 0;
    var premium = opts.premium || 0;
    var annualGross = monthlyGross * 12;
    var retMonthly = monthlyGross * (opts.retirementPct || 0) / 100;
    var annualRet = retMonthly * 12;
    var deductible = retirementDeductible(annualRet, annualGross, t);
    var annualTaxable = annualGross - deductible;
    var band = bandFor(t.brackets, Math.max(0, annualTaxable));
    var beforeRebates = taxBeforeRebates(annualTaxable, t);
    var rebate = rebateFor(age, t);
    var annualAfterRebate = Math.max(0, beforeRebates - rebate);
    var payeBeforeCredit = annualAfterRebate / 12;
    var medCredit = medCreditMonthly(members, t);
    var paye = Math.max(0, payeBeforeCredit - medCredit);
    var uif = uifMonthly(monthlyGross, t);
    var net = Math.max(0, monthlyGross - retMonthly - paye - uif - premium);
    return { monthlyGross: monthlyGross, annualGross: annualGross, retMonthly: retMonthly,
             annualRet: annualRet, deductible: deductible, annualTaxable: annualTaxable, band: band,
             beforeRebates: beforeRebates, rebate: rebate, annualAfterRebate: annualAfterRebate,
             payeBeforeCredit: payeBeforeCredit, medCredit: medCredit, paye: paye, uif: uif,
             premium: premium, net: net, members: parseInt(members, 10) || 0, age: age };
  }

  function transferDuty(price) {
    var p = Math.max(0, Number(price) || 0);
    var b = bandFor(TAX.transferDuty, p);
    return b.base + (p - b.from) * b.rate;
  }

  TAX.uif.maxMonthly = TAX.uif.ceiling * TAX.uif.rate; // R177.12
  TAX.previous.uif.maxMonthly = TAX.previous.uif.ceiling * TAX.previous.uif.rate;

  // 0.275 -> "27.5%", 0.18 -> "18%"
  function fmtPct(v) {
    var n = Math.round(Number(v) * 1000) / 10;
    return (n % 1 === 0 ? n.toFixed(0) : n.toFixed(1)) + '%';
  }

  /* Page text that quotes a SARS figure uses <span data-tax="rebates.primary">R 17 820</span>.
     The HTML keeps the current value (for readers without JavaScript); this refreshes it
     from the table above so the words never drift from the maths.
     data-fmt: "pct" (0.18 -> 18%), "R2" (2 decimals), "perMonth" (÷ 12), default rand. */
  function fillTaxFigures(root) {
    root = root || document;
    var els = root.querySelectorAll('[data-tax]');
    Array.prototype.forEach.call(els, function (el) {
      var path = el.getAttribute('data-tax').split('.');
      var v = TAX;
      for (var i = 0; i < path.length && v != null; i++) v = v[path[i]];
      if (v == null) return;
      var f = el.getAttribute('data-fmt');
      if (typeof v !== 'number') el.textContent = v;
      else if (f === 'pct') el.textContent = fmtPct(v);
      else if (f === 'R2') el.textContent = fmtR(v, 2);
      else if (f === 'perMonth') el.textContent = fmtR(v / 12, 0);
      else el.textContent = fmtR(v, 0);
    });
  }

  /* ---- Unified money inputs ----
     Any <input class="js-money"> becomes a numeric text field that groups digits
     on blur, shows the raw number on focus, and calls the page's calculate() live. */
  function attachMoneyInputs(root) {
    root = root || document;
    var fields = root.querySelectorAll('input.js-money');
    Array.prototype.forEach.call(fields, function (el) {
      el.setAttribute('inputmode', 'numeric');
      el.setAttribute('autocomplete', 'off');
      // Format whatever value is already in the field on page load
      var initRaw = el.value.trim();
      if (initRaw !== '') el.value = fmtVal(parseVal(initRaw));
      el.addEventListener('focus', function () {
        var v = parseVal(el.value);
        el.value = v ? String(v) : '';
      });
      el.addEventListener('blur', function () {
        var raw = el.value.trim();
        el.value = raw === '' ? '' : fmtVal(parseVal(raw));
        runCalculate();
      });
      el.addEventListener('input', runCalculate);
    });
  }

  function runCalculate() {
    if (typeof window.calculate === 'function') window.calculate();
  }

  /* ---- Copy to clipboard ---- */
  function copyText(text, btn) {
    var done = function () { flashCopied(btn); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(function () { legacyCopy(text, done); });
    } else {
      legacyCopy(text, done);
    }
  }

  function legacyCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'absolute';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function flashCopied(btn) {
    if (!btn) return;
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.classList.add('is-copied');
    btn.textContent = 'Copied ✓';
    setTimeout(function () {
      btn.classList.remove('is-copied');
      btn.textContent = btn.dataset.label;
    }, 1600);
  }

  // Copy the text of a result element, e.g. <button onclick="CalcVibe.copyResult('resNetPay', this)">
  function copyResult(targetId, btn) {
    var el = document.getElementById(targetId);
    if (el) copyText(el.textContent.replace(/\s+/g, ' ').trim(), btn);
  }

  /* ---- Shareable URL ----
     Inputs/selects marked with data-share are encoded into the query string so a
     calculated scenario can be bookmarked or shared. */
  function buildShareUrl() {
    var params = new URLSearchParams();
    var els = document.querySelectorAll('[data-share]');
    Array.prototype.forEach.call(els, function (el) {
      if (el.type === 'checkbox') {
        if (el.checked) params.set(el.id, '1');
        return;
      }
      var val = el.classList.contains('js-money') ? parseVal(el.value) : el.value;
      if (val !== '' && val != null) params.set(el.id, val);
    });
    var base = location.origin + location.pathname;
    var qs = params.toString();
    return qs ? base + '?' + qs : base;
  }

  function copyShareLink(btn) { copyText(buildShareUrl(), btn); }

  // Apply ?params from the URL back onto the inputs on load. Returns true if any applied.
  function applyShareParams() {
    var params = new URLSearchParams(location.search);
    var applied = false;
    params.forEach(function (val, key) {
      var el = document.getElementById(key);
      if (!el || !el.hasAttribute('data-share')) return;
      if (el.type === 'checkbox') {
        el.checked = (val === '1' || val === 'true');
      } else {
        el.value = el.classList.contains('js-money') ? fmtVal(parseVal(val)) : val;
      }
      // Fire the page's own handlers so sliders, tooltips, and calc stay in sync
      var evt = (el.tagName === 'SELECT' || el.type === 'checkbox') ? 'change' : 'input';
      el.dispatchEvent(new Event(evt, { bubbles: true }));
      applied = true;
    });
    return applied;
  }

  /* ---- Accordion (accessible) ---- */
  function toggleAccordion(id) {
    var a = document.getElementById(id);
    if (!a) return;
    var open = a.classList.toggle('open');
    var header = a.querySelector('.accordion-header');
    if (header) header.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  /* ---- Accessible accordions ----
     Enhances existing .accordion-header elements (which keep their inline onclick)
     with role, focusability, keyboard support and aria-expanded sync. */
  function initAccordions(root) {
    root = root || document;
    var headers = root.querySelectorAll('.accordion-header');
    Array.prototype.forEach.call(headers, function (h) {
      if (!h.hasAttribute('role')) h.setAttribute('role', 'button');
      if (!h.hasAttribute('tabindex')) h.setAttribute('tabindex', '0');
      var open = h.closest('.accordion') && h.closest('.accordion').classList.contains('open');
      h.setAttribute('aria-expanded', open ? 'true' : 'false');
      h.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
          e.preventDefault();
          h.click();
        }
      });
    });
  }

  /* ---- FAQ labels for search engines ----
     Turns the visible questions in a .cv-faq panel into FAQPage structured data,
     read AFTER fillTaxFigures so the answers quote the current SARS figures and
     never need editing at Budget time. Skipped if the page already has FAQPage
     data written into its HTML (the generated /salary-after-tax pages do). */
  function addFaqSchema() {
    var items = document.querySelectorAll('.cv-faq details');
    if (!items.length) return;
    var existing = document.querySelectorAll('script[type="application/ld+json"]');
    for (var i = 0; i < existing.length; i++) {
      if (existing[i].textContent.indexOf('"FAQPage"') !== -1) return;
    }
    var clean = function (el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
    var qa = [];
    Array.prototype.forEach.call(items, function (d) {
      var q = clean(d.querySelector('summary'));
      var a = Array.prototype.map.call(d.querySelectorAll('p'), clean).join(' ');
      if (q && a) qa.push({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } });
    });
    if (!qa.length) return;
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.textContent = JSON.stringify({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: qa });
    document.head.appendChild(s);
  }

  /* ---- Init ---- */
  document.addEventListener('DOMContentLoaded', function () {
    fillTaxFigures();
    addFaqSchema();
    attachMoneyInputs();
    initAccordions();
    if (applyShareParams()) runCalculate();
  });

  // Public API
  window.CalcVibe = {
    fmtR: fmtR,
    fmtRdeduct: fmtRdeduct,
    fmtRcredit: fmtRcredit,
    parseVal: parseVal,
    fmtVal: fmtVal,
    copyText: copyText,
    copyResult: copyResult,
    buildShareUrl: buildShareUrl,
    copyShareLink: copyShareLink,
    toggleAccordion: toggleAccordion,
    TAX: TAX,
    fmtPct: fmtPct,
    taxBand: function (annualTaxable, t) { return bandFor((t || TAX).brackets, Math.max(0, Number(annualTaxable) || 0)); },
    taxBeforeRebates: taxBeforeRebates,
    rebateFor: rebateFor,
    medCreditMonthly: medCreditMonthly,
    retirementDeductible: retirementDeductible,
    lumpSumTax: lumpSumTax,
    lumpSumBand: function (amount, kind, t) { return bandFor((t || TAX).lumpSum[kind === 'withdrawal' ? 'withdrawal' : 'retirement'], Math.max(0, Number(amount) || 0)); },
    uifMonthly: uifMonthly,
    monthlyPay: monthlyPay,
    annualTax: annualTax,
    ageBracket: ageBracket,
    publicHolidays: publicHolidays,
    easterSunday: function (y) { return isoDate(easterSunday(y)); },
    transferDuty: transferDuty
  };

  // Back-compat globals so existing inline handlers keep working
  window.fmtR = fmtR;
  window.parseVal = parseVal;
  window.fmtVal = fmtVal;
  window.toggleAccordion = toggleAccordion;
})();
