# Pixel-parity harness

Compares the React build against the captured reference build, one full page at
a time, in **Microsoft Edge** (the reference bundle's rendering target).

```powershell
pip install -r requirements.txt
# reference: D:\website-scarp\neotrack_offline; python serve.py   (port 8130)
# app:       npm run dev                                          (port 5173)
python compare.py                 # all 14 pages
python compare.py dashboard live  # selected pages
```

Output per page:

```
dashboard            pct= 0.038%  scrollH ref=2033 ours=2033  console=ok
   band y=435..445 n=756 x=[(232, 272), (278, 290), ...]
```

- `pct` — differing pixels above an RGB-distance threshold of 24, as a
  percentage of the full-page area.
- `scrollH` — `documentElement.scrollHeight` implied by the full-page
  screenshot; a mismatch means layout height drifted.
- `band` — rows with more than 6 differing pixels, largest first, with the
  x-runs inside them. Use these to locate the offending element.

Screenshots and `summary.json` are written to `out/` (gitignored).

## Interpreting results

| pct | meaning |
| --- | --- |
| ≤ 0.05 % | done — remainder must be proven font antialiasing |
| 0.05–0.15 % | acceptable only for chart/legend AA or reference-side jitter |
| > 0.15 % | real layout/colour/geometry difference |

Two consecutive reference loads are not identical (live data, map tiles,
timer text). Measure the reference twice before blaming the React build.

## Rules

- Edge only: `channel="msedge"`. Bundled Chromium rasterises text differently,
  so numbers are not comparable across browsers.
- Wait for the reference to hydrate (9 s) and for the app's mock API (3.5 s).
  Both are CLI flags: `--settle-ref`, `--settle-ours`.
- Never park the pointer over a hover target: both sides are screenshotted
  with the pointer at its default position.
