/* GHG calculator page — inputs, results, and baseline handoff to the net zero planner. */
const G = defaultG();
const inp = (arr, host) => $(host).innerHTML = arr.map(([k, l]) => `<label>${l}<input type="number" step="any" id="g_${k}" value="${G[k]}" inputmode="decimal"></label>`).join('');
inp(GIN, 'ghgIn'); inp(GEF, 'ghgEf');

function ghg() {
  GIN.concat(GEF).forEach(([k]) => { const v = parseFloat($('g_' + k).value); G[k] = isFinite(v) ? v : 0 });
  const BASE = computeBASE(G);
  try { localStorage.setItem('inq.ghg.baseline', JSON.stringify(BASE)) } catch (e) {}
  const A = BASE._A, ffb = BASE._ffb, cpo = BASE._cpo, tot = BASE._tot, ch4 = BASE['POME methane'];
  $('gTot').textContent = fmt(tot, 0) + ' t CO₂e/yr';
  $('gInt').innerHTML = [['Per hectare', tot / A, 't CO₂e'], ['Per tonne FFB', tot / ffb * 1000, 'kg CO₂e'], ['Per tonne CPO', tot / cpo, 't CO₂e']].map(k => `<div class="kpi"><span>${k[0]}</span><b>${isFinite(k[1]) ? fmt(k[1], k[0] === 'Per tonne FFB' ? 0 : 2) : '–'}</b><small>${k[2]}</small></div>`).join('');
  const e = Object.entries(BASE).filter(([k]) => k[0] !== '_').sort((a, b) => b[1] - a[1]); const mx = e[0][1] || 1;
  $('gBreak').innerHTML = e.map(([k, v]) => `<div class="obs-row"><span>${k}</span><div class="t"><i style="width:${v / mx * 100}%"></i></div><em>${fmt(tot ? v / tot * 100 : 0, 0)}%</em></div>`).join('');
  $('gMsg').textContent = e[0][0] === 'POME methane' ? `POME methane is the largest source. Capturing 80% of it would cut the total by about ${fmt(ch4 * .8 / (tot || 1) * 100, 0)}%.` : `${e[0][0]} is the largest source; start reduction planning there.`;
}

$('ghgIn').oninput = ghg;
$('ghgEf').oninput = ghg;
$('ghgReset').onclick = () => {
  const d = defaultG();
  GIN.concat(GEF).forEach(([k]) => { G[k] = d[k]; $('g_' + k).value = d[k] });
  ghg();
};
ghg();
