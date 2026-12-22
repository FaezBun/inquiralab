/* ---------- weather (real data + fallback) ---------- */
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

let kind = 'daily';
const today = new Date();
let weatherReqSeq = 0;

const weatherCache = { nasa: new Map(), status: null, metmy: null, oni: null };

async function fetchJsonSafe(url) {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function loadWeatherBundle(siteKey) {
  const base = dataBasePath();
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

function wxMock(si = ($('site') ? +$('site').value : 0), mode = kind) {
  const r = rnd(101 + si * 17);
  const n = mode === 'daily' ? 14 : 72;
  const W = { et: [], rain: [], rh: [], t: [], wind: [], sol: [] };
  const lab = [];

  for (let i = 0; i < n; i++) {
    if (mode === 'daily') {
      const d = new Date(today);
      d.setDate(d.getDate() + i);
      lab.push(d.getDate() + '/' + (d.getMonth() + 1));
      const wet = r() < 0.65;
      W.rain.push(+(wet ? r() * 14 * (si === 4 ? 1.4 : 1) : r() * 0.6).toFixed(1));
      W.et.push(+(3.6 + r() * 2.3 - (wet ? 0.6 : 0)).toFixed(2));
      W.rh.push(+(80 + r() * 15).toFixed(1));
      W.t.push(+(24.3 + r() * 2.4).toFixed(1));
      W.wind.push(+(0.7 + r() * 1.1).toFixed(2));
      W.sol.push(+(6 + r() * 17).toFixed(1));
    } else {
      const h = (today.getHours() + i) % 24;
      lab.push(String(h).padStart(2, '0') + 'h');
      const day = Math.max(0, Math.sin((h - 6) / 12 * Math.PI));
      W.et.push(+(day * 0.55 * (0.7 + r() * 0.3)).toFixed(2));
      W.rain.push(+(h > 14 && h < 19 && r() < 0.3 ? r() * 5 : 0).toFixed(1));
      W.rh.push(+(95 - day * 35 - r() * 5).toFixed(1));
      W.t.push(+(23.5 + day * 8 + r()).toFixed(1));
      W.wind.push(+(0.8 + day * 1.5 + r() * 0.8).toFixed(2));
      W.sol.push(Math.round(day * 850 * (0.6 + r() * 0.4)));
    }
  }
  return { W, lab, n, si, mode, isSample: true, coverage: null, updatedAt: null, series: [] };
}

function buildWxFromNasa(nasa, si, mode) {
  const series = Array.isArray(nasa?.series) ? nasa.series : [];
  if (!series.length) return wxMock(si, mode);

  const slice = mode === 'daily' ? series.slice(-30) : series.slice(-14);
  const W = { et: [], rain: [], rh: [], t: [], wind: [], sol: [] };
  const lab = [];

  for (const row of slice) {
    const p = String(row.date || '').split('-');
    lab.push(p.length === 3 ? `${+p[2]}/${+p[1]}` : String(row.date));
    W.rain.push(Number(row.rain ?? 0));
    W.et.push(Number(row.eto ?? WATER_BALANCE_CONFIG.etReferenceMmPerDay));
    W.rh.push(Number(row.rh ?? 0));
    W.t.push(Number(row.t ?? 0));
    W.wind.push(Number(row.wind ?? 0));
    W.sol.push(Number(row.sol ?? 0));
  }
  return {
    W,
    lab,
    n: slice.length,
    si,
    mode,
    isSample: Boolean(nasa?.is_sample),
    coverage: nasa?.coverage || null,
    updatedAt: nasa?.updated_at || null,
    series
  };
}

async function wx(si = ($('site') ? +$('site').value : 0), mode = kind) {
  const siteKey = SITES[si]?.[3] || 'alor_gajah';
  const bundle = await loadWeatherBundle(siteKey);
  return bundle.nasa?.series?.length ? buildWxFromNasa(bundle.nasa, si, mode) : wxMock(si, mode);
}

function computeWindowDeficits(si, mode, currentWx) {
  const windows = [30, 60, 90];
  const result = {};

  if (Array.isArray(currentWx?.series) && currentWx.series.length && !currentWx.isSample) {
    for (const days of windows) {
      const net = currentWx.series.slice(-days).reduce((acc, row) => {
        const rain = Number(row.rain ?? 0);
        const et = Number(row.eto ?? WATER_BALANCE_CONFIG.etReferenceMmPerDay);
        return acc + (rain - et);
      }, 0);
      result[days] = +net.toFixed(1);
    }
    return result;
  }

  const etRef = WATER_BALANCE_CONFIG.etReferenceMmPerDay;
  const r = rnd(307 + si * 31);
  const currentNet = currentWx.W.rain.reduce(
    (acc, rainVal, idx) => acc + (rainVal - (mode === 'daily' ? currentWx.W.et[idx] : etRef / 24)),
    0
  );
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

  const isReal = Boolean(currentWx && !currentWx.isSample && currentWx.series?.length);
  const tagText = isReal ? 'NASA POWER · FAO-56' : WATER_BALANCE_CONFIG.label;
  if (badge) {
    badge.textContent = tagText;
    if (isReal) badge.classList.remove('p-sample');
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
    if (isReal) {
      const cov = currentWx.coverage ? `${currentWx.coverage.start} to ${currentWx.coverage.end}` : 'latest';
      const st = weatherCache.status?.nasa_power?.status || 'ok';
      meta.textContent = `Estate: ${siteName} · Coverage: ${cov} · Source: NASA POWER grid cell (${st})`;
    } else {
      meta.textContent = `Estate: ${siteName} · Mode: ${mode} · ${WATER_BALANCE_CONFIG.label} mock projection (ET ref ~${WATER_BALANCE_CONFIG.etReferenceMmPerDay} mm/day)`;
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

function getEnsoPhaseStyle(val) {
  if (val >= 0.5) {
    return { phase: 'El Niño', bg: '#fef2f2', border: '#fecaca', text: '#991b1b' };
  }
  if (val <= -0.5) {
    return { phase: 'La Niña', bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af' };
  }
  return { phase: 'Neutral', bg: '#f1f5f9', border: '#cbd5e1', text: '#334155' };
}

function ensureEnsoStyleTag() {
  if (document.getElementById('enso-grid-style')) return;
  const style = document.createElement('style');
  style.id = 'enso-grid-style';
  style.textContent = `
    #enso { display: block !important; }
    #enso .enso-grid {
      display: grid !important;
      grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
      gap: 8px !important;
      margin-bottom: 14px !important;
    }
    @media (max-width: 560px) {
      #enso .enso-grid { grid-template-columns: minmax(0, 1fr) !important; }
    }
    #enso .enso-card {
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      justify-content: space-between !important;
      gap: 8px !important;
      width: auto !important;
      min-width: 0 !important;
      padding: 10px 12px !important;
      border: 1px solid var(--line, #e2e8f0) !important;
      border-radius: 8px !important;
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

  const oniCardsHtml = oniSeasons.length
    ? oniSeasons.slice(-4).map((s) => {
        const v = Number(s.oni ?? s.value ?? s.anomaly ?? 0);
        const st = getEnsoPhaseStyle(v);
        const label = s.season || s.period || s.date || '-';
        return `
          <div class="enso-card">
            <div>
              <div style="font-size:12px;color:#64748b;font-weight:600;letter-spacing:0.02em">${label}</div>
              <div style="font-size:16px;font-weight:700;color:#0f172a;margin-top:2px">${v >= 0 ? '+' : ''}${v.toFixed(1)}°C</div>
            </div>
            <span style="padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;background:${st.bg};border:1px solid ${st.border};color:${st.text};white-space:nowrap">${st.phase}</span>
          </div>
        `;
      }).join('')
    : `
      <div class="enso-card" style="grid-column:1 / -1">
        <span>NOAA ONI</span>
        <b>Fallback / Sample</b>
      </div>
    `;

  const oniGridHtml = `<div class="enso-grid">${oniCardsHtml}</div>`;

  const metSummaryText = metRows.length
    ? metRows.map((m) => {
        const loc = m?.location?.location_name || m?.location || 'Station';
        const rawCond = m?.summary_forecast || m?.afternoon_forecast || m?.morning_forecast || '-';
        const cond = translateMetConditionEn(rawCond);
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

  ensoEl.innerHTML = oniGridHtml + metHtml + warnHtml;

  const demoPills = document.querySelectorAll('.demo .pill');
  const oniObj = weatherCache.oni;
  if (oniSeasons.length && oniObj && oniObj.is_sample === false && demoPills.length) {
    const lastPill = demoPills[demoPills.length - 1];
    lastPill.textContent = 'Live';
    lastPill.classList.remove('p-sample');
  }

  const metObj = weatherCache.metmy;
  if (metRows.length && metObj && metObj.is_sample === false && demoPills.length) {
    const firstPill = demoPills[0];
    firstPill.textContent = 'Live';
    firstPill.classList.remove('p-sample');
  }
}

function syncKindButtons() {
  if (!$('kind')) return;
  [...$('kind').children].forEach(btn => {
    const active = btn.dataset.k === kind;
    btn.classList.toggle('on', active);
    btn.style.background = active ? '#14532d' : 'transparent';
    btn.style.color = active ? '#fff' : '#0f172a';
    btn.style.fontWeight = active ? '600' : '500';
  });
}

/* chart series: [key, label, daily unit, hourly unit, colour, type] */
const WDEF = [
  ['et', 'ETo', 'mm/day', 'mm/hr', C.sage2, 'line'],
  ['rain', 'Rainfall', 'mm/day', 'mm', C.dark, 'bar'],
  ['rh', 'Relative humidity', '%', '%', C.sage, 'line'],
  ['t', 'Temperature', '°C', '°C', C.terra, 'line'],
  ['wind', 'Wind speed', 'm/s', 'm/s', C.gray, 'line'],
  ['sol', 'Solar radiation', 'MJ/m²/day', 'W/m²', C.sand2, 'line']
];
let wLast = null;   /* latest bundle, so the step slider can re-read it */
let wStepIdx = 0;

function renderWeatherCharts() {
  if (!wLast || !$('wCharts')) return;
  const WX = wLast;
  $('wCharts').innerHTML = WDEF.map(d => `<div class="ch"><h4>${d[1]} (${kind === 'daily' ? d[2] : d[3]})</h4><svg id="w_${d[0]}"></svg></div>`).join('');
  WDEF.forEach(d => {
    const el = $('w_' + d[0]);
    if (el && typeof chart === 'function') chart(el, { y: WX.W[d[0]], lab: WX.lab, type: d[5], c: d[4] || C.sage2, cur: wStepIdx });
  });
}

function renderWeatherStep() {
  if (!wLast) return;
  const WX = wLast;
  const i = Math.max(0, Math.min(wStepIdx, WX.lab.length - 1));
  if ($('wDate')) $('wDate').textContent = WX.lab[i];
  if ($('wKpi')) {
    $('wKpi').innerHTML = WDEF.map(d =>
      `<div class="kpi"><span>${d[1]}</span><b>${fmt(WX.W[d[0]][i], d[0] === 'sol' && kind === 'hourly' ? 0 : 1)}</b><small>${kind === 'daily' ? d[2] : d[3]}</small></div>`
    ).join('');
  }
}

async function drawWeather() {
  const reqId = ++weatherReqSeq;
  const si = $('site') ? +$('site').value : 0;
  const WX = await wx(si, kind);
  if (reqId !== weatherReqSeq) return;

  const bal = WX.W.rain.map((r, i) => +(r - WX.W.et[i]).toFixed(2));
  if ($('wDef')) {
    $('wDef').innerHTML = '';
    if (typeof chart === 'function') chart($('wDef'), { y: bal, lab: WX.lab, type: 'bar', c: C.sage2, neg: C.terra2 });
  }
  renderWaterBalancePanel(si, kind, WX);
  renderEnsoAndMet(si);

  wLast = WX;
  if ($('wSlide')) {
    $('wSlide').max = Math.max(0, WX.lab.length - 1);
    if (wStepIdx > +$('wSlide').max) wStepIdx = +$('wSlide').max;
    $('wSlide').value = wStepIdx;
  }
  renderWeatherCharts();
  renderWeatherStep();
}

function wStep() { renderWeatherStep(); renderWeatherCharts(); }

if ($('site')) $('site').onchange = () => drawWeather();
if ($('kind')) {
  [...$('kind').children].forEach(btn => {
    btn.onclick = () => {
      kind = btn.dataset.k || 'daily';
      syncKindButtons();
      drawWeather();
    };
  });
}
if ($('wSlide')) $('wSlide').oninput = e => { wStepIdx = +e.target.value || 0; wStep(); };

syncKindButtons();
drawWeather();