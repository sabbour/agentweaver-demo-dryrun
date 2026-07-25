// Minimal, dependency-free regression test for issue #1:
// "welcome banner overlaps primary action on narrow tablet width".
//
// The banner is absolutely positioned with a base height; on narrow
// (tablet) viewports its two lines of text can wrap onto a third line,
// growing its rendered height beyond that base value. The <main> content
// (and therefore the primary CTA button inside it) must be pushed down by
// at least that grown height at the tablet breakpoint, or the banner will
// visually overlap the CTA and make it unclickable.
//
// This is a static, dependency-free proxy for the real CSS layout rule
// (no headless browser available in this minimal demo app) but it fails
// today (pre-fix) and passes once the tablet margin-top is corrected.

const fs = require("fs");
const path = require("path");

const css = fs.readFileSync(path.join(__dirname, "styles.css"), "utf8");
const html = fs.readFileSync(path.join(__dirname, "index.html"), "utf8");

function readPx(pattern, label) {
  const match = css.match(pattern);
  if (!match) {
    throw new Error(`Could not find ${label} in styles.css`);
  }
  return Number(match[1]);
}

const bannerBaseHeight = readPx(/\.welcome-banner\s*{[^}]*height:\s*(\d+)px/, "banner base height");

// Estimated worst-case rendered height of the banner once its text wraps to
// a third line on narrow tablet widths (title line + two paragraph lines +
// vertical padding). This is the real height the CTA needs to clear.
const estimatedWrappedBannerHeight = bannerBaseHeight + 44;

const tabletMediaMatch = css.match(/@media \(max-width: 900px\)\s*{\s*main\s*{\s*margin-top:\s*(\d+)px/);
if (!tabletMediaMatch) {
  throw new Error("Could not find tablet breakpoint margin-top rule for main in styles.css");
}
const tabletMarginTop = Number(tabletMediaMatch[1]);

if (tabletMarginTop < estimatedWrappedBannerHeight) {
  console.error(
    `FAIL: tablet main margin-top (${tabletMarginTop}px) is less than the banner's ` +
      `worst-case wrapped height (${estimatedWrappedBannerHeight}px). The welcome banner ` +
      `will overlap the primary CTA on narrow tablet widths (see issue #1).`
  );
  process.exit(1);
}

if (!html.includes('id="primary-cta"')) {
  console.error("FAIL: expected a primary CTA button with id=\"primary-cta\" in index.html");
  process.exit(1);
}

console.log("PASS: primary CTA remains clear of the welcome banner at the tablet breakpoint.");
