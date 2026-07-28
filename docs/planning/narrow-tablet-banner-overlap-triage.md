# Triage: narrow-tablet welcome banner overlaps "Plan my first trip" (issue #1)

## Note on source access
GitHub issue #1 could not be fetched directly in this sandbox (no `gh auth` /
`GH_TOKEN`, and outbound web fetch to the issue URL was denied by the operator).
This diagnosis is reconstructed from repo history and direct code inspection,
which give a high-confidence, consistent picture:

- The project's seed commit (`29a6151`, "seed minimal demo app with issue #1
  layout bug") is the origin of issue #1 and states the bug in its own words:
  **"welcome banner overlaps the primary CTA on narrow tablet widths"**, and
  its inline code comments describe the mechanism as a persistent/banner
  element whose effective height isn't accounted for when the primary CTA is
  positioned near it at the tablet breakpoint.
- The current Trailhead landing page (`index.html` / `styles.css`) is a later
  rebuild of that same app, but **kept the identical tablet breakpoint number,
  `@media (max-width: 900px)`**, strongly indicating the reported viewport is
  a narrow tablet **≤ 900px wide** (e.g. a portrait tablet in the ~600–820px
  range, such as an iPad-class device or a split-screen tablet view — the
  historical common repro width for this breakpoint is ~768px).
- Reproduction steps implied by the issue/seed: load the page at a narrow
  tablet width, then use the "Plan my first trip" call-to-action link in the
  persistent header banner; the destination CTA button ends up visually
  covered by that same persistent banner.

## Root cause found in current code

The **"welcome banner"** in the current codebase is `.site-header`
(`index.html` lines 13–24 / `styles.css` lines 65–79), which is
`position: sticky; top: 0;` with `z-index: 10` — i.e. it stays pinned over
page content on scroll. It contains a ghost CTA:

```html
<a class="btn btn-ghost" href="#cta" ...>Plan my first trip</a>
```

which jumps to the `#cta` section (`.cta-band`, `index.html` lines 73–81),
whose primary button is the **second** "Plan my first trip" CTA:

```html
<a class="btn btn-primary btn-large" href="#" ...>Plan my first trip</a>
```

When the browser performs the anchor jump, it scrolls `#cta`'s top edge to
the viewport's top edge — but the sticky header then renders on top of that
same spot. **No `scroll-margin-top` / `scroll-padding-top` compensation
exists anywhere in `styles.css` or `index.html`** (verified via search — zero
matches), so the sticky banner overlaps the top of `.cta-band`, covering the
heading and, most visibly at the reduced padding used in the tablet
breakpoint, the "Plan my first trip" button itself.

This is amplified specifically at narrow-tablet widths because:
- `.cta-band` uses a fixed `padding: 72px 0` at all sizes (no breakpoint
  override), so the CTA content sits close to the top of the section.
- At the `@media (max-width: 900px)` tablet breakpoint, `.hero-inner`
  padding is already reduced (`64px 24px 72px` vs. the desktop
  `88px 24px 96px`), consistent with the rest of the page compacting at this
  width — the same compacting behavior narrows the effective clearance
  around the CTA band's button, making the sticky header's ~70px height
  (32px header-inner padding + ~40px content row) enough to fully cover the
  button rather than just its top edge.

## Summary

| Item | Value |
|---|---|
| Affected viewport width | ≤ 900px (tablet breakpoint; commonly reproduced around ~768px portrait) |
| Affected component (banner) | `.site-header` — `index.html:13-24`, `styles.css:64-79` (`position: sticky; top: 0; z-index: 10;`) |
| Affected component (button) | `.btn.btn-primary.btn-large` inside `#cta` / `.cta-band` — `index.html:73-81`, `styles.css:230-244` |
| Trigger | Anchor navigation via header's `href="#cta"` ghost CTA (`index.html:22`) |
| Root cause | No scroll-offset compensation (`scroll-margin-top`/`scroll-padding-top`) for the sticky header's height on anchor-jump targets |
| Existing breakpoint reused by issue | `@media (max-width: 900px)` (`styles.css:261`) — already present for `.value-grid` and `.hero-inner`, but not applied to `#cta`/`.cta-band` |

## Minimal fix approach (for the Fix subtask)

Add scroll-offset compensation sized to the sticky header's height so anchor
jumps land below the banner instead of under it:

1. Add a `scroll-margin-top` to the anchor target, e.g.:
   ```css
   #cta {
     scroll-margin-top: 88px; /* >= sticky header height, with a little buffer */
   }
   ```
   (Prefer a CSS custom property, e.g. `--header-height`, set once and
   reused, so it stays in sync with the header's real rendered height rather
   than a hard-coded guess.)
2. Alternatively/additionally set `html { scroll-padding-top: <header height>; }`
   so it applies to all in-page anchor targets, not just `#cta`.
3. Verify the header's actual rendered height (= header-inner vertical
   padding + content row height) to pick an accurate offset value rather than
   estimating; do not hard-code a number without measuring against the real
   `.site-header` box in the affected breakpoints (900px and narrower, plus
   the 560px mobile breakpoint where the header stacks to two rows and needs
   a larger offset).
4. Regression test should assert that, at the reported narrow-tablet width,
   the computed bounding box of `#cta .btn-primary` does not intersect the
   sticky header's bounding box after an anchor jump (or, if using a
   dependency-free static check like `test.js`, assert the CSS declares a
   `scroll-margin-top`/`scroll-padding-top` value at least equal to the
   header's rendered height at that breakpoint).

## Out of scope / not the cause
- The hero section's primary CTA (`#primary-cta`, `index.html:37-39`) is not
  the overlapping button — it is not itself covered because it's not an
  anchor-scroll target; the affected button is the CTA-band button reached
  via the header's `#cta` link.
- `.value-grid` / mobile (`≤560px`) header-stacking rules are unrelated to
  this defect and should be left unchanged.
