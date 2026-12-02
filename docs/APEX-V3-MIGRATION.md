# ApexCharts 3.54.1 migration (validated in a copy)

The reference bundle ships **ApexCharts 3.54.1**. A controlled experiment in
`C:\Users\vishn\AppData\Local\Temp\opencode\apex-v3` (a copy of the app, main
tree untouched) proved:

| band | 8.9.1 | 3.54.1 |
| --- | --- | --- |
| dashboard legend y435–445 | 756 px | **0 px** |
| dashboard whole page | 0.038 % | 0.0369 % |
| expensereports whole page | 0.124 % | **0.0616 %** |
| expensereports chart baseline y367–368 | 1 078 px | **0** |
| expensereports legend y411–419 | ~980 px | **0** |

`react-apexcharts@1.4.1` is required (2.2.1 declares Apex ≥ 5.10.1).
No chart option had to change: `donut.size:'75%'`,
`plotOptions.pie.donut.labels.{name,value,total}` (including the `offsetY`
tuning on the expense donut), legend formatters and markers all render
identically under v3.

## Apply (only after wave-1 parity agents report)

```powershell
cd D:\website-scarp\neotrack-react
npm install apexcharts@3.54.1 react-apexcharts@1.4.1 --save-exact
npx tsc --noEmit
```

Then, with the dev server restarted (vite pre-bundles deps):

```powershell
cd C:\Users\vishn\AppData\Local\Temp\opencode
python check.py dashboard expensereports live reports routeplan viewmap
```

Expected: dashboard and expensereports improve; no other page regresses. If any
page regresses, compare against the v3 copy on port 5180 before reverting.

## Rollback

```powershell
npm install apexcharts@8.9.1 react-apexcharts@2.2.1 --save-exact
```

## Caveats

- Vite `optimizeDeps` cache must be cleared (`node_modules/.vite`) or the old
  bundle keeps being served.
- Re-check `plotOptions.pie.donut.labels.value.offsetY` visually: v3 computed
  the same label positions in the probe, but the exact `offsetY` constant
  (-5.5) was tuned on v8 — re-measure the expense donut label after the swap.
