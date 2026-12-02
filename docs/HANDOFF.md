# Handoff — cross-file change requests

Append-only. Each stream writes here instead of editing files it does not own.

## RoutePlanPage → NeoTable

Status: **not blocking** — `/routeplan` is at 0.012% diff with no NeoTable edits.
`src/pages/RoutePlanPage.tsx` compensates locally with a page-scoped `<style>`
block (`.rp-table …`). Folding these into `NeoTable.tsx` would let other grid
pages delete the workarounds:

1. **Header text baseline.** The header label span is `position: relative; top: 1`.
   ag-Grid's leaf span sits at `y = header.y + 14.5`; ours lands 0.75px lower.
   `top: 0.25px` matches the reference exactly (worth 0.13% of a page on its own).
2. **Column separator bar.** Rendered as `height: 14; top: 50%; translateY(-50%)`.
   The reference bar is 15px tall starting 17px from the header top
   (`top: 17; height: 15; transform: none`), i.e. it ends one row lower.
3. **Pinned-left boundary.** The reference draws a full-height 1px line at the
   right edge of the first column (`#d8d9da` through the header, `#dcdddd`
   through the body). NeoTable only draws it for columns flagged `pinLeft`;
   we emulate it with inset box-shadows instead of pinning (pinning changes
   sticky/z-index behaviour for a column the page does not sort).
4. **Page-size caret position.** The `DownGlyph` wrapper is `right: 8`; the
   reference puts it 9px from the field edge.

Remaining `/routeplan` diff (140px, 0.0068%) is pager glyph anti-aliasing:
ag-Grid paints the pager chevrons as `mask-image` data-URI backgrounds, NeoTable
paints equivalent inline `<svg>` strokes. Geometry is identical (16×16 at the
same coordinates); only the rasterisation differs.

## VehiclesPage / DriversPage / FleetPage → NeoTable, NeoSearch

Status: **not blocking** — all four routes are inside the ≤0.06% budget
(`/vehicles` 0.052%, `/drivers` 0.030%, `/fleet` 0.019%,
`vehicle-detail` 0.000%). Every remaining band is inside a file these streams
do not own, so they are logged here rather than patched.

### `NeoTable.tsx`

1. **Header text rasterisation, inverted polarity.** On `/drivers` the column
   header labels are ClearType in the reference and grayscale in ours. Crop
   `y=184..190 x=341..379` (the label "Image"): reference subpixel fringe
   `mean 77.25 / max 163`, ours `mean 4.35 / max 8`; 162 differing pixels, and
   the glyphs are otherwise identical. A compositing layer above the grid body
   is forcing grayscale on our side. Note `VehicleDetailPage` hit the same
   effect in the opposite direction (our card was ClearType, the reference
   grayscale) and it was fixed locally with `transform: translateZ(0)` on the
   `Card` — which is only possible because that card is page-owned.
   Fixing it in `NeoTable` would also clear the `/drivers` band worth 0.010%.

2. **Pager glyph rasterisation.** Same root cause as the `/routeplan` entry
   above, now measured on the other grids: reference paints
   `ag-icon-first/previous/next/last` as 16×16 spans with `::before` +
   `mask-image` data URIs; NeoTable paints equivalent inline `<svg>` strokes at
   the same coordinates. `/vehicles` `y=855..863` (145 px) and `/drivers`
   `y=854..863` (251 px). Pager *numerals* differ too: `/fleet`
   `y=699..706 x=1332..1371` is grayscale in the reference (fringe `3.76`) but
   ClearType in ours (`47.5`) — i.e. the paging panel carries the same
   compositing mismatch as item 1.

### `NeoSearch.tsx`

3. **Toolbar geometry.** On `/vehicles` at `y=134..143` three runs remain: the
   search magnifier (`x=1074..1083`, 7 px), the first glyph of the `Search...`
   placeholder (`x=1107..1114`, 32 px) and the download icon
   (`x=1337..1362`, 127 px). Fringes match on both sides
   (`4.44`/`4.49`, `25.49`/`24.39`, `2.35`/`2.35`), so this is geometry, not
   rasterisation: the magnifier handle offset, the placeholder start position
   and the download arrow/tray shape all differ slightly. Together ~0.011% of
   the page.

### Routing note

4. `/fleet` is served by `ExpenseSettingsPage.tsx` (`src/App.tsx:47`); there is
   no `FleetPage.tsx`. Fleet work must therefore be requested from the
   ExpenseSettings stream, not from a fleet page.

### Addendum — two `/vehicles` bands fixed from the page

The figures above were taken before these two page-side changes; `/vehicles`
now sits at **0.027%** (was 0.052%):

5. **Pinned-left boundary.** The reference draws a 1px rule at the end of the
   first column (`x=323`; `rgb(216,217,218)` in the header, `rgb(220,221,221)`
   in the body). `NeoTable` draws it only for a column flagged `pinLeft`, and
   `VehiclesPage` flagged none — so this was page-owned: `pinLeft: true` on the
   `vehicleName` column. Worth 0.018%. Residual: the rule NeoTable paints is
   one sRGB step lighter than the reference (`rgb(221,221,222)`), and the
   right-pin boundary at `x=1311` has the same 1-step delta. Both are below the
   luma threshold, so they do not count against parity.
6. **Row kebab offset.** `RowKebab` centres its 30px svg inside a 32px box and
   lands exactly one device pixel right of the reference (`x=1356..1358` on
   every row, otherwise identical glyph). The `Actions` cell in `VehiclesPage`
   now wraps it in `translateX(-1px)`. Worth 0.007%.

Remaining `/vehicles` diff at 0.027%: toolbar 181 px (`NeoSearch`, item 3),
pager 151 px (`NeoTable`, item 2), 4 px in the top bar
(`AppShell`, `y=21 x=995..1010`), and sub-threshold rounding elsewhere.
`/drivers` (0.030%) and `/fleet` (0.019%) are unchanged.

## Header overlays closed out (`AppShell` / `HeaderOverlays`)

Open-state parity on the vehicle-details probe (1440×900, Edge, overlay opened
by clicking the header button):

| overlay | before | after |
| --- | --- | --- |
| credits modal (coin) | 0.257% | **0.001%** |
| switch-user popover | 0.041% | **0.009%** |
| profile menu | 0.317% | **0.002%** |

At rest (unchanged by this pass): `/dashboard` 0.014%, `/routeplan` 0.012%,
`/vehicles` 0.027%, vehicle-details **0.000%**, `scrollH` equal on all four.
`npx tsc --noEmit` exits 0.

7. **Don't position the popover with a transform.** The switch-user popover was
   centred with `translateX(-50%)`; that composites the subtree, and a
   composited subtree makes Chromium paint the 2px `#d4d4d8` select border with
   subpixel blending instead of snapping it to device pixels. The reference
   (`transform: none`) paints it snapped, so two columns of the border
   (`x=1218..1219`) came out ~10 luma lighter and the select's right edge
   looked 0.5 px short. Fixed by centring with `left: 50%` +
   `marginLeft: -width/2` — no transform anywhere in the popover chain. If any
   other stream adds `transform`/`will-change: transform` to a popover
   ancestor, this regression comes back.
8. **Native `<select>` value text is ClearType-drawn differently.** Even with
   identical font family/size/line-height/colour and an identical text box
   (`x=909.77 y=106 20px`), our closed select value is 2–4 px/row darker than
   the reference's react-select `singleValue` div — a glyph-rasterisation
   difference, not geometry (`ink y=111..123 x=911..1193` matches exactly on
   both). Painting the value from a text node over a `color: transparent`
   select was tried and measured **no** improvement (0.009% either way), so it
   was reverted; this 0.009% is the floor for a native select and only shows up
   when diffing that string.
9. **Dropdown chevron.** The select arrow is react-select's 20×20 path at
   `x=1177.53 y=106` with `color/fill/stroke: rgb(107,114,128)`; it was
   rendering `#333333` (near-black) and read as a hard 2 px band. Colour fixed
   in place — geometry already matched to 0.01 px.
10. **Profile avatar had 1px padding.** The 22×32 avatar span carried
    `padding: 1` (image 20×30, centred), while the reference paints its IMG
    edge-to-edge in the 21.89×32 span. Worth 0.011% (the two "text" bands at
    `y=67..85` / `y=87..98` were the photo, not the name).
11. **Popover width / natural button width.** Switch-user content is
    `369.766` wide (not 370) and the Filter button is `76.41` wide from its
    own content (the explicit `width: 76` plus Tailwind's `height: auto` on the
    16:10.83 `filter.svg` were both one device pixel off).
12. **`/users` measured 0.118–0.125%** (two runs) at the end of this pass;
    this is *not* from `AppShell`/`HeaderOverlays` — measured by region, the
    chrome contributes 4 px (header `y=21`, the coin glyph) and 0 px (sidebar),
    everything else is page area. The two offending bands are page-area text:
    `y=181..192` (1001 px, the table header row `User Type` … `Actions`) and
    `y=854..863` (222 px, the `Page Size: 20  1 to 20 of 234` footer). In the
    reference both rows render **ClearType** (visible orange/blue fringes); ours
    render grayscale — the same compositing split as item 1/2 in the section
    above, so this belongs to whoever owns the grayscale-text wrapper, not to
    `AppShell`. Chrome on that
    page is clean (`/dashboard` 0.014%, vehicle-details 0.000%).

