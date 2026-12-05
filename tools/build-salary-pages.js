#!/usr/bin/env node
/* Builds the "R X a month after tax" pages at /salary-after-tax/<amount>.

   Run it from the repo folder after EVERY change to the SARS table in calcvibe.js
   (each Budget, late February), and after changing the amounts below:

       node tools/build-salary-pages.js

   It writes:
     - salary-after-tax/<amount>.html, one page per amount (old ones not in the list are deleted)
     - the list of those pages in sitemap.xml (between the salary-after-tax markers)
     - the "full breakdown" links on salary-calculator.html (between the same kind of markers)

   All figures come from CalcVibe.monthlyPay() in calcvibe.js, the same function the
   Salary Tax Calculator uses, so the pages and the calculator always agree. */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Monthly gross salaries that get their own page.
const AMOUNTS = [8000, 10000, 12000, 15000, 18000, 20000, 22000, 25000, 28000, 30000,
                 35000, 40000, 45000, 50000, 55000, 60000, 70000, 80000, 90000, 100000];

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'salary-after-tax');
const SITE = 'https://calcvibe.co.za';

/* ---- Load calcvibe.js exactly as the browser does ---- */
const sandbox = { window: {}, document: { addEventListener() {} }, navigator: {}, location: {}, URLSearchParams };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'calcvibe.js'), 'utf8'), sandbox);
const C = sandbox.window.CalcVibe;
const T = C.TAX;

// Use the same ?v= for calcvibe.css/js as the rest of the site (RULES.md > Shared Assets)
const salaryPage = fs.readFileSync(path.join(ROOT, 'salary-calculator.html'), 'utf8');
const ASSET_V = (salaryPage.match(/calcvibe\.js\?v=([0-9-]+)/) || [])[1];
if (!ASSET_V) throw new Error('Could not find calcvibe.js?v= in salary-calculator.html');

/* ---- Formatting ---- */
// Whole rands without cents (R 4 681), anything else with 2 decimals (R 25 141.88): same as the calculator
function R(n) {
  const v = Math.round(n * 100) / 100;
  return C.fmtR(v, v % 1 === 0 ? 0 : 2);
}
const R0 = n => C.fmtR(n, 0);
const pct = C.fmtPct;
const nb = s => s.replace(/ /g, '&nbsp;');              // keep "R 30 000" on one line in headings
const strip = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const jsonLd = obj => '<script type="application/ld+json">' + JSON.stringify(obj).replace(/</g, '\\u003c') + '</script>';
const url = g => `/salary-after-tax/${g}`;

/* ---- One page ---- */
function buildPage(g, i) {
  const w = C.monthlyPay(g);                                   // under 65, no medical aid, no retirement fund
  const prev = C.monthlyPay(g, {}, T.previous);                // same salary, last year's tables
  const ret = C.monthlyPay(g, { retirementPct: 7.5 });
  const med = C.monthlyPay(g, { members: 2 });
  const older = C.monthlyPay(g, { age: '65to74' });
  const raise = C.monthlyPay(g + 1000);
  const taxed = w.paye > 0;
  const annual = g * 12;
  const threshold = T.thresholds.under65;
  const amt = R0(g);                                            // "R 30 000"

  /* Headline answer */
  const answer = taxed
    ? `If you earn <strong>${nb(amt)} a month</strong> (${nb(R0(annual))} a year) before deductions, you take home <strong>${nb(R(w.net))} a month</strong> in the ${T.year} tax year. That is after ${nb(R(w.paye))} PAYE income tax and ${nb(R(w.uif))} UIF, for someone under 65 who doesn't contribute to medical aid or a retirement fund.`
    : `If you earn <strong>${nb(amt)} a month</strong> (${nb(R0(annual))} a year) before deductions, you take home <strong>${nb(R(w.net))} a month</strong> in the ${T.year} tax year. You pay no income tax at this salary, because ${nb(R0(annual))} a year is below the ${nb(R0(threshold))} tax threshold for people under 65. Only UIF of ${nb(R(w.uif))} comes off.`;

  /* What changes the answer */
  const changes = [];
  const contrib = g * 0.075;
  if (taxed) {
    changes.push(`<strong>If 7.5% goes to a pension, provident fund or RA</strong> (${nb(R(contrib))} a month), your PAYE falls by ${nb(R(w.paye - ret.paye))} to ${nb(R(ret.paye))}. Take-home drops by ${nb(R(w.net - ret.net))}, not by the full ${nb(R(contrib))}, to ${nb(R(ret.net))}.`);
    changes.push(`<strong>If you have medical aid for yourself and one dependant</strong>, the medical aid tax credit of ${nb(R(med.medCredit))} a month lowers your PAYE to ${nb(R(med.paye))}` +
      (med.paye === 0 ? ` (the credit can bring PAYE down to R&nbsp;0, but not below)` : '') + `. The premium itself still comes off your pay.`);
    changes.push(older.paye > 0
      ? `<strong>If you're 65 or older</strong>, the extra age rebate lowers your PAYE to ${nb(R(older.paye))} and your take-home rises to ${nb(R(older.net))}.`
      : `<strong>If you're 65 or older</strong>, you pay no PAYE at this salary (the tax threshold is ${nb(R0(T.thresholds['65to74']))} a year), so your take-home rises to ${nb(R(older.net))}.`);
  } else {
    changes.push(`<strong>If 7.5% goes to a pension, provident fund or RA</strong> (${nb(R(contrib))} a month), there's no PAYE to reduce at this salary, so take-home drops by the full amount, to ${nb(R(ret.net))}.`);
    changes.push(`<strong>If you have medical aid</strong>, the medical aid tax credit makes no difference here, because there's no PAYE for it to reduce. The premium still comes off your pay.`);
  }
  const extraUif = raise.uif - w.uif;
  changes.push(`<strong>If you get a R&nbsp;1&nbsp;000 raise</strong> (to ${nb(R0(g + 1000))}), your take-home goes up by ${nb(R(raise.net - w.net))}. The rest goes to PAYE` +
    (extraUif > 0 ? ` and UIF` : '') + `. <a href="/salary-increase-calculator?monthlyGross=${g}">Check your own raise</a>.`);
  const diff = w.net - prev.net;
  changes.push(Math.abs(diff) < 0.005
    ? `<strong>Compared with ${T.previous.year}</strong>, your take-home is the same: ${nb(R(w.net))} a month.`
    : `<strong>Compared with ${T.previous.year}</strong>, when take-home on this salary was ${nb(R(prev.net))}, you keep ${nb(R(Math.abs(diff)))} ${diff > 0 ? 'more' : 'less'} a month, because the ${T.year} tax brackets and rebates are ${diff > 0 ? 'higher' : 'lower'}.`);

  /* Step-by-step working (same wording as the Salary Tax Calculator) */
  const steps = [];
  steps.push(`Your salary for the year: ${nb(amt)} × 12 = <strong>${nb(R(annual))}</strong>.`);
  if (w.annualTaxable <= threshold) {
    steps.push(`For people under 65, income tax only starts above <strong>${nb(R(threshold))}</strong> a year (the tax threshold). ${nb(R(annual))} is below that, so you pay <strong>no PAYE</strong>.`);
  } else {
    const b = w.band;
    if (b.from === 0) {
      steps.push(`Work out the tax from the SARS table. Income up to ${nb(R(b.upTo))} is taxed at ${pct(b.rate)}: ${pct(b.rate)} × ${nb(R(annual))} = <strong>${nb(R(w.beforeRebates))}</strong>.`);
    } else {
      const range = b.upTo === Infinity ? `above ${nb(R(b.from))}` : `between ${nb(R(b.from + 1))} and ${nb(R(b.upTo))}`;
      steps.push(`Work out the tax from the SARS table. ${nb(R(annual))} falls in the band ${range}, where tax is ${nb(R(b.base))} plus ${pct(b.rate)} of everything above ${nb(R(b.from))}: ` +
        `${nb(R(b.base))} + ${pct(b.rate)} × ${nb(R(annual - b.from))} = <strong>${nb(R(w.beforeRebates))}</strong>.` +
        `<span class="cv-step-sub">The ${nb(R(b.base))} is the tax on the first ${nb(R(b.from))}, at the lower rates.</span>`);
    }
    steps.push(`Subtract the primary tax rebate of ${nb(R(w.rebate))}, which everyone gets: ${nb(R(w.beforeRebates))} − ${nb(R(w.rebate))} = <strong>${nb(R(w.annualAfterRebate))}</strong> tax for the year.`);
    steps.push(`Divide by 12 for the monthly amount: ${nb(R(w.annualAfterRebate))} ÷ 12 = <strong>${nb(R(w.paye))}</strong> PAYE a month.`);
  }
  steps.push(`UIF is 1% of your salary, up to a maximum of ${nb(R(T.uif.maxMonthly))} a month: <strong>${nb(R(w.uif))}</strong>.`);
  steps.push(`Your take-home pay: ${nb(amt)} − ${nb(R(w.paye))} PAYE − ${nb(R(w.uif))} UIF = <strong>${nb(R(w.net))}</strong> a month.`);

  /* Questions people search for this salary */
  const b = w.band;
  const faq = [
    {
      q: `How much tax do I pay on ${amt} a month?`,
      a: taxed
        ? `${nb(R(w.paye))} PAYE a month (${nb(R0(w.paye * 12))} a year), plus ${nb(R(w.uif))} UIF, in the ${T.year} tax year, for someone under 65 with no medical aid or retirement contributions. That is ${pct(w.paye / g)} of your gross salary.`
        : `No income tax. ${nb(R0(annual))} a year is below the ${nb(R0(threshold))} tax threshold for people under 65 in ${T.year}, so no PAYE is deducted. UIF of ${nb(R(w.uif))} a month still comes off.`
    },
    {
      q: `What tax bracket is ${amt} a month in?`,
      a: !taxed
        ? `${nb(amt)} a month is ${nb(R0(annual))} a year. That is in the lowest bracket (${pct(b.rate)}), but below the tax threshold: the tax works out to less than the ${nb(R0(T.rebates.primary))} primary rebate, so you pay none.`
        : b.from === 0
          ? `${nb(amt)} a month is ${nb(R0(annual))} a year, which is in the lowest bracket for ${T.year}: ${pct(b.rate)} on income up to ${nb(R0(b.upTo))} a year. After the ${nb(R0(T.rebates.primary))} primary rebate, your PAYE is ${pct(w.paye / g)} of your salary.`
          : `${nb(amt)} a month is ${nb(R0(annual))} a year, which falls in the ${pct(b.rate)} bracket (${b.upTo === Infinity ? `above ${nb(R0(b.from))}` : `${nb(R0(b.from + 1))} – ${nb(R0(b.upTo))}`} a year) for ${T.year}. Only the part above ${nb(R0(b.from))} is taxed at ${pct(b.rate)}. The income below that is taxed at the lower rates, and the rebate comes off, which is why your PAYE is ${pct(w.paye / g)} of your salary and not ${pct(b.rate)}.`
    },
    {
      q: `How much UIF comes off ${amt}?`,
      a: g >= T.uif.ceiling
        ? `${nb(R(w.uif))} a month. UIF is 1% of your salary, but it is capped at ${nb(R(T.uif.maxMonthly))} once you earn more than ${nb(R0(T.uif.ceiling))} a month. Your employer pays the same amount again, which doesn't come off your pay.`
        : `${nb(R(w.uif))} a month, which is 1% of your salary. Your employer pays another 1%, which doesn't come off your pay.`
    }
  ];

  /* Nearby salaries */
  const near = AMOUNTS.slice(Math.max(0, i - 2), Math.min(AMOUNTS.length, i + 3));
  const nearRows = near.map(n => {
    const x = C.monthlyPay(n);
    const cell = n === g ? `<span aria-current="page">${R0(n)}</span>` : `<a href="${url(n)}">${R0(n)}</a>`;
    return `<tr${n === g ? ' class="sat-current"' : ''}><td>${cell}</td><td>${C.fmtR(x.paye, 0)}</td><td>${C.fmtR(x.uif, 0)}</td><td class="strong">${C.fmtR(x.net, 0)}</td></tr>`;
  }).join('\n          ');

  const chips = AMOUNTS.map(n => n === g
    ? `<li><span aria-current="page">${R0(n)}</span></li>`
    : `<li><a href="${url(n)}">${R0(n)}</a></li>`).join('');

  const canonical = SITE + url(g);
  const title = `${amt} Salary After Tax in South Africa (${T.year}) | CalcVibe`;
  const description = taxed
    ? `On ${amt} a month you take home ${R(w.net)} after ${R(w.paye)} PAYE and ${R(w.uif)} UIF (SARS ${T.year}). See the tax worked out step by step.`
    : `On ${amt} a month you pay no income tax in ${T.year} and take home ${R(w.net)} after UIF. See why, and what would change it.`;

  const schema = [
    {
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: SITE + '/' },
        { '@type': 'ListItem', position: 2, name: 'Salary Tax Calculator', item: SITE + '/salary-calculator' },
        { '@type': 'ListItem', position: 3, name: `${amt} after tax`, item: canonical }
      ]
    },
    {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: faq.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: strip(f.a) } }))
    }
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<!-- Built by tools/build-salary-pages.js from the SARS table in calcvibe.js. Don't edit by hand: change the script and run it again. -->
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<title>${title}</title>
<meta name="description" content="${description}">
<meta name="keywords" content="${amt} after tax, ${g} salary after tax South Africa, take-home pay on ${amt}, PAYE on ${amt}, SARS ${T.year}, UIF">
<link rel="canonical" href="${canonical}">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700;800&family=Epilogue:wght@300;400;500;600&display=swap" rel="stylesheet">
${schema.map(jsonLd).join('\n')}
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root { --bg: #f7f6f2; --white: #ffffff; --ink: #1a1a2e; --ink-light: #5a5a72; --accent: #1a6b3c; --accent-light: #e8f5ee; --border: #e2e0d8; }
  body { background: var(--bg); color: var(--ink); font-family: 'Epilogue', sans-serif; font-weight: 400; line-height: 1.6; min-height: 100vh; }
  nav { background: var(--white); border-bottom: 1px solid var(--border); padding: 0 2rem; display: flex; align-items: center; justify-content: space-between; gap: 1rem; height: 64px; position: sticky; top: 0; z-index: 100; }
  .logo { font-family: 'Playfair Display', serif; font-size: 1.4rem; font-weight: 800; color: var(--ink); text-decoration: none; display: flex; align-items: center; gap: 0.4rem; }
  .logo-dot { width: 8px; height: 8px; background: var(--accent); border-radius: 50%; display: inline-block; margin-bottom: 2px; }
  .breadcrumb { font-size: 0.78rem; color: var(--ink-light); display: flex; align-items: center; gap: 0.4rem; white-space: nowrap; overflow: hidden; }
  .breadcrumb a { color: var(--accent); text-decoration: none; }
  .breadcrumb a:hover { text-decoration: underline; }
  .page-header { background: var(--white); border-bottom: 1px solid var(--border); padding: 2.25rem 1.5rem 2rem; text-align: center; }
  .eyebrow { display: inline-block; font-size: 0.7rem; font-weight: 600; letter-spacing: 0.18em; text-transform: uppercase; color: var(--accent); background: var(--accent-light); padding: 4px 12px; border-radius: 20px; margin-bottom: 1rem; }
  h1 { font-family: 'Playfair Display', serif; font-size: clamp(1.8rem, 4vw, 2.8rem); font-weight: 800; color: var(--ink); letter-spacing: -0.02em; margin-bottom: 0.6rem; }
  .page-sub { color: var(--ink-light); font-size: 0.95rem; font-weight: 300; }
  .page-header .calc-intro { max-width: 640px; font-size: 0.95rem; color: var(--ink); }
  .page-header .calc-intro strong { color: var(--accent); font-weight: 600; }
  .calc-card { background: var(--white); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; box-shadow: 0 2px 12px rgba(26,26,46,0.07); }
  .calc-body { padding: 1.75rem; }
  .results { background: var(--ink); border-radius: 12px; padding: 1.5rem; }
  .related { margin-top: 1.5rem; }
  .related-title { font-size: 0.72rem; font-weight: 600; letter-spacing: 0.12em; text-transform: uppercase; color: var(--ink-light); margin-bottom: 0.75rem; }
  .related-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.75rem; }
  .related-card { background: var(--white); border: 1px solid var(--border); border-radius: 10px; padding: 0.85rem 1rem; text-decoration: none; display: flex; align-items: center; gap: 0.6rem; font-size: 0.82rem; font-weight: 500; color: var(--ink); transition: border-color 0.2s, box-shadow 0.2s; }
  .related-card:hover { border-color: var(--accent); box-shadow: 0 2px 12px rgba(26,26,46,0.07); }
  .cv-points a { color: var(--accent); font-weight: 600; text-underline-offset: 3px; }
  footer { background: var(--white); border-top: 1px solid var(--border); padding: 2rem; text-align: center; margin-top: 2rem; }
  .footer-logo { font-family: 'Playfair Display', serif; font-size: 1.1rem; font-weight: 800; color: var(--ink); margin-bottom: 0.4rem; }
  .footer-text { font-size: 0.75rem; color: var(--ink-light); font-weight: 300; }
  .footer-disclaimer { margin: 0.6rem auto 0; font-size: 0.68rem; max-width: 500px; }
  @media (max-width: 640px) { .related-grid { grid-template-columns: 1fr; } }
  @media (max-width: 480px) {
    nav { padding: 0 1rem; }
    .breadcrumb .bc-mid { display: none; }
    .cv-layout { padding: 1.25rem 1rem 3rem; }
    .cv-panel, .calc-body { padding: 1.25rem; }
    .page-header { padding: 1.5rem 1rem 1.25rem; }
    .page-header h1 { font-size: 1.7rem; }
    .page-header .calc-intro { font-size: 0.88rem; }
  }
</style>
<link rel="stylesheet" href="/calcvibe.css?v=${ASSET_V}">
</head>
<body>

<a href="#main" class="skip-link">Skip to the breakdown</a>

<nav>
  <a href="/" class="logo">CalcVibe<span class="logo-dot"></span></a>
  <div class="breadcrumb">
    <a href="/">Home</a>
    <span class="bc-mid">›</span>
    <a class="bc-mid" href="/salary-calculator">Salary Tax Calculator</a>
    <span>›</span>
    <span>${amt} after tax</span>
  </div>
</nav>

<div class="sat-stale" id="staleNote" hidden>These figures are for the ${T.year} tax year. For the current year, use the <a href="/salary-calculator?monthlyGross=${g}">Salary Tax Calculator</a>.</div>

<div class="page-header">
  <div class="eyebrow">Take-Home Pay · ${T.year}</div>
  <h1>${nb(amt)} a month after tax</h1>
  <p class="page-sub">South Africa, SARS ${T.yearLong} tax tables</p>
  <p class="calc-intro">${answer}</p>
</div>

<main id="main" class="cv-layout">
  <div class="cv-cols">

    <section class="calc-card" aria-labelledby="breakdownTitle">
      <div class="calc-body">
        <div class="results">
          <div class="cv-headline">
            <h2 class="cv-headline-label" id="breakdownTitle">Take-home pay on ${nb(amt)}</h2>
            <div class="cv-headline-value">${nb(R(w.net))}<span class="sat-per"> / month</span></div>
            <div class="cv-headline-sub">${nb(R0(w.net * 12))} a year</div>
          </div>
          <table class="cv-breakdown">
            <thead>
              <tr><th scope="col">&nbsp;</th><th scope="col">Per month</th><th scope="col">Per year</th></tr>
            </thead>
            <tbody>
              <tr><th scope="row">Gross salary</th><td>${nb(R(g))}</td><td>${nb(R0(annual))}</td></tr>
              <tr><th scope="row">PAYE income tax</th><td class="deduct">− ${nb(R(w.paye))}</td><td class="deduct">− ${nb(R0(w.paye * 12))}</td></tr>
              <tr><th scope="row">UIF<span class="cv-row-note">${g >= T.uif.ceiling ? `capped at ${nb(R(T.uif.maxMonthly))}` : '1% of salary'}</span></th><td class="deduct">− ${nb(R(w.uif))}</td><td class="deduct">− ${nb(R0(w.uif * 12))}</td></tr>
              <tr class="total"><th scope="row">Take-home pay</th><td>${nb(R(w.net))}</td><td>${nb(R0(w.net * 12))}</td></tr>
            </tbody>
          </table>
          <div class="cv-rates">
            <div class="cv-rate"><span class="cv-rate-num">${pct(w.paye / g)}</span><span class="cv-rate-label">of your gross salary goes to PAYE</span></div>
            <div class="cv-rate"><span class="cv-rate-num">${taxed ? pct(w.band.rate) : '0%'}</span><span class="cv-rate-label">${taxed ? 'tax on each extra rand you earn (your top rate)' : 'you are below the tax threshold'}</span></div>
          </div>
        </div>
        <div class="result-actions">
          <a class="btn-action" href="/salary-calculator?monthlyGross=${g}" style="text-decoration:none">Add medical aid, pension or age →</a>
          <a class="btn-action" href="#steps" style="text-decoration:none">See the working ↓</a>
        </div>
      </div>
    </section>

    <section class="cv-panel" aria-labelledby="changesTitle">
      <h2 id="changesTitle">What changes your take-home</h2>
      <p>The figures here assume you're under 65, with no medical aid and no retirement fund. This is how each of those changes the answer on ${nb(amt)}:</p>
      <ul class="cv-points">
        ${changes.map(c => `<li>${c}</li>`).join('\n        ')}
      </ul>
    </section>
  </div>

  <section class="cv-panel" id="steps" aria-labelledby="stepsTitle">
    <h2 id="stepsTitle">How the tax on ${nb(amt)} is worked out</h2>
    <p>This is the sum your employer's payroll does, using the SARS ${T.year} tables.</p>
    <ol class="cv-steps">
      ${steps.map(s => `<li>${s}</li>`).join('\n      ')}
    </ol>
  </section>

  <section class="cv-panel" aria-labelledby="nearTitle">
    <h2 id="nearTitle">Take-home pay on nearby salaries</h2>
    <p>Under 65, no medical aid or retirement contributions, ${T.year}, rounded to the nearest rand.</p>
    <div class="cv-table-wrap">
      <table class="cv-table">
        <thead><tr><th scope="col">Gross / month</th><th scope="col">PAYE</th><th scope="col">UIF</th><th scope="col">Take-home</th></tr></thead>
        <tbody>
          ${nearRows}
        </tbody>
      </table>
    </div>
    <h3 class="cv-chips-title">Other salaries</h3>
    <ul class="cv-chips">${chips}</ul>
  </section>

  <section class="cv-panel cv-faq" aria-labelledby="faqTitle">
    <h2 id="faqTitle">Questions about tax on ${nb(amt)}</h2>
${faq.map(f => `    <details>
      <summary>${f.q.replace(amt, nb(amt))}</summary>
      <p>${f.a}</p>
    </details>`).join('\n')}
  </section>

  <div class="related">
    <div class="related-title">Related Calculators</div>
    <div class="related-grid">
      <a href="/salary-calculator?monthlyGross=${g}" class="related-card"><span aria-hidden="true">💰</span> Salary Tax Calculator</a>
      <a href="/income-tax-calculator" class="related-card"><span aria-hidden="true">🧾</span> Income Tax Calculator (yearly)</a>
      <a href="/salary-increase-calculator?monthlyGross=${g}" class="related-card"><span aria-hidden="true">📊</span> Salary Increase Calculator</a>
    </div>
  </div>
</main>

<div class="last-updated">Rates &amp; figures last updated: ${T.checked} | Based on SARS ${T.yearLong} PAYE tax tables</div>

<footer>
  <div class="footer-logo">CalcVibe</div>
  <div class="footer-text">Free South African financial &amp; labour calculators</div>
  <div class="footer-links"><a href="/about">About CalcVibe &amp; how we check our numbers</a></div>
  <div class="footer-disclaimer">For estimation purposes only. CalcVibe does not give financial or tax advice. Your payslip can differ because of bonuses, allowances, fringe benefits or other deductions; always verify with SARS or a registered tax practitioner.</div>
</footer>

<script src="/calcvibe.js?v=${ASSET_V}"></script>
<script>
  // This page was built for ${T.year}. If the shared SARS table has moved on and the pages
  // weren't rebuilt (node tools/build-salary-pages.js), say so instead of showing old figures quietly.
  if (CalcVibe.TAX.year !== '${T.year}') document.getElementById('staleNote').hidden = false;
</script>
</body>
</html>
`;
}

/* ---- Replace the text between two marker comments in a file ---- */
function replaceBetween(file, start, end, inner) {
  const p = path.join(ROOT, file);
  const text = fs.readFileSync(p, 'utf8');
  const a = text.indexOf(start), b = text.indexOf(end);
  if (a === -1 || b === -1 || b < a) throw new Error(`Markers ${start} … ${end} not found in ${file}`);
  const updated = text.slice(0, a + start.length) + inner + text.slice(b);
  if (updated !== text) fs.writeFileSync(p, updated);
  return updated !== text;
}

/* ---- Build everything ---- */
fs.mkdirSync(OUT_DIR, { recursive: true });
const wanted = new Set(AMOUNTS.map(g => `${g}.html`));
for (const f of fs.readdirSync(OUT_DIR)) {
  if (f.endsWith('.html') && !wanted.has(f)) { fs.unlinkSync(path.join(OUT_DIR, f)); console.log('removed', f); }
}
const written = new Set();
AMOUNTS.forEach((g, i) => {
  const file = path.join(OUT_DIR, `${g}.html`);
  const html = buildPage(g, i);
  if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== html) { fs.writeFileSync(file, html); written.add(g); }
});
console.log(`${AMOUNTS.length} pages for ${T.year}, ${written.size} written`);

const today = new Date().toISOString().slice(0, 10);
const sitemapText = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
const sitemapEntries = '\n' + AMOUNTS.map(g => {
  // Keep an unchanged page's lastmod; only pages rewritten now get today's date
  const existing = sitemapText.match(new RegExp(`<loc>${SITE}${url(g)}</loc>\\s*<lastmod>([\\d-]+)</lastmod>`));
  const lastmod = !written.has(g) && existing ? existing[1] : today;
  return `  <url>\n    <loc>${SITE}${url(g)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>0.6</priority>\n  </url>`;
}).join('\n') + '\n  ';
if (replaceBetween('sitemap.xml', '<!-- salary-after-tax:start -->', '<!-- salary-after-tax:end -->', sitemapEntries)) console.log('sitemap.xml updated');

const links = '\n    <ul class="cv-chips">' + AMOUNTS.map(g => `<li><a href="${url(g)}">${R0(g)}</a></li>`).join('') + '</ul>\n    ';
if (replaceBetween('salary-calculator.html', '<!-- salary-after-tax-links:start -->', '<!-- salary-after-tax-links:end -->', links)) console.log('salary-calculator.html links updated');
