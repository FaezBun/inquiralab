import datetime as dt
import requests
from etl.common import update_status, write_json

FORECAST_URL = "https://api.data.gov.my/weather/forecast"
WARNING_URL = "https://api.data.gov.my/weather/warning"


def run():
    rows = 0
    forecast = []
    warnings = []
    try:
        r_fc = requests.get(FORECAST_URL, timeout=30)
        r_fc.raise_for_status()
        raw_fc = r_fc.json()
        forecast = raw_fc if isinstance(raw_fc, list) else raw_fc.get("data", [])

        try:
            r_wn = requests.get(WARNING_URL, timeout=30)
            r_wn.raise_for_status()
            raw_wn = r_wn.json()
            warnings = raw_wn if isinstance(raw_wn, list) else raw_wn.get("data", [])
        except Exception:
            warnings = []

        rows = len(forecast)
        payload = {
            "id": "metmy_weather",
            "title": "MET Malaysia 7-day forecast & warnings",
            "source": "MET Malaysia",
            "source_url": "https://api.data.gov.my/",
            "licence": "CC BY 4.0",
            "updated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(),
            "is_sample": False,
            "forecast": forecast,
            "warnings": warnings,
        }
        write_json("metmy_weather", payload)
        update_status("met-forecast", True, len(forecast))
        update_status("met-warnings", True, len(warnings))
    except Exception as exc:
        update_status("met-forecast", False, rows, str(exc))
        update_status("met-warnings", False, len(warnings), str(exc))
        raise


if __name__ == "__main__":
    run()
