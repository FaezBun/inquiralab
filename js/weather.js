/* ---------- weather (sample) ---------- */
const SITES = [
  ['Alor Gajah, Melaka', 2.38, 102.21],
  ['Kluang, Johor', 2.03, 103.32],
  ['Kuala Pilah, N. Sembilan', 2.74, 102.25],
  ['Kuala Selangor, Selangor', 3.34, 101.25],
  ['Miri, Sarawak', 4.4, 113.99]
];

const WATER_BALANCE_CONFIG = {
  etReferenceMmPerDay: 4.5,
  label: 'provisional',
  windows: {
    30: { normalMax: 50, watchMax: 100 },   // Normal < 50 | Watch 50-100 | Dry > 100
    60: { normalMax: 75, watchMax: 150 },   // Normal < 75 | Watch 75-150 | Dry > 150
    90: { normalMax: 100, watchMax: 200 }   // Normal < 100 | Watch 100-200 | Dry > 200
  }
};

$('site').innerHTML = SITES.map((s, i) => `<option value="${i}">${s[0]} (${s[1]}, ${s[2]})</option>`).join('');
let kind = 'daily';
const today = new Date();
let weatherReqSeq = 0;

function wx(si = +$('site').value, mode = kind) {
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
  return { W, lab, n, si, mode };
}

function computeWindowDeficits(si, mode, currentWx) {
  const etRef = WATER_BALANCE_CONFIG.etReferenceMmPerDay;
  const r = rnd(307 + si * 31);
  const windows = [30, 60, 90];
  const result = {};

  // Gunakan baki kumulatif semasa sebagai asas, kemudian ekstrapolasi tetingkap 30/60/90 hari (provisional)
  const currentNet = currentWx.W.rain.reduce((acc, rainVal, idx) => {
    const etVal = mode === 'daily' ? currentWx.W.et[idx] : etRef / 24;
    return acc + (rainVal - etVal);
  }, 0);

  windows.forEach((days) => {
    const sampleDailyNet = (r() - 0.55) * 3.2; // variasi mock deterministik ikut estate
    const projected = currentNet + sampleDailyNet * (days / 14);
    result[days] = +projected.toFixed(1);
  });

  return result;
}

function classifyWaterBalance(days, balanceMm) {
  const cfg = WATER_BALANCE_CONFIG.windows[days];
  if (!cfg) return 'Unknown';
  // Defisit kumulatif: nilai negatif bermaksud hujan kurang daripada rujukan ET
  const deficitMag = balanceMm < 0 ? Math.abs(balanceMm) : 0;
  if (deficitMag < cfg.normalMax) return 'Normal';
  if (deficitMag <= cfg.watchMax) return 'Watch';
  return 'Dry';
}

function renderWaterBalancePanel(si, mode, currentWx) {
  const wrap = document.getElementById('wbCards');
  const badge = document.getElementById('wbProvisionalBadge');
  const meta = document.getElementById('wbMeta');
  if (!wrap) return;

  if (badge) badge.textContent = WATER_BALANCE_CONFIG.label;

  const deficits = computeWindowDeficits(si, mode, currentWx);
  const windows = [30, 60, 90];

  wrap.innerHTML = windows.map((days) => {
    const val = deficits[days];
    const status = classifyWaterBalance(days, val);
    const tone = status === 'Dry' ? 'var(--terra2,#b45309)' : status === 'Watch' ? 'var(--sand2,#a16207)' : 'var(--sage2,#15803d)';
    return `
      <div class="kpi" style="padding:10px;border:1px solid var(--line,#ddd);border-radius:6px">
        <span>${days} days (${WATER_BALANCE_CONFIG.label})</span>
        <b>${val > 0 ? '+' : ''}${val.toFixed(1)} mm</b>
        <small style="color:${tone};font-weight:600">${status}</small>
      </div>
    `;
  }).join('');

  if (meta) {
    const siteName = SITES[si]?.[0] || '-';
    meta.textContent = `Estate: ${siteName} · Mode: ${mode} · ${WATER_BALANCE_CONFIG.label} mock projection (ET ref ~${WATER_BALANCE_CONFIG.etReferenceMmPerDay} mm/day)`;
  }
}

function syncKindButtons() {
  [...$('kind').children].forEach(x => {
    const active = x.dataset.k === kind;
    x.classList.toggle('on', active);
    x.setAttribute('aria-pressed', active ? 'true' : 'false');
    x.style.background = active ? '#14532d' : 'transparent';
    x.style.color = active ? '#fff' : '#0f172a';
    x.style.fontWeight = active ? '600' : '500';
  });
}

const WDEF = [
  ['et', 'ETo', 'mm/day', 'mm/hr', C.sage2, 'line'],
  ['rain', 'Rainfall', 'mm/day', 'mm', C.dark, 'bar'],
  ['rh', 'Relative humidity', '%', '%', C.sage, 'line'],
  ['t', 'Temperature', '°C', '°C', C.terra, 'line'],
  ['wind', 'Wind speed', 'm/s', 'm/s', C.gray, 'line'],
  ['sol', 'Solar radiation', 'MJ/m²/day', 'W/m²', C.sand2, 'line']
];

let WX;

function wRender() {
  const seq = ++weatherReqSeq;
  const si = +$('site').value;
  const mode = kind;
  const nextWx = wx(si, mode);
  if (seq !== weatherReqSeq) return;

  WX = nextWx;
  $('wSlide').max = WX.n - 1;
  if (+$('wSlide').value > WX.n - 1) $('wSlide').value = 0;

  $('wCharts').innerHTML = WDEF.map(d => `<div class="ch"><h4>${d[1]} (${mode === 'daily' ? d[2] : d[3]})</h4><svg id="w_${d[0]}"></svg></div>`).join('');
  wStep();

  const bal = [];
  let c = 0;
  WX.W.rain.forEach((rainVal, i) => {
    const etVal = mode === 'daily' ? WX.W.et[i] : WATER_BALANCE_CONFIG.etReferenceMmPerDay / 24;
    c += rainVal - etVal;
    bal.push(+c.toFixed(1));
  });
  chart($('wDef'), { y: bal, lab: WX.lab, type: 'bar', c: C.sage2, neg: C.terra2 });
  renderWaterBalancePanel(si, mode, WX);
}

function wStep() {
  const i = +$('wSlide').value;
  $('wKpi').innerHTML = WDEF.map(d => `<div class="kpi"><span>${d[1]}</span><b>${fmt(WX.W[d[0]][i], d[0] === 'sol' && kind === 'hourly' ? 0 : 1)}</b><small>${kind === 'daily' ? d[2] : d[3]}</small></div>`).join('');
  $('wDate').textContent = WX.lab[i] + (kind === 'daily' ? ' (daily)' : ' (hourly, MYT)');
  WDEF.forEach(d => chart($('w_' + d[0]), {
    y: WX.W[d[0]],
    lab: WX.lab,
    type: d[5],
    c: d[4],
    zero: d[0] === 'rain' || d[0] === 'et',
    cur: i,
    refs: d[0] === 'et' ? (kind === 'daily' ? [[5.5, C.terra2], [4.8, C.sand2]] : [[0.55, C.terra2], [0.45, C.sand2]]) : []
  }));
}

$('site').onchange = wRender;
$('wSlide').oninput = wStep;
$('kind').onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  kind = b.dataset.k;
  syncKindButtons();
  wRender();
};

const ENSO = [['JJA 2026', -0.1], ['JAS 2026', 0.1], ['ASO 2026', 0.3], ['SON 2026', 0.5]];
$('enso').innerHTML = ENSO.map(([s, v]) => `<div class="obs-row"><span>${s}</span><div class="t"><i style="width:${Math.abs(v) / 2 * 100}%;background:${v >= 0.5 ? C.terra2 : v <= -0.5 ? C.dark : C.sage2}"></i></div><em>${v > 0 ? '+' : ''}${v.toFixed(1)}</em></div>`).join('') + '<p style="font-size:14px;margin:.4em 0 0">At or above +0.5 °C for five overlapping seasons is El Niño. Dry El Niño years cut Malaysian FFB yield with a lag of about a year.</p>';

syncKindButtons();
wRender();