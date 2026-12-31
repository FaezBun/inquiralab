/* Inquira estate metrics: pure scoring functions, no DOM. */
const pct = (a, b) => a == null || !(b > 0) ? null : a > b ? { err: 'over' } : a / b * 100;

const GF = { efN: 0.01, gas: 0.11, leach: 0.24, man: 4.0, dsl: 2.68, peat: 40.3, pome: 0.65, cod: 50, bo: 0.25, mcf: 0.8, gwpM: 27, gwpN: 273, grid: { pen: 0.740, sab: 0.539, sar: 0.199 } };
function ghg(v, ef) {
  const g = ef ?? GF.grid[v.region], cap = v.mill === 'n' ? v.cap : v.pot > 0 && v.poc <= v.pot ? v.poc / v.pot * 100 : null;
  if ([v.ffb, v.oer, v.n, v.dsl, v.grid, v.peat, cap, g].some(x => x == null) || !(v.ffb > 0 && v.oer > 0) || cap > 100) return null;
  const s = { pome: v.ffb * GF.pome * GF.cod * GF.bo * GF.mcf * (1 - cap / 100) * GF.gwpM / 1000,
    peat: v.peat * GF.peat,
    n2o: v.n * (GF.efN + GF.gas * 0.01 + GF.leach * 0.011) * 44 / 28 * GF.gwpN / 1000,
    fert: v.n * GF.man / 1000, diesel: v.dsl * GF.dsl / 1000, grid: v.grid * g / 1000 };
  const tot = Object.values(s).reduce((a, b) => a + b, 0);
  return { s, tot, int: tot / (v.ffb * v.oer / 100) };
}

/* "1,250.5" -> 1250.5; blank -> null; anything else invalid -> NaN */
function num(s) {
  s = String(s ?? '').trim(); if (!s) return null;
  if (!/^\d{1,3}(,\d{3})+(\.\d+)?$|^\d*\.?\d+$|^\d+\.$/.test(s)) return NaN;
  return parseFloat(s.replace(/,/g, ''));
}
const TEXT = new Set(['name', 'by', 'region', 'mill']);
const clean = raw => { const v = {}; for (const k in raw) { const x = TEXT.has(k) ? raw[k] : num(raw[k]); v[k] = Number.isNaN(x) ? null : x; } return v; };
const val = (x, v) => typeof x === 'function' ? x(v) : x;
const clamp = x => Math.max(0, Math.min(100, x));

/* shift > 0 moves the target further away (stricter), < 0 brings it closer */
function scale(d, x, v, shift = 0) {
  if (d.band) { const [a, b, c, e] = d.band; return x <= a || x >= e ? 0 : x < b ? (x - a) / (b - a) * 100 : x > c ? (e - x) / (e - c) * 100 : 100; }
  const lo = val(d.lo, v), hi = val(d.hi, v); return clamp((x - lo) / ((hi - lo) * (1 + shift)) * 100);
}
const NEED = { hab: ['total'], conn: ['hab'], nue: ['ffb'], gap: ['ffb', 'area'], pest: ['area'], fire: ['total'], wild: ['total'], out: ['total'], biog: ['milled'], water: ['milled'], ghg: ['ffb', 'oer', 'peat', 'n'] };
/* status: ok | blank | na | err */
function assess(d, raw, ev = {}, shift = 0) {
  const v = clean(raw), auto = d.na && d.na(v);
  if (auto) return { st: 'na', why: auto };
  if (ev.na) return ev.why && ev.why.trim() ? { st: 'na', why: [ev.why, ev.why] } : { st: 'err', err: 'reason' };
  const need = d.in.filter(i => !i[3] || i[3](v)).map(i => i[0]);
  if (need.some(k => Number.isNaN(num(raw[k])))) return { st: 'err', err: 'num' };
  if (need.some(k => v[k] == null)) return { st: 'blank' };
  if ((NEED[d.id] || []).some(k => v[k] == null)) return { st: 'blank', profile: 1 };
  const x = d.f(v);
  if (x && x.err) return { st: 'err', err: x.err };
  if (x == null || !isFinite(x)) return { st: 'blank', profile: 1 };
  return { st: 'ok', x, s: scale(d, x, v, shift) };
}
const MINCOV = 0.5;
function evaluate(state, W, shift = 0) {
  const r = {}, T = {}; IND.forEach(d => r[d.id] = assess(d, state.v, state.e[d.id], shift));
  TIERS.forEach(t => { const ds = IND.filter(d => d.tier === t.id), app = ds.filter(d => r[d.id].st !== 'na'), ok = app.filter(d => r[d.id].st === 'ok');
    T[t.id] = { app: app.length, ok: ok.length, na: ds.length - app.length, cov: app.length ? ok.length / app.length : null, s: ok.length ? ok.reduce((a, d) => a + r[d.id].s, 0) / ok.length : null, floor: app.length ? ok.reduce((a, d) => a + r[d.id].s, 0) / app.length : null }; });
  const use = TIERS.filter(t => T[t.id].app > 0), sw = use.reduce((a, t) => a + W[t.id], 0);
  const ready = use.length > 0 && sw > 0 && use.every(t => T[t.id].cov >= MINCOV);
  const w = {}; use.forEach(t => w[t.id] = sw > 0 ? W[t.id] / sw : 0);
  const sum = k => use.reduce((a, t) => a + w[t.id] * (T[t.id][k] ?? 0), 0);
  const okAll = IND.filter(d => r[d.id].st === 'ok'), app = IND.filter(d => r[d.id].st !== 'na').length;
  const conf = okAll.length ? okAll.reduce((a, d) => a + (EVID.find(x => x[0] === ((state.e[d.id] || {}).t || ''))?.[1] ?? 0), 0) / okAll.length * 100 : null;
  return { r, T, w, ready, idx: ready ? sum('s') : null, floor: ready ? sum('floor') : null,
    geo: ready ? Math.exp(use.reduce((a, t) => a + w[t.id] * Math.log(Math.max(1, T[t.id].s)), 0)) : null, n: okAll.length, app, conf, flags: flags(state) };
}
function flags(state) {
  const v = clean(state.v), f = [];
  if (v.fin > 0) f.push('forest'); if (v.burn > 0) f.push('fire'); if (v.p1 > 0) f.push('pest'); if (v.low != null && v.minw != null && v.low < v.minw) f.push('wage');
  if (v.wqu >= 60 && v.wqd != null && v.wqd < 60) f.push('river'); if (v.mill !== 'n' && v.eft > 0 && v.efp != null && v.efp < v.eft) f.push('eff');
  return f;
}
const bandOf = R => R.idx == null ? null : R.idx >= 75 && !R.flags.length ? 2 : R.idx >= 50 ? 1 : 0;
/* tier +/-10 points, others shrink or grow in proportion; stricter/looser targets; geometric mean */
function tilt(W, id, d) { const o = { ...W }, rest = 1 - W[id], n = Math.max(0, Math.min(1, W[id] + d)); for (const k in o) o[k] = k === id ? n : rest > 0 ? W[k] * (1 - n) / rest : 0; return o; }
function sensitivity(state, W) {
  const out = []; TIERS.forEach(t => [0.1, -0.1].forEach(d => out.push({ k: 'w', t: t.id, d, i: evaluate(state, tilt(W, t.id, d)).idx })));
  out.push({ k: 'strict', i: evaluate(state, W, 0.1).idx }, { k: 'loose', i: evaluate(state, W, -0.1).idx }, { k: 'geo', i: evaluate(state, W).geo }); return out;
}
/* index points gained if one indicator reached its target */
function gains(R) { return IND.filter(d => R.r[d.id].st === 'ok' && R.w[d.tier] != null).map(d => ({ d, g: R.w[d.tier] * (100 - R.r[d.id].s) / R.T[d.tier].ok })).filter(x => x.g > 0.05).sort((a, b) => b.g - a.g); }

/* AHP, 4 tiers, 6 pairs. j = -8..8: positive favours the first tier. Geometric mean of experts (AIJ). */
const PAIRS = [[0, 1], [0, 2], [0, 3], [1, 2], [1, 3], [2, 3]];
const ratio = j => j >= 0 ? 1 + j : 1 / (1 - j);
function ahp(list) {
  const n = 4, M = Array.from({ length: n }, () => Array(n).fill(1));
  PAIRS.forEach(([a, b], i) => { const x = Math.exp(list.reduce((s, e) => s + Math.log(ratio(e[i])), 0) / list.length); M[a][b] = x; M[b][a] = 1 / x; });
  let w = M.map(r => Math.pow(r.reduce((a, b) => a * b, 1), 1 / n)); const s = w.reduce((a, b) => a + b, 0); w = w.map(x => x / s);
  const lam = M.reduce((a, r, i) => a + r.reduce((q, x, j) => q + x * w[j], 0) / w[i], 0) / n;
  const W = {}; TIERS.forEach((t, i) => W[t.id] = w[i]); return { W, cr: Math.max(0, (lam - n) / (n - 1) / 0.9) };
}
const EQUAL = { land: .25, regen: .25, circ: .25, cust: .25 };
