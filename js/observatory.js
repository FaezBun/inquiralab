/* Observatory page: exporter switch, KPIs, top corridors, trade-flow globe, tiles.
   Data: /data/trade_corridors.json (see etl/build_trade.py). */
let TRADE = null;
let drawGlobe = null;
let yr = null; /* selected year of the active exporter */
let metric = 'volume'; /* 'volume' (tonnes) or 'value' (USD, FOB; Indonesia only) */
const hasValue = e => TRADE.series.some(d => d.exporter === e && d.value_usd != null);
const val = d => metric === 'value' ? d.value_usd : d.volume_t;
/* ?src=comtrade previews the automatic UN Comtrade file (etl/comtrade.py); MPOB/BPS stays the default */
const SRC = new URLSearchParams(location.search).get('src') === 'comtrade' ? 'comtrade' : 'default';
const DATA_URL = SRC === 'comtrade' ? '/data/trade_corridors_comtrade.json' : '/data/trade_corridors.json';
const GLOBE_MAX = 30; /* lines drawn on the globe; the list, KPIs and CSV keep every destination */
const fmtVal = v => metric === 'value' ? `USD ${fmt(v / 1e9, 2)} bn` : `${fmt(v / 1e6, 2)} Mt`;

function corridorSource(m) {
  const url = safeUrl(m.source_url);
  const src = url ? `<a href="${esc(url)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:underline;display:inline">${esc(m.source)}</a>` : esc(m.source);
  const period = String(m.period).includes(String(m.year)) ? m.period : `Year ${m.year}`;
  return (m.is_sample ? '<span class="pill p-sample">Sample data</span> ' : '') +
    `Source: ${src} · ${esc(period)}`;
}

function corrRows() {
  hideTip();
  const m = yearMeta(TRADE, ex, yr);
  const f = corridorsOf(TRADE, ex, yr).sort((a, b) => val(b) - val(a));
  const mx = val(f[0]);
  const tot = d3.sum(f, val);
  const top3 = d3.sum(f.slice(0, 3), val);
  const usd = metric === 'value';
  const eu = usd ? (m.total_exports_usd ? m.eu_usd / m.total_exports_usd * 100 : null) : euShare(m);
  $('homeKpi').innerHTML = [
    [usd ? 'Export value mapped' : 'Exports mapped', usd ? fmt(tot / 1e9, 2) : fmt(tot / 1e6, 2), usd ? 'USD bn' : 'Mt'],
    ['Corridors', f.length, ''],
    ['Top-3 share', fmt(top3 / tot * 100, 0), '%'],
    ['EUDR exposure', eu == null ? 'n/a' : fmt(eu, 1), eu == null ? '' : '% to EU']
  ].map(k => `<div class="kpi"><span>${k[0]}${k[0] === 'EUDR exposure' && eu != null ? ' <button type="button" class="kinfo" aria-label="How EUDR exposure is worked out" style="background:none;border:0;padding:0 2px;color:inherit;cursor:pointer;font:inherit;opacity:.8">ⓘ</button>' : ''}</span><b>${k[1]}</b><small>${k[2]}</small></div>`).join('');
  $('corr').innerHTML = f.slice(0, 8).map(d =>
    `<div class="obs-row" role="button" tabindex="0" data-d="${esc(d.destination)}" aria-label="${esc(d.destination)}: details" style="cursor:pointer"><span>${esc(d.destination)}</span><div class="t"><i style="width:${val(d) / mx * 100}%"></i></div><em>${fmtVal(val(d))}</em></div>`).join('');
  /* the EUDR explanation lives behind the ⓘ on the KPI card, not in the footnote */
  infoHtml = eu == null ? '' : '<b>EUDR exposure</b><br>' + (usd
    ? `FOB value to EU-27 countries (USD ${fmt(m.eu_usd / 1e9, 2)} bn) as a share of all ${esc(m.name)} palm oil export value (USD ${fmt(m.total_exports_usd / 1e9, 2)} bn).`
    : `Exports to EU-27 countries (${fmt(m.eu_t / 1e6, 2)} Mt) as a share of all ${esc(m.name)} palm oil exports (${fmt(m.total_exports_t / 1e6, 2)} Mt).`) +
    '<br>The EU Deforestation Regulation applies to palm oil sold in the EU.';
  const kb = $('homeKpi').querySelector('.kinfo');
  if (kb) kb.title = infoHtml.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');
  const head = ['exporter', 'destination', 'volume_t'].concat(hasValue(ex) ? ['value_usd_fob'] : [], ['year', 'period', 'source', 'source_url']);
  const vurl = safeUrl(m.value_source_url);
  const lnk = 'style="color:inherit;text-decoration:underline"';
  const valNote = usd && m.value_source && SRC === 'default' && ex === 'MY'
    ? ` · Values: ${vurl ? `<a href="${esc(vurl)}" target="_blank" rel="noopener" ${lnk} title="Volumes come from MPOB and values from UN Comtrade (HS 1511), so the two can differ slightly">UN Comtrade</a>` : 'UN Comtrade'}` : '';
  const beta = SRC === 'comtrade' ? `<br><span class="pill p-sample">Beta</span> All ${f.length} destinations; the globe draws the top ${Math.min(GLOBE_MAX, f.length)}.` : '';
  const srcSwitch = SRC === 'comtrade'
    ? `<a href="${location.pathname}" ${lnk}>Back to MPOB/BPS data</a>`
    : `<a href="${location.pathname}?src=comtrade" style="color:inherit;text-decoration:underline;opacity:.75">Try UN Comtrade data (beta)</a>`;
  $('corrSrc').innerHTML = corridorSource(m) + valNote + beta +
    '<span style="display:flex;flex-wrap:wrap;gap:6px 18px;margin-top:8px">' +
    csvLink(`trade_corridors_${SRC === 'comtrade' ? 'comtrade_' : ''}${m.name.toLowerCase()}_${m.year}.csv`,
      [head].concat(f.map(d => [m.name, d.destination, d.volume_t].concat(hasValue(ex) ? [d.value_usd] : [], [d.year, m.period, d.source, m.source_url]))), '⤓ Download CSV') +
    srcSwitch + '</span>';
  $('globeTitle').textContent = `${m.name}: palm oil exports by destination, ${SRC === 'comtrade' ? m.period : m.year}, ${usd ? 'FOB value in USD' : 'tonnes'}`;
  $('yearVal').textContent = m.year;
}

/* Tonnes / USD switch. USD needs FOB values, which only the BPS data (Indonesia) has. */
function setupMetric() {
  const ok = hasValue(ex);
  if (!ok) metric = 'volume';
  [...$('mctl').children].forEach(b => {
    const on = b.dataset.m === metric;
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    if (b.dataset.m === 'value') {
      b.disabled = !ok;
      b.title = ok ? (SRC === 'comtrade' ? 'FOB export value (UN Comtrade)' : ex === 'MY' ? 'FOB export value (UN Comtrade)' : 'FOB export value (BPS)') : `No export value by destination is published for ${EXN[ex]}`;
      b.style.opacity = ok ? '' : '.45';
    }
  });
}

/* ---------- corridor tooltip (hover, tap or keyboard) ---------- */
let tipFor = null, infoOpen = false, infoHtml = '';
function hideTip() { const t = $('gtip'); if (t) t.hidden = true; tipFor = null; infoOpen = false; drawGlobe && drawGlobe(false); }
/* show html in the shared tooltip box, kept on screen; the visual viewport is what a phone actually shows */
function placeTip(html, x, y) {
  const t = $('gtip');
  t.innerHTML = html;
  t.hidden = false;
  const r = t.getBoundingClientRect();
  const vw = window.visualViewport ? visualViewport.width : innerWidth, vh = window.visualViewport ? visualViewport.height : innerHeight;
  const left = x + 12 + r.width > vw - 8 ? x - r.width - 12 : x + 12;
  t.style.left = Math.max(8, Math.min(vw - r.width - 8, left)) + 'px';
  t.style.top = Math.max(8, Math.min(vh - r.height - 8, y + 12)) + 'px';
}
function showTip(dest, x, y) {
  const cur = TRADE.series.find(d => d.exporter === ex && d.year === yr && d.destination === dest);
  if (!cur) return;
  const prev = TRADE.series.find(d => d.exporter === ex && d.year === yr - 1 && d.destination === dest);
  const ch = (a, b) => b ? `${a >= b ? '+' : ''}${fmt((a / b - 1) * 100, 1)}%` : null;
  const lines = [`<b>${esc(dest)}</b> · ${SRC === 'comtrade' ? esc(yearMeta(TRADE, ex, yr).period) : yr}`, `Volume: ${fmt(cur.volume_t, 0)} t`];
  if (cur.value_usd != null) lines.push(`Value (FOB): USD ${fmt(cur.value_usd / 1e6, 1)} million` + (ex === 'MY' && SRC === 'default' ? ' (UN Comtrade)' : ''));
  if (cur.note && SRC === 'comtrade') lines.push(esc(cur.note));
  if (prev) {
    lines.push(`Change from ${yr - 1}: ${ch(cur.volume_t, prev.volume_t)} by volume` + (cur.value_usd != null && prev.value_usd ? `, ${ch(cur.value_usd, prev.value_usd)} by value` : ''));
  } else if (SRC === 'default') {
    lines.push(`Change from ${yr - 1}: no data for that year`);
  }
  lines.push(`EUDR applies: <b>${isEU(dest) ? 'Yes' : 'No'}</b>`);
  placeTip(lines.join('<br>'), x, y);
  infoOpen = false;
  tipFor = dest;
  drawGlobe && drawGlobe(false);
}

/* Year slider: the years the active exporter has data for */
function setupYears() {
  /* the Comtrade preview is one rolling 12-month window, so no year slider */
  const panel = $('yearRange').closest('.gyear');
  if (panel) panel.style.display = SRC === 'comtrade' ? 'none' : 'flex';
  const ys = Object.keys(TRADE.exporters[ex].years).map(Number).sort((a, b) => a - b);
  const r = $('yearRange');
  r.min = 0; r.max = ys.length - 1; r.step = 1; r.value = ys.indexOf(yr);
  r.disabled = ys.length < 2;
  r.dataset.years = ys.join(',');
  r.setAttribute('aria-valuetext', String(yr));
  $('yearSpan').textContent = ys.length > 1 ? `${ys[0]}–${ys[ys.length - 1]}` : String(ys[0]);
}

function setExporter(e) {
  ex = e;
  yr = +TRADE.exporters[ex].latest;
  [...$('gctl').children].forEach(x => {
    const on = x.dataset.e === e;
    x.classList.toggle('on', on);
    x.setAttribute('aria-pressed', on);
  });
  setupYears();
  setupMetric();
  corrRows();
  drawGlobe && drawGlobe(true);
}

$('gctl').innerHTML = Object.keys(EXN).map(k => `<button type="button" data-e="${k}" aria-pressed="${k === ex}" class="${k === ex ? 'on' : ''}">${EXN[k]}</button>`).join('');
$('gctl').addEventListener('click', e => { const b = e.target.closest('button'); if (b && TRADE) setExporter(b.dataset.e); });
$('mctl').innerHTML = [['volume', 'Tonnes'], ['value', 'USD']].map(([k, n]) => `<button type="button" data-m="${k}" aria-pressed="${k === metric}" class="${k === metric ? 'on' : ''}">${n}</button>`).join('');
$('mctl').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b || b.disabled || !TRADE) return;
  metric = b.dataset.m; setupMetric(); corrRows(); drawGlobe && drawGlobe(true);
});
/* list rows: tap or Enter opens the tooltip beside the row */
const rowTip = row => { const r = row.getBoundingClientRect(); showTip(row.dataset.d, r.left + 40, r.top + r.height / 2); };
$('corr').addEventListener('click', e => { const row = e.target.closest('.obs-row'); if (row) { e.stopPropagation(); tipFor === row.dataset.d ? hideTip() : rowTip(row); } });
$('corr').addEventListener('keydown', e => { const row = e.target.closest('.obs-row'); if (row && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); rowTip(row); } });
/* ⓘ on the EUDR KPI: tap or click toggles the explanation */
$('homeKpi').addEventListener('click', e => {
  const b = e.target.closest('.kinfo'); if (!b || !infoHtml) return;
  e.stopPropagation();
  if (infoOpen) return hideTip();
  hideTip();
  const r = b.getBoundingClientRect();
  placeTip(infoHtml, r.left, r.bottom);
  infoOpen = true;
});
document.addEventListener('click', e => { if ((tipFor || infoOpen) && !e.target.closest('#gtip, .obs-row, .hit, circle.d, .kinfo')) hideTip(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && (tipFor || infoOpen)) hideTip(); });
addEventListener('scroll', () => (tipFor || infoOpen) && hideTip(), { passive: true });
$('yearRange').addEventListener('input', e => {
  yr = +e.target.dataset.years.split(',')[+e.target.value];
  e.target.setAttribute('aria-valuetext', String(yr));
  corrRows();
  drawGlobe && drawGlobe(true);
});

loadJSON(DATA_URL).then(doc => {
  TRADE = doc;
  yr = +doc.exporters[ex].latest;
  setupYears();
  setupMetric();
  corrRows();
  initGlobe();
}).catch(err => {
  console.error(err);
  $('corr').innerHTML = '<p>Corridor data could not load.</p>';
});

/* ---------- globe ---------- */
function initGlobe() {
  fetch('/land.json').then(r => r.json()).then(topo => {
    const land = topojson.feature(topo, topo.objects.land);
    const svg = d3.select('#globe');
    const proj = d3.geoOrthographic().rotate([-85, -12]).clipAngle(90);
    const path = d3.geoPath(proj);
    const sphere = svg.append('path').datum({ type: 'Sphere' }).attr('fill', C.dark).attr('stroke', '#ffffff30');
    const grat = svg.append('path').datum(d3.geoGraticule10()).attr('fill', 'none').attr('stroke', '#ffffff14');
    const landP = svg.append('path').datum(land).attr('fill', C.sage).attr('stroke', '#B9D6C6').attr('stroke-width', .4);
    const gFlow = svg.append('g');
    const gHit = svg.append('g');
    const gDot = svg.append('g');
    let flows, hits, dots, labels, origin;

    /* (re)bind data when the exporter changes */
    function bind() {
      const o = TRADE.exporters[ex].origin;
      const f = corridorsOf(TRADE, ex, yr).sort((a, b) => val(b) - val(a)).slice(0, GLOBE_MAX).map(d => ({ ...d, line: { type: 'LineString', coordinates: [o, [d.lon, d.lat]] } }));
      /* same scale for every year of this exporter, so the slider shows growth and decline */
      const mx = d3.max(TRADE.series.filter(d => d.exporter === ex), val);
      flows = gFlow.selectAll('path').data(f, d => d.destination).join('path')
        .attr('fill', 'none').attr('stroke', C.terra).attr('stroke-linecap', 'round')
        .attr('stroke-width', d => 1 + val(d) / mx * 7);
      /* wide invisible lines so a thin corridor is easy to hover or tap */
      hits = gHit.selectAll('path').data(f, d => d.destination).join('path').attr('class', 'hit')
        .attr('fill', 'none').attr('stroke', 'transparent').attr('stroke-width', 16).style('pointer-events', 'stroke').style('cursor', 'pointer');
      gDot.selectAll('*').remove();
      dots = gDot.selectAll('circle.d').data(f).join('circle').attr('class', 'd').attr('r', d => 2 + val(d) / mx * 5).attr('fill', C.sand).style('cursor', 'pointer');
      const tip = (e, d) => { e.stopPropagation(); showTip(d.destination, e.clientX, e.clientY); };
      hits.on('pointerenter', (e, d) => { if (e.pointerType === 'mouse') tip(e, d); })
        .on('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); })
        .on('click', tip);
      dots.on('pointerenter', (e, d) => { if (e.pointerType === 'mouse') tip(e, d); })
        .on('pointerleave', e => { if (e.pointerType === 'mouse') hideTip(); })
        .on('click', tip);
      labels = gDot.selectAll('text').data(f.slice(0, 10)).join('text').style('fill', '#fff').style('font-size', '12px').text(d => d.destination);
      origin = gDot.append('circle').datum(o).attr('r', 6).attr('fill', '#fff').attr('stroke', C.terra).attr('stroke-width', 3);
    }

    function render() {
      const r = proj.rotate();
      const c = [-r[0], -r[1]];
      const vis = p => d3.geoDistance(p, c) < Math.PI / 2;
      sphere.attr('d', path); grat.attr('d', path); landP.attr('d', path);
      flows.attr('d', d => path(d.line)).attr('opacity', d => !tipFor || d.destination === tipFor ? .85 : .25);
      hits.attr('d', d => path(d.line));
      dots.attr('display', d => vis([d.lon, d.lat]) ? null : 'none')
        .attr('transform', d => vis([d.lon, d.lat]) ? `translate(${proj([d.lon, d.lat])})` : null);
      labels.attr('display', d => vis([d.lon, d.lat]) ? null : 'none')
        .attr('transform', d => vis([d.lon, d.lat]) ? `translate(${proj([d.lon, d.lat]).map((v, i) => v + (i ? 4 : 7))})` : null);
      origin.attr('display', vis(origin.datum()) ? null : 'none')
        .attr('transform', vis(origin.datum()) ? `translate(${proj(origin.datum())})` : null);
    }

    function resize() {
      const el = $('globe');
      const W = el.clientWidth, H = el.clientHeight;
      proj.translate([W / 2, H / 2]).scale(Math.min(W, H) / 2.2);
      render();
    }

    drawGlobe = rebind => { if (rebind) bind(); render(); };
    bind();
    resize();
    new ResizeObserver(resize).observe($('globe'));

    /* Auto-rotate unless the visitor prefers reduced motion; stop for good once they drag. */
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    let spin = !reduce.matches;
    reduce.addEventListener?.('change', e => { if (e.matches) spin = false; });
    let onScreen = true;
    new IntersectionObserver(es => { onScreen = es[0].isIntersecting; }).observe($('globe'));

    /* d3.drag handles mouse and touch; #globe has touch-action:none so a phone drags the globe, not the page. */
    svg.call(d3.drag()
      .on('start', () => { spin = false; svg.style('cursor', 'grabbing'); })
      .on('drag', e => {
        const r = proj.rotate();
        const k = 75 / proj.scale();
        proj.rotate([r[0] + e.dx * k, Math.max(-60, Math.min(60, r[1] - e.dy * k))]);
        render();
      })
      .on('end', () => svg.style('cursor', null)));

    d3.timer(() => {
      if (spin && onScreen && !document.hidden) {
        const r = proj.rotate();
        proj.rotate([r[0] + .12, r[1]]);
        render();
      }
    });
  }).catch(err => {
    console.error(err);
    $('globe').outerHTML = '<p style="padding:20px">Globe could not load.</p>';
  });
}

/* ---------- home tiles ---------- */
const TILES=[['/sustainability/weather','Weather & water balance','Estate forecasts, evapotranspiration and the water deficit that drives yield two years later.'],['/farm/ghg','GHG calculator','Screen an estate and mill footprint by source, with every IPCC factor visible.'],['/sustainability/eudr','EUDR readiness','Key dates, Malaysia\'s standard-risk status and a supplier self-check.'],['/sustainability/metrics','Metric framework','Landscape, regenerative, circular and custodian indicators traced to their data.']];
        $('tiles').innerHTML=TILES.map(t=>`<a class="custom-block custom-block-bg" href="${t[0]}"><h3>${t[1]}</h3><p style="margin:0">${t[2]}</p></a>`).join('');
