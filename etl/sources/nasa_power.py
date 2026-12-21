import datetime as dt
import requests
from etl.common import eto_fao56, load_sites, update_status, write_json

URL = "https://power.larc.nasa.gov/api/temporal/daily/point"
PARAMS = "T2M,T2M_MAX,T2M_MIN,RH2M,WS2M,ALLSKY_SFC_SW_DWN,PRECTOTCORR"


def run():
    end = dt.date.today() - dt.timedelta(days=3)
    start = end - dt.timedelta(days=90)
    total_rows = 0

    try:
        for site in load_sites():
            site_key = site["id"].replace("-", "_")
            resp = requests.get(
                URL,
                params={
                    "parameters": PARAMS,
                    "community": "AG",
                    "latitude": site["lat"],
                    "longitude": site["lon"],
                    "start": start.strftime("%Y%m%d"),
                    "end": end.strftime("%Y%m%d"),
                    "format": "JSON",
                },
                timeout=60,
            )
            resp.raise_for_status()
            param_map = resp.json()["properties"]["parameter"]
            days = sorted(param_map["T2M"].keys())

            series = []
            for day in days:
                values = {k: param_map[k][day] for k in param_map}
                if any(v == -999 or v is None for v in values.values()):
                    continue
                series.append({
                    "date": f"{day[:4]}-{day[4:6]}-{day[6:]}",
                    "rain": values["PRECTOTCORR"],
                    "t": values["T2M"],
                    "rh": values["RH2M"],
                    "wind": values["WS2M"],
                    "sol": values["ALLSKY_SFC_SW_DWN"],
                    "eto": eto_fao56(values, site["lat"], site["elev"], day),
                })

            payload = {
                "id": f"nasa_power_daily_{site_key}",
                "title": f"Daily weather, {site['name']} (grid cell)",
                "source": "NASA POWER",
                "source_url": "https://power.larc.nasa.gov/",
                "licence": "NASA open data, attribution",
                "updated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(),
                "coverage": {
                    "start": series[0]["date"] if series else start.isoformat(),
                    "end": series[-1]["date"] if series else end.isoformat(),
                },
                "units": {
                    "rain": "mm/day",
                    "t": "°C",
                    "rh": "%",
                    "wind": "m/s",
                    "sol": "MJ/m²/day",
                    "eto": "mm/day",
                },
                "is_sample": False,
                "series": series,
            }
            write_json(f"nasa_power_daily_{site_key}", payload)
            total_rows += len(series)

        update_status("nasa-power-daily", True, total_rows)
    except Exception as exc:
        update_status("nasa-power-daily", False, total_rows, str(exc))
        raise


if __name__ == "__main__":
    run()
