"""Phase 2: palm oil export corridors from UN Comtrade, fetched automatically.

Reporters: Malaysia (458) and Indonesia (360). Goods: HS 1511 (palm oil) and
HS 1513 (palm kernel oil). All destinations, the latest 12 months that both
reporters have published (monthly data).

    python etl/comtrade.py            # fetch missing months, then build the JSON
    python etl/comtrade.py --offline  # build from the cache only
    python etl/comtrade.py --check    # totals in the JSON = sums in the cache

Output: data/trade_corridors_comtrade.json, the same shape as
data/trade_corridors.json (data contract). The MPOB/BPS file stays the default
on the site; the globe shows this file only with ?src=comtrade.

Without a key the script uses the public preview API (500 records a call, a
few calls a minute). With a free Comtrade key in the COMTRADE_KEY environment
variable it uses the full API instead. Never write the key into a file.
"""
import argparse
import csv
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "trade_corridors_comtrade.json"
CACHE = ROOT / "data" / "manual" / "comtrade_monthly.csv"
CENTROIDS = Path(__file__).resolve().parent / "country_centroids.csv"

PREVIEW_URL = "https://comtradeapi.un.org/public/v1/preview/C/M/HS"
FULL_URL = "https://comtradeapi.un.org/data/v1/get/C/M/HS"
SITE_URL = "https://comtradeplus.un.org/"
HS = "1511,1513"
REPORTERS = {"MY": (458, "Malaysia", [101.4, 3.0]), "ID": (360, "Indonesia", [101.4, 1.7])}
# EU-27 as Comtrade partner codes (France = 251, Italy = 381 in Comtrade).
EU27 = {40, 56, 100, 191, 196, 203, 208, 233, 246, 250, 251, 276, 300, 348, 372,
        380, 381, 428, 440, 442, 470, 528, 616, 620, 642, 703, 705, 724, 752}
FIELDS = ["reporter", "period", "cmd_code", "partner_code", "net_weight_kg", "value_usd"]
MYT = timezone(timedelta(hours=8))


def months_back(end, n):
    y, m = int(end[:4]), int(end[4:])
    out = []
    for _ in range(n):
        out.append(f"{y}{m:02d}")
        y, m = (y - 1, 12) if m == 1 else (y, m - 1)
    return out[::-1]


def fetch(reporter, period):
    """One month, one reporter, both HS codes, every partner. Returns API records."""
    key = os.environ.get("COMTRADE_KEY", "").strip()
    q = {"reporterCode": reporter, "period": period, "cmdCode": HS, "flowCode": "X",
         "partner2Code": 0, "customsCode": "C00", "motCode": 0}
    url = (FULL_URL if key else PREVIEW_URL) + "?" + urllib.parse.urlencode(q)
    req = urllib.request.Request(url, headers={"User-Agent": "inquiralab-etl"})
    if key:
        req.add_header("Ocp-Apim-Subscription-Key", key)
    for attempt in range(5):
        try:
            with urllib.request.urlopen(req, timeout=90) as r:
                d = json.load(r)
            break
        except urllib.error.HTTPError as e:
            if e.code == 429 and attempt < 4:
                time.sleep(20 * (attempt + 1))
                continue
            raise
    if d.get("error"):
        raise RuntimeError(f"Comtrade {reporter} {period}: {d['error']}")
    rows = d.get("data") or []
    if not key and len(rows) >= 500:
        print(f"  warning: {reporter} {period} hit the 500-record preview limit; set COMTRADE_KEY", file=sys.stderr)
    return rows


def read_cache():
    if not CACHE.exists():
        return []
    with CACHE.open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def write_cache(rows):
    rows.sort(key=lambda r: (int(r["reporter"]), r["period"], r["cmd_code"], int(r["partner_code"])))
    with CACHE.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        w.writerows(rows)


def to_rows(reporter, period, recs):
    out = []
    for r in recs:
        kg = r.get("netWgt") or 0
        if not kg and r.get("qtyUnitCode") == 8:  # quantity already in kg
            kg = r.get("qty") or 0
        out.append({"reporter": reporter, "period": period, "cmd_code": r["cmdCode"],
                    "partner_code": r["partnerCode"], "net_weight_kg": round(kg, 1),
                    "value_usd": round(r.get("primaryValue") or 0, 2)})
    return out


def latest_period(reporter, have):
    """Newest month this reporter has published, looking back up to 8 months."""
    now = datetime.now(MYT)
    start = f"{now.year}{now.month:02d}"
    for p in months_back(start, 9)[::-1][1:]:
        if p in have:
            return p
        time.sleep(3)
        if fetch(reporter, p):
            return p
    raise RuntimeError(f"No monthly Comtrade data for reporter {reporter} in the last 8 months")


def update():
    rows = read_cache()
    have = {}
    for r in rows:
        have.setdefault(int(r["reporter"]), set()).add(r["period"])
    ends = {}
    for ex, (code, name, _) in REPORTERS.items():
        ends[code] = latest_period(code, have.get(code, set()))
        print(f"{name}: latest month {ends[code]}")
    end = min(ends.values())  # same 12 months for both, so they compare
    for code in ends:
        for p in months_back(end, 12):
            if p in have.get(code, set()):
                continue
            time.sleep(6)
            recs = fetch(code, p)
            rows = [r for r in rows if not (int(r["reporter"]) == code and r["period"] == p)]
            rows += to_rows(code, p, recs)
            have.setdefault(code, set()).add(p)
            print(f"  {code} {p}: {len(recs)} records")
            write_cache(rows)  # save as we go, so a 429 later loses nothing
    write_cache(rows)
    return end


def centroids():
    with CENTROIDS.open(encoding="utf-8") as f:
        return {int(r["partner_code"]): (r["name"], float(r["lon"]), float(r["lat"])) for r in csv.DictReader(f)}


def world_total(mine):
    """Partner World per HS code and month. Where the World row has no weight
    (e.g. Malaysia HS 1513, Mar 2026), use the sum of the partners instead."""
    w, parts = {}, {}
    for r in mine:
        k = (r["cmd_code"], r["period"])
        t, usd = float(r["net_weight_kg"]) / 1000, float(r["value_usd"])
        d = w if int(r["partner_code"]) == 0 else parts
        a = d.setdefault(k, [0.0, 0.0])
        a[0] += t
        a[1] += usd
    fixed, tot = [], [0.0, 0.0]
    for k in set(w) | set(parts):
        ww, pp = w.get(k, [0.0, 0.0]), parts.get(k, [0.0, 0.0])
        if ww[0] <= 0 < pp[0]:
            fixed.append(k)
        tot[0] += ww[0] if ww[0] > 0 else pp[0]
        tot[1] += ww[1] if ww[1] > 0 else pp[1]
    return tot[0], tot[1], sorted(fixed)


def label(p):
    return datetime.strptime(p, "%Y%m").strftime("%b %Y")


def build(end=None):
    rows = read_cache()
    if not rows:
        raise SystemExit("Cache is empty: run without --offline first.")
    geo = centroids()
    if end is None:  # newest month both reporters have in the cache
        end = min(max(r["period"] for r in rows if int(r["reporter"]) == c) for c, _, _ in REPORTERS.values())
    window = months_back(end, 12)
    series, exporters = [], {}
    for ex, (code, name, origin) in REPORTERS.items():
        mine = [r for r in rows if int(r["reporter"]) == code and r["period"] in window]
        got = sorted({r["period"] for r in mine})
        if len(got) < 12:
            print(f"warning: {name} has only {len(got)} of 12 months in the cache", file=sys.stderr)
        wt, wusd, fixed = world_total(mine)
        if fixed:
            print(f"note: {name} World row has no weight for {fixed}; used the partner sum", file=sys.stderr)
        by = {}
        for r in mine:
            t, usd = float(r["net_weight_kg"]) / 1000, float(r["value_usd"])
            pc = int(r["partner_code"])
            if pc == 0:
                continue
            b = by.setdefault(pc, {"t": 0.0, "usd": 0.0, "t1511": 0.0, "t1513": 0.0})
            b["t"] += t
            b["usd"] += usd
            b["t" + r["cmd_code"]] = b.get("t" + r["cmd_code"], 0.0) + t
        mapped = {"t": 0.0, "usd": 0.0}
        unmapped = {"t": 0.0, "usd": 0.0}
        eu = {"t": 0.0, "usd": 0.0}
        for pc, b in sorted(by.items(), key=lambda kv: -kv[1]["t"]):
            if pc in EU27:
                eu["t"] += b["t"]
                eu["usd"] += b["usd"]
            if pc not in geo or b["t"] <= 0:
                unmapped["t"] += b["t"]
                unmapped["usd"] += b["usd"]
                continue
            dname, lon, lat = geo[pc]
            mapped["t"] += b["t"]
            mapped["usd"] += b["usd"]
            series.append({"exporter": ex, "destination": dname, "partner_code": pc, "lon": lon, "lat": lat,
                           "volume_t": round(b["t"]), "value_usd": round(b["usd"]), "year": int(end[:4]),
                           "source": "UN Comtrade", "note": f"HS 1511: {b['t1511']:,.0f} t; HS 1513: {b['t1513']:,.0f} t"})
        exporters[ex] = {"name": name, "origin": origin, "latest": int(end[:4]), "years": {end[:4]: {
            "period": f"{label(window[0])} to {label(window[-1])} (12 months)",
            "months": got,
            "source": f"UN Comtrade, HS 1511 + 1513 exports reported by {name}",
            "source_url": SITE_URL, "is_sample": False,
            "total_t": round(mapped["t"]), "eu_t": round(eu["t"]),
            "total_exports_t": round(wt), "unmapped_t": round(unmapped["t"]),
            "total_usd": round(mapped["usd"]), "eu_usd": round(eu["usd"]),
            "total_exports_usd": round(wusd),
            "world_filled_from_partners": [f"HS {c} {p}" for c, p in fixed],
            "value_source": f"UN Comtrade, HS 1511 + 1513 exports reported by {name} (FOB, USD)",
            "value_source_url": SITE_URL}}}
    doc = {
        "id": "trade_corridors_comtrade",
        "title": "Palm oil export corridors by destination, latest 12 months (UN Comtrade)",
        "source": "UN Comtrade (reported by Malaysia and Indonesia), HS 1511 and 1513",
        "source_url": SITE_URL,
        "licence": "UN Comtrade terms of use: cite the source; no bulk re-distribution",
        "updated_at": datetime.now(MYT).isoformat(timespec="seconds"),
        "coverage": {"start": f"{window[0][:4]}-{window[0][4:]}-01", "end": f"{window[-1][:4]}-{window[-1][4:]}-28",
                     "months": window},
        "units": {"volume_t": "tonnes (net weight)", "value_usd": "USD, FOB",
                  "total_exports_t": "tonnes, all destinations (partner World)",
                  "eu_t": "tonnes to EU-27"},
        "is_sample": False,
        "exporters": exporters,
        "series": series,
    }
    OUT.write_text(json.dumps(doc, ensure_ascii=False, indent=1), encoding="utf-8")
    for ex, e in exporters.items():
        y = e["years"][end[:4]]
        n = sum(1 for s in series if s["exporter"] == ex)
        print(f"{e['name']}: {n} destinations, {y['total_t']:,} t mapped of {y['total_exports_t']:,} t, "
              f"USD {y['total_usd'] / 1e9:.2f} bn, EU {y['eu_t'] / max(y['total_exports_t'], 1):.1%}")


def check():
    """Totals in the JSON must equal the sums in the cache for the same months."""
    doc = json.loads(OUT.read_text(encoding="utf-8"))
    rows = read_cache()
    win = set(doc["coverage"]["months"])
    geo = centroids()
    ok = True
    for ex, (code, name, _) in REPORTERS.items():
        y = next(iter(doc["exporters"][ex]["years"].values()))
        mine = [r for r in rows if int(r["reporter"]) == code and r["period"] in win]
        w = world_total(mine)[0]
        m = sum(float(r["net_weight_kg"]) for r in mine if int(r["partner_code"]) in geo) / 1000
        mu = sum(float(r["value_usd"]) for r in mine if int(r["partner_code"]) in geo)
        s = sum(d["volume_t"] for d in doc["series"] if d["exporter"] == ex)
        for lab, a, b in [("all destinations t", w, y["total_exports_t"]), ("mapped t", m, y["total_t"]),
                          ("rows on globe t", m, s), ("mapped USD", mu, y["total_usd"])]:
            good = abs(a - b) <= max(2, 1e-6 * a) + len(mine)  # rounding per row
            ok &= good
            print(f"{'OK  ' if good else 'FAIL'} {name} {lab}: cache {a:,.0f} vs JSON {b:,.0f}")
        parts = sum(float(r["net_weight_kg"]) for r in mine if int(r["partner_code"]) != 0) / 1000
        print(f"info {name}: partners add up to {parts / max(w, 1):.1%} of World")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--offline", action="store_true", help="build from the cache, no network")
    ap.add_argument("--check", action="store_true", help="compare the JSON with the cache")
    a = ap.parse_args()
    if a.check:
        check()
    build(None if a.offline else update())
