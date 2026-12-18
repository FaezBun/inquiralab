/* Net zero page — starts from the GHG calculator baseline (localStorage handoff). */
let BASE = null;
try { BASE = JSON.parse(localStorage.getItem('inq.ghg.baseline')) } catch (e) {}
if (!BASE || typeof BASE._tot !== 'number') BASE = computeBASE(defaultG());

const LEV = [['cap', 'Methane capture with flaring or biogas engine', 'Cuts POME methane by 85%.', 'POME methane', .85, 2030], ['nue', 'Precision fertiliser and legume cover', 'Cuts field N₂O and fertiliser manufacture by 20%.', 'N', .2, 2028], ['peat', 'Rewet peat (water table 40 cm or higher)', 'Cuts drained-peat emissions by 40%.', 'Drained peat', .4, 2035], ['solar', 'Solar PV and biogas power for the mill', 'Cuts mill electricity by 80%.', 'Mill electricity', .8, 2032], ['b20', 'Biodiesel blend and efficient haulage', 'Cuts diesel emissions by 25%.', 'Diesel', .25, 2030], ['rem', 'Conservation set-aside and riparian restoration (5% of area)', 'Removes about 5 t CO₂ per hectare restored per year.', 'rem', 0, 2035]];
$('levers').innerHTML = '<h3>Reduction levers</h3>' + LEV.map(l => `<label><input type="checkbox" id="lv_${l[0]}" checked><span><b>${l[1]}</b><small>${l[2]} Full effect by ${l[5]}.</small></span></label>`).join('');

function nz() {
  if (!BASE._tot && BASE._tot !== 0) return;
  const on = k => $('lv_' + k).checked; const cut = {};
  LEV.forEach(l => { if (l[3] === 'rem' || !on(l[0])) return; if (l[3] === 'N') { cut[l[1]] = (BASE['Field N₂O'] + BASE['Fertiliser manufacture']) * l[4] } else cut[l[1]] = BASE[l[3]] * l[4] });
  const rem = on('rem') ? BASE._A * .05 * 5 : 0; const red = d3.sum(Object.values(cut)); const net = BASE._tot - red - rem;
  $('nzNet').textContent = fmt(net, 0) + ' t CO₂e/yr';
  const items = [['Baseline', BASE._tot, C.gray], ...Object.entries(cut).map(([k, v]) => [k.split(' ').slice(0, 3).join(' '), -v, C.sage2]), ['Removals', -rem, C.dark], ['Net', net, C.terra]]; const mx = BASE._tot || 1;
  $('nzWater').innerHTML = items.map(([k, v, c]) => `<div class="obs-row"><span>${k}</span><div class="t"><i style="width:${Math.abs(v) / mx * 100}%;background:${c}"></i></div><em>${v < 0 ? '−' : ''}${fmt(Math.abs(v), 0)}</em></div>`).join('');
  const yrs = d3.range(2026, 2051); const ser = yrs.map(y => { let e = BASE._tot; LEV.forEach(l => { if (!on(l[0])) return; const f = Math.min(1, Math.max(0, (y - 2026) / (l[5] - 2026))); if (l[3] === 'rem') e -= rem * f; else if (l[3] === 'N') e -= (BASE['Field N₂O'] + BASE['Fertiliser manufacture']) * l[4] * f; else e -= BASE[l[3]] * l[4] * f }); return Math.round(e) });
  chart($('nzPath'), { y: ser, lab: yrs, type: 'line', c: C.terra, zero: true, min: Math.min(0, d3.min(ser)) });
}
$('levers').onchange = nz;
nz();
