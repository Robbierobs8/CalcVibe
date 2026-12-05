# CalcVibe Development Rules

## Last Updated Date — MANDATORY
Every calculator page MUST include a "last updated" notice just above the footer.
Format: "Rates & figures last updated: [Month Year] | Based on [relevant authority]"
Style: muted text, 0.75rem, Epilogue font, colour #5a5a72
This must be updated every time a calculator's rates or formulas are changed.

## Accuracy Standard
All tax rates, transfer duties, bond fees, UIF rates, and labour law figures must reference
the current official SA source:
- Tax & transfer duty: SARS (sars.gov.za)
- Bond registration: Deeds Office tariff table
- Labour law (UIF, overtime, leave, retrenchment): Department of Labour / BCEA
- Interest rates: SARB (resbank.co.za)
- /about ("How we check our numbers") makes promises to users: official sources, one shared tax
  table, examples worked by hand, dated pages, no tracking cookies. Keep them true. When a live
  figure turns out to be wrong, fix it AND add a dated entry to the "When we get it wrong" log there.
  If ads, analytics or cookies are ever added, update its privacy section the same day.
- Every page footer links to /about (`.footer-links`); new pages must too.

## Currency Formatting
All Rand amounts must use SA thousand separator format (spaces, not commas).
Example: R 2 500 000 not R2,500,000
Use the shared `CalcVibe.fmtR(value, decimals)` helper (deterministic space
grouping) rather than `toLocaleString`, which is browser-dependent. Use 0
decimals for large projections (retirement, compound) and 2 for everyday amounts.

## Shared Assets (load on every calculator)
- `<link rel="stylesheet" href="/calcvibe.css?v=YYYYMMDD">` just before `</head>`
- `<script src="/calcvibe.js?v=YYYYMMDD"></script>` just before the page's own `<script>`
- Cloudflare tells browsers to cache these two files for 4 hours (pages: 0). Whenever you change
  calcvibe.css or calcvibe.js, bump `?v=` to today's date on EVERY page (a second change on the same day: add -2, -3), or returning visitors get
  new pages with old shared files. Then run `node tools/build-salary-pages.js`: the generated pages
  copy the `?v=` from salary-calculator.html.
- calcvibe.js provides: fmtR / parseVal / fmtVal, money-input wiring (class
  `js-money`), copy-to-clipboard (`CalcVibe.copyResult`), shareable URLs
  (`data-share` attribute + `CalcVibe.copyShareLink`), and accessible accordions.
- Do NOT re-declare a local `toggleAccordion`; the shared one syncs aria-expanded.

## SARS Figures — ONE Shared Table (MANDATORY)
All tax brackets, rebates, thresholds, medical aid credits, the UIF ceiling, the retirement
deduction cap and transfer duty live in `CalcVibe.TAX` at the top of `calcvibe.js`.
- Never copy a bracket table or rebate into a page. Use the helpers: `CalcVibe.taxBeforeRebates()`,
  `taxBand()`, `rebateFor(age)`, `medCreditMonthly(members)`, `retirementDeductible()`,
  `uifMonthly()`, `transferDuty()`, `lumpSumTax(amount, earlier, kind)` (retirement fund lump sums:
  `TAX.lumpSum.retirement` and `.withdrawal`, cumulative with earlier lump sums).
- Text that quotes a figure uses `<span data-tax="rebates.primary">R 17 820</span>` (current value
  in the HTML, refreshed from the table on load). `data-fmt="pct"` for rates, `"perMonth"`, `"R2"`.
- `TAX.previous` holds LAST year's figures, used only for "compared with last year" text. It is part
  of the same table, not a copy: never use it for current-year maths.
- The salary sum itself (PAYE, UIF, take-home for a monthly salary) is `CalcVibe.monthlyPay(gross, opts)`.
  Use it rather than re-doing the steps in a page, so every page gives the same answer.
- Every year after the Budget (late February; new tables apply from 1 March):
  1. Move the current figures into `TAX.previous`, then put the new year's figures in `TAX` (from sars.gov.za).
  2. Update the "last updated" notices (`TAX.checked`).
  3. Run `node tools/build-salary-pages.js` to rebuild the /salary-after-tax pages.
  Nothing else should need editing.

## URLs & SEO (MANDATORY)
The site runs on Cloudflare Pages, which 308-redirects `/page.html` to `/page`.
- Internal links use the clean URL: `href="/salary-calculator"`, home is `href="/"`. Never `.html`.
- Every page has `<link rel="canonical" href="https://calcvibe.co.za/<page>">` (no `.html`).
- `sitemap.xml` lists clean URLs only. `404.html` is served for unknown addresses; keep it.
- Pages that aren't ready for Google get `<meta name="robots" content="noindex">` and stay out of the sitemap.

## Structured Data (labels for search engines)
- Every indexable page has a `BreadcrumbList` JSON-LD block right after its canonical link (Home > page);
  the home page has a `WebSite` block (gives Google the site name "CalcVibe").
- FAQ panels (`.cv-faq` with `<details><summary>`) become `FAQPage` data automatically: calcvibe.js
  builds it from the visible questions after the SARS figures are filled in. Don't hand-write FAQ
  JSON-LD on a calculator page; it would go stale at Budget time.
- Don't add `SoftwareApplication`/`WebApplication` data: Google reports it as an error without
  star ratings, and ratings must never be invented.
- Since 2023 Google shows FAQ dropdowns in results only for government and health sites, so FAQ
  data is for machines (Google's understanding, AI answers, Bing), not for a visual extra.

## Salary-after-tax Pages (/salary-after-tax/<amount>)
- Built by `tools/build-salary-pages.js` from `CalcVibe.TAX`; never edit the HTML by hand.
- To add or remove an amount, change `AMOUNTS` in the script and run it: it rewrites the pages, deletes
  pages no longer listed, and updates their entries in sitemap.xml and the links on salary-calculator.html
  (between the `salary-after-tax` marker comments; keep the markers).
- Each page must stay genuinely useful (the answer, the working, what changes it, last year). Keep to
  common salaries; hundreds of near-identical pages risk Google treating them as spam.
- Everything in the repo is published, including tools/. Never put secrets or private data in it.

## Public Holidays & Working Days (/public-holidays, /working-days-calculator)
- Dates come from `CalcVibe.publicHolidays(year)` in calcvibe.js: the 12 holidays in the Public
  Holidays Act, Easter worked out each year, and the Monday after a Sunday holiday ("observed").
- One-off holidays (election days etc.) go in `SPECIAL_HOLIDAYS` in calcvibe.js as soon as the
  President declares them, then bump `?v=`.
- Both pages are written for one year (2027 now). Each December, move them on a year: the H1, title,
  meta description, the static holiday list and FAQ dates on /public-holidays (`PAGE_YEAR` in its
  script), and the static per-month table, total and FAQ on /working-days-calculator (and the
  `Math.max(2027, …)` in its script). Print the new figures with node from `publicHolidays`, don't type them.
- gov.za's list can leave out an "observed" Monday (it omitted Mon 27 Dec 2027). Section 2(1) of the
  Act still makes it a holiday, so keep it.

## Core Calculators (80/20, December 2026)
Google Search Console showed ~90% of search impressions are salary/tax and retirement queries.
- Core, featured on the home page in two groups:
  - Salary & tax: Salary Tax, Income Tax, Net to Gross and Salary Increase (added Dec 2026), the
    /salary-after-tax pages, 13th Cheque / Bonus (moved up Dec 2026, bonus season).
  - Retirement & savings: Two-Pot Withdrawal, Tax-Free Savings, RA Tax Saving and Living Annuity
    (added Dec 2026), Retirement,
    Compound Interest.
  Improvements and new calculators go here first: answer a real "how much" or "when" question
  people search for, in the salary/tax/retirement/savings space. Salary and Income Tax use the side-by-side `.cv-*` layout in
  `calcvibe.css` (result beside the inputs, take-home bar on phones, step-by-step working, FAQ).
- Everything else is parked: live, in the sitemap, listed under "More calculators", no new work.
  Exception: Public Holidays + leave planner and Working Days (added Dec 2026, under "Work, leave &
  dates") are traffic pages; "public holidays <year>" searches peak in December and January.
- Sign-in (Supabase, `cv-auth.js`) is parked with the Portfolio Tracker and loads ONLY on
  `portfolio-tracker.html` (library pinned to an exact version). Don't add it to other pages.

## Design System
All calculators must use:
- Fonts: Playfair Display (headings) + Epilogue (body)
- Primary accent: #1a6b3c
- Background: #f7f6f2
- Match the style of vat-calculator.html

## Accessibility (MANDATORY)
- Skip link as the first body element: `<a href="#main" class="skip-link">…</a>` and `id="main"` on `<main>`
- Results container marked `aria-live="polite" aria-atomic="true"`
- Every input associated with its label via `for`/`id`
- Mode toggle buttons use `aria-pressed`; decorative emoji wrapped in `<span aria-hidden="true">`

## Content Standard
All explainer text on CalcVibe must be:
- Purely educational and informational
- Free of recommendations, opinions, or implied advice
- Free of references to specific commentators, studies, or third parties
- Accurate to current SA legislation
- Accompanied by a disclaimer noting that CalcVibe does not provide financial advice

## New Calculator Checklist
Before pushing any new calculator:
- [ ] Accurate formulas verified against official SA source
- [ ] Last updated date added
- [ ] Helper text or tooltip on every input field (`.input-help` text, or the `label-with-tip` "i" tooltip)
- [ ] Accessibility checklist met (skip link, aria-live results, label/for, aria-pressed, aria-hidden emoji)
- [ ] Shared calcvibe.css + calcvibe.js loaded; formatting via CalcVibe.fmtR
- [ ] Copy-result + Share-link buttons wired; inputs marked `data-share`
- [ ] Mobile responsive
- [ ] Added to index.html (under "More calculators" unless it is a core calculator)
- [ ] Added to sitemap.xml with its clean URL; canonical tag on the page
- [ ] Any SARS figure comes from `CalcVibe.TAX`, not a local copy
- [ ] Disclaimer at bottom: "For estimation purposes only"

## SEO Requirements for New Calculators
Every new calculator page must include:
- A unique `<title>` tag: "[Calculator Name] | CalcVibe"
- A `<meta name="description">` of ~150 characters describing what the calculator does and who it's for
- `<meta name="keywords">` including the calculator topic + "South Africa" + the relevant legislation or authority (e.g. SARS, BCEA, UIF)
- A short 2-3 sentence introductory paragraph (`<p class="calc-intro">`) inside the `.page-header` div, below the `.page-sub` line, explaining the calculator's purpose — written naturally for users, not keyword-stuffed

## Number Input Formatting
All number input fields across the site must display values with space-separated thousands
(e.g. "4 200 000" not "4200000"). The displayed value must be formatted with spaces while
the underlying value used for calculations remains a plain number. This must be consistent
across all calculators.

Reference implementation: Compound Interest Calculator (`compound-interest-calculator.html`).
Key pattern:
- Use `type="text" inputmode="numeric"` (not `type="number"`) for money/large-number inputs
- On `oninput`: call `onNumInput()` which reads the raw value, updates the slider, and triggers `calculate()`
- On `onfocus`: strip formatting — `this.value = String(parseVal(this.value) || '')`
- On `onblur`: reformat — `this.value = fmtVal(parseVal(this.value)); calculate()`
- `fmtVal(n)` formats with space thousands: `n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ')`
- `parseVal(s)` strips spaces/commas before parsing: `parseFloat(String(s).replace(/[ \s,]/g, '')) || 0`
- Do NOT use `type="number"` for inputs that display formatted values — browsers strip non-numeric characters

## UI Components

### Tooltips / Info Popups
- All tooltip and info popup elements must have z-index: 9999 minimum
- Tooltips must never be clipped by overflow:hidden on parent containers
- If a tooltip is inside a container with a stacking context (transform,
  opacity, overflow:hidden), the tooltip element must be appended to
  <body> on activation via JavaScript and positioned absolutely using
  getBoundingClientRect()
- Test tooltips inside dark panels and sticky headers — these are the
  most common failure points
- This rule applies to ALL calculators, not just the one where the
  bug was found
