#!/usr/bin/env python3
"""Pixel-parity check: reference build vs React build, Microsoft Edge only.

For each page it renders both sides at 1440x900 (full page), diffs the PNGs at
an RGB-distance threshold, and prints the differing-pixel percentage, both
scroll heights, and the worst horizontal bands with their x-runs.

Usage
-----
    python compare.py                       # all pages
    python compare.py dashboard routeplan   # selected pages
    python compare.py --ref http://127.0.0.1:8130 --ours http://localhost:5173

Requires: pip install -r requirements.txt   (Playwright + Pillow)
Microsoft Edge must be installed; channel="msedge" uses it directly, so no
Playwright browser download is needed.

Exit code: 0 always (it is a measuring tool, not a gate). Use --json to get a
machine-readable summary you can assert on.
"""

from __future__ import annotations

import argparse
import json
import os
import sys

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

# Captured ids used by the reference build's detail routes.
VEHICLE_ID = "53616c7465645f5fbb436c801f965878fc2325bff8f6a57b283740618616ff4d"
USER_ID = "53616c7465645f5fbffd843356a830c7c6ceed7fb66221fa7766a4affd0615e8"

# name -> (React route, reference path)
SCREENS = {
    "dashboard": ("/dashboard", "/dashboard.html"),
    "live": ("/live", "/live.html"),
    "vehicles": ("/vehicles", "/vehicles.html"),
    "vehicle-detail": (
        f"/vehicles/{VEHICLE_ID}/view/vehicle-details",
        f"/vehicles/{VEHICLE_ID}/view/vehicle-details/index.html",
    ),
    "drivers": ("/drivers", "/drivers.html"),
    "users": ("/users", "/users.html"),
    "user-detail": (
        f"/users/{USER_ID}/view/user-details",
        f"/users/{USER_ID}/view/user-details/index.html",
    ),
    "routeplan": ("/routeplan", "/routeplan.html"),
    "viewmap": ("/routeplan/view-on-map", "/routeplan-viewmap.html"),
    "reports": ("/reports", "/reports.html"),
    "expensereports": ("/expensereports", "/expensereports.html"),
    "operations": ("/operations", "/operations.html"),
    "fleet": ("/fleet", "/fleet.html"),
    "deviationsettings": ("/deviationsettings", "/deviationsettings.html"),
}


def diff(path_a: str, path_b: str, threshold: int):
    """Return (pct, size_a, size_b, pixel_access, (w, h))."""
    img_a = Image.open(path_a).convert("RGB")
    img_b = Image.open(path_b).convert("RGB")
    w = min(img_a.width, img_b.width)
    h = min(img_a.height, img_b.height)
    delta = ImageChops.difference(
        img_a.crop((0, 0, w, h)), img_b.crop((0, 0, w, h))
    ).convert("L")
    pixels = delta.load()
    bad = sum(1 for y in range(h) for x in range(w) if pixels[x, y] > threshold)
    return 100.0 * bad / (w * h), img_a.size, img_b.size, pixels, (w, h)


def bands(pixels, w: int, h: int, threshold: int, limit: int = 10):
    """Group differing rows into bands; return the biggest ones."""
    rows = [(y, sum(1 for x in range(w) if pixels[x, y] > threshold)) for y in range(h)]
    found, current = [], None
    for y, count in rows:
        if count > 6:
            if current is None:
                current = [y, y, count]
            else:
                current[1] = y
                current[2] += count
        elif current:
            found.append(current)
            current = None
    if current:
        found.append(current)

    out = []
    for y0, y1, count in sorted(found, key=lambda b: -b[2])[:limit]:
        xs = [
            x
            for x in range(w)
            if any(pixels[x, y] > threshold for y in range(y0, y1 + 1))
        ]
        runs, run = [], None
        for x in xs:
            if run is None:
                run = [x, x]
            elif x - run[1] <= 4:
                run[1] = x
            else:
                runs.append(tuple(run))
                run = [x, x]
        if run:
            runs.append(tuple(run))
        out.append({"y0": y0, "y1": y1, "pixels": count, "runs": runs[:8]})
    return out


def shoot(page, url: str, path: str, settle_ms: int) -> None:
    page.goto(url, wait_until="load", timeout=120_000)
    page.wait_for_timeout(settle_ms)
    page.evaluate("() => window.scrollTo(0, 0)")
    page.wait_for_timeout(400)
    page.screenshot(path=path, full_page=True)


def main() -> int:
    here = os.path.dirname(os.path.abspath(__file__))
    parser = argparse.ArgumentParser(description="Reference vs React pixel parity")
    parser.add_argument("pages", nargs="*", default=[], help="page names (default: all)")
    parser.add_argument("--ref", default="http://127.0.0.1:8130")
    parser.add_argument("--ours", default="http://localhost:5173")
    parser.add_argument("--out", default=os.path.join(here, "out"))
    parser.add_argument("--threshold", type=int, default=24)
    parser.add_argument("--settle-ref", type=int, default=9000, help="ms to wait for the reference")
    parser.add_argument("--settle-ours", type=int, default=3500, help="ms to wait for the React app")
    parser.add_argument("--json", action="store_true", help="print a JSON summary at the end")
    args = parser.parse_args()

    names = args.pages or list(SCREENS)
    unknown = [n for n in names if n not in SCREENS]
    if unknown:
        parser.error(f"unknown page(s): {', '.join(unknown)}")
    os.makedirs(args.out, exist_ok=True)

    summary = []
    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge")
        page = browser.new_page(viewport={"width": 1440, "height": 900})
        errors: list[str] = []
        page.on(
            "console",
            lambda message: errors.append(message.text[:120])
            if message.type == "error"
            else None,
        )
        for name in names:
            route, reference = SCREENS[name]
            shot_ref = os.path.join(args.out, f"{name}-ref.png")
            shot_ours = os.path.join(args.out, f"{name}-ours.png")
            errors.clear()
            shoot(page, args.ref + reference, shot_ref, args.settle_ref)
            ref_errors = list(errors)
            errors.clear()
            shoot(page, args.ours + route, shot_ours, args.settle_ours)
            our_errors = list(errors)

            pct, size_ref, size_ours, pixels, (w, h) = diff(
                shot_ref, shot_ours, args.threshold
            )
            size_note = "" if size_ref[1] == size_ours[1] else "  SIZE-MISMATCH"
            print(
                f"{name:20s} pct={pct:6.3f}%  scrollH ref={size_ref[1]} ours={size_ours[1]}"
                + size_note
                + (f"  console={our_errors[:2]}" if our_errors else "  console=ok")
                + (f"  (ref console: {len(ref_errors)})" if ref_errors else ""),
                flush=True,
            )
            page_bands = bands(pixels, w, h, args.threshold)
            for band in page_bands:
                print(
                    f"   band y={band['y0']}..{band['y1']} n={band['pixels']} x={band['runs']}"
                )
            summary.append(
                {
                    "page": name,
                    "pct": round(pct, 4),
                    "scrollH": {"ref": size_ref[1], "ours": size_ours[1]},
                    "sizeMismatch": size_ref[1] != size_ours[1],
                    "bands": page_bands,
                    "consoleErrors": our_errors[:5],
                    "refConsoleErrors": ref_errors[:5],
                }
            )
        browser.close()

    with open(os.path.join(args.out, "summary.json"), "w", encoding="utf-8") as handle:
        json.dump(summary, handle, indent=2)
    if args.json:
        print(json.dumps(summary))
    return 0


if __name__ == "__main__":
    sys.exit(main())
