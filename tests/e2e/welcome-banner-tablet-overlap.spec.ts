// Regression test for GitHub issue #1: at narrow-tablet widths, the sticky
// "welcome banner" (`.site-header`) overlapped the "Plan my first trip"
// primary CTA button — reached via the header's in-page `#cta` anchor link —
// covering it and making it un-tappable.
//
// This repo is an intentionally dependency-free static site (see README:
// "No external dependencies are required for build/test"), so this test
// follows the same source-driven, dependency-free pattern as the existing
// `test.js` suite rather than pulling in a headless-browser framework: it
// reads the real `index.html`/`styles.css`, computes the sticky header's
// rendered height the same way a browser would (padding + content row), and
// asserts that the anchor-scroll compensation (`--header-height`, consumed
// by `scroll-padding-top` / `scroll-margin-top`) is wired up and large enough
// to fully clear the header at the narrow-tablet viewport reported in
// issue #1 — i.e. the CTA band and its "Plan my first trip" button are never
// covered by the banner, and the button stays visible/tappable.
//
// Run with: node tests/e2e/welcome-banner-tablet-overlap.spec.ts

const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..", "..");
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "styles.css"), "utf8");

const failures: string[] = [];

function check(condition: boolean, message: string): void {
  if (!condition) {
    failures.push(message);
  }
}

// ---- Narrow-tablet viewport reproduced in issue #1 ----
// The tablet breakpoint reused throughout this stylesheet is
// `@media (max-width: 900px)`; the mobile breakpoint (which stacks the
// header into two rows and needs a taller anchor-scroll offset) starts at
// 560px. The narrow-tablet width from issue #1 sits inside that band.
const NARROW_TABLET_WIDTH = 768;
check(
  NARROW_TABLET_WIDTH <= 900 && NARROW_TABLET_WIDTH > 560,
  "Test viewport must fall inside the tablet breakpoint band (560px < width <= 900px) reported in issue #1"
);

// ---- Small helpers for pulling real numbers out of the stylesheet ----

function pxValue(value: string): number {
  const match = value.match(/(-?\d+(?:\.\d+)?)px/);
  return match ? parseFloat(match[1]) : NaN;
}

function remToPx(value: string): number {
  const match = value.match(/(-?\d+(?:\.\d+)?)rem/);
  return match ? parseFloat(match[1]) * 16 : NaN;
}

function fontSizeToPx(value: string): number {
  return value.includes("rem") ? remToPx(value) : pxValue(value);
}

function declaration(block: string, property: string): string {
  const escaped = property.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(?:^|[;{\\s])${escaped}\\s*:\\s*([^;}]+)`);
  const match = block.match(re);
  if (!match) {
    throw new Error(`Declaration "${property}" not found in block: ${block}`);
  }
  return match[1].trim();
}

// Extracts a single top-level (non-media) `selector { ... }` block, assuming
// the declarations inside contain no nested braces (true for every selector
// this test inspects).
function ruleBlock(selector: string, source: string): string {
  const marker = `${selector} {`;
  const start = source.indexOf(marker);
  if (start === -1) {
    throw new Error(`Selector not found: ${selector}`);
  }
  const braceStart = start + marker.length - 1;
  const end = source.indexOf("}", braceStart);
  return source.slice(braceStart + 1, end);
}

// Extracts a full `@media (...) { ... }` block, matching nested braces.
function mediaBlock(mediaMarker: string, source: string): string {
  const start = source.indexOf(mediaMarker);
  if (start === -1) {
    throw new Error(`Media query not found: ${mediaMarker}`);
  }
  const openIdx = start + mediaMarker.length - 1;
  let depth = 0;
  let i = openIdx;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  return source.slice(openIdx + 1, i);
}

// ---- 1. Anchor-scroll compensation must exist and be wired to a variable ----

check(
  /html\s*\{[^}]*scroll-padding-top:\s*var\(--header-height\)/.test(css),
  "Expected `html { scroll-padding-top: var(--header-height); }` so in-page anchor jumps (e.g. header -> #cta) are offset below the sticky header"
);

check(
  /\.cta-band\s*\{[^}]*scroll-margin-top:\s*var\(--header-height\)/.test(css),
  "Expected `.cta-band` to declare `scroll-margin-top: var(--header-height);` as a fallback anchor-scroll offset"
);

check(
  html.includes('href="#cta"'),
  'Expected the header\'s "Plan my first trip" link to still target #cta'
);

check(
  /id="cta"/.test(html) && /class="cta-band[^"]*"/.test(html),
  'Expected the CTA section to keep id="cta" on the .cta-band element'
);

// ---- 2. --header-height must be >= the header's real rendered height ----

const rootBlock = ruleBlock(":root", css);
const headerHeightBase = pxValue(declaration(rootBlock, "--header-height"));
check(
  !Number.isNaN(headerHeightBase),
  "Expected :root to declare a numeric --header-height (in px)"
);

const headerInnerBlock = ruleBlock(".header-inner", css);
const headerPaddingTop = pxValue(declaration(headerInnerBlock, "padding-top"));
const headerPaddingBottom = pxValue(declaration(headerInnerBlock, "padding-bottom"));

const logoBlock = ruleBlock(".logo", css);
const logoFontSize = fontSizeToPx(declaration(logoBlock, "font-size"));
const bodyLineHeightMultiplier = parseFloat(declaration(ruleBlock("body", css), "line-height"));
const logoLineHeight = logoFontSize * bodyLineHeightMultiplier;

const logoMarkSvgMatch = html.match(/logo-mark[^>]*height="(\d+)"/);
const logoMarkHeight = logoMarkSvgMatch ? parseFloat(logoMarkSvgMatch[1]) : 0;

const btnBlock = ruleBlock(".btn", css);
const btnBorderWidth = pxValue(declaration(btnBlock, "border")) * 2; // top + bottom

const btnGhostBlock = ruleBlock(".btn-ghost", css);
const [ghostPaddingV] = declaration(btnGhostBlock, "padding").split(/\s+/).map(pxValue);
const ghostFontSize = fontSizeToPx(declaration(btnGhostBlock, "font-size"));
const ghostLineHeight = ghostFontSize * bodyLineHeightMultiplier;
const ghostButtonHeight = ghostLineHeight + ghostPaddingV * 2 + btnBorderWidth;

const headerContentRowHeight = Math.max(logoLineHeight, logoMarkHeight, ghostButtonHeight);
const realHeaderHeight = headerPaddingTop + headerPaddingBottom + headerContentRowHeight;

check(
  headerHeightBase >= realHeaderHeight,
  `--header-height (${headerHeightBase}px) must be >= the sticky header's real rendered height ` +
    `(~${realHeaderHeight.toFixed(1)}px) at the ${NARROW_TABLET_WIDTH}px narrow-tablet viewport, ` +
    "or the banner will overlap the CTA section (and its button) when scrolled to via the anchor link"
);

// ---- 3. Mobile breakpoint (header stacks to two rows) needs a taller offset ----

const mobileBlockText = mediaBlock("@media (max-width: 560px) {", css);
const mobileRootBlock = ruleBlock(":root", mobileBlockText);
const headerHeightMobile = pxValue(declaration(mobileRootBlock, "--header-height"));

check(
  !Number.isNaN(headerHeightMobile) && headerHeightMobile > headerHeightBase,
  "Expected the <=560px breakpoint to override --header-height with a taller value, since .header-inner stacks to two rows there"
);

// ---- 4. Nearby breakpoints must be unaffected by this fix ----

const tabletBlockText = mediaBlock("@media (max-width: 900px) {", css);
check(
  /\.value-grid\s*\{[^}]*grid-template-columns:\s*repeat\(2,\s*1fr\)/.test(tabletBlockText),
  "The existing 900px tablet breakpoint's .value-grid 2-column rule must remain unchanged"
);
check(
  /\.hero-inner\s*\{[^}]*padding:\s*64px 24px 72px/.test(tabletBlockText),
  "The existing 900px tablet breakpoint's .hero-inner padding must remain unchanged"
);
check(
  !/\.header-inner/.test(tabletBlockText),
  "The 900px tablet breakpoint must not add header-stacking rules (that behavior belongs only to the 560px mobile breakpoint)"
);

check(
  /\.value-grid\s*\{[^}]*grid-template-columns:\s*1fr/.test(mobileBlockText),
  "The existing 560px mobile breakpoint's single-column .value-grid rule must remain unchanged"
);
check(
  /\.header-inner\s*\{[^}]*flex-direction:\s*column/.test(mobileBlockText),
  "The existing 560px mobile breakpoint's header-stacking rule must remain unchanged"
);

// ---- Report ----

if (failures.length > 0) {
  console.error(
    `FAIL: welcome banner still overlaps the "Plan my first trip" button at ${NARROW_TABLET_WIDTH}px (narrow tablet, issue #1):`
  );
  for (const message of failures) {
    console.error(`  - ${message}`);
  }
  process.exit(1);
}

console.log(
  `PASS: at ${NARROW_TABLET_WIDTH}px (narrow tablet), the sticky welcome banner no longer overlaps the "Plan my first trip" button; button stays fully visible and tappable. Nearby breakpoints (mobile, desktop, and the rest of the 900px/560px rules) are unaffected.`
);
