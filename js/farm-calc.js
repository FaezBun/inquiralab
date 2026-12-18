/* Shared farm calculator core — used by the GHG calculator and the net zero planner. */
const GIN = [['area', 'Planted area (ha)', 2000], ['peat', 'of which on drained peat (ha)', 0], ['yield', 'FFB yield (t/ha/yr)', 22], ['oer', 'Oil extraction rate (%)', 20.5], ['n', 'Nitrogen applied (kg N/ha/yr)', 120], ['diesel', 'Estate diesel (L/ha/yr)', 45], ['kwh', 'Mill grid electricity (kWh/t FFB)', 2], ['cap', 'POME methane captured (%)', 0]];
const GEF = [['efN2O', 'Direct N₂O-N per kg N', 0.01], ['fracGas', 'Volatilised fraction', 0.11], ['fracLeach', 'Leached fraction', 0.24], ['efMan', 'Fertiliser manufacture (kg CO₂e/kg N)', 4.0], ['efDsl', 'Diesel (kg CO₂/L)', 2.68], ['efGrid', 'Grid (kg CO₂e/kWh)', 0.758], ['efPeat', 'Drained peat (t CO₂/ha/yr)', 40.3], ['pome', 'POME (m³/t FFB)', 0.65], ['cod', 'POME COD (kg/m³)', 50], ['bo', 'Bo (kg CH₄/kg COD)', 0.25], ['mcf', 'Open pond MCF', 0.8], ['gwpM', 'GWP CH₄', 27], ['gwpN', 'GWP N₂O', 273]];

function defaultG() {
  const G = {};
  GIN.concat(GEF).forEach(([k, , v]) => G[k] = v);
  return G;
}

function computeBASE(G) {
  const A = G.area, ffb = A * G.yield, cpo = ffb * G.oer / 100, Ntot = A * G.n;
  const n2o = Ntot * (G.efN2O + G.fracGas * 0.01 + G.fracLeach * 0.011) * 44 / 28 * G.gwpN / 1000;
  const man = Ntot * G.efMan / 1000, dsl = A * G.diesel * G.efDsl / 1000, el = ffb * G.kwh * G.efGrid / 1000, peat = G.peat * G.efPeat;
  const ch4 = ffb * G.pome * G.cod * G.bo * G.mcf * (1 - G.cap / 100) * G.gwpM / 1000;
  const BASE = { 'POME methane': ch4, 'Drained peat': peat, 'Field N₂O': n2o, 'Fertiliser manufacture': man, 'Diesel': dsl, 'Mill electricity': el };
  BASE._tot = Object.values(BASE).reduce((a, b) => a + b, 0);
  BASE._cpo = cpo; BASE._ffb = ffb; BASE._A = A;
  return BASE;
}
