/* Market & trade page.
   Data: /data/cpo_price.json (World Bank Pink Sheet), /data/mpob_monthly.json (MPOB, manual),
         /data/trade_corridors.json (MPOB destinations, manual). Built by etl/build_trade.py. */
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monLab = d => MON[+d.slice(5, 7) - 1] + ' ' + d.slice(2, 4);
const monLong = d => MON[+d.slice(5, 7) - 1] + ' ' + d.slice(0, 4);
const last = (a, n) => a.slice(Math.max(0, a.length - n));
const pct = (a, b) => (a / b - 1) * 100;
const signed = (x, d = 1) => (x > 0 ? '+' : '') + fmt(x, d);

Promise.all([loadJSON('/data/cpo_price.json'), loadJSON('/data/mpob_monthly.json'), loadJSON('/data/trade_corridors.json')])
  .then(([price, mpob, trade]) => {
    drawMarket(price, mpob);
    corridorTable(trade);
  })
  .catch(err => {
    console.error(err);
    $('tradeCharts').innerHTML = '<p>Market data could not load.</p>';
  });

function drawMarket(price, mpob) {
  const P = last(price.series, 24);
  const M = last(mpob.series, 24);
  const pNow = P[P.length - 1], pYr = P[P.length - 13];
  const mNow = M[M.length - 1], mYr = M[M.length - 13];
  const exp12 = d3.sum(last(M, 12), d => d.exports_t);
  const exp12prev = d3.sum(M.slice(0, 12), d => d.exports_t);

  /* headline that states the finding */
  const stockChg = pct(mNow.stock_t, mYr.stock_t);
  $('tradeLead').textContent = `Malaysian palm oil stocks stood at ${fmt(mNow.stock_t / 1e6, 2)} million tonnes at the end of ${monLong(mNow.date)}, ` +
    `${stockChg >= 0 ? 'up' : 'down'} ${fmt(Math.abs(stockChg), 0)}% on a year earlier, while the world palm oil price averaged USD ${fmt(pNow.usd_t, 0)}/t in ${monLong(pNow.date)}.`;

  $('tradeKpi').innerHTML = [
    [`Palm oil price, ${monLong(pNow.date)}`, fmt(pNow.usd_t, 0), 'USD/t', `${pNow.rm_t ? `About RM ${fmt(pNow.rm_t, 0)}/t. ` : ''}${signed(pct(pNow.usd_t, pYr.usd_t))}% on a year earlier`],
    [`Exports, ${monLong(mNow.date)}`, fmt(mNow.exports_t / 1e6, 2), 'Mt', `${signed(pct(mNow.exports_t, mYr.exports_t))}% on a year earlier`],
    [`End-month stocks, ${monLong(mNow.date)}`, fmt(mNow.stock_t / 1e6, 2), 'Mt', `${signed(stockChg)}% on a year earlier`],
    ['Exports, latest 12 months', fmt(exp12 / 1e6, 2), 'Mt', `${signed(pct(exp12, exp12prev))}% on the 12 months before`]
  ].map(k => `<div class="kpi"><span>${k[0]}</span><b>${k[1]}</b><small>${k[2]}</small><span>${k[3]}</span></div>`).join('');

  const prelim = M.filter(d => d.status !== 'final').map(d => `${monLong(d.date)} ${d.status}`).join(', ');
  const PR = P.filter(d => d.rm_t != null);
  const priceCsv = [['month', 'usd_t', 'myr_per_usd', 'rm_t']].concat(P.map(d => [d.date, d.usd_t, d.myr_per_usd ?? '', d.rm_t ?? '']));
  const mpobCsv = [['month', 'palm_oil_exports_t', 'palm_oil_closing_stock_t', 'status']].concat(M.map(d => [d.date, d.exports_t, d.stock_t, d.status]));
  const TC = [
    { t: 'Palm oil price (USD/tonne)', y: P.map(d => d.usd_t), lab: P.map(d => monLab(d.date)), type: 'line', c: C.terra,
      src: sourceBox(price, String(price.source_note).split(' RM/t =')[0]), csv: ['palm_oil_price_monthly.csv', priceCsv] },
    ...(PR.length ? [{ t: 'Palm oil price (RM/tonne)', y: PR.map(d => d.rm_t), lab: PR.map(d => monLab(d.date)), type: 'line', c: C.terra2,
      src: sourceBox(price, 'Converted from USD/t with the BNM monthly average USD/MYR rate (Bank Negara Malaysia via data.gov.my, CC BY 4.0).'), csv: ['palm_oil_price_monthly.csv', priceCsv] }] : []),
    { t: 'Malaysian palm oil exports (million tonnes/month)', y: M.map(d => +(d.exports_t / 1e6).toFixed(3)), lab: M.map(d => monLab(d.date)), type: 'bar', c: C.sage2,
      src: sourceBox(mpob, prelim ? `Entered by hand. ${prelim}.` : 'Entered by hand.'), csv: ['mpob_exports_stocks_monthly.csv', mpobCsv] },
    { t: 'Malaysian end-month palm oil stocks (million tonnes)', y: M.map(d => +(d.stock_t / 1e6).toFixed(3)), lab: M.map(d => monLab(d.date)), type: 'line', c: C.dark,
      src: sourceBox(mpob, 'Crude plus processed palm oil, all premises. Entered by hand.'), csv: ['mpob_exports_stocks_monthly.csv', mpobCsv] }
  ];
  /* stocks vs price: the two series over the months both cover */
  const pm = new Map(P.map(d => [d.date, d.usd_t]));
  const SP = M.filter(d => pm.has(d.date)).map(d => ({ date: d.date, stock: d.stock_t / 1e6, usd: pm.get(d.date) }));
  const r = pearson(SP.map(d => d.stock), SP.map(d => d.usd));
  const spCsv = [['month', 'palm_oil_closing_stock_t', 'palm_oil_price_usd_t']].concat(SP.map(d => [d.date, Math.round(d.stock * 1e6), d.usd]));
  TC.push({ t: 'Stocks vs price', dual: SP, type: 'dual', lab: SP.map(d => monLab(d.date)),
    src: `<p class="demo srcbox"><span style="color:${C.dark};font-weight:600">━ Stocks (Mt, left)</span> · <span style="color:${C.terra};font-weight:600">━ Price (USD/t, right)</span>. ` +
      `Correlation over ${SP.length} months: r = ${fmt(r, 2)}. Sources: MPOB (stocks), World Bank Pink Sheet (price). Correlation is not cause and effect.</p>`,
    csv: ['stocks_vs_price_monthly.csv', spCsv] });

  $('tradeCharts').innerHTML = TC.map((c, i) => `<div class="ch"><h4>${c.t}</h4><svg id="tc${i}" role="img" aria-label="${esc(c.t)}, ${esc(c.lab[0])} to ${esc(c.lab[c.lab.length - 1])}"></svg>${c.src}<p class="demo" style="margin-top:4px">${csvLink(c.csv[0], c.csv[1], '⤓ Download CSV')}</p></div>`).join('');
  TC.forEach((c, i) => c.type === 'dual' ? dualChart($('tc' + i), c.dual, c.lab) : chart($('tc' + i), { y: c.y, lab: c.lab, type: c.type, c: c.c, zero: c.type === 'bar' }));

  /* three interpretation points */
  const pMax = P.reduce((a, b) => b.usd_t > a.usd_t ? b : a);
  const sMin = M.reduce((a, b) => b.stock_t < a.stock_t ? b : a);
  $('tradeNotes').innerHTML = [
    `Stocks have built from a low of ${fmt(sMin.stock_t / 1e6, 2)} Mt in ${monLong(sMin.date)}. ` +
      (r < -0.3 ? `Over these months, price tended to fall when stocks rose (r = ${fmt(r, 2)}).` : r > 0.3 ? `Over these months, price and stocks moved in the same direction (r = ${fmt(r, 2)}), so other factors such as soybean oil and biodiesel demand mattered more.` : `Over these months, stocks and price show only a weak link (r = ${fmt(r, 2)}).`),
    `Exports in the latest 12 months total ${fmt(exp12 / 1e6, 2)} Mt, ${pct(exp12, exp12prev) >= 0 ? 'up' : 'down'} ${fmt(Math.abs(pct(exp12, exp12prev)), 1)}% on the 12 months before.`,
    `The price peaked at USD ${fmt(pMax.usd_t, 0)}/t in ${monLong(pMax.date)} in this window. The World Bank changed the quotation basis of this series in 2025 and 2026, so compare nearby months with care.`
  ].map(t => `<li>${esc(t)}</li>`).join('');
}

/* Pearson correlation */
function pearson(a, b) {
  const ma = d3.mean(a), mb = d3.mean(b);
  const cov = d3.sum(a, (x, i) => (x - ma) * (b[i] - mb));
  return cov / Math.sqrt(d3.sum(a, x => (x - ma) ** 2) * d3.sum(b, x => (x - mb) ** 2));
}

/* Two lines, two y axes: stocks (left) and price (right). Same look as chart() in site.js. */
function dualChart(svg, data, lab) {
  const draw = () => {
    const W = svg.clientWidth || 300, H = svg.clientHeight || 170, m = { l: 30, r: 40, t: 8, b: 20 };
    const x = d3.scaleLinear().domain([0, data.length - 1]).range([m.l, W - m.r]);
    const pad = (lo, hi) => [lo - (hi - lo) * .1, hi + (hi - lo) * .1];
    const yl = d3.scaleLinear().domain(pad(...d3.extent(data, d => d.stock))).nice().range([H - m.b, m.t]);
    const yr2 = d3.scaleLinear().domain(pad(...d3.extent(data, d => d.usd))).nice().range([H - m.b, m.t]);
    const s = d3.select(svg); s.selectAll('*').remove();
    s.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(yl).ticks(4).tickSize(-(W - m.l - m.r)))
      .call(g => { g.select('.domain').remove(); g.selectAll('line').attr('stroke', C.line); g.selectAll('text').style('fill', C.dark); });
    s.append('g').attr('transform', `translate(${W - m.r},0)`).call(d3.axisRight(yr2).ticks(4).tickSize(0))
      .call(g => { g.select('.domain').remove(); g.selectAll('text').style('fill', C.terra); });
    const step = Math.ceil(data.length / 6);
    s.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).tickValues(d3.range(0, data.length, step)).tickFormat(i => lab[i]).tickSize(0))
      .call(g => g.select('.domain').attr('stroke', C.line));
    s.append('path').attr('d', d3.line().x((d, i) => x(i)).y(d => yl(d.stock))(data)).attr('fill', 'none').attr('stroke', C.dark).attr('stroke-width', 2);
    s.append('path').attr('d', d3.line().x((d, i) => x(i)).y(d => yr2(d.usd))(data)).attr('fill', 'none').attr('stroke', C.terra).attr('stroke-width', 2);
  };
  svg._draw = draw; draw();
  if (!svg._ro) { svg._ro = new ResizeObserver(() => svg._draw()); svg._ro.observe(svg); }
}

/* ---------- export corridor table with exporter switch ---------- */
function corridorTable(doc) {
  const sw = $('corrSwitch');
  sw.innerHTML = Object.keys(EXN).map(k => `<button type="button" data-e="${k}" aria-pressed="${k === ex}" class="${k === ex ? 'on' : ''}">${EXN[k]}</button>`).join('');
  function draw() {
    const m = yearMeta(doc, ex);
    const f = corridorsOf(doc, ex);
    const tot = d3.sum(f, d => d.volume_t);
    const eu = d3.sum(f.filter(d => isEU(d.destination)), d => d.volume_t);
    $('corrTable').innerHTML = '<thead><tr><th>Exporter</th><th>Destination</th><th>Volume (tonnes)</th><th>Share of mapped</th><th>EUDR applies</th></tr></thead><tbody>' +
      f.map(d => `<tr><td>${esc(m.name)}</td><td>${esc(d.destination)}</td><td>${fmt(d.volume_t, 0)}</td><td>${fmt(d.volume_t / tot * 100, 1)}%</td><td>${isEU(d.destination) ? '<span class="pill p-in">Yes</span>' : 'No'}</td></tr>`).join('') +
      `</tbody><tfoot><tr><td>${esc(m.name)}</td><td>Total mapped</td><td>${fmt(tot, 0)}</td><td>100%</td><td>${euShare(m) == null ? fmt(eu / tot * 100, 1) + '% of mapped to the EU' : fmt(euShare(m), 1) + '% of all exports to the EU'}</td></tr></tfoot>`;
    const url = safeUrl(m.source_url);
    $('corrTableSrc').innerHTML = (m.is_sample ? '<span class="pill p-sample">Sample data</span> ' : '') +
      `Source: ${url ? `<a href="${esc(url)}" target="_blank" rel="noopener" style="display:inline">${esc(m.source)}</a>` : esc(m.source)} · ${esc(String(m.period).includes(String(m.year)) ? m.period : 'Year ' + m.year)}<br>` +
      (euShare(m) == null ? '' : `All ${esc(m.name)} palm oil exports in ${m.year}: ${fmt(m.total_exports_t, 0)} t; the rest went to destinations not listed. `) +
      'EUDR (Regulation (EU) 2023/1115) applies to palm oil sold in the EU.<br><span style="display:inline-block;margin-top:6px">' +
      csvLink(`export_corridors_${m.name.toLowerCase()}_${m.year}.csv`, [['exporter', 'destination', 'volume_t', 'share_of_mapped_pct', 'eudr_applies', 'year', 'source', 'source_url']]
        .concat(f.map(d => [m.name, d.destination, d.volume_t, (d.volume_t / tot * 100).toFixed(1), isEU(d.destination) ? 'Yes' : 'No', d.year, d.source, m.source_url])), '⤓ Download CSV') + '</span>';
  }
  sw.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    ex = b.dataset.e;
    [...sw.children].forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
    draw();
  });
  draw();
}
