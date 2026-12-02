# Parity Playbook (read this first)

Goal: pixel parity with the scraped reference at 1440×900, plus real React interactions.

## Absolute paths

| thing | path |
| --- | --- |
| Read-only reference source | `D:\website-scarp\neotrack_offline` (NEVER edit) |
| React app | `D:\website-scarp\neotrack-react` |
| Reference server | `http://127.0.0.1:8130` (already running) |
| Dev server | `http://localhost:5173` (already running, HMR on) |
| Reference full-page PNGs | `C:\Users\vishn\AppData\Local\Temp\opencode\mine\full-<page>-orig.png` |
| Our full-page PNGs | `C:\Users\vishn\AppData\Local\Temp\opencode\mine\full-<page>-ours.png` |
| Diff tool | `C:\Users\vishn\AppData\Local\Temp\opencode\check.py` (usage below) |
| Full sweep (all pages) | `C:\Users\vishn\AppData\Local\Temp\opencode\sweep_full.py` |

Reference routes map 1:1, e.g. ours `/vehicles` ↔ ref `/vehicles.html`;
detail routes: ours `/vehicles/<id>/view/vehicle-details` ↔ ref
`/vehicles/<id>/view/vehicle-details/index.html`. The ids are in `sweep_full.py`.

## Browser

Use **Microsoft Edge only**: `p.chromium.launch(channel="msedge")` (installed,
v158). Do not use the bundled Chromium — measurements are only comparable
when both sides are shot with Edge.

## Measure a single page

```
cd C:\Users\vishn\AppData\Local\Temp\opencode
python check.py <page-name>
```

`check.py` screenshots BOTH sides (ref full page, ours full page), writes
`mine/full-<page>-orig.png` / `-ours.png`, prints:

- `scrollH ref=… ours=…` — must be equal
- `pct` — % of pixels with channel delta > 24
- top diff bands `[y0, y1, count]` and x-runs inside them

Never trust an old screenshot: re-run after every edit. Reference needs
~9000 ms to hydrate; ours ~3000–4000 ms.

## Targets

- A page is "done" at ≤ 0.05 %, with identical `scrollH` and zero console
  errors. ≤ 0.15 % may be accepted only if every remaining band is proven
  font-AA noise (identical `getBoundingClientRect`, identical computed style,
  only glyph antialiasing differs) and documented in your report.
- Report before/after numbers, not "looks good".

## Hard rules

1. **Never modify `neotrack_offline`.** It is the evidence.
2. **Only touch files you own** (see roster in `docs/ROSTER.md`). If a fix needs
   another agent's file, append a note to `docs/HANDOFF.md` instead.
3. **Tailwind arbitrary values (`text-[#…]`, `w-[…]`) are dropped by the build.**
   Use inline `style={{ … }}` for any colour/size/geometry not expressible with
   the compiled utilities. Never introduce a new arbitrary class and assume it
   works — verify on screen.
4. Do not restart dev servers, do not `git commit`, do not touch fixtures under
   `public/api` except through `src/api/*` (PII: generated locally; the
   published copy is redacted).
5. Animations must be **transition** based (hover/expand), not keyframes, except
   the header spinner. No `setTimeout` easing.
6. Exact reference markup beats hand-drawn icons. Pull the ref `<svg>` from the
   live DOM (`document.querySelectorAll('svg')` + `outerHTML`) and inline it.
   Icons are frequently smaller/larger than ours — always compare the ref
   `getBoundingClientRect()` (x/y/w/h), not just the visual.
7. Verify interactions by actually clicking with Playwright, then screenshot
   the open state and diff it with the reference open state (use the same
   overlay-opening JS the reference needs: `.click()` on a button located by
   `innerText`, never by text locator).
8. `npx tsc --noEmit` must stay at exit 0 for every file you touch.

## Diagnostic recipes

Size/position off? Probe both DOMs:

```python
JS = """()=>{const sy=scrollY;return [...document.querySelectorAll('svg')]
 .map(s=>{const r=s.getBoundingClientRect();
   return {x:+r.x.toFixed(2), y:+(r.y+sy).toFixed(2), w:r.width, h:r.height,
           html:s.outerHTML.slice(0,300)}}) }"""
```

Compare computed styles for a text node (`fontSize`, `fontWeight`, `color`,
`letterSpacing`, `lineHeight`) — most 1-px text bands are a wrong size/weight or
a 1–2 px flex gap, not a font problem.

Colour band? Sample both PNGs at the same pixel and compare RGB before
recolouring.

## Reports

End your final message with:

```
PAGE: <name>
BEFORE: x.xx%  AFTER: x.xx%  scrollH ref/ours: n/n  console: <errors>
FILES: <paths>
LEFT: <bands + why they are irreducible, or "none">
```
