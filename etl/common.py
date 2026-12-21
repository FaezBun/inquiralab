import datetime as dt
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG_DIR = ROOT / "config"
DATA_DIR = ROOT / "data"


def load_sites():
    return json.loads((CONFIG_DIR / "sites.json").read_text(encoding="utf-8"))


def eto_fao56(v: dict, lat_deg: float, elev_m: float, yyyymmdd: str) -> float:
    t_mean = float(v["T2M"])
    t_max = float(v.get("T2M_MAX", t_mean + 4.0))
    t_min = float(v.get("T2M_MIN", t_mean - 4.0))
    rh = max(1.0, min(100.0, float(v["RH2M"])))
    wind = max(0.0, float(v["WS2M"]))
    rs = max(0.0, float(v["ALLSKY_SFC_SW_DWN"]))

    doy = dt.date(int(yyyymmdd[:4]), int(yyyymmdd[4:6]), int(yyyymmdd[6:])).timetuple().tm_yday
    lat = math.radians(lat_deg)
    dr = 1.0 + 0.033 * math.cos(2.0 * math.pi * doy / 365.0)
    delta = 0.409 * math.sin(2.0 * math.pi * doy / 365.0 - 1.39)
    ws = math.acos(max(-1.0, min(1.0, -math.tan(lat) * math.tan(delta))))
    gsc = 0.0820
    ra = (24.0 * 60.0 / math.pi) * gsc * dr * (
        ws * math.sin(lat) * math.sin(delta) + math.cos(lat) * math.cos(delta) * math.sin(ws)
    )

    p = 101.3 * ((293.0 - 0.0065 * elev_m) / 293.0) ** 5.26
    gamma = 0.000665 * p
    es_t = 0.6108 * math.exp((17.27 * t_mean) / (t_mean + 237.3))
    es_max = 0.6108 * math.exp((17.27 * t_max) / (t_max + 237.3))
    es_min = 0.6108 * math.exp((17.27 * t_min) / (t_min + 237.3))
    es = (es_max + es_min) / 2.0
    ea = es * (rh / 100.0)
    delta_vp = 4098.0 * es_t / ((t_mean + 237.3) ** 2)

    albedo = 0.23
    rns = (1.0 - albedo) * rs
    sigma = 4.903e-9
    t_max_k = t_max + 273.16
    t_min_k = t_min + 273.16
    rso = (0.75 + 2e-5 * elev_m) * ra
    ratio = min(1.0, rs / rso) if rso > 0 else 0.7
    rnl = sigma * ((t_max_k**4 + t_min_k**4) / 2.0) * (0.34 - 0.14 * math.sqrt(max(0.0, ea))) * (1.35 * ratio - 0.35)
    rn = rns - rnl

    num = 0.408 * delta_vp * rn + gamma * (900.0 / (t_mean + 273.0)) * wind * (es - ea)
    den = delta_vp + gamma * (1.0 + 0.34 * wind)
    return round(max(0.0, num / den), 2)


def write_json(name: str, payload: dict):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    out = DATA_DIR / f"{name}.json"
    out.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return out


def update_status(source_key: str, status: str, rows: int, error: str | None = None):
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    status_path = DATA_DIR / "status.json"
    current = {}
    if status_path.exists():
        try:
            current = json.loads(status_path.read_text(encoding="utf-8"))
        except Exception:
            current = {}
    current[source_key] = {
        "status": status,
        "rows": rows,
        "updated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(),
        "error": error,
    }
    status_path.write_text(json.dumps(current, indent=2), encoding="utf-8")
