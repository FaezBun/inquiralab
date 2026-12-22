/* Inquira Lab - Data Sources page (SUS-08).
   Renders the source catalogue from /config/sources.json and joins it to a
   monitoring status file. PRODUCTION reads /data/status.json with
   cache:'no-store'. DEMO mode is entered ONLY via ?demo=1, reads
   /data/status.demo.json and evaluates ages against a fixed reference
   instant, so the simulation renders identically at any later date.
   Never silently substitutes demo for production; never persists monitoring
   results; fail-closed: missing/invalid data can never render healthy.

   Status precedence (approved):
   1. manual / planned / reference / sample kinds keep their fixed states;
   2. status file existence + structure validated BEFORE heartbeat;
   3. missing/malformed file -> automated rows Unavailable, catalogue intact;
   4. generated_at heartbeat validated (missing/invalid/future/stale suppress
      healthy automated results);
   5. per-entry validation: ID match, duplicate status IDs (ambiguity flagged,
      healthy suppressed), timestamps, data_mode (sample in production is
      never genuine production data);
   6. future or invalid last_success rejected before freshness maths;
   7. retrieval failures, record validity, provider delays and freshness:
      ok:false -> Stale with failure indicator (prior success) or Unavailable;
      age <= interval OK, <= 2x Late, > 2x Stale; missing/invalid interval ->
      Unknown; event-based feeds use the monitoring interval and zero warnings
      is only a success after a valid warning response. */
(function () {
  "use strict";

  var ASSET_V = window.INQ_SOURCES_ASSET_V || "";
  var CATALOGUE_URL = "/config/sources.json" + (ASSET_V ? "?v=" + ASSET_V : "");
  var STATUS_URL = "/data/status.json";
  var DEMO_STATUS_URL =
    "/data/status.demo.json" + (ASSET_V ? "?v=" + ASSET_V : "");
  var TZ = "Asia/Kuala_Lumpur";
  var HEARTBEAT_MAX_AGE_MS =
    48 * 3600 * 1000; /* fallback; config monitor block overrides */
  var SKEW_MS = 5 * 60 * 1000; /* tolerate small clock differences */

  /* Embedded emergency copy of the catalogue (core fields only) - used when
     /config/sources.json cannot be fetched so the page still renders.
     Keep in sync with config/sources.json; drift() reports divergence. */
  var FALLBACK = [
    {
      id: "met-forecast",
      provider_id: "met",
      provider: "MET Malaysia",
      name: "7-day weather forecast",
      kind: "automated",
      data: "Nearest-location 7-day forecast",
      access: "API, no key",
      source_url: "https://developer.data.gov.my/realtime-api/weather",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: "P1D",
      cadence_note:
        "Provider publishes daily; monitoring retrieves daily (4 requests/minute limit)",
    },
    {
      id: "met-warnings",
      provider_id: "met",
      provider: "MET Malaysia",
      name: "Weather warnings",
      kind: "automated",
      data: "Active weather warnings; zero active warnings is a valid result",
      access: "API, no key",
      source_url: "https://developer.data.gov.my/realtime-api/weather",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: null,
      expected_poll_interval: "PT1H",
      cadence_note:
        "Published when warnings are issued; monitoring checks hourly (provisional)",
    },
    {
      id: "opendosm-crops-state",
      provider_id: "opendosm",
      provider: "OpenDOSM (Department of Statistics Malaysia)",
      name: "Crop area and production by state",
      kind: "automated",
      data: "Planted area and production of crops by state",
      access: "API, no key",
      source_url: "https://data.gov.my/data-catalogue/crops_state",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: "P365D",
      cadence_note: "Annual dataset",
    },
    {
      id: "opendosm-crops-district",
      provider_id: "opendosm",
      provider: "OpenDOSM (Department of Statistics Malaysia)",
      name: "Crop production by district",
      kind: "automated",
      data: "Crop production by district and species",
      access: "API, no key",
      source_url:
        "https://data.gov.my/data-catalogue/crops_district_production",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: "P365D",
      cadence_note: "Annual dataset",
    },
    {
      id: "nasa-power-daily",
      provider_id: "nasa-power",
      provider: "NASA POWER",
      name: "Daily agro-meteorology",
      kind: "automated",
      data: "Daily rain, temperature, humidity, wind and solar radiation",
      access: "API, no key",
      source_url: "https://power.larc.nasa.gov/",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: "P1D",
      cadence_note: "2-7 day provider lag; retrieved daily",
    },
    {
      id: "noaa-oni",
      provider_id: "noaa-cpc",
      provider: "NOAA Climate Prediction Center",
      name: "Oceanic Nino Index (ONI)",
      kind: "automated",
      data: "ENSO status from Nino 3.4 anomalies",
      access: "Public text file",
      source_url: "https://www.cpc.ncep.noaa.gov/data/indices/oni.ascii.txt",
      licence: "Public domain (US Government)",
      update_interval: "P30D",
      cadence_note: "About monthly (nominal interval)",
    },
    {
      id: "wb-pink-sheet",
      provider_id: "world-bank",
      provider: "World Bank",
      name: "Commodity price data (Pink Sheet)",
      kind: "automated",
      data: "Monthly world commodity prices",
      access: "Monthly workbook",
      source_url: "https://www.worldbank.org/en/research/commodity-markets",
      licence: "CC BY 4.0",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: "P30D",
      cadence_note: "About monthly (nominal interval)",
    },
    {
      id: "faostat-qcl",
      provider_id: "faostat",
      provider: "FAOSTAT (FAO)",
      name: "Crops and livestock products (QCL)",
      kind: "automated",
      data: "Production, area and yield by country and crop",
      access: "Bulk CSV download, no key",
      source_url: "https://www.fao.org/faostat/en/#data",
      licence: "CC BY 4.0 with FAO database terms",
      licence_url: "https://www.fao.org/contact-us/terms/db-terms-of-use/en/",
      update_interval: "P365D",
      cadence_note: "Annual domains (nominal interval)",
    },
    {
      id: "usda-psd",
      provider_id: "usda-psd",
      provider: "USDA Foreign Agricultural Service",
      name: "Production, Supply and Distribution",
      kind: "automated",
      data: "World supply and demand for agricultural commodities",
      access: "Online database and bulk download",
      source_url: "https://apps.fas.usda.gov/psdonline/app/index.html",
      licence: "Public domain (US Government)",
      update_interval: "P30D",
      cadence_note: "Monthly with WASDE (nominal interval)",
    },
    {
      id: "nasa-firms",
      provider_id: "nasa-firms",
      provider: "NASA FIRMS",
      name: "Fire hotspots",
      kind: "planned",
      data: "Satellite fire detections",
      access: "API, free key",
      source_url: "https://firms.modaps.eosdis.nasa.gov/api/area/",
      licence:
        "NASA open data (attribution and near-real-time disclaimer required)",
      update_interval: null,
      cadence_note: "Planned - not yet connected",
    },
    {
      id: "gnw-tree-cover-loss",
      provider_id: "gnw",
      provider: "Global Nature Watch (formerly Global Forest Watch)",
      name: "Tree cover loss and alerts",
      kind: "planned",
      data: "Annual tree cover loss and near-real-time alerts",
      access: "Data API and open data portal",
      source_url: "https://data-api.globalforestwatch.org/",
      licence: "CC BY 4.0 (per dataset; verify each layer)",
      licence_url: "https://creativecommons.org/licenses/by/4.0/",
      update_interval: null,
      cadence_note: "Planned - not yet connected",
    },
    {
      id: "comtrade-exports",
      provider_id: "comtrade",
      provider: "UN Comtrade",
      name: "Bilateral trade by commodity",
      kind: "planned",
      data: "Exports by destination for palm oil HS codes",
      access: "API, subscription key",
      source_url: "https://comtrade.un.org/",
      licence: "No bulk redistribution; cite as UN Comtrade",
      licence_url: "https://comtrade.un.org/en/license-agreement",
      update_interval: null,
      cadence_note: "Planned - not yet connected",
    },
    {
      id: "era5-reanalysis",
      provider_id: "era5",
      provider: "Copernicus Climate Change Service",
      name: "ERA5 reanalysis",
      kind: "planned",
      data: "Hourly reanalysis climate for long-term trends",
      access: "API, free account",
      source_url:
        "https://cds.climate.copernicus.eu/datasets/reanalysis-era5-single-levels?tab=overview",
      licence: "Copernicus licence (commercial use allowed with attribution)",
      licence_url:
        "https://climate.copernicus.eu/sites/default/files/2025-04/licence-to-use-copernicus-products.pdf",
      update_interval: null,
      cadence_note: "Planned - not yet connected",
    },
    {
      id: "mpob-monthly",
      provider_id: "mpob",
      provider: "MPOB",
      name: "Monthly industry performance",
      kind: "manual",
      data: "Production, stocks, exports, imports and prices",
      access: "Web tables and PDF",
      source_url: "https://bepi.mpob.gov.my/",
      licence: "Permission required for republication",
      licence_url: "https://bepi.mpob.gov.my/index.php/import/332-copyright",
      update_interval: null,
      cadence_note: "Monthly release around the 10th; entered manually",
    },
    {
      id: "mpoc-monthly",
      provider_id: "mpoc",
      provider: "MPOC",
      name: "Market commentary",
      kind: "manual",
      data: "Monthly trade statistics and commentary",
      access: "Web pages and PDF",
      source_url: "https://www.mpoc.org.my/",
      licence: "Cite and link only",
      update_interval: null,
      cadence_note: "Monthly; entered manually",
    },
    {
      id: "mpoa-commentary",
      provider_id: "mpoa",
      provider: "MPOA",
      name: "Industry statements and surveys",
      kind: "manual",
      data: "Grower association commentary and survey figures",
      access: "Web pages",
      source_url: "https://mpoa.org.my/",
      licence: "Cite and link only",
      update_interval: null,
      cadence_note: "As published; entered manually",
    },
    {
      id: "kpk-commodity-stats",
      provider_id: "kpk",
      provider: "KPK (Ministry of Plantation and Commodities)",
      name: "Commodity statistics",
      kind: "manual",
      data: "Agri-commodity statistics for plantation crops",
      access: "PDF publications",
      source_url: "https://www.kpk.gov.my/kpk/statistik/stats-data-set",
      licence: "Cite and link only",
      update_interval: null,
      cadence_note: "Periodic; entered manually",
    },
    {
      id: "kpkm-agrofood",
      provider_id: "kpkm",
      provider: "KPKM (Ministry of Agriculture and Food Security)",
      name: "Agrofood statistics",
      kind: "manual",
      data: "Agrofood statistics including paddy and fruit crops",
      access: "PDF publications",
      source_url: "https://www.kpkm.gov.my/",
      licence: "Cite and link only",
      update_interval: null,
      cadence_note: "Annual report; entered manually",
    },
    {
      id: "miti-trade",
      provider_id: "miti",
      provider: "MITI",
      name: "Trade performance releases",
      kind: "manual",
      data: "Monthly trade performance including commodity groups",
      access: "PDF releases",
      source_url: "https://www.miti.gov.my/",
      licence: "Cite and link only (reuse terms unverified)",
      update_interval: null,
      cadence_note: "Monthly; entered manually",
    },
    {
      id: "mspo-certified-area",
      provider_id: "mspo",
      provider: "MSPO (formerly MPOCC)",
      name: "Certified area statistics",
      kind: "manual",
      data: "Area and scheme statistics for MSPO certification",
      access: "Web pages",
      source_url: "https://mspo.org.my/",
      licence: "Cite and link only",
      update_interval: null,
      cadence_note: "As published; entered manually",
    },
    {
      id: "trase-supply-chains",
      provider_id: "trase",
      provider: "Trase",
      name: "Supply-chain flows (Indonesian palm)",
      kind: "reference",
      data: "Commodity supply-chain maps; palm oil coverage is Indonesian, not Malaysian",
      access: "Downloads and platform",
      source_url: "https://trase.earth/",
      licence: "Per-dataset licence; commercial use requires contacting Trase",
      licence_url: "https://trase.earth/terms-of-use",
      update_interval: null,
      cadence_note:
        "Reference source; not yet connected to automatic monitoring",
    },
    {
      id: "inquira-iot-telemetry",
      provider_id: "inquira-iot",
      provider: "Inquira IoT kits",
      name: "Estate sensor telemetry",
      kind: "sample",
      data: "Soil moisture, VPD, rainfall and battery readings",
      access: "Internal platform (not public)",
      source_url: "/iot",
      licence: "Inquira-owned data (PDPA 2010 handling)",
      update_interval: null,
      cadence_note: "Field kits not yet installed - demo data only",
    },
  ];

  /* ---------- text helpers ---------- */

  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  };
  var safeUrl = function (u) {
    u = String(u == null ? "" : u);
    return /^https?:\/\//i.test(u) || /^\/[^/]/.test(u) ? u : null;
  };

  /* ---------- strict parsing (never trust Date.parse with arbitrary text) ---------- */

  var INSTANT_RE =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(Z|[+-]\d{2}:\d{2})$/;

  function parseInstant(s) {
    if (typeof s !== "string") return null;
    var m = INSTANT_RE.exec(s);
    if (!m) return null;
    var y = +m[1],
      mo = +m[2],
      d = +m[3],
      h = +m[4],
      mi = +m[5],
      sec = m[6] ? +m[6] : 0;
    if (mo < 1 || mo > 12 || d < 1 || h > 23 || mi > 59 || sec > 59)
      return null;
    var chk = new Date(Date.UTC(y, mo - 1, d));
    if (
      chk.getUTCFullYear() !== y ||
      chk.getUTCMonth() !== mo - 1 ||
      chk.getUTCDate() !== d
    )
      return null;
    var off = 0;
    if (m[7] !== "Z") {
      var om = /^([+-])(\d{2}):(\d{2})$/.exec(m[7]);
      off = +om[2] * 3600 + +om[3] * 60;
      if (off >= 24 * 3600) return null;
      off = om[1] === "-" ? -off : off;
    }
    return Date.UTC(y, mo - 1, d, h, mi, sec) - off * 1000;
  }

  var INTERVAL_RE = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?$/;

  function parseInterval(s) {
    if (
      typeof s !== "string" ||
      !INTERVAL_RE.test(s) ||
      s === "P" ||
      s === "PT"
    )
      return null;
    var m = INTERVAL_RE.exec(s);
    var ms = 0;
    if (m[1]) ms += +m[1] * 7 * 24 * 3600 * 1000;
    if (m[2]) ms += +m[2] * 24 * 3600 * 1000;
    if (m[3]) ms += +m[3] * 3600 * 1000;
    if (m[4]) ms += +m[4] * 60 * 1000;
    return ms > 0 ? ms : null;
  }

  function intervalLabel(s) {
    var ms = parseInterval(s);
    if (!ms) return null;
    if (ms <= 3600 * 1000) return "hourly";
    if (ms <= 24 * 3600 * 1000) return "daily";
    if (ms <= 31 * 24 * 3600 * 1000) return "about monthly";
    if (ms <= 366 * 24 * 3600 * 1000) return "about yearly";
    return "every " + Math.round(ms / 86400000) + " days";
  }

  /* ---------- formatting ---------- */

  function formatMyt(ms) {
    if (ms == null || !isFinite(ms)) return null;
    try {
      var d = new Intl.DateTimeFormat("en-GB", {
        timeZone: TZ,
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });
      return d.format(new Date(ms)) + " MYT";
    } catch (e) {
      return new Date(ms).toISOString().replace("T", " ").slice(0, 16) + " UTC";
    }
  }

  function formatAge(ms) {
    if (ms == null || !isFinite(ms) || ms < 0) return null;
    var min = Math.round(ms / 60000);
    if (min < 1) return "just now";
    if (min < 60) return min + " min ago";
    var h = Math.floor(min / 60),
      rm = min % 60;
    if (h < 48) return rm ? h + " h " + rm + " min ago" : h + " h ago";
    var d = Math.round(h / 24);
    return d + " days ago";
  }

  /* ---------- evaluation (pure; exported for tests) ---------- */

  var FIXED_STATES = {
    manual: "Manual",
    planned: "Planned",
    reference: "Reference",
    sample: "Sample",
  };

  function evaluate(catalogue, status, nowMs, opts) {
    opts = opts || {};
    var demo = !!opts.demo;
    var out = { rows: [], flags: {} };
    var f = out.flags;
    f.statusFile = "ok";
    f.heartbeat = "ok";
    f.duplicates = [];
    f.unmatched = 0;
    f.sampleInProduction = [];
    f.fallback = !!opts.fallback;

    var statusValid =
      status && typeof status === "object" && Array.isArray(status.entries);
    if (!statusValid) f.statusFile = status ? "malformed" : "missing";

    var heartbeatMax = opts.heartbeatMaxMs || HEARTBEAT_MAX_AGE_MS;
    var heartbeatOk = false;
    var generatedMs = null;
    if (statusValid) {
      generatedMs = parseInstant(status.generated_at);
      if (generatedMs == null)
        f.heartbeat = status.generated_at == null ? "missing" : "invalid";
      else if (generatedMs > nowMs + SKEW_MS) f.heartbeat = "future";
      else if (nowMs - generatedMs > heartbeatMax) f.heartbeat = "stale";
      else heartbeatOk = true;
    }

    /* index status entries; flag duplicate and unmatched IDs */
    var byId = {},
      catIds = {};
    var i, src, e;
    for (i = 0; i < catalogue.length; i++) catIds[catalogue[i].id] = true;
    if (statusValid) {
      for (i = 0; i < status.entries.length; i++) {
        e = status.entries[i];
        if (!e || typeof e !== "object" || typeof e.source_id !== "string")
          continue;
        if (!catIds[e.source_id]) {
          f.unmatched++;
          continue;
        }
        if (byId[e.source_id]) {
          f.duplicates.push(e.source_id);
          continue;
        }
        byId[e.source_id] = e;
      }
    }

    for (i = 0; i < catalogue.length; i++) {
      src = catalogue[i];
      var row = {
        id: src.id,
        name: src.name,
        src: src,
        state: null,
        pill: null,
        lastMs: null,
        rows: null,
        coverageEnd: null,
        failure: false,
        notes: [],
      };

      if (FIXED_STATES[src.kind]) {
        row.state = FIXED_STATES[src.kind];
        e = byId[src.id];
        if (src.kind === "manual" && e) {
          var mls = parseInstant(e.last_success);
          if (mls != null && mls <= nowMs + SKEW_MS) {
            row.lastMs = mls;
            row.notes.push("last reviewed " + formatMyt(mls));
          }
        }
        if (src.kind === "sample" && e) {
          row.rows = typeof e.rows === "number" ? e.rows : null;
        }
        out.rows.push(row);
        continue;
      }

      /* automated */
      e = statusValid ? byId[src.id] : null;
      if (!statusValid) {
        row.state = "Unavailable";
        row.notes.push("monitoring not available");
      } else if (!heartbeatOk) {
        row.state = "Unknown";
        row.notes.push("monitoring status unclear");
      } else if (f.duplicates.indexOf(src.id) > -1) {
        row.state = "Unknown";
        row.notes.push("conflicting monitoring records - status withheld");
      } else if (!e) {
        row.state = "Unknown";
      } else {
        if (!demo && e.data_mode && e.data_mode !== "real") {
          f.sampleInProduction.push(src.name);
          row.state = "Sample";
          row.notes.push(
            "sample data supplied where production data is expected",
          );
          var sls = parseInstant(e.last_success);
          if (sls != null && sls <= nowMs + SKEW_MS) row.lastMs = sls;
        } else {
          var ls = parseInstant(e.last_success);
          var lsInvalid = e.last_success != null && ls == null;
          var lsFuture = ls != null && ls > nowMs + SKEW_MS;
          if (lsInvalid || lsFuture) {
            row.state = "Unavailable";
            row.notes.push(
              lsInvalid
                ? "invalid retrieval timestamp"
                : "retrieval timestamp in the future",
            );
          } else if (e.ok === false) {
            row.failure = true;
            if (ls != null) {
              row.state = "Stale";
              row.lastMs = ls;
              row.notes.push("retrieval failing - last success shown");
            } else {
              row.state = "Unavailable";
              row.notes.push("retrieval failing, no prior success");
            }
          } else if (e.ok !== true) {
            row.state = "Unknown";
            row.notes.push("record incomplete");
          } else {
            var interval = parseInterval(src.update_interval);
            var poll = parseInterval(src.expected_poll_interval);
            var eventBased =
              src.update_interval == null && src.expected_poll_interval != null;
            var noCadence =
              src.update_interval == null && src.expected_poll_interval == null;
            if (ls == null) {
              row.state = "Unavailable";
              row.notes.push("no successful retrieval recorded");
            } else if (noCadence) {
              /* event-based feed with unknown monitoring cadence: show the last
                 check without asserting a verified healthy state */
              row.state = "Unknown";
              row.lastMs = ls;
              row.notes.push(
                "last checked " +
                  formatMyt(ls) +
                  " - monitoring cadence unconfirmed",
              );
            } else {
              row.lastMs = ls;
              var basis = eventBased ? poll : interval;
              if (!basis) {
                row.state = "Unknown";
                row.notes.push("update interval missing or invalid");
              } else {
                var age = nowMs - ls;
                var empty = e.rows === 0 && !eventBased;
                if (empty) {
                  row.state = "Unavailable";
                  row.notes.push(
                    "no records returned - not treated as a successful zero",
                  );
                } else if (age <= basis) {
                  row.state = "OK";
                } else if (age <= 2 * basis) {
                  row.state = "Late";
                } else {
                  row.state = "Stale";
                  if (eventBased)
                    row.notes.push(
                      "no successful check within the monitoring interval",
                    );
                }
              }
            }
          }
        }
        if (e && typeof e.rows === "number") row.rows = e.rows;
        if (e && e.coverage_end) row.coverageEnd = e.coverage_end;
      }
      out.rows.push(row);
    }
    return out;
  }

  /* ---------- state ---------- */

  var state = {
    demo: false,
    catalogue: null,
    catalogueSource: null /* 'config' | 'fallback' */,
    status: null /* raw envelope or null */,
    statusError: null /* 'missing' | 'malformed' | 'demo-missing' */,
    referenceMs: null,
    serverOffset: 0,
    clockOverride: null,
    evaluated: null,
  };

  function nowMs() {
    if (state.clockOverride) return state.clockOverride();
    if (state.demo) return state.referenceMs;
    return Date.now() + state.serverOffset;
  }

  function normaliseCatalogue(data) {
    if (!data || !Array.isArray(data.sources) || !data.sources.length)
      throw new Error("catalogue empty or malformed");
    var seen = Object.create(null);
    var out = [];
    for (var i = 0; i < data.sources.length; i++) {
      var s = data.sources[i];
      if (!s || typeof s.id !== "string" || !s.id || seen[s.id]) continue;
      seen[s.id] = true;
      if (typeof s.kind !== "string") s.kind = "manual";
      out.push(s);
    }
    if (!out.length) throw new Error("no valid source entries");
    var mon = data.monitor && data.monitor.heartbeat_max_age_minutes;
    out.heartbeatMaxMs =
      typeof mon === "number" && mon > 0 ? mon * 60000 : null;
    out.updated = data.updated || null;
    return out;
  }

  function drift() {
    if (!state.catalogue || state.catalogueSource !== "config") return null;
    var byId = {},
      diffs = [],
      i,
      j,
      f,
      s,
      keys;
    for (i = 0; i < state.catalogue.length; i++)
      byId[state.catalogue[i].id] = state.catalogue[i];
    for (i = 0; i < FALLBACK.length; i++) {
      f = FALLBACK[i];
      s = byId[f.id];
      if (!s) {
        diffs.push("missing in catalogue: " + f.id);
        continue;
      }
      keys = [
        "provider",
        "kind",
        "update_interval",
        "expected_poll_interval",
        "licence",
        "source_url",
      ];
      for (j = 0; j < keys.length; j++) {
        if ((f[keys[j]] || null) !== (s[keys[j]] || null)) {
          diffs.push(f.id + "." + keys[j] + " differs");
        }
      }
    }
    for (i = 0; i < state.catalogue.length; i++) {
      var known = false;
      for (j = 0; j < FALLBACK.length; j++)
        if (FALLBACK[j].id === state.catalogue[i].id) known = true;
      if (!known) diffs.push("missing in fallback: " + state.catalogue[i].id);
    }
    return diffs;
  }

  /* ---------- rendering ---------- */

  var $ = function (id) {
    return document.getElementById(id);
  };

  function pillClass(state) {
    return (
      {
        OK: "st-ok",
        Late: "st-late",
        Stale: "st-stale",
        Unavailable: "st-stale",
        Unknown: "st-unknown",
        Manual: "st-manual",
        Planned: "st-planned",
        Reference: "st-reference",
        Sample: "st-sample",
      }[state] || "st-unknown"
    );
  }

  function rowsText(row) {
    if (row.rows == null) return "\u2014";
    if (row.rows === 0 && row.id === "met-warnings")
      return "No active warnings";
    if (row.rows === 0) return "0 records";
    return row.rows.toLocaleString("en-MY") + " records";
  }

  function statusCell(row) {
    var html =
      '<span class="pill ' +
      pillClass(row.state) +
      '">' +
      row.state +
      "</span>";
    if (row.failure)
      html +=
        ' <i class="bi bi-exclamation-triangle-fill st-fail" role="img" aria-label="retrieval failing"></i>';
    var bits = [];
    if (
      row.lastMs != null &&
      row.state !== "Unknown" &&
      row.state !== "Manual" /* manual sources are reviewed, not retrieved */
    )
      bits.push(
        "Retrieved " +
          formatMyt(row.lastMs) +
          (row.state === "OK" || row.state === "Late"
            ? " &middot; " + (formatAge(nowMs() - row.lastMs) || "")
            : ""),
      );
    else if (row.lastMs != null)
      bits.push("Last checked " + formatMyt(row.lastMs));
    if (row.coverageEnd) bits.push("Data through " + esc(row.coverageEnd));
    if (row.notes.length) bits.push(esc(row.notes.join("; ")));
    if (row.state === "OK" || row.state === "Late" || row.state === "Stale")
      bits.push(rowsText(row));
    if (row.state === "Sample" && row.rows != null) bits.push(rowsText(row));
    if (bits.length)
      html += '<span class="st-detail">' + bits.join("<br>") + "</span>";
    return "<td>" + html + "</td>";
  }

  function sourceCell(row) {
    var s = row.src;
    var url = safeUrl(s.source_url);
    var name = url
      ? '<a href="' +
        esc(url) +
        '" target="_blank" rel="noopener">' +
        esc(s.name) +
        '<span class="vh">(opens in a new window)</span></a>'
      : "<b>" + esc(s.name) + "</b>";
    return (
      "<td>" +
      name +
      '<br><small class="st-provider">' +
      esc(s.provider) +
      "</small></td>"
    );
  }

  function dataCell(row) {
    var s = row.src;
    var bits = [];
    if (s.geographical_coverage) bits.push(esc(s.geographical_coverage));
    if (s.units) bits.push(esc(s.units));
    if (s.coverage_start || s.coverage_end)
      bits.push(
        "covers " +
          esc(s.coverage_start || "\u2026") +
          "\u2013" +
          esc(s.coverage_end || "\u2026"),
      );
    var cls = s.data_class
      ? ' <span class="st-tag">' + esc(s.data_class) + "</span>"
      : "";
    return (
      "<td>" +
      esc(s.data) +
      cls +
      (bits.length
        ? '<br><small class="st-meta">' + bits.join(" &middot; ") + "</small>"
        : "") +
      "</td>"
    );
  }

  function accessCell(row) {
    var s = row.src;
    var url = safeUrl(s.source_url);
    var host = ((url || "").match(/^https?:\/\/([^\/]+)/) || [])[1] || "";
    if (host.indexOf("www.") === 0) host = host.slice(4);
    var origin = s.provider + (host ? " via " + host : "");
    if (!url) return "<td>" + esc(origin) + "</td>";
    return (
      '<td><a href="' +
      esc(url) +
      '" target="_blank" rel="noopener">' +
      esc(origin) +
      '<span class="vh">(opens in a new window)</span></a></td>'
    );
  }

  function cadenceCell(row) {
    var s = row.src;
    var label =
      intervalLabel(s.update_interval) ||
      intervalLabel(s.expected_poll_interval);
    var txt = esc(s.cadence_note || "");
    if (label && s.update_interval != null)
      txt += " <small>(" + label + " check)</small>";
    if (label && s.update_interval == null && s.expected_poll_interval != null)
      txt += " <small>(" + label + " monitoring)</small>";
    return "<td>" + txt + "</td>";
  }

  function renderTable(res) {
    var t = $("srcT");
    if (!t) return;
    var html =
      '<caption class="vh">Data sources: provider, contents, coverage, origin, cadence and monitoring status</caption>' +
      "<thead><tr>" +
      '<th scope="col">Dataset</th><th scope="col">Data &amp; coverage</th><th scope="col">Source</th><th scope="col">Cadence</th><th scope="col">Status</th>' +
      "</tr></thead><tbody>";
    for (var i = 0; i < res.rows.length; i++) {
      var row = res.rows[i];
      html +=
        "<tr>" +
        sourceCell(row) +
        dataCell(row) +
        accessCell(row) +
        cadenceCell(row) +
        statusCell(row) +
        "</tr>";
    }
    html += "</tbody>";
    t.innerHTML = html;
  }

  function renderBanner() {
    var b = $("srcBanner");
    if (!b) return;
    if (state.demo) {
      var exit =
        location.pathname +
        location.search.replace(/([?&])demo=1&?/, "$1").replace(/[?&]$/, "");
      b.innerHTML =
        '<div class="src-banner src-banner-demo" role="status">' +
        "<b>Sample mode</b> \u2014 this is a labelled simulation of monitoring data, not live results. " +
        "Simulation as of <b>" +
        (formatMyt(state.referenceMs) || "") +
        "</b>. " +
        '<a class="src-exit" href="' +
        esc(exit || location.pathname) +
        '">Exit sample mode</a></div>';
      b.removeAttribute("hidden");
    } else {
      b.setAttribute("hidden", "hidden");
      b.innerHTML = "";
    }
  }

  function renderNotices(res) {
    var n = $("srcNotice");
    if (!n) return;
    var f = res.flags,
      out = [];
    if (state.demo && state.statusError) {
      out.push(
        '<div class="note">The simulation data could not be loaded \u2014 the catalogue is shown without simulated status.</div>',
      );
    } else if (!state.demo && f.statusFile !== "ok") {
      out.push(
        '<div class="note"><b>Live monitoring is not available yet.</b> The catalogue below is complete, but retrieval status is not being reported for the sources. Nothing is shown as healthy until real monitoring begins.</div>',
      );
    } else if (f.heartbeat === "stale") {
      out.push(
        '<div class="note"><b>The monitoring update looks outdated</b> \u2014 retrieval status is not currently trustworthy, so no automated source is shown as healthy.</div>',
      );
    } else if (f.heartbeat === "future") {
      out.push(
        '<div class="note"><b>The monitoring update is timestamped in the future</b> \u2014 retrieval status is not currently trustworthy.</div>',
      );
    } else if (f.heartbeat === "missing" || f.heartbeat === "invalid") {
      out.push(
        '<div class="note"><b>The monitoring update is missing a valid timestamp</b> \u2014 retrieval status is not currently trustworthy.</div>',
      );
    }
    if (f.duplicates.length) {
      var names = [];
      for (var i = 0; i < res.rows.length; i++) {
        if (f.duplicates.indexOf(res.rows[i].id) > -1)
          names.push(res.rows[i].name);
      }
      out.push(
        '<div class="note"><b>Conflicting monitoring records</b> for ' +
          esc(names.join(", ")) +
          " \u2014 status withheld until the records are corrected.</div>",
      );
    }
    if (f.sampleInProduction.length) {
      out.push(
        '<div class="note"><b>Sample data was supplied where production data is expected</b> (' +
          esc(f.sampleInProduction.join(", ")) +
          ") \u2014 shown as sample, not live.</div>",
      );
    }
    if (f.unmatched) {
      out.push(
        '<div class="note">' +
          (f.unmatched === 1
            ? "One monitoring record"
            : f.unmatched + " monitoring records") +
          " did not match any listed source and was ignored.</div>",
      );
    }
    if (state.catalogueSource === "fallback") {
      out.push(
        '<div class="note">The source list could not be loaded \u2014 showing the built-in copy. Reload the page to retry.</div>',
      );
    }
    n.innerHTML = out.join("");
  }

  function renderFoot(res) {
    var el = $("srcFoot");
    if (!el) return;
    var bits = [];
    if (state.demo) {
      bits.push(
        "Times shown in Malaysia time (MYT). Ages are simulated against the fixed instant above \u2014 this page does not change over time.",
      );
    } else {
      bits.push(
        "Times shown in Malaysia time (MYT). Retrieval ages are recomputed each minute from the monitoring update and your device clock.",
      );
    }
    if (
      state.catalogueSource === "config" &&
      state.catalogue &&
      state.catalogue.updated
    )
      bits.push("Source list verified " + esc(state.catalogue.updated) + ".");
    if (state.catalogueSource === "fallback")
      bits.push("Built-in source list in use.");
    el.innerHTML = bits.join(" ");
  }

  function refresh() {
    if (!state.catalogue) return;
    var res = evaluate(state.catalogue, state.status, nowMs(), {
      demo: state.demo,
      fallback: state.catalogueSource === "fallback",
      heartbeatMaxMs: state.catalogue.heartbeatMaxMs || undefined,
    });
    state.evaluated = res;
    renderTable(res);
    renderNotices(res);
    renderFoot(res);
  }

  /* ---------- loading ---------- */

  function fetchJson(url, noStore) {
    var opts = noStore ? { cache: "no-store" } : {};
    return fetch(url, opts).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      var dh = r.headers && r.headers.get ? r.headers.get("date") : null;
      if (dh) {
        var sm = Date.parse(dh);
        if (isFinite(sm)) state.serverOffset = sm - Date.now();
      }
      return r.json();
    });
  }

  function load() {
    state.demo = new URLSearchParams(location.search).get("demo") === "1";

    var catP = fetchJson(CATALOGUE_URL, false)
      .then(function (data) {
        state.catalogue = normaliseCatalogue(data);
        state.catalogueSource = "config";
      })
      .catch(function () {
        console.warn(
          "[sources] catalogue unavailable - using the embedded copy",
        );
        state.catalogue = normaliseCatalogue({ sources: FALLBACK });
        state.catalogue.heartbeatMaxMs = null;
        state.catalogueSource = "fallback";
      });

    var statusP;
    if (state.demo) {
      statusP = fetchJson(DEMO_STATUS_URL, true)
        .then(function (data) {
          state.status =
            data && typeof data === "object" && Array.isArray(data.entries)
              ? data
              : null;
          state.statusError = state.status ? null : "malformed";
          var ref = parseInstant(data && data.reference_instant);
          state.referenceMs = ref != null ? ref : Date.now();
        })
        .catch(function () {
          state.status = null;
          state.statusError = "demo-missing";
          state.referenceMs = Date.now();
        });
    } else {
      statusP = fetchJson(STATUS_URL, true)
        .then(function (data) {
          state.status = data;
          state.statusError = null;
        })
        .catch(function () {
          state.status = null;
          state.statusError = "missing";
        });
    }

    function tick() {
      /* minute refresh: recompute ages; if production monitoring failed
         earlier, retry the fetch so a newly live status file appears
         without a manual reload (demo never changes by design) */
      if (state.demo) return;
      if (state.statusError) {
        fetchJson(STATUS_URL, true)
          .then(function (data) {
            state.status = data;
            state.statusError = null;
            refresh();
          })
          .catch(function () {});
      } else {
        refresh();
      }
    }

    return Promise.all([catP, statusP]).then(function () {
      renderBanner();
      refresh();
      if (!state.demo) setInterval(tick, 60000);
    });
  }

  /* ---------- boot + test hooks ---------- */

  function init() {
    if (!$("srcT") || !$("srcBanner")) return;
    load().catch(function (err) {
      var t = $("srcT");
      if (t)
        t.innerHTML =
          '<tr><td colspan="5"><p class="note">The data sources page could not be loaded. Please reload.</p></td></tr>';
      console.warn("[sources] load failed", err);
    });
  }

  window.InqSources = {
    evaluate: evaluate,
    parseInstant: parseInstant,
    parseInterval: parseInterval,
    formatMyt: formatMyt,
    setClock: function (fn) {
      state.clockOverride = typeof fn === "function" ? fn : null;
      refresh();
    },
    resetClock: function () {
      state.clockOverride = null;
      refresh();
    },
    refresh: refresh,
    drift: drift,
    getState: function () {
      return {
        demo: state.demo,
        catalogueSource: state.catalogueSource,
        statusError: state.statusError,
        referenceMs: state.referenceMs,
        rows: state.evaluated ? state.evaluated.rows.length : 0,
        flags: state.evaluated ? state.evaluated.flags : null,
      };
    },
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
