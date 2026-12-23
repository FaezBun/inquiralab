/* ---------- weather (observed vs forecast + fallback) ---------- */
const SITES = [
  ['Alor Gajah, Melaka', 2.38, 102.21, 'alor_gajah', 'Melaka'],
  ['Kluang, Johor', 2.03, 103.32, 'kluang', 'Johor'],
  ['Kuala Pilah, N. Sembilan', 2.74, 102.25, 'kuala_pilah', 'Negeri Sembilan'],
  ['Kuala Selangor, Selangor', 3.34, 101.25, 'kuala_selangor', 'Selangor'],
  ['Miri, Sarawak', 4.4, 113.99, 'miri', 'Sarawak']
];

const SITE_MET_LOCATIONS = {
  Melaka: ['melaka', 'alor gajah', 'ayer keroh', 'jasin'],
  Johor: ['johor', 'kluang', 'johor bahru', 'batu pahat', 'muar', 'segamat'],
  'Negeri Sembilan': ['negeri sembilan', 'kuala pilah', 'seremban', 'port dickson', 'jempol'],
  Selangor: ['selangor', 'kuala selangor', 'shah alam', 'klang', 'petaling', 'sabak bernam'],
  Sarawak: ['sarawak', 'miri', 'kuching', 'sibu', 'bintulu']
};

const WATER_BALANCE_CONFIG = {
  etReferenceMmPerDay: 4.5,
  label: 'provisional',
  windows: {
    30: { normalMax: 50, watchMax: 100 },
    60: { normalMax: 75, watchMax: 150 },
    90: { normalMax: 100, watchMax: 200 }
  }
};

function dataBasePath() {
  const p = window.location.pathname || '/';
  return p.includes('/sustainability/') ? '../data' : 'data';
}

if ($('site')) {
  $('site').innerHTML = SITES.map((s, i) => `<option value="${i}">${s[0]} (${s[1]}, ${s[2]})</option>`).join('');
}

let kind = 'daily';          // 'daily' | 'hourly'
let dataMode = 'observed';   // 'observed' | 'forecast'
const today = new Date();
let weatherReqSeq = 0;

const weatherCache = { nasa: new Map(), status: null, metmy: null, oni: null, loadedAt: 0 };
const WEATHER_CACHE_TTL_MS = 5 * 60 * 1000;

async function fetchJsonSafe(url) {
  try {
    const sep = url.includes('?') ? '&' : '?';
    const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function loadWeatherBundle(siteKey, forceRefresh = false) {
  const base = dataBasePath();
  const expired = Date.now() - weatherCache.loadedAt > WEATHER_CACHE_TTL_MS;
  if (forceRefresh || expired) {
    weatherCache.nasa.clear();
    weatherCache.status = null;
    weatherCache.metmy = null;
    weatherCache.oni = null;
    weatherCache.loadedAt = Date.now();
  }

  if (!weatherCache.status) weatherCache.status = await fetchJsonSafe(`${base}/status.json`);
  if (!weatherCache.metmy) weatherCache.metmy = await fetchJsonSafe(`${base}/metmy_weather.json`);
  if (!weatherCache.oni) weatherCache.oni = await fetchJsonSafe(`${base}/noaa_oni.json`);
  if (!weatherCache.nasa.has(siteKey)) {
    weatherCache.nasa.set(siteKey, await fetchJsonSafe(`${base}/nasa_power_daily_${siteKey}.json`));
  }
  return {
    nasa: weatherCache.nasa.get(siteKey),
    status: weatherCache.status,
    metmy: weatherCache.metmy,
    oni: weatherCache.oni
  };
}

function formatIsoDateShort(isoStr) {
  const parts = String(isoStr || '').split('-');
  if (parts.length !== 3) return String(isoStr || '');
  return `${+parts[2]}/${+parts[1]}`;
}

function formatIsoDateFull(isoStr) {
  const parts = String(isoStr || '').split('-');
  if (parts.length !== 3) return String(isoStr || '');
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

function toIsoDateLocal(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function wxMock(si = ($('site') ? +$('site').value : 0), mode = kind, sourceMode = dataMode) {
  const r = rnd(101 + si * 17 + (sourceMode === 'forecast' ? 500 : 0));
  const n = mode === 'daily' ? 7 : 24;
  const W = { et: [], rain: [], rh: [], t: [], wind: [], sol: [] };
  const lab = [];
  const isoDates = [];
  const status = [];

  for (let i = 0; i < n; i++) {
    if (mode === 'daily') {
      const d = new Date(today);
      const offset = sourceMode === 'forecast' ? i + 1 : i - (n - 1);
      d.setDate(d.getDate() + offset);
      isoDates.push(toIsoDateLocal(d));
      lab.push(d.getDate() + '/' + (d.getMonth() + 1));
      status.push(sourceMode === 'forecast' ? 'forecast' : 'sample');
      const wet = r() < 0.65;
      W.rain.push(+(wet ? r() * 14 * (si === 4 ? 1.4 : 1) : r() * 0.6).toFixed(1));
      W.et.push(+(3.6 + r() * 2.3 - (wet ? 0.6 : 0)).toFixed(2));
      W.rh.push(+(80 + r() * 15).toFixed(1));
      W.t.push(+(24.3 + r() * 2.4).toFixed(1));
      W.wind.push(+(0.7 + r() * 1.1).toFixed(2));
      W.sol.push(+(6 + r() * 17).toFixed(1));
    } else {
      const h = (today.getHours() + i) % 24;
      isoDates.push(toIsoDateLocal(today));
      lab.push(String(h).padStart(2, '0') + 'h');
      status.push(sourceMode === 'forecast' ? 'forecast' : 'sample');
      const day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI));
      W.et.push(+(day * 0.55 * (0.7 + r() * 0.3)).toFixed(2));
      W.rain.push(+(h > 14 && h < 19 && r() < 0.3 ? r() * 5 : 0).toFixed(1));
      W.rh.push(+(95 - day * 35 - r() * 5).toFixed(1));
      W.t.push(+(23.5 + day * 8 + r()).toFixed(1));
      W.wind.push(+(0.8 + day * 1.5 + r() * 0.8).toFixed(2));
      W.sol.push(Math.round(day * 850 * (0.6 + r() * 0.4)));
    }
  }
  return {
    W, lab, isoDates, status, n, si, mode, dataMode: sourceMode,
    isSample: true, coverage: null, updatedAt: null, series: []
  };
}

function buildObservedFromNasa(nasa, si, mode) {
  const series = Array.isArray(nasa?.series) ? nasa.series : [];
  if (!series.length) return wxMock(si, mode, 'observed');

  const byDate = new Map();
  for (const row of series) {
    if (row?.date) byDate.set(String(row.date).slice(0, 10), row);
  }

  const dates = [...byDate.keys()].sort();
  const lastObsDate = dates[dates.length - 1];
  const spanDays = mode === 'daily' ? 30 : 14;
  const endDate = new Date(`${lastObsDate}T00:00:00Z`);
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - (spanDays - 1));

  const W = { et: [], rain: [], rh: [], t: [], wind: [], sol: [] };
  const lab = [];
  const isoDates = [];
  const status = [];

  for (let d = new Date(startDate); d <= endDate; d.setUTCDate(d.getUTCDate() + 1)) {
    const iso = d.toISOString().slice(0, 10);
    const row = byDate.get(iso);
    isoDates.push(iso);
    lab.push(mode === 'hourly' ? `${formatIsoDateShort(iso)} (24h)` : formatIsoDateShort(iso));

    if (row) {
      status.push('observed');
      W.rain.push(row.rain != null ? Number(row.rain) : null);
      W.et.push(row.eto != null ? Number(row.eto) : WATER_BALANCE_CONFIG.etReferenceMmPerDay);
      W.rh.push(row.rh != null ? Number(row.rh) : null);
      W.t.push(row.t != null ? Number(row.t) : null);
      W.wind.push(row.wind != null ? Number(row.wind) : null);
      W.sol.push(row.sol != null ? Number(row.sol) : null);
    } else {
      status.push('missing');
      W.rain.push(null);
      W.et.push(null);
      W.rh.push(null);
      W.t.push(null);
      W.wind.push(null);
      W.sol.push(null);
    }
  }

  return {
    W, lab, isoDates, status, n: lab.length, si, mode, dataMode: 'observed',
    isSample: Boolean(nasa?.is_sample),
    coverage: nasa?.coverage || { start: dates[0], end: lastObsDate },
    updatedAt: nasa?.updated_at || weatherCache.status?.updated_at || null,
    lastObsDate,
    series
  };
}

function buildForecastFromMetmy(si, mode, nasa) {
  const stateName = SITES[si]?.[4] || '';
  const needles = SITE_MET_LOCATIONS[stateName] || [stateName.toLowerCase()];
  const rawList = Array.isArray(weatherCache.metmy?.forecast) ? weatherCache.metmy.forecast : [];

  const matched = rawList.filter((row) => {
    const locName = String(row?.location?.location_name || row?.location || row?.state || '').toLowerCase();
    return needles.some((n) => n && locName.includes(n));
  });
  const pool = matched.length ? matched : rawList;

  const byDate = new Map();
  for (const row of pool) {
    const iso = String(row?.date || '').slice(0, 10);
    if (!iso || byDate.has(iso)) continue;
    const minT = row?.min_temp != null ? Number(row.min_temp) : null;
    const maxT = row?.max_temp != null ? Number(row.max_temp) : null;
    const avgT = minT != null && maxT != null ? +((minT + maxT) / 2).toFixed(1) : (maxT ?? minT ?? null);
    byDate.set(iso, {
      rain: row?.rain_mm != null ? Number(row.rain_mm) : null,
      eto: row?.eto != null ? Number(row.eto) : WATER_BALANCE_CONFIG.etReferenceMmPerDay,
      rh: row?.rh != null ? Number(row.rh) : null,
      t: avgT,
      wind: row?.wind_ms != null ? Number(row.wind_ms) : null,
      sol: row?.sol != null ? Number(row.sol) : null
    });
  }

  const dates = [...byDate.keys()].sort();
  if (!dates.length) return wxMock(si, mode, 'forecast');

  const W = { et: [], rain: [], rh: [], t: [], wind: [], sol: [] };
  const lab = [];
  const isoDates = [];
  const status = [];

  for (const iso of dates) {
    const row = byDate.get(iso);
    isoDates.push(iso);
    lab.push(formatIsoDateShort(iso));
    status.push('forecast');
    W.rain.push(row.rain);
    W.et.push(row.eto);
    W.rh.push(row.rh);
    W.t.push(row.t);
    W.wind.push(row.wind);
    W.sol.push(row.sol);
  }

  const series = Array.isArray(nasa?.series) ? nasa.series : [];
  return {
    W, lab, isoDates, status, n: lab.length, si, mode, dataMode: 'forecast',
    isSample: Boolean(weatherCache.metmy?.is_sample),
    coverage: { start: dates[0], end: dates[dates.length - 1] },
    updatedAt: weatherCache.metmy?.updated_at || weatherCache.status?.updated_at || null,
    isExactMet: matched.length > 0,
    series
  };
}

async function wx(si = ($('site') ? +$('site').value : 0), mode = kind, sourceMode = dataMode) {
  const siteKey = SITES[si]?.[3] || 'alor_gajah';
  const bundle = await loadWeatherBundle(siteKey);
  if (sourceMode === 'forecast') {
    return buildForecastFromMetmy(si, mode, bundle.nasa);
  }
  return bundle.nasa?.series?.length
    ? buildObservedFromNasa(bundle.nasa, si, mode)
    : wxMock(si, mode, 'observed');
}

function computeWindowDeficits(si, mode, currentWx) {
  const windows = [30, 60, 90];
  const result = {};

  if (Array.isArray(currentWx?.series) && currentWx.series.length && !currentWx.isSample) {
    for (const days of windows) {
      const slice = currentWx.series.slice(-days);
      const net = slice.reduce((acc, row) => {
        if (row?.rain == null && row?.eto == null) return acc;
        const rain = Number(row?.rain ?? 0);
        const et = Number(row?.eto ?? WATER_BALANCE_CONFIG.etReferenceMmPerDay);
        return acc + (rain - et);
      }, 0);
      result[days] = +net.toFixed(1);
    }
    return result;
  }

  const etRef = WATER_BALANCE_CONFIG.etReferenceMmPerDay;
  const r = rnd(307 + si * 31);
  const currentNet = currentWx.W.rain.reduce((acc, rainVal, idx) => {
    if (rainVal == null && currentWx.W.et[idx] == null) return acc;
    const rain = Number(rainVal ?? 0);
    const et = Number(currentWx.W.et[idx] ?? (mode === 'daily' ? etRef : etRef / 24));
    return acc + (rain - et);
  }, 0);
  windows.forEach((days) => {
    result[days] = +(currentNet + (r() - 0.55) * 3.2 * (days / 14)).toFixed(1);
  });
  return result;
}

function classifyWaterBalance(days, balanceMm) {
  const cfg = WATER_BALANCE_CONFIG.windows[days];
  if (!cfg) return 'Unknown';
  const def = balanceMm < 0 ? Math.abs(balanceMm) : 0;
  return def < cfg.normalMax ? 'Normal' : def <= cfg.watchMax ? 'Watch' : 'Dry';
}

function renderWaterBalancePanel(si, mode, currentWx) {
  const wrap = document.getElementById('wbCards');
  const badge = document.getElementById('wbProvisionalBadge');
  const meta = document.getElementById('wbMeta');
  if (!wrap) return;

  const isForecastMode = currentWx?.dataMode === 'forecast';
  const isRealObs = Boolean(!isForecastMode && currentWx && !currentWx.isSample && currentWx.series?.length);
  const tagText = isForecastMode
    ? 'Observed baseline · NASA POWER'
    : (isRealObs ? 'NASA POWER · FAO-56' : WATER_BALANCE_CONFIG.label);

  if (badge) {
    badge.textContent = tagText;
    badge.classList.toggle('p-sample', !isRealObs);
  }

  const deficits = computeWindowDeficits(si, mode, currentWx);
  wrap.innerHTML = [30, 60, 90].map((days) => {
    const val = deficits[days];
    const status = classifyWaterBalance(days, val);
    const tone = status === 'Dry'
      ? 'var(--terra2,#b45309)'
      : status === 'Watch'
        ? 'var(--sand2,#a16207)'
        : 'var(--sage2,#15803d)';
    return `
      <div class="kpi" style="padding:10px;border:1px solid var(--line,#ddd);border-radius:6px">
        <span>${days} days (${tagText})</span>
        <b>${val > 0 ? '+' : ''}${val.toFixed(1)} mm</b>
        <small style="color:${tone};font-weight:600">${status}</small>
      </div>
    `;
  }).join('');

  if (meta) {
    const siteName = SITES[si]?.[0] || '-';
    if (isForecastMode) {
      const cov = currentWx.coverage ? `${currentWx.coverage.start} to ${currentWx.coverage.end}` : 'upcoming';
      meta.textContent = `Estate: ${siteName} · Forecast window: ${cov} · Deficit cards always reflect historical observed baseline`;
    } else if (isRealObs) {
      const cov = currentWx.coverage ? `${currentWx.coverage.start} to ${currentWx.coverage.end}` : 'latest';
      const st = weatherCache.status?.nasa_power?.status || 'ok';
      meta.textContent = `Estate: ${siteName} · Observed: ${cov} · Source: NASA POWER grid cell (${st})`;
    } else {
      meta.textContent = `Estate: ${siteName} · Mode: ${mode} · ${WATER_BALANCE_CONFIG.label} mock projection`;
    }
  }
}

function getMetmyForSite(si) {
  const stateName = SITES[si]?.[4] || '';
  const rawList = Array.isArray(weatherCache.metmy?.forecast) ? weatherCache.metmy.forecast : [];
  if (!rawList.length) return { rows: [], isExactMatch: false };

  const needles = SITE_MET_LOCATIONS[stateName] || [stateName.toLowerCase()];
  const matched = rawList.filter((row) => {
    const locName = String(row?.location?.location_name || row?.location || row?.state || '').toLowerCase();
    return needles.some((n) => n && locName.includes(n));
  });

  const pool = matched.length ? matched : rawList;
  const byLoc = new Map();
  for (const row of pool) {
    const key = row?.location?.location_name || row?.location_id || row?.date || Math.random();
    if (!byLoc.has(key)) byLoc.set(key, row);
    if (byLoc.size >= 3) break;
  }
  return { rows: [...byLoc.values()], isExactMatch: matched.length > 0 };
}

function getMetmyWarningsForSite(si) {
  const warnings = Array.isArray(weatherCache.metmy?.warnings) ? weatherCache.metmy.warnings : [];
  if (!warnings.length) return [];
  const stateName = (SITES[si]?.[4] || '').toLowerCase();
  const matched = warnings.filter((w) => {
    const text = `${w?.heading_en || ''} ${w?.text_en || ''} ${w?.heading_bm || ''} ${w?.text_bm || ''}`.toLowerCase();
    return stateName && text.includes(stateName);
  });
  const pool = matched.length ? matched : warnings.slice(0, 2);
  const seen = new Set();
  const unique = [];
  for (const w of pool) {
    const title = String(w?.warning_issue?.title_en || w?.heading_en || w?.text_en || 'Active warning').trim();
    const key = title.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(w);
    if (unique.length >= 2) break;
  }
  return unique;
}

function getOniSeasons() {
  const oni = weatherCache.oni;
  if (Array.isArray(oni?.seasons)) return oni.seasons;
  if (Array.isArray(oni?.series)) return oni.series;
  if (Array.isArray(oni?.data)) return oni.data;
  return [];
}

function translateMetConditionEn(raw) {
  const s = String(raw || '').trim();
  if (!s || s === '-') return '-';
  const low = s.toLowerCase();
  if (low.includes('tiada hujan')) return 'No rain';
  if (low.includes('ribut petir di beberapa tempat')) return 'Thunderstorms in a few places';
  if (low.includes('ribut petir di satu dua tempat')) return 'Isolated thunderstorms';
  if (low.includes('hujan di beberapa tempat')) return 'Rain in a few places';
  if (low.includes('hujan di satu dua tempat')) return 'Isolated rain';
  if (low.includes('hujan lebat')) return 'Heavy rain';
  if (low.includes('berawan')) return 'Cloudy';
  if (low.includes('cerah')) return 'Clear';
  if (low.includes('berjerebu')) return 'Hazy';
  return s;
}

function getEnsoDetail(val) {
  if (val >= 0.5) {
    return {
      phase: 'El Niño',
      bg: '#fef2f2',
      border: '#fecaca',
      text: '#991b1b',
      meaning: 'Warmer Pacific · risk of prolonged dry spells, high heat, and water stress for oil palm'
    };
  }
  if (val <= -0.5) {
    return {
      phase: 'La Niña',
      bg: '#eff6ff',
      border: '#bfdbfe',
      text: '#1e40af',
      meaning: 'Cooler Pacific · heavier rainfall, monsoon surges, cloud cover, and flood risk'
    };
  }
  return {
    phase: 'Neutral',
    bg: '#f1f5f9',
    border: '#cbd5e1',
    text: '#334155',
    meaning: 'Near-average Pacific sea temperatures · normal seasonal rainfall and baseline estate operations'
  };
}

function formatOniSeasonLabel(raw) {
  const s = String(raw || '').trim().toUpperCase();
  const map = {
    DJF: 'December–February (3-month average)',
    JFM: 'January–March (3-month average)',
    FMA: 'February–April (3-month average)',
    MAM: 'March–May (3-month average)',
    AMJ: 'April–June (3-month average)',
    MJJ: 'May–July (3-month average)',
    JJA: 'June–August (3-month average)',
    JAS: 'July–September (3-month average)',
    ASO: 'August–October (3-month average)',
    SON: 'September–November (3-month average)',
    OND: 'October–December (3-month average)',
    NDJ: 'November–January (3-month average)'
  };
  return map[s] || String(raw || '-');
}

function ensureEnsoStyleTag() {
  if (document.getElementById('enso-grid-style')) return;
  const style = document.createElement('style');
  style.id = 'enso-grid-style';
  style.textContent = `
    #enso { display: block !important; }
    #enso .enso-guide {
      margin-top: 0;
      margin-bottom: 12px;
      padding: 12px 14px;
      border: 1px solid #e5e0d5;
      border-radius: 10px;
      background: #f8f6f0;
      color: #334155;
      font-size: 13px;
      line-height: 1.5;
    }
    #enso .enso-guide ul {
      margin: 6px 0 6px 18px;
      padding: 0;
    }
    #enso .enso-grid {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 10px !important;
      margin-bottom: 14px !important;
    }
    @media (max-width: 560px) {
      #enso .enso-grid { grid-template-columns: minmax(0, 1fr) !important; }
    }
    #enso .enso-card {
      display: flex !important;
      flex-direction: column !important;
      align-items: stretch !important;
      gap: 6px !important;
      width: auto !important;
      min-width: 0 !important;
      padding: 12px 14px !important;
      border: 1px solid var(--line, #e2e8f0) !important;
      border-radius: 10px !important;
      background: #fff !important;
    }
  `;
  document.head.appendChild(style);
}

function renderEnsoAndMet(si) {
  const ensoEl = document.getElementById('enso');
  if (!ensoEl) return;

  ensureEnsoStyleTag();
  ensoEl.classList.remove('rows');

  const stateName = SITES[si]?.[4] || '-';
  const oniSeasons = getOniSeasons();
  const metInfo = getMetmyForSite(si);
  const metRows = Array.isArray(metInfo) ? metInfo : (metInfo?.rows || []);
  const isExactMet = Boolean(metInfo && !Array.isArray(metInfo) && metInfo.isExactMatch);
  const metWarnings = getMetmyWarningsForSite(si);

  const latestSeason = oniSeasons.length ? oniSeasons[oniSeasons.length - 1] : null;
  const latestVal = latestSeason ? Number(latestSeason.oni ?? latestSeason.value ?? latestSeason.anomaly ?? 0) : null;
  const latestDetail = latestVal != null ? getEnsoDetail(latestVal) : null;

  const guideHtml = latestDetail
    ? `<div class="enso-guide">
        <div><strong>How to read ENSO (Oceanic Niño Index – ONI)</strong></div>
        <div style="margin-top:4px">Measures sea-surface temperature changes in the central Pacific Ocean averaged over 3-month windows. It is a major driver of regional drought and rainfall for oil palm estates:</div>
        <ul>
          <li><strong>≥ +0.5°C: El Niño</strong> — Warmer Pacific · risk of prolonged dry spells, high heat, and water stress</li>
          <li><strong>≤ -0.5°C: La Niña</strong> — Cooler Pacific · heavier rainfall, monsoon surges, cloud cover, and flood risk</li>
          <li><strong>Between -0.5°C and +0.5°C: Neutral</strong> — Normal seasonal conditions · typical rainfall patterns</li>
        </ul>
        <div><strong>Current status:</strong> ${latestDetail.phase} (${latestVal >= 0 ? '+' : ''}${latestVal.toFixed(1)}°C) — ${latestDetail.meaning}.</div>
      </div>`
    : '';

  const oniCardsHtml = oniSeasons.length
    ? oniSeasons.slice(-4).map((s) => {
        const v = Number(s.oni ?? s.value ?? s.anomaly ?? 0);
        const st = getEnsoDetail(v);
        const label = formatOniSeasonLabel(s.season || s.period || s.date);
        return `
          <div class="enso-card">
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
              <div style="font-size:13px;color:#0f172a;font-weight:600">${label}</div>
              <span style="padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;background:${st.bg};border:1px solid ${st.border};color:${st.text};white-space:nowrap">${st.phase}</span>
            </div>
            <div style="font-size:16px;font-weight:700;color:#0f172a">${v >= 0 ? '+' : ''}${v.toFixed(1)}°C <span style="font-size:13px;font-weight:400;color:#475569">anomaly from normal</span></div>
            <div style="font-size:12px;color:#475569;line-height:1.4">${st.meaning}</div>
          </div>
        `;
      }).join('')
    : `<div class="enso-card" style="grid-column:1 / -1"><span>NOAA ONI</span><b>Fallback / Sample</b></div>`;

  const metSummaryText = metRows.length
    ? metRows.map((m) => {
        const loc = m?.location?.location_name || m?.location || 'Station';
        const cond = translateMetConditionEn(m?.summary_forecast || m?.afternoon_forecast || m?.morning_forecast || '-');
        const temp = (m?.min_temp != null && m?.max_temp != null) ? ` ${m.min_temp}–${m.max_temp}°C` : '';
        const dt = m?.date ? ` (${m.date})` : '';
        return `${loc}${dt}: ${cond}${temp}`;
      }).join(' · ')
    : 'no records in cache.';

  const metScope = isExactMet
    ? `MET Malaysia (${stateName})`
    : `MET Malaysia (national reference · no ${stateName} station in cache)`;
  const metHtml = `<div class="note" id="metSiteSummary" style="margin-top:0">${metScope}: ${metSummaryText}</div>`;

  const warningTitles = metWarnings
    .map((w) => w?.warning_issue?.title_en || w?.heading_en || 'Active warning')
    .filter(Boolean);
  const warnHtml = warningTitles.length
    ? `<div class="note" id="metWarnings" style="margin-top:8px">MET warning: ${warningTitles.join(' · ')}</div>`
    : '';

  const footnoteHtml = `<div class="note" style="margin-top:8px">Note: Index tracking uses NOAA Climate Prediction Center 3-month running mean anomalies.</div>`;

  ensoEl.innerHTML = guideHtml + `<div class="enso-grid">${oniCardsHtml}</div>` + metHtml + warnHtml + footnoteHtml;
}

function syncToggleButtons(containerId, attrName, activeValue) {
  const el = $(containerId);
  if (!el) return;
  [...el.children].forEach((btn) => {
    const active = btn.dataset[attrName] === activeValue;
    btn.classList.toggle('on', active);
    btn.style.background = active ? '#14532d' : 'transparent';
    btn.style.color = active ? '#fff' : '#0f172a';
    btn.style.fontWeight = active ? '600' : '500';
  });
}

function syncControls() {
  syncToggleButtons('dataMode', 'm', dataMode);
  syncToggleButtons('kind', 'k', kind);
}

const WDEF = [
  ['et', 'ETo', 'mm/day', 'mm/hr', C.sage2, 'line'],
  ['rain', 'Rainfall', 'mm/day', 'mm', C.dark, 'bar'],
  ['rh', 'Relative humidity', '%', '%', C.sage, 'line'],
  ['t', 'Temperature', '°C', '°C', C.terra, 'line'],
  ['wind', 'Wind speed', 'm/s', 'm/s', C.gray, 'line'],
  ['sol', 'Solar radiation', 'MJ/m²/day', 'W/m²', C.sand2, 'line']
];

let wLast = null;
let wStepIdx = null;
let wUserMovedSlider = false;

function renderWeatherCharts() {
  if (!wLast || !$('wCharts')) return;
  const WX = wLast;
  const isForecast = WX.dataMode === 'forecast';
  $('wCharts').innerHTML = WDEF.map((d) =>
    `<div class="ch"><h4>${d[1]} (${kind === 'daily' ? d[2] : d[3]})${isForecast ? ' · Forecast' : ''}</h4><svg id="w_${d[0]}"></svg></div>`
  ).join('');

  WDEF.forEach((d) => {
    const el = $('w_' + d[0]);
    const yVals = WX.W[d[0]].map((v) => (v == null ? 0 : v));
    if (el && typeof chart === 'function') {
      chart(el, { y: yVals, lab: WX.lab, type: d[5], c: d[4] || C.sage2, cur: wStepIdx });
    }
  });
}

function renderWeatherStep() {
  if (!wLast) return;
  const WX = wLast;
  const maxIdx = Math.max(0, WX.lab.length - 1);
  const i = Math.max(0, Math.min(wStepIdx ?? maxIdx, maxIdx));
  const iso = WX.isoDates?.[i];
  const st = WX.status?.[i];
  const isForecast = WX.dataMode === 'forecast' || st === 'forecast';

  if ($('wDate')) {
    const dateText = iso ? formatIsoDateFull(iso) : WX.lab[i];
    const sourceText = isForecast ? 'Forecast (MET Malaysia)' : 'Observed (NASA POWER)';
    $('wDate').textContent = isForecast
      ? `Selected Date: ${dateText} · ${sourceText}`
      : `${dateText} · ${sourceText}`;
  }

  const badge = $('wModeBadge');
  if (badge) {
    if (isForecast) {
      badge.textContent = 'Forecast (Future)';
      badge.style.background = '#eff6ff';
      badge.style.color = '#1e40af';
      badge.style.border = '1px solid #bfdbfe';
    } else if (st === 'missing') {
      badge.textContent = 'Gap / Missing';
      badge.style.background = '#fef2f2';
      badge.style.color = '#991b1b';
      badge.style.border = '1px solid #fecaca';
    } else {
      badge.textContent = WX.isSample ? 'Sample Data' : 'Latest Recorded Data';
      badge.style.background = '#ecfdf5';
      badge.style.color = '#166534';
      badge.style.border = '1px solid #bbf7d0';
    }
  }

  if ($('wKpi')) {
    $('wKpi').innerHTML = WDEF.map((d) => {
      const raw = WX.W[d[0]][i];
      const valText = raw == null || Number.isNaN(Number(raw))
        ? (isForecast ? 'N/A' : 'Pending')
        : fmt(Number(raw), d[0] === 'sol' && kind === 'hourly' ? 0 : 1);
      const subLabel = isForecast ? `${kind === 'daily' ? d[2] : d[3]} · Predicted` : (kind === 'daily' ? d[2] : d[3]);
      return `<div class="kpi"><span>${d[1]}</span><b>${valText}</b><small>${subLabel}</small></div>`;
    }).join('');
  }
}

async function drawWeather() {
  const reqId = ++weatherReqSeq;
  const si = $('site') ? +$('site').value : 0;
  const WX = await wx(si, kind, dataMode);
  if (reqId !== weatherReqSeq) return;

  const bal = WX.W.rain.map((r, i) => {
    const et = WX.W.et[i];
    if (r == null && et == null) return 0;
    return +(Number(r ?? 0) - Number(et ?? 0)).toFixed(2);
  });
  if ($('wDef')) {
    $('wDef').innerHTML = '';
    if (typeof chart === 'function') chart($('wDef'), { y: bal, lab: WX.lab, type: 'bar', c: C.sage2, neg: C.terra2 });
  }
  renderWaterBalancePanel(si, kind, WX);
  renderEnsoAndMet(si);

  wLast = WX;
  const maxIdx = Math.max(0, WX.lab.length - 1);
  if (!wUserMovedSlider || wStepIdx == null || wStepIdx > maxIdx) {
    wStepIdx = dataMode === 'forecast' ? 0 : maxIdx;
  }
  if ($('wSlide')) {
    $('wSlide').max = maxIdx;
    $('wSlide').value = wStepIdx;
  }
  renderWeatherCharts();
  renderWeatherStep();
}

function wStep() { renderWeatherStep(); renderWeatherCharts(); }

if ($('site')) $('site').onchange = () => { wUserMovedSlider = false; drawWeather(); };
if ($('dataMode')) {
  [...$('dataMode').children].forEach((btn) => {
    btn.onclick = () => {
      dataMode = btn.dataset.m || 'observed';
      wUserMovedSlider = false;
      syncControls();
      drawWeather();
    };
  });
}
if ($('kind')) {
  [...$('kind').children].forEach((btn) => {
    btn.onclick = () => {
      kind = btn.dataset.k || 'daily';
      wUserMovedSlider = false;
      syncControls();
      drawWeather();
    };
  });
}
if ($('wSlide')) {
  $('wSlide').oninput = (e) => {
    wUserMovedSlider = true;
    wStepIdx = +e.target.value || 0;
    wStep();
  };
}

syncControls();
drawWeather();
