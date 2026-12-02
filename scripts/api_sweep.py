"""API sweep: load every route of the app and capture console errors and
failed /api/ requests (HTTP status >= 400 or network failure).

Usage:  python scripts/api_sweep.py [--base http://localhost:5173]
Writes report.json + screenshots to %TEMP%/opencode/api-sweep.
"""
import argparse
import json
import os
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROUTES = [
    "/",
    "/live",
    "/dashboard",
    "/expensereports",
    "/vehicles",
    "/drivers",
    "/users",
    "/routeplan",
    "/reports",
    "/operations",
    "/fleet",
    "/deviationsettings",
    "/routeplan/view-on-map",
    "/users/VljbZjf/view/user-details",
    "/vehicles/353201353933184/view/vehicle-details",
]

OUT_DIR = os.path.join(tempfile.gettempdir(), "opencode", "api-sweep")
os.makedirs(OUT_DIR, exist_ok=True)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--base", default="http://localhost:5173")
    args = parser.parse_args()

    report = []
    current = {}

    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        page.on(
            "console",
            lambda msg: current.setdefault("console_errors", []).append(msg.text)
            if msg.type == "error"
            else None,
        )
        page.on(
            "pageerror",
            lambda err: current.setdefault("console_errors", []).append(f"pageerror: {err}"),
        )

        def on_response(response):
            if "/api/" in response.url and response.status >= 400:
                current.setdefault("failed_api", []).append(
                    {"url": response.url, "status": response.status}
                )

        def on_request_failed(request):
            if "/api/" in request.url:
                current.setdefault("failed_api", []).append(
                    {"url": request.url, "status": 0, "error": str(request.failure)}
                )

        page.on("response", on_response)
        page.on("requestfailed", on_request_failed)

        for route in ROUTES:
            current = {"route": route, "console_errors": [], "failed_api": []}
            try:
                page.goto(f"{args.base}{route}", wait_until="load", timeout=30000)
                try:
                    page.wait_for_load_state("networkidle", timeout=8000)
                except Exception:
                    pass
                page.wait_for_timeout(1500)
            except Exception as error:  # navigation failure
                current["console_errors"].append(f"navigation: {error}")
            report.append(current)
            name = "root" if route == "/" else route.strip("/").replace("/", "_")
            try:
                page.screenshot(path=os.path.join(OUT_DIR, f"sweep-{name}.png"))
            except Exception:
                pass

        # /monitor — same context, after the traffic generated above.
        current = {"route": "/monitor", "console_errors": [], "failed_api": []}
        try:
            page.goto(f"{args.base}/monitor", wait_until="load", timeout=30000)
            page.wait_for_timeout(2000)
        except Exception as error:
            current["console_errors"].append(f"navigation: {error}")
        report.append(current)
        try:
            page.screenshot(path=os.path.join(OUT_DIR, "sweep-monitor.png"))
        except Exception:
            pass

        # Debug badge only with ?debug=1
        badge_visible = None
        try:
            page.goto(f"{args.base}/dashboard?debug=1", wait_until="load", timeout=30000)
            page.wait_for_timeout(800)
            badge_visible = page.locator('a[title="Open API monitor"]').is_visible()
        except Exception as error:
            badge_visible = f"error: {error}"

        browser.close()

    report_path = os.path.join(OUT_DIR, "report.json")
    with open(report_path, "w", encoding="utf-8") as fh:
        json.dump({"base": args.base, "badge_visible": badge_visible, "report": report}, fh, indent=2)

    failures = 0
    for entry in report:
        api_bad = len(entry["failed_api"])
        con_bad = len(entry["console_errors"])
        if api_bad or con_bad:
            failures += 1
        flag = "FAIL" if (api_bad or con_bad) else " ok "
        print(f"{flag} {entry['route']:<48} api:{api_bad} console:{con_bad}")
        for f in entry["failed_api"]:
            print(f"        [api {f['status']}] {f['url']}")
        for c in entry["console_errors"]:
            print(f"        [console] {str(c)[:300]}")

    print(f"\nDebug badge (?debug=1) visible: {badge_visible}")
    print(f"Report: {report_path}")
    if failures == 0:
        print("SWEEP CLEAN — zero failing API calls, zero console errors")
        return 0
    print(f"{failures} route(s) with problems")
    return 1


if __name__ == "__main__":
    sys.exit(main())
