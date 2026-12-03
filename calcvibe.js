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
     on 3 December 2026. Update this block every year after the Budget (late
     February) and every page picks it up. */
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
    retirementDeduction: { pct: 0.275, cap: 350000 },
    // Transfer duty on property: table in force from 1 April 2025, unchanged from 1 April 2026
    transferDutyFrom: '1 April 2025',
    transferDuty: [
      { from: 0,        upTo: 1210000,  base: 0,       rate: 0 },
      { from: 1210000,  upTo: 1663800,  base: 0,       rate: 0.03 },
      { from: 1663800,  upTo: 2329300,  base: 13614,   rate: 0.06 },
      { from: 2329300,  upTo: 2994800,  base: 53544,   rate: 0.08 },
      { from: 2994800,  upTo: 13310000, base: 106784,  rate: 0.11 },
      { from: 13310000, upTo: Infinity, base: 1241456, rate: 0.13 }
    ]
  };

  function bandFor(table, amount) {
    for (var i = table.length - 1; i >= 0; i--) {
      if (amount > table[i].from) return table[i];
    }
    return table[0];
  }

  // Tax on a year's taxable income, before rebates
  function taxBeforeRebates(annualTaxable) {
    var a = Math.max(0, Number(annualTaxable) || 0);
    var b = bandFor(TAX.brackets, a);
    return b.base + (a - b.from) * b.rate;
  }

  // Total rebate for an age bracket: 'under65' | '65to74' | '75plus'
  function rebateFor(age) {
    var r = TAX.rebates.primary;
    if (age === '65to74' || age === '75plus') r += TAX.rebates.secondary;
    if (age === '75plus') r += TAX.rebates.tertiary;
    return r;
  }

  // Medical aid tax credit per MONTH for the number of people on the medical aid
  function medCreditMonthly(members) {
    var m = parseInt(members, 10) || 0;
    if (m <= 0) return 0;
    if (m === 1) return TAX.medCredit.main;
    return TAX.medCredit.main + TAX.medCredit.firstDependant + TAX.medCredit.additional * (m - 2);
  }

  // Deductible retirement contributions for a year (27.5% of income, capped)
  function retirementDeductible(annualContribution, annualIncome) {
    var limit = Math.min(TAX.retirementDeduction.pct * Math.max(0, annualIncome), TAX.retirementDeduction.cap);
    return Math.min(Math.max(0, annualContribution), limit);
  }

  function uifMonthly(monthlyGross) {
    return Math.min(Math.max(0, monthlyGross), TAX.uif.ceiling) * TAX.uif.rate;
  }

  function transferDuty(price) {
    var p = Math.max(0, Number(price) || 0);
    var b = bandFor(TAX.transferDuty, p);
    return b.base + (p - b.from) * b.rate;
  }

  TAX.uif.maxMonthly = TAX.uif.ceiling * TAX.uif.rate; // R177.12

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

  /* ---- Init ---- */
  document.addEventListener('DOMContentLoaded', function () {
    fillTaxFigures();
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
    taxBand: function (annualTaxable) { return bandFor(TAX.brackets, Math.max(0, Number(annualTaxable) || 0)); },
    taxBeforeRebates: taxBeforeRebates,
    rebateFor: rebateFor,
    medCreditMonthly: medCreditMonthly,
    retirementDeductible: retirementDeductible,
    uifMonthly: uifMonthly,
    transferDuty: transferDuty
  };

  // Back-compat globals so existing inline handlers keep working
  window.fmtR = fmtR;
  window.parseVal = parseVal;
  window.fmtVal = fmtVal;
  window.toggleAccordion = toggleAccordion;
})();
