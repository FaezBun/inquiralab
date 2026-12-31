"""Jalankan semua sumber data cuaca dan kemas kini data/status.json.

Kegunaan:
    python3 -m etl.run_weather          # dari dalam ~/coding/landingpage

Setiap sumber sudah pun menangkap ralatnya sendiri dan menulis statusnya ke
data/status.json, jadi satu sumber yang gagal tidak menghalang sumber lain.
Skrip ini hanya menjalankan ketiga-tiganya mengikut turutan dan merekod hasilnya.
"""

import datetime as dt
import sys
import traceback

from etl.sources import metmy, nasa_power, noaa_oni

SOURCES = [
    ("nasa-power-daily", nasa_power),
    ("metmy", metmy),
    ("noaa-oni", noaa_oni),
]


def now() -> str:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec="seconds")


def main() -> int:
    start = now()
    print(f"[{start}] mula ETL cuaca")
    ok = 0
    failed = []

    for name, mod in SOURCES:
        t0 = now()
        try:
            mod.run()
            ok += 1
            print(f"[{now()}] OK    {name}  (mula {t0})")
        except Exception:
            failed.append(name)
            print(f"[{now()}] GAGAL {name}  (mula {t0})")
            traceback.print_exc()

    print(f"[{now()}] tamat — {ok}/{len(SOURCES)} berjaya"
          + (f", gagal: {', '.join(failed)}" if failed else ""))
    # kod keluar bukan sifar jika ada yang gagal, supaya cron/monitoring tahu
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
