import datetime as dt
import re
import requests
from etl.common import update_status, write_json

ONI_URL = "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt"


def run():
    seasons = []
    try:
        resp = requests.get(ONI_URL, timeout=30)
        resp.raise_for_status()
        for line in resp.text.splitlines():
            parts = line.split()
            if len(parts) == 4 and re.fullmatch(r"[A-Z]{3}", parts[0]):
                seasons.append({
                    "season": parts[0],
                    "year": int(parts[1]),
                    "oni": float(parts[3]),
                })
        latest = seasons[-4:] if seasons else []
        payload = {
            "id": "noaa_oni",
            "title": "NOAA CPC Oceanic Nino Index (ONI)",
            "source": "NOAA CPC",
            "source_url": "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt",
            "licence": "Public domain",
            "updated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(),
            "is_sample": False,
            "seasons": latest,
        }
        write_json("noaa_oni", payload)
        update_status("noaa_oni", "ok", len(latest), None)
    except Exception as exc:
        update_status("noaa_oni", "stale", len(seasons), str(exc))
        raise


if __name__ == "__main__":
    run()
