"""Jalankan semua sumber data cuaca dan kemas kini data/status.json.

Kegunaan:
    python3 -m etl.run_weather          # dari dalam ~/coding/landingpage

Setiap sumber sudah pun menangkap ralatnya sendiri dan menulis statusnya ke
data/status.json, jadi satu sumber yang gagal tidak menghalang sumber lain.
Skrip ini menjalankan ketiga-tiganya mengikut turutan, menormalkan permission
fail supaya nginx boleh membacanya, dan merekod hasilnya.
"""

import datetime as dt
import os
import stat
import sys
import traceback

from etl.sources import metmy, nasa_power, noaa_oni

SOURCES = [
    ("nasa-power-daily", nasa_power),
    ("metmy", metmy),
    ("noaa-oni", noaa_oni),
]

DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")


def now() -> str:
    return dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).isoformat(timespec="seconds")


def make_readable(path: str) -> None:
    """Pastikan fail dan folder data boleh dibaca oleh proses nginx dalam container.

    Fail yang ditulis oleh ETL mewarisi umask pengguna (biasanya 640), dan nginx
    yang berjalan sebagai pengguna lain tidak boleh membacanya (403). Ini
    menormalkan permission selepas setiap larian.
    """
    if not os.path.isdir(path):
        return
    try:
        os.chmod(path, os.stat(path).st_mode | stat.S_IRUSR | stat.S_IRGRP | stat.S_IROTH | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    except OSError:
        pass
    for root, dirs, files in os.walk(path):
        for name in dirs + files:
            p = os.path.join(root, name)
            try:
                mode = os.stat(p).st_mode
                if os.path.isdir(p):
                    os.chmod(p, mode | 0o755)
                else:
                    os.chmod(p, mode | 0o644)
            except OSError:
                pass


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

    make_readable(DATA_DIR)
    print(f"[{now()}] permission fail data dinormalkan")

    print(f"[{now()}] tamat — {ok}/{len(SOURCES)} berjaya"
          + (f", gagal: {', '.join(failed)}" if failed else ""))
    # kod keluar bukan sifar jika ada yang gagal, supaya cron/monitoring tahu
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
