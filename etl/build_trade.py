"""Build the trade and market JSON files for the Observatory (6.1) and Market & trade (6.2) pages.

Inputs
  data/manual/trade_corridors.csv   Malaysia corridors by destination, entered by hand (MPOB Overview)
  data/manual/exporter_totals.csv   Malaysia total palm oil exports per year (MPOB Overview)
  data/manual/bps_palm_oil_exports_by_destination_2012-2025.csv   Indonesia, BPS table 1026 as downloaded
  data/manual/mpob_monthly.csv      monthly palm oil exports and closing stocks (MPOB, manual)
  data/manual/bnm_usdmyr_monthly.csv  BNM monthly average USD/MYR (refreshed from data.gov.my)
  data/manual/comtrade_my_hs1511.csv  Malaysia HS 1511 export value by partner (refreshed from UN Comtrade)
  World Bank Pink Sheet             CMO-Historical-Data-Monthly.xlsx (downloaded, or --pink FILE)

Outputs (data contract, guide section 7.1)
  data/trade_corridors.json
  data/mpob_monthly.json
  data/cpo_price.json

Run from the repo root:
  pip install openpyxl
  python etl/build_trade.py            # downloads the Pink Sheet
  python etl/build_trade.py --pink CMO-Historical-Data-Monthly.xlsx
  python etl/build_trade.py --check    # only checks that the JSON totals match the CSVs
"""
import argparse
import csv
import datetime as dt
import json
import pathlib
import sys
import urllib.error
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANUAL = ROOT / "data" / "manual"
OUT = ROOT / "data"

# The World Bank changes this link every month. Copy the new one from
# https://www.worldbank.org/en/research/commodity-markets ("Monthly prices").
PINK_URL = ("https://thedocs.worldbank.org/en/doc/74e8be41ceb20fa0da750cda2f6b9e4e-0050012026/"
            "related/CMO-Historical-Data-Monthly.xlsx")
# BNM monthly exchange rates (mid-day 1200 rates), published by data.gov.my, CC BY 4.0
FX_URL = "https://storage.data.gov.my/finsector/exr/monthly.csv"
# UN Comtrade public preview API (no key): Malaysia as reporter, HS 1511 (palm oil), exports, by partner
COMTRADE_URL = ("https://comtradeapi.un.org/public/v1/preview/C/A/HS?reporterCode=458&period={year}&cmdCode=1511"
                "&flowCode=X&partner2Code=0&customsCode=C00&motCode=0")
COMTRADE_SOURCE = "UN Comtrade, HS 1511 exports reported by Malaysia (FOB, USD)"
COMTRADE_URL_PUBLIC = "https://comtradeplus.un.org/"
# Comtrade partner codes for the MPOB destinations; the EU is the sum of the 27 members
CT_PARTNER = {"India": [699], "Kenya": [404], "China": [156], "Türkiye": [792], "Philippines": [608], "Japan": [392],
              "Pakistan": [586],
              "European Union": [40, 56, 100, 191, 196, 203, 208, 233, 246, 250, 251, 276, 300, 348, 372, 380, 381, 428,
                                 440, 442, 470, 528, 616, 620, 642, 703, 705, 724, 752]}
MONTHS_NEEDED = 24
EXPORTERS = {"MY": "Malaysia", "ID": "Indonesia"}
ORIGIN = {"MY": [101.4, 3.0], "ID": [101.4, 1.7]}  # Port Klang, Dumai


def now():
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec="seconds")


def write(name, doc):
    path = OUT / f"{name}.json"
    path.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"wrote {path.relative_to(ROOT)} ({len(doc['series'])} rows)")


def read_csv(name):
    with open(MANUAL / name, newline="", encoding="utf-8") as f:
        return list(csv.DictReader(f))


EU27 = {"European Union", "Austria", "Belgium", "Bulgaria", "Croatia", "Cyprus", "Czechia", "Denmark", "Estonia",
        "Finland", "France", "Germany", "Greece", "Hungary", "Ireland", "Italy", "Latvia", "Lithuania", "Luxembourg",
        "Malta", "Netherlands", "Poland", "Portugal", "Romania", "Slovakia", "Slovenia", "Spain", "Sweden"}

# BPS table 1026, downloaded by hand from bps.go.id (the site blocks scripts)
BPS_FILE = "bps_palm_oil_exports_by_destination_2012-2025.csv"
BPS_SOURCE = "BPS Statistics Indonesia: Exports of Palm Oil by Major Countries of Destination (table 1026)"
BPS_URL = "https://www.bps.go.id/en/statistics-table/1/MTAyNiMx/ekspor-minyak-kelapa-sawit-menurut-negara-tujuan-utama--2012-2022"
BPS_GEO = {"India": ("India", 72.8, 19.0), "China": ("China", 121.5, 31.2), "Pakistan": ("Pakistan", 67.0, 24.8),
           "Netherlands": ("Netherlands", 4.5, 51.9), "The United States": ("United States", -95.3, 29.7),
           "Spain": ("Spain", 2.2, 41.4), "Egypt": ("Egypt", 32.3, 31.3), "Bangladesh": ("Bangladesh", 91.8, 22.3),
           "Italy": ("Italy", 8.9, 44.4), "Singapore": ("Singapore", 103.8, 1.3)}


def read_bps(block="Net weight", scale=1000):
    """One block of the BPS CSV -> {year: {country: value}} including Others and Total.
    Net weight is in 000 ton (scale 1000 -> tonnes); FOB value is in million US$ (scale 1e6 -> USD)."""
    with open(MANUAL / BPS_FILE, newline="", encoding="utf-8-sig") as f:
        raw = list(csv.reader(f))
    hdr = next(r for r in raw if r and r[0].startswith("Country"))
    years = [int(y) for y in hdr[1:] if y.strip().isdigit()]
    start = next(i for i, r in enumerate(raw) if len(r) > 1 and block in r[1]) + 1
    out = {y: {} for y in years}
    for r in raw[start:]:
        if not r or not r[0].strip():
            break
        for y, v in zip(years, r[1:]):
            out[y][r[0].strip()] = round(float(v.replace(",", "")) * scale)
    for y, d in out.items():
        named = sum(v for k, v in d.items() if k not in ("Others", "Total"))
        if abs(named + d["Others"] - d["Total"]) > scale * 1.2:  # rounding of 0.1 unit per row
            sys.exit(f"BPS {y} {block}: countries + Others != Total")
    return out


def update_comtrade(years):
    """Refresh data/manual/comtrade_my_hs1511.csv for the given years (one API call per year)."""
    import time
    out = []
    for y in sorted(years):
        print(f"downloading UN Comtrade {y} ...")
        for attempt in range(4):
            try:
                with urllib.request.urlopen(COMTRADE_URL.format(year=y), timeout=60) as r:
                    doc = json.loads(r.read().decode("utf-8"))
                break
            except urllib.error.HTTPError as e:
                if e.code != 429 or attempt == 3:
                    raise
                print("  rate limited, waiting 20 s ...")
                time.sleep(20)
        if doc.get("error"):
            sys.exit(f"Comtrade {y}: {doc['error']}")
        for x in doc["data"]:
            out.append((y, x["partnerCode"], x["primaryValue"], x.get("netWgt") or ""))
        time.sleep(2)  # the public API allows only a few calls a minute
    with open(MANUAL / "comtrade_my_hs1511.csv", "w", newline="", encoding="utf-8") as f:
        f.write("year,partner_code,value_usd,net_weight_kg\n")
        for row in out:
            f.write(",".join(str(v) for v in row) + "\n")
    print(f"wrote data/manual/comtrade_my_hs1511.csv ({len(out)} rows)")


def read_comtrade():
    try:
        rows = read_csv("comtrade_my_hs1511.csv")
    except FileNotFoundError:
        return {}
    out = {}
    for r in rows:
        out.setdefault(int(r["year"]), {})[int(r["partner_code"])] = float(r["value_usd"])
    return out


def build_corridors():
    series, meta = [], {ex: {"name": n, "origin": ORIGIN[ex], "years": {}} for ex, n in EXPORTERS.items()}
    totals = {(r["exporter"], int(r["year"])): int(r["total_exports_t"]) for r in read_csv("exporter_totals.csv")}

    def add(ex, dest, lon, lat, vol, year, period, source, url, sample, note, usd=None):
        if vol <= 0:
            sys.exit(f"{ex} {year}: volume must be > 0 ({dest})")
        row = {"exporter": ex, "destination": dest, "lon": lon, "lat": lat, "volume_t": vol,
               "year": year, "source": source, "note": note}
        if usd is not None:
            row["value_usd"] = usd
        series.append(row)
        y = meta[ex]["years"].setdefault(str(year), {"period": period, "source": source, "source_url": url,
                                                     "is_sample": sample, "total_t": 0, "eu_t": 0,
                                                     "total_exports_t": totals.get((ex, year))})
        y["total_t"] += vol
        if dest in EU27:
            y["eu_t"] += vol
        if usd is not None:
            y["total_usd"] = y.get("total_usd", 0) + usd
            y["eu_usd"] = y.get("eu_usd", 0) + (usd if dest in EU27 else 0)

    ct = read_comtrade()
    for r in read_csv("trade_corridors.csv"):
        ex = r["exporter"].strip()
        if ex not in EXPORTERS:
            sys.exit(f"trade_corridors.csv: unknown exporter {ex!r}")
        if r.get("is_sample", "").strip() not in ("true", "false") or (r["source_url"].strip() and not r["source_url"].strip().startswith("https://")):
            sys.exit(f"trade_corridors.csv: columns out of place for {r['destination']!r} (quote any text that has a comma)")
        dest, year = r["destination"].strip(), int(r["year"])
        usd = None
        if ex == "MY" and year in ct and dest in CT_PARTNER:
            usd = round(sum(ct[year].get(c, 0) for c in CT_PARTNER[dest]))
        add(ex, dest, float(r["lon"]), float(r["lat"]), int(r["volume_t"]), year,
            r["period"].strip(), r["source"].strip(), r["source_url"].strip(), r["is_sample"].strip() == "true",
            r.get("note", "").strip(), usd=usd)
        if usd is not None:
            ym = meta[ex]["years"][str(year)]
            ym["total_exports_usd"] = round(ct[year][0])
            ym["value_source"] = COMTRADE_SOURCE
            ym["value_source_url"] = COMTRADE_URL_PUBLIC

    fob = read_bps("FOB value", 1_000_000)
    for year, d in read_bps().items():
        totals[("ID", year)] = d["Total"]
        for k, (name, lon, lat) in BPS_GEO.items():
            add("ID", name, lon, lat, d[k], year, f"Jan-Dec {year}", BPS_SOURCE, BPS_URL, False,
                "Net weight and FOB value from customs declarations; 2021 onward revised", usd=fob[year][k])
        meta["ID"]["years"][str(year)]["total_exports_t"] = d["Total"]
        meta["ID"]["years"][str(year)]["total_exports_usd"] = fob[year]["Total"]
        meta["ID"]["years"][str(year)]["value_source"] = BPS_SOURCE + ", FOB value"
        meta["ID"]["years"][str(year)]["value_source_url"] = BPS_URL

    for m in meta.values():
        m["latest"] = max(m["years"], key=int)
        for y in m["years"].values():
            if "total_usd" in y and y["total_usd"] == 0:
                sys.exit("value data matched no corridor")
    write("trade_corridors", {
        "id": "trade_corridors",
        "title": "Palm oil export corridors by destination",
        "source": "MPOB (Malaysia); BPS Statistics Indonesia (Indonesia)",
        "source_url": "https://bepi.mpob.gov.my/",
        "licence": "MPOB and BPS: cite and link; no bulk re-publication",
        "updated_at": now(),
        "coverage": {"start": f"{min(s['year'] for s in series)}-01-01", "end": f"{max(s['year'] for s in series)}-12-31"},
        "units": {"volume_t": "tonnes", "value_usd": "USD, FOB (Indonesia: BPS; Malaysia: UN Comtrade HS 1511)", "total_exports_usd": "USD, FOB, all destinations", "total_exports_t": "tonnes (all destinations)", "eu_t": "tonnes to EU-27 destinations listed"},
        "is_sample": any(y["is_sample"] for m in meta.values() for y in m["years"].values()),
        "exporters": meta,
        "series": series,
    })


def build_mpob():
    rows = read_csv("mpob_monthly.csv")
    series = [{"date": r["month"], "exports_t": int(r["palm_oil_exports_t"]),
               "stock_t": int(r["palm_oil_closing_stock_t"]), "status": r["status"]} for r in rows]
    series.sort(key=lambda s: s["date"])
    if len(series) < MONTHS_NEEDED:
        sys.exit(f"mpob_monthly.csv has {len(series)} months; {MONTHS_NEEDED} needed")
    write("mpob_monthly", {
        "id": "mpob_monthly",
        "title": "Malaysian palm oil exports and end-month stocks",
        "source": "MPOB, Summary of the Malaysian Palm Oil Industry (monthly)",
        "source_url": "https://bepi.mpob.gov.my/index.php/summary-2",
        "licence": "MPOB: cite and link",
        "updated_at": now(),
        "coverage": {"start": series[0]["date"], "end": series[-1]["date"]},
        "units": {"exports_t": "tonnes/month", "stock_t": "tonnes (end of month)"},
        "is_sample": False,
        "series": series,
    })


def update_fx():
    """Refresh data/manual/bnm_usdmyr_monthly.csv (MYR per 1 USD, monthly average)."""
    print("downloading BNM monthly rates ...")
    with urllib.request.urlopen(FX_URL, timeout=60) as r:
        rows = list(csv.DictReader(r.read().decode("utf-8-sig").splitlines()))
    fx = [(x["date"][:7], x["USD"]) for x in rows if x["indicator"] == "avg" and x["USD"]]
    fx = fx[-48:]
    with open(MANUAL / "bnm_usdmyr_monthly.csv", "w", newline="", encoding="utf-8") as f:
        f.write("month,myr_per_usd,source\n")
        for m, v in fx:
            f.write(f"{m},{v},BNM monthly average (data.gov.my exchangerates)\n")
    print(f"wrote data/manual/bnm_usdmyr_monthly.csv ({len(fx)} months, last {fx[-1][0]})")


def read_fx():
    try:
        return {r["month"]: float(r["myr_per_usd"]) for r in read_csv("bnm_usdmyr_monthly.csv")}
    except FileNotFoundError:
        return {}


def build_pink(path):
    try:
        import openpyxl
    except ImportError:
        sys.exit("pip install openpyxl first")
    if path is None:
        path = OUT / "manual" / ".pink_cache.xlsx"
        print("downloading Pink Sheet ...")
        urllib.request.urlretrieve(PINK_URL, path)
    wb = openpyxl.load_workbook(path, read_only=True, data_only=True)
    rows = list(wb["Monthly Prices"].iter_rows(values_only=True))
    updated = next((str(r[0]) for r in rows[:6] if r[0] and "Updated" in str(r[0])), "")
    header = next(r for r in rows[:10] if r and "Palm oil" in r)
    col = header.index("Palm oil")
    series = []
    for r in rows:
        code = str(r[0] or "")
        if len(code) == 7 and code[4] == "M" and isinstance(r[col], (int, float)):
            series.append({"date": f"{code[:4]}-{code[5:]}", "usd_t": round(float(r[col]), 2)})
    series = series[-36:]
    fx = read_fx()
    for p in series:
        if p["date"] in fx:
            p["myr_per_usd"] = fx[p["date"]]
            p["rm_t"] = round(p["usd_t"] * fx[p["date"]], 2)
    if len(series) < MONTHS_NEEDED:
        sys.exit("Pink Sheet: fewer than 24 months of palm oil prices found")
    write("cpo_price", {
        "id": "cpo_price",
        "title": "Palm oil price, monthly average",
        "source": "World Bank Commodity Price Data (Pink Sheet)",
        "source_url": "https://www.worldbank.org/en/research/commodity-markets",
        "licence": "CC BY 4.0",
        "updated_at": now(),
        "source_note": (f"{updated}. Series 'Palm oil (Malaysia)', nominal USD. The World Bank changed the "
                        "quotation basis in Nov 2024, Feb 2025 and Jan 2026 (see the Description sheet). "
                        "RM/t = USD/t x BNM monthly average USD/MYR rate (Bank Negara Malaysia via data.gov.my, CC BY 4.0)."),
        "coverage": {"start": series[0]["date"], "end": series[-1]["date"]},
        "units": {"usd_t": "USD/tonne", "myr_per_usd": "MYR per USD", "rm_t": "RM/tonne"},
        "is_sample": False,
        "series": series,
    })


def check():
    """Definition of done 6.1: the volume totals on the page match the source CSVs."""
    ok = True
    doc = json.loads((OUT / "trade_corridors.json").read_text(encoding="utf-8"))
    def line(label, a, b, unit="t"):
        nonlocal ok
        ok &= a == b
        print(f"{label}: source {a:,} {unit} | JSON {b:,} {unit} | {'OK' if a == b else 'MISMATCH'}")
    for y in sorted({int(r["year"]) for r in read_csv("trade_corridors.csv")}):
        line(f"MY {y}", sum(int(r["volume_t"]) for r in read_csv("trade_corridors.csv") if int(r["year"]) == y),
             sum(s["volume_t"] for s in doc["series"] if s["exporter"] == "MY" and s["year"] == y))
    bps = read_bps()
    for y, d in sorted(bps.items()):
        js = sum(s["volume_t"] for s in doc["series"] if s["exporter"] == "ID" and s["year"] == y)
        line(f"ID {y} (BPS countries)", sum(v for k, v in d.items() if k not in ("Others", "Total")), js)
    for y, d in sorted(read_bps("FOB value", 1_000_000).items()):
        js = sum(s.get("value_usd", 0) for s in doc["series"] if s["exporter"] == "ID" and s["year"] == y)
        line(f"ID {y} FOB (BPS countries)", sum(v for k, v in d.items() if k not in ("Others", "Total")), js, "USD")
    ct = read_comtrade()
    for y in sorted({int(r["year"]) for r in read_csv("trade_corridors.csv")}):
        if y in ct:
            dests = {s["destination"] for s in doc["series"] if s["exporter"] == "MY" and s["year"] == y}
            src = round(sum(ct[y].get(c, 0) for d in dests & CT_PARTNER.keys() for c in CT_PARTNER[d]))
            js = sum(s.get("value_usd", 0) for s in doc["series"] if s["exporter"] == "MY" and s["year"] == y)
            line(f"MY {y} value (Comtrade partners)", src, js, "USD")
    mp = json.loads((OUT / "mpob_monthly.json").read_text(encoding="utf-8"))
    csv_exp = sum(int(r["palm_oil_exports_t"]) for r in read_csv("mpob_monthly.csv"))
    line(f"MPOB monthly exports ({len(mp['series'])} months)", csv_exp, sum(s["exports_t"] for s in mp["series"]))
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--pink", help="local copy of CMO-Historical-Data-Monthly.xlsx")
    ap.add_argument("--skip-pink", action="store_true", help="keep the current data/cpo_price.json")
    ap.add_argument("--skip-fx", action="store_true", help="keep data/manual/bnm_usdmyr_monthly.csv as it is")
    ap.add_argument("--skip-comtrade", action="store_true", help="keep data/manual/comtrade_my_hs1511.csv as it is")
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    if a.check:
        check()
    if not a.skip_comtrade:
        update_comtrade({int(r["year"]) for r in read_csv("trade_corridors.csv") if r["exporter"] == "MY"})
    build_corridors()
    build_mpob()
    if not a.skip_fx:
        update_fx()
    if not a.skip_pink:
        build_pink(a.pink)
    check()
