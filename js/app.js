{
const $ = i => document.getElementById(i), KEY = 'inquira-metrics-v1';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fresh = () => { const v = { year: String(new Date().getFullYear()), region: 'pen', mill: 'y' }; IND.forEach(d => Object.assign(v, d.def || {})); return { v, e: {} }; };
const sample = () => ({ v: { ...SAMPLE.v }, e: Object.fromEntries(Object.entries(SAMPLE.e).map(([k, x]) => [k, { t: x[0] }])) });
let S = { ...sample(), sample: true, lang: 'en', tab: 'form', step: 0, reached: 0, done: false, started: false, mode: 'eq', experts: [], judge: [0, 0, 0, 0, 0, 0], plan: [], saved: [] };

/* ---------- words ---------- */
const X = {
  h1: ['Borang metrik kelestarian ladang', 'Estate sustainability metrics form'], tag: ['Inquira Lab: 31 petunjuk, empat lapisan, setiap skor boleh dijejak', 'Inquira Lab: 31 indicators, four tiers, every score traceable'],
  form: ['Borang', 'Form'], res: ['Keputusan', 'Results'], wts: ['Pemberat', 'Weights'], how: ['Kaedah', 'Method'],
  smp: ['Anda sedang melihat data rekaan untuk Ladang Contoh.', 'You are viewing made-up data for a sample estate.'], start: ['Isi ladang saya', 'Fill in my estate'],
  info: ['Maklumat', 'Information'], shut: ['Tutup', 'Close'], mean: ['Maksud', 'Meaning'], fill: ['Cara isi', 'How to fill in'], eg: ['Contoh', 'Example'], refs: ['Rujukan', 'References'], noRef: ['Tiada rujukan luar. Takrif ditetapkan oleh borang ini.', 'No outside source. The definition is set by this form.'],
  hint: ['Tekan butang ini di sebelah mana-mana kotak untuk maksud, cara isi, contoh dan rujukan.', 'Press this button beside any box for its meaning, how to fill it in, an example and references.'], guideF: ['Panduan mengisi setiap kotak', 'Guide to every box'],
  prof: ['Profil', 'Profile'], profS: ['Maklumat ini dikongsi oleh beberapa petunjuk, jadi isi dahulu.', 'Several indicators share these figures, so fill them in first.'],
  next: ['Seterusnya', 'Next'], back: ['Kembali', 'Back'], see: ['Lihat keputusan', 'See results'],
  ev: ['Jenis bukti', 'Evidence type'], ref: ['No. rujukan atau lokasi fail', 'Reference no. or file location'], date: ['Tarikh bukti', 'Evidence date'],
  na: ['Tidak berkenaan di ladang ini', 'Not applicable at this estate'], why: ['Sebab (wajib)', 'Reason (required)'],
  guide: ['Cara ukur dan asas ambang', 'How to measure and threshold basis'], src: ['Sumber', 'Source'],
  blank: ['Belum diisi', 'Not filled in'], pblank: ['Lengkapkan Profil atau data berkaitan', 'Complete the Profile or linked data'],
  introT: ['Tentang borang ini', 'About this form'],
  introP: ['Borang ini menilai amalan kelestarian ladang anda sendiri berdasarkan <b>31 petunjuk</b> dalam empat lapisan: landskap, regeneratif, kitaran dan kustodian. Ia menghasilkan <b>skor 0–100</b>, keyakinan bukti, isyarat merah dan senarai tindakan yang disusun mengikut kesan.', 'This form assesses the sustainability practice of your own estate against <b>31 indicators</b> in four tiers: landscape, regenerative, circular and custodian. It produces a <b>0–100 score</b>, evidence confidence, red flags and a ranked action list.'],
  introSteps: ['Terdapat <b>5 fasa</b>: Profil ladang, kemudian empat lapisan petunjuk. Anda menjawab satu fasa pada satu masa, dan boleh kembali ke fasa sebelumnya pada bila-bila masa.', 'There are <b>5 phases</b>: the estate profile, then the four indicator tiers. You answer one phase at a time, and can go back to a previous phase whenever you like.'],
  introBlank: ['Anda <b>boleh meninggalkan ruangan kosong</b> jika tiada maklumat — borang tidak pernah mengisi apa-apa dengan andaian. Kemajuan disimpan dalam pelayar peranti ini sahaja.', 'You <b>can leave any box blank</b> if you have no information — the form never fills anything in by guessing. Progress is saved in this device\'s browser only.'],
  introStart: ['Mula', 'Start'], introContinue: ['Sambung semula', 'Continue'],
  introLocked: ['Selesaikan kelima-lima fasa dahulu untuk membuka bahagian ini.', 'Complete all five phases first to open this section.'],
  e_over: ['Bahagian melebihi jumlah. Semak angka.', 'The part is larger than the total. Check the figures.'], e_range: ['Angka di luar julat munasabah.', 'The figure is outside a sensible range.'], e_days: ['Perlu sekurang-kurangnya 90 hari data.', 'At least 90 days of data are needed.'], e_log: ['Log perlu sekurang-kurangnya 6 bulan.', 'The log must cover at least 6 months.'], e_num: ['Guna angka sahaja, contoh 1250.5', 'Use numbers only, for example 1250.5'], e_reason: ['Nyatakan sebab tidak berkenaan.', 'Give a reason for not applicable.'],
  idx: ['Indeks kelestarian', 'Sustainability index'], wait: ['Isi sekurang-kurangnya separuh petunjuk dalam setiap lapisan untuk mendapat indeks.', 'Fill in at least half the indicators in every tier to get an index.'],
  bands: [['Permulaan', 'Starting'], ['Berkembang', 'Developing'], ['Mantap', 'Established']], held: ['Ditahan daripada tahap Mantap oleh isyarat merah', 'Held below Established by a red flag'],
  filled: ['diisi', 'filled'], conf: ['Keyakinan bukti', 'Evidence confidence'], floor: ['Jika yang kosong dikira 0', 'If blanks counted as 0'],
  flags: ['Isyarat merah', 'Red flags'], noflag: ['Tiada isyarat merah daripada data yang diisi.', 'No red flags from the data entered.'],
  f_forest: ['Kehilangan hutan dalam sempadan ladang selepas 31 Dis 2020. BTB dari kawasan itu berisiko gagal EUDR.', 'Forest loss inside the boundary after 31 Dec 2020. FFB from that area risks failing EUDR.'], f_fire: ['Kebakaran disahkan dalam ladang.', 'Confirmed fire inside the estate.'], f_pest: ['Racun WHO kelas Ia/Ib digunakan.', 'WHO class Ia/Ib pesticide in use.'], f_river: ['Sungai tercemar (WQI bawah 60) selepas melalui ladang.', 'The river turns polluted (WQI under 60) after crossing the estate.'], f_eff: ['Ada ujian efluen melebihi had lesen JAS.', 'An effluent test exceeded the DOE licence limit.'],
  f_wage: ['Ada gaji sepenuh masa di bawah gaji minimum.', 'Some full-time pay is below the legal minimum.'],
  todo: ['Apa yang patut dibuat dahulu', 'What to do first'], todoS: ['Disusun mengikut tambahan mata indeks jika petunjuk itu mencapai sasaran. Tanda untuk melihat unjuran.', 'Ranked by index points gained if the indicator reached its target. Tick to see the projection.'],
  proj: ['Indeks unjuran', 'Projected index'], need: ['Indeks diperlukan sebelum tindakan boleh disusun.', 'An index is needed before actions can be ranked.'],
  all: ['Semua petunjuk', 'All indicators'], ghgT: ['Punca gas rumah hijau', 'Greenhouse gas sources'], ghgN: ['Lengkapkan data GHG untuk melihat pecahan.', 'Complete the GHG data to see the breakdown.'],
  gs: { pome: ['Metana POME', 'POME methane'], peat: ['Gambut bersaliran', 'Drained peat'], n2o: ['N₂O ladang', 'Field N₂O'], fert: ['Pembuatan baja N', 'N fertiliser production'], diesel: ['Diesel', 'Diesel'], grid: ['Elektrik grid', 'Grid electricity'] },
  rep: ['Muat turun laporan', 'Download report'], csv: ['Muat turun CSV', 'Download CSV'], bak: ['Sandaran data', 'Back up data'], load: ['Buka sandaran', 'Open backup'], blankF: ['Borang kosong untuk lapangan', 'Blank field form'],
  keep: ['Simpan rekod tahun ini', 'Save this year’s record'], recs: ['Rekod tersimpan', 'Saved records'], recsS: ['Disimpan dalam pelayar peranti ini sahaja. Buat sandaran sebelum menukar peranti.', 'Kept in this device’s browser only. Back up before changing device.'], none: ['Belum ada rekod.', 'No records yet.'], open: ['Buka', 'Open'], del: ['Padam', 'Delete'], undo: ['Buat asal', 'Undo'],
  eq: ['Sama rata (25% setiap lapisan)', 'Equal (25% each tier)'], ah: ['Panel pakar AHP', 'AHP expert panel'], wS: ['Mula dengan pemberat sama rata. Tukar kepada AHP selepas panel pakar membuat perbandingan.', 'Start with equal weights. Switch to AHP once an expert panel has made its comparisons.'],
  jd: ['Perbandingan pakar', 'Expert comparison'], jS: ['Gerakkan ke arah lapisan yang lebih penting. 1 bermaksud sama penting, 9 bermaksud jauh lebih penting.', 'Move towards the more important tier. 1 means equally important, 9 means far more important.'], same: ['sama penting', 'equally important'], more: ['lebih penting', 'more important'],
  addE: ['Tambah pakar ini ke panel', 'Add this expert to the panel'], panel: ['Pakar dalam panel', 'Experts in the panel'], cr: ['Nisbah konsistensi', 'Consistency ratio'], crBad: ['Melebihi 0.10. Minta pakar menyemak semula perbandingan.', 'Above 0.10. Ask the expert to revisit the comparisons.'], crOk: ['Boleh diterima (0.10 atau kurang).', 'Acceptable (0.10 or less).'], needE: ['Tambah sekurang-kurangnya seorang pakar dahulu.', 'Add at least one expert first.'], rmE: ['Buang pakar terakhir', 'Remove last expert'],
  sens: ['Adakah indeks ini teguh?', 'Is the index robust?'], sensS: ['Setiap baris mengira semula indeks dengan satu andaian ditukar.', 'Each row recalculates the index with one assumption changed.'], range: ['Julat', 'Range'], strict: ['Sasaran 10% lebih ketat', 'Targets 10% stricter'], loose: ['Sasaran 10% lebih longgar', 'Targets 10% looser'], geo: ['Purata geometri', 'Geometric mean'],
  baseN: { S: ['Piawaian', 'Standard'], L: ['Kajian', 'Study'], P: ['Sementara', 'Provisional'] },
  saved: ['Disimpan.', 'Saved.'], notSaved: ['Pelayar ini tidak membenarkan simpanan. Muat turun sandaran.', 'This browser blocks saving. Download a backup.'], dl: ['Fail dimuat turun.', 'File downloaded.'], dlNo: ['Fail tidak disimpan.', 'The file was not saved.'], badF: ['Fail ini bukan sandaran borang ini.', 'This file is not a backup of this form.'], nameF: ['Isi nama ladang dan tahun dalam Profil dahulu.', 'Enter the estate name and year in the Profile first.']
};
const L = a => Array.isArray(a) ? a[S.lang === 'en' ? 1 : 0] : a, t = k => L(X[k]);
const fmt = (x, d = 0) => x == null || !isFinite(x) ? '–' : x.toLocaleString('en-MY', { minimumFractionDigits: d, maximumFractionDigits: d });
const unit = d => { const u = L(d.unit); return S.lang === 'en' ? u.replace('BTB', 'FFB') : u.replace('%/yr', '%/tahun'); };
const W = () => S.mode === 'ahp' && S.experts.length ? ahp(S.experts).W : EQUAL;

/* ---------- storage ---------- */
let say; const tell = (k, extra) => { const b = $('say'); b.textContent = X[k] ? t(k) : k; if (extra) { const u = document.createElement('button'); u.textContent = t('undo'); u.style.marginLeft = '12px'; u.onclick = () => { extra(); b.hidden = true; }; b.append(u); } b.hidden = false; clearTimeout(say); say = setTimeout(() => b.hidden = true, 6000); };
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch { return false; } };
const KEYS = new Set([...PROFILE.map(p => p.k), ...IND.flatMap(d => d.in.map(i => i[0]))]);
/* accept only known keys and plain strings from storage or a file */
function tidy(o) {
  const one = r => { const v = {}, e = {}; for (const k of KEYS) if (typeof r?.v?.[k] === 'string') v[k] = r.v[k].slice(0, 200);
    if (!['pen', 'sab', 'sar'].includes(v.region)) v.region = 'pen'; if (!['y', 'n'].includes(v.mill)) v.mill = 'y';
    IND.forEach(d => { const x = r?.e?.[d.id]; if (x && typeof x === 'object') { const c = {}; ['t', 'ref', 'date', 'why'].forEach(k => { if (typeof x[k] === 'string') c[k] = x[k].slice(0, 300); }); if (x.na && d.naQ) c.na = true; e[d.id] = c; } }); return { v, e }; };
  if (!o || typeof o !== 'object' || !o.v) return null;
  const j = a => Array.isArray(a) && a.length === 6 && a.every(n => Number.isInteger(n) && n >= -8 && n <= 8);
  return { ...one(o), sample: !!o.sample, started: !!o.started, done: !!o.done, reached: Number.isInteger(o.reached) ? Math.max(0, Math.min(4, o.reached)) : 0, lang: o.lang === 'ms' ? 'ms' : 'en', tab: ['form', 'res', 'wts', 'how'].includes(o.tab) ? o.tab : 'form', step: [0, 1, 2, 3, 4].includes(o.step) ? o.step : 0, mode: o.mode === 'ahp' ? 'ahp' : 'eq', experts: (Array.isArray(o.experts) ? o.experts : []).filter(j).slice(0, 100), judge: j(o.judge) ? o.judge : [0, 0, 0, 0, 0, 0], plan: (Array.isArray(o.plan) ? o.plan : []).filter(p => IND.some(d => d.id === p)), saved: (Array.isArray(o.saved) ? o.saved : []).slice(0, 200).map(one) };
}

/* ---------- side panel ---------- */
function side() {
  const R = evaluate(S, W()), b = bandOf(R);
  $('side').innerHTML = `<div><p>${t('idx')}</p><div class="big" id="index">${R.idx == null ? '–' : fmt(R.idx)}<small>/100</small></div></div>
  <div><h3>${b == null ? '' : L(X.bands[b])}</h3><p>${R.idx == null ? t('wait') : R.flags.length && R.idx >= 75 ? t('held') : ''}</p><p>${R.n}/${R.app} ${t('filled')}</p></div>
  <div class="more list">${TIERS.map(x => { const T = R.T[x.id]; return `<div class="row" style="grid-template-columns:7em minmax(0,1fr) 2.2em"><span>${L(x.name)}</span><span class="bar"><i style="width:${T.s ?? 0}%"></i></span><em>${fmt(T.s)}</em></div>`; }).join('')}</div>
  <div class="more"><p>${t('conf')}: <b>${R.conf == null ? '–' : fmt(R.conf) + '%'}</b></p>${R.floor != null && R.n < R.app ? `<p>${t('floor')}: <b>${fmt(R.floor)}</b></p>` : ''}${R.flags.length ? `<p style="color:#ffb27a"><b>${t('flags')}: ${R.flags.length}</b></p>` : ''}</div>`;
  return R;
}

/* ---------- form ---------- */
const UN = { yr: ['tahun', 'yr'], d: ['hari', 'days'], h: ['jam', 'h'], n: ['', ''] }, uName = u => u ? L(UN[u] || u) : '';
const cite = ids => ids.map(r => `<li><a href="${REFS[r][1]}">${esc(REFS[r][0])}</a></li>`).join('');
/* label + information button. k: HELP key, id: the input it belongs to */
const lab = (k, id, l) => `<div class="lb"><label for="${id}">${esc(L(l))}</label><button type="button" class="i" data-info="${k}" data-for="${id}" aria-expanded="false" aria-label="${esc(t('info') + ': ' + L(l))}"><span aria-hidden="true">i</span></button></div>`;
function closeInfo(focus) { const p = $('info'); if (!p) return; const b = document.querySelector('.i[aria-expanded=true]'); p.remove(); if (b) { b.setAttribute('aria-expanded', 'false'); if (focus) b.focus(); } }
function openInfo(b) {
  const same = b.getAttribute('aria-expanded') === 'true'; closeInfo(); if (same) return;
  const h = HELP[b.dataset.info], box = b.closest('.f'), p = document.createElement('div'), row = (n, x) => `<dt>${t(n)}</dt><dd>${esc(L(x))}</dd>`;
  p.id = 'info'; p.className = 'info'; p.setAttribute('role', 'region'); p.setAttribute('aria-label', t('info'));
  p.innerHTML = `<div class="ih"><b>${esc(box.querySelector('label').textContent)}</b><button type="button" data-shut="1">${t('shut')}</button></div><dl>${row('mean', h[0])}${row('fill', h[1])}${row('eg', h[2])}<dt>${t('refs')}</dt><dd>${h[3].length ? `<ul>${cite(h[3])}</ul>` : t('noRef')}</dd></dl>`;
  // sit under the row of boxes the button is in, so the fields keep their places
  let end = box; for (let n = box.nextElementSibling; n && Math.abs(n.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom) < 4; n = n.nextElementSibling) end = n;
  end.after(p); b.setAttribute('aria-expanded', 'true'); b.setAttribute('aria-controls', 'info'); p.scrollIntoView({ block: 'nearest' });
}
const field = (k, u, l, req) => `<div class="f">${lab(k, 'f_' + k, l)}<span class="u"><input id="f_${k}" data-k="${k}" inputmode="decimal" autocomplete="off" value="${esc(S.v[k])}">${u ? `<span>${esc(uName(u))}</span>` : ''}</span></div>`;
function outcome(d) {
  const a = assess(d, S.v, S.e[d.id]);
  if (a.st === 'ok') return [`<b>${fmt(a.x, d.dp)}</b> ${esc(unit(d))} · ${S.lang === 'en' ? 'score' : 'skor'} <b>${fmt(a.s)}</b>`, '', a.s];
  if (a.st === 'na') return [`${S.lang === 'en' ? 'Not applicable' : 'Tidak berkenaan'}: ${esc(L(a.why))}`, '', 0];
  if (a.st === 'err') return [t('e_' + a.err), 'bad', 0];
  return [a.profile ? t('pblank') : t('blank'), '', 0];
}
function target(d) {
  const v = clean(S.v), g = x => fmt(val(x, v), d.dp === 2 ? (Math.abs(val(x, v)) % 1 ? 1 : 0) : 0);
  if (d.band) return `100: ${d.band[1]}–${d.band[2]} cm · 0: ≤${d.band[0]}, ≥${d.band[3]} cm`;
  return `0: ${g(d.lo)} → 100: ${g(d.hi)} ${esc(unit(d))}`;
}
function card(d) {
  const e = S.e[d.id] || {}, v = clean(S.v), o = outcome(d), auto = d.na && d.na(v);
  return `<section class="ind" id="i_${d.id}"><div class="head"><h3>${esc(L(d.name))}</h3><div class="out ${o[1]}" id="o_${d.id}">${o[0]}</div></div>
  <div class="bar" style="margin-top:8px"><i id="b_${d.id}" style="width:${o[2]}%"></i></div>
  <p class="meta"><span id="t_${d.id}">${target(d)}</span> · ${L(X.baseN[d.basis])} · ${esc(L(d.src))}</p>
  ${auto && !d.in.some(i => ['rpt', 'grt', 'fis', 'conh', 's25'].includes(i[0])) ? '' : `<div class="grid" ${e.na ? 'hidden' : ''}>${d.in.filter(i => !i[3] || i[3](v)).map(i => field(i[0], i[1], i[2])).join('')}</div>
  <div class="ev"><div class="grid">${e.na ? '' : `<div class="f">${lab('_t', 'et_' + d.id, X.ev)}<select id="et_${d.id}" data-e="${d.id}" data-p="t">${EVID.map(x => `<option value="${x[0]}" ${x[0] === (e.t || '') ? 'selected' : ''}>${L(x[2])}</option>`).join('')}</select></div>
  <div class="f">${lab('_r', 'er_' + d.id, X.ref)}<input id="er_${d.id}" data-e="${d.id}" data-p="ref" value="${esc(e.ref)}"></div><div class="f">${lab('_d', 'ed_' + d.id, X.date)}<input type="date" id="ed_${d.id}" data-e="${d.id}" data-p="date" value="${esc(e.date)}"></div>`}
  ${d.naQ ? `<label class="ck" for="en_${d.id}"><input type="checkbox" id="en_${d.id}" data-e="${d.id}" data-p="na" ${e.na ? 'checked' : ''}>${t('na')}</label>${e.na ? `<label for="ew_${d.id}">${t('why')}<input id="ew_${d.id}" data-e="${d.id}" data-p="why" value="${esc(e.why)}"></label>` : ''}` : ''}</div></div>`}
  <details><summary>${t('guide')}</summary><p>${esc(L(d.how))}</p><p>${esc(L(d.why))}</p>${d.ref.length ? `<ul class="cites">${cite(d.ref)}</ul>` : ''}</details></section>`;
}
function form() {
  const R = evaluate(S, W()), n = S.step;
  const st = [[t('prof'), PROFILE.filter(p => S.v[p.k]).length + '/' + PROFILE.length], ...TIERS.map(x => [L(x.name), R.T[x.id].ok + '/' + R.T[x.id].app])];
  const body = n === 0 ? `<h2>${t('prof')}</h2><p class="sub">${t('profS')}</p><div class="grid">${PROFILE.filter(p => !p.mill || S.v.mill === 'y').map(p => p.t === 'select' ? `<div class="f">${lab(p.k, 'f_' + p.k, p.l)}<select id="f_${p.k}" data-k="${p.k}">${p.o.map(o => `<option value="${o[0]}" ${S.v[p.k] === o[0] ? 'selected' : ''}>${L(o[1])}</option>`).join('')}</select></div>` : p.t === 'text' ? `<div class="f">${lab(p.k, 'f_' + p.k, p.l)}<input id="f_${p.k}" data-k="${p.k}" value="${esc(S.v[p.k])}"></div>` : field(p.k, p.u, p.l)).join('')}</div>`
    : `<h2>${L(TIERS[n - 1].name)}</h2><p class="sub">${L(TIERS[n - 1].sub)}</p><div style="margin-top:14px">${IND.filter(d => d.tier === TIERS[n - 1].id).map(card).join('')}</div>`;
  const maxStep = Math.max(n, S.reached);
  $('view').innerHTML = `<div class="steps">${st.map((s, i) => `<button id="s_${i}" data-step="${i}" ${i === n ? 'aria-current="step"' : ''} ${i > maxStep ? 'disabled' : ''} title="${i > maxStep ? t('introLocked') : ''}">${s[0]}<small id="c_${i}">${s[1]}</small></button>`).join('')}</div><p class="hint"><span class="i" aria-hidden="true">i</span>${t('hint')}</p>${body}
  <div class="acts">${n ? `<button data-step="${n - 1}">${t('back')}</button>` : ''}${n < 4 ? `<button class="go" data-step="${n + 1}">${t('next')}</button>` : `<button class="go" data-tab="res" data-done="1">${t('see')}</button>`}</div>`;
  marks();
}
const marks = () => document.querySelectorAll('[data-k]').forEach(i => { if (!TEXT.has(i.dataset.k)) i.setAttribute('aria-invalid', Number.isNaN(num(S.v[i.dataset.k]))); });
function live() { // update numbers without touching the fields being typed in
  const R = side(); if (S.tab !== 'form') return R;
  IND.forEach(d => { const o = $('o_' + d.id); if (!o) return; const x = outcome(d); o.innerHTML = x[0]; o.className = 'out ' + x[1]; $('b_' + d.id).style.width = x[2] + '%'; $('t_' + d.id).innerHTML = target(d); });
  TIERS.forEach((x, i) => $('c_' + (i + 1)).textContent = R.T[x.id].ok + '/' + R.T[x.id].app); $('c_0').textContent = PROFILE.filter(p => S.v[p.k]).length + '/' + PROFILE.length; marks(); return R;
}

/* ---------- results ---------- */
function projected(R) { if (R.idx == null) return null; const g = gains(R); return R.idx + g.filter(x => S.plan.includes(x.d.id)).reduce((a, x) => a + x.g, 0); }
function results() {
  const R = evaluate(S, W()), g = gains(R).slice(0, 6), G = ghg(clean(S.v)), p = projected(R);
  const gt = G && Object.entries(G.s).sort((a, b) => b[1] - a[1]);
  $('view').innerHTML = `<div class="sec"><h2>${t('todo')}</h2>${R.idx == null ? `<p class="sub">${t('need')} ${t('wait')}</p>` : `<p class="sub">${t('todoS')}</p><div style="margin-top:12px">${g.map(x => `<label class="do" for="p_${x.d.id}"><span class="ck" style="min-height:0"><input type="checkbox" id="p_${x.d.id}" data-plan="${x.d.id}" ${S.plan.includes(x.d.id) ? 'checked' : ''}></span><span><b>${esc(L(x.d.name))}</b>${esc(L(x.d.act))}</span><strong>+${fmt(x.g, 1)}</strong></label>`).join('')}</div><p style="margin-top:14px">${t('proj')}: <b class="big" style="font-size:34px" id="proj">${fmt(p)}</b></p>`}</div>
  <div class="sec"><h2>${t('flags')}</h2>${R.flags.length ? R.flags.map(f => `<p class="flag">${t('f_' + f)}</p>`).join('') : `<p class="sub">${t('noflag')}</p>`}</div>
  <div class="sec"><h2>${t('all')}</h2><div class="two">${TIERS.map(x => `<div><h3>${L(x.name)}: ${fmt(R.T[x.id].s)}</h3><div class="list">${IND.filter(d => d.tier === x.id).map(d => { const a = R.r[d.id]; return `<div class="row"><span>${esc(L(d.name))}</span><span class="bar"><i style="width:${a.s ?? 0}%"></i></span><em>${a.st === 'ok' ? fmt(a.s) : a.st === 'na' ? 'N/A' : '–'}</em></div>`; }).join('')}</div></div>`).join('')}</div></div>
  <div class="sec"><h2>${t('ghgT')}</h2>${G ? `<p class="sub">${fmt(G.tot)} t CO₂e ${S.lang === 'en' ? 'a year' : 'setahun'}, ${fmt(G.int, 2)} t CO₂e/t CPO</p><div class="list">${gt.map(([k, x]) => `<div class="row"><span>${L(X.gs[k])}</span><span class="bar"><i style="width:${x / gt[0][1] * 100}%"></i></span><em>${fmt(x / G.tot * 100)}%</em></div>`).join('')}</div>` : `<p class="sub">${t('ghgN')}</p>`}</div>
  <div class="sec"><h2>${t('recs')}</h2><p class="sub">${t('recsS')}</p>${S.saved.length ? `<table><tbody>${S.saved.map((r, i) => `<tr><td>${esc(r.v.name)} ${esc(r.v.year)}</td><td><b>${fmt(evaluate(r, W()).idx)}</b></td><td style="text-align:right"><button data-open="${i}">${t('open')}</button> <button data-del="${i}">${t('del')}</button></td></tr>`).join('')}</tbody></table>` : `<p style="margin-top:10px">${t('none')}</p>`}
  <div class="acts"><button class="go" data-do="report">${t('rep')}</button><button data-do="csv">${t('csv')}</button></div></div>`;
}

/* ---------- weights ---------- */
const jt = (p, j) => j === 0 ? '1 · ' + t('same') : `${Math.abs(j) + 1} · ${L(TIERS[p[j > 0 ? 0 : 1]].name)} ${t('more')}`;
function weights() {
  const R = evaluate(S, W()), one = ahp([S.judge]), all = S.experts.length ? ahp(S.experts) : null, sen = R.idx == null ? [] : sensitivity(S, W());
  const nm = x => x.k === 'w' ? `${L(TIERS.find(y => y.id === x.t).name)} ${x.d > 0 ? '+' : '−'}10 ${S.lang === 'en' ? 'points' : 'mata'}` : t(x.k), is = sen.map(x => x.i).concat(R.idx);
  $('view').innerHTML = `<div class="sec"><h2>${t('wts')}</h2><p class="sub">${t('wS')}</p><div class="acts" style="margin-top:14px"><button data-mode="eq" class="${S.mode === 'eq' ? 'go' : ''}" aria-pressed="${S.mode === 'eq'}">${t('eq')}</button><button data-mode="ahp" class="${S.mode === 'ahp' ? 'go' : ''}" aria-pressed="${S.mode === 'ahp'}">${t('ah')} (${S.experts.length})</button></div>
  <div class="list">${TIERS.map(x => `<div class="row"><span>${L(x.name)}</span><span class="bar"><i style="width:${W()[x.id] * 100}%"></i></span><em>${fmt(W()[x.id] * 100)}%</em></div>`).join('')}</div>${all ? `<p style="margin-top:12px">${t('panel')}: ${S.experts.length}. ${t('cr')}: ${fmt(all.cr, 2)}. ${all.cr > .1 ? t('crBad') : t('crOk')}</p><div class="acts" style="margin-top:8px"><button data-do="rmE">${t('rmE')}</button></div>` : ''}</div>
  <div class="sec"><h2>${t('sens')}</h2><p class="sub">${t('sensS')}</p>${sen.length ? `<p style="margin-top:10px">${t('range')}: <b>${fmt(Math.min(...is), 1)}–${fmt(Math.max(...is), 1)}</b></p><div class="list">${sen.map(x => `<div class="row"><span>${nm(x)}</span><span class="bar"><i style="width:${x.i}%"></i></span><em>${fmt(x.i, 1)}</em></div>`).join('')}</div>` : `<p style="margin-top:10px">${t('wait')}</p>`}</div>
  <div class="sec"><h2>${t('jd')}</h2><p class="sub">${t('jS')}</p><div style="margin-top:12px">${PAIRS.map((p, i) => `<div class="pair"><div><span>${L(TIERS[p[0]].name)}</span><span>${L(TIERS[p[1]].name)}</span></div><input type="range" min="-8" max="8" step="1" id="j_${i}" data-j="${i}" value="${-S.judge[i]}" aria-label="${L(TIERS[p[0]].name)} / ${L(TIERS[p[1]].name)}"><output id="jo_${i}">${jt(p, S.judge[i])}</output></div>`).join('')}</div><p id="jcr" style="margin-top:12px">${crText(one)}</p><div class="acts"><button class="go" data-do="addE">${t('addE')}</button></div></div>`;
}
const crText = a => `${t('cr')}: ${fmt(a.cr, 2)}. ${a.cr > .1 ? t('crBad') : t('crOk')} ${TIERS.map(x => L(x.name) + ' ' + fmt(a.W[x.id] * 100) + '%').join(', ')}`;

/* ---------- method ---------- */
function method() {
  const en = S.lang === 'en', P = (a, b) => `<p style="margin-top:10px">${en ? b : a}</p>`, H = [S.lang === 'en' ? 'Indicator' : 'Petunjuk', S.lang === 'en' ? 'Scoring scale' : 'Skala skor', S.lang === 'en' ? 'Basis' : 'Asas', 'MSPO'];
  const cnt = k => IND.filter(d => d.basis === k).length;
  $('view').innerHTML = `<div class="sec"><h2>${en ? 'How the score works' : 'Cara skor dikira'}</h2>
  ${P('Setiap petunjuk ditukar kepada 0–100 secara garis lurus antara dua ambang. Skor lapisan ialah purata petunjuk yang diisi. Indeks ialah jumlah skor lapisan didarab pemberat.', 'Each indicator is converted to 0–100 on a straight line between two thresholds. A tier score is the mean of its completed indicators. The index is the weighted sum of the tier scores.')}
  ${P('Petunjuk kosong tidak diisi dengan andaian. Indeks hanya keluar apabila sekurang-kurangnya separuh petunjuk berkenaan dalam setiap lapisan diisi, dan panel skor menunjukkan nilai jika yang kosong dikira 0.', 'Blanks are never filled with guesses. The index appears only when at least half the applicable indicators in every tier are complete, and the score panel shows the value if blanks counted as 0.')}
  ${P('Keyakinan bukti dilaporkan berasingan daripada skor: makmal atau pihak ketiga 100%, meter atau rekod 75%, tinjauan sendiri 50%, anggaran 25%, tiada bukti 0%. Nilai ini pilihan reka bentuk.', 'Evidence confidence is reported apart from the score: lab or third party 100%, meter or record 75%, own survey 50%, estimate 25%, none 0%. These values are a design choice.')}
  ${P('Isyarat merah menghalang tahap Mantap (75 ke atas), supaya kebakaran atau gaji bawah minimum tidak boleh ditutup oleh skor lain. Berkembang bermula pada 50.', 'Red flags block the Established band (75 and above), so a fire or pay below the minimum cannot be offset by other scores. Developing starts at 50.')}
  ${P('GHG guna faktor IPCC lalai seperti kalkulator Inquira dan faktor grid 2024 (sementara) Suruhanjaya Tenaga: Semenanjung 0.740, Sabah 0.539, Sarawak 0.199 kg CO₂e/kWh. Perubahan guna tanah dan serapan karbon tidak dikira.', 'GHG uses the same IPCC default factors as the Inquira calculator and the Energy Commission’s provisional 2024 grid factors: Peninsular 0.740, Sabah 0.539, Sarawak 0.199 kg CO₂e/kWh. Land-use change and carbon removals are not counted.')}
  <p class="flag">${en ? 'This is a self-assessment and improvement tool. It is not an MSPO, RSPO or EUDR certificate.' : 'Ini alat penilaian kendiri dan penambahbaikan. Ia bukan sijil MSPO, RSPO atau EUDR.'}</p></div>
  <div class="sec"><h2>${en ? 'What the form covers' : 'Apa yang diliputi borang ini'}</h2><table class="stack"><tbody>${CONCEPTS.map(c => `<tr><td data-l="${en ? 'Concept' : 'Konsep'}"><b>${esc(L(c[0]))}</b></td><td data-l="${H[0]}">${c[1].map(i => esc(L(IND.find(d => d.id === i).name))).join(', ')}</td></tr>`).join('')}</tbody></table>
  <h3 style="margin-top:20px">${en ? 'Not measured yet' : 'Belum diukur'}</h3><ul style="margin-top:8px">${OUTSIDE.map(x => `<li>${esc(L(x))}</li>`).join('')}</ul></div>
  <div class="sec"><h2>${en ? 'Where each threshold comes from' : 'Asal setiap ambang'}</h2>${P(`${cnt('S')} petunjuk mempunyai sasaran daripada piawaian atau peraturan, ${cnt('L')} daripada kajian atau penanda aras diterbitkan, dan ${cnt('P')} masih sementara. Lantai (skor 0) kebanyakannya masih sementara walaupun sasarannya daripada piawaian.`, `${cnt('S')} indicators take their target from a standard or regulation, ${cnt('L')} from a study or published benchmark, and ${cnt('P')} are provisional. Most floors (score 0) are still provisional even where the target comes from a standard.`)}
  <table class="stack"><thead><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${IND.map(d => `<tr><td data-l="${H[0]}"><b>${esc(L(d.name))}</b></td><td data-l="${H[1]}">${target(d)}</td><td data-l="${H[2]}">${L(X.baseN[d.basis])}</td><td data-l="${H[3]}">${en ? 'Principle' : 'Prinsip'} ${d.mspo}</td></tr>`).join('')}</tbody></table>
  ${P('Padanan prinsip MSPO 2.0 (MS 2530:2022) ialah cadangan kami dan perlu disahkan oleh juruaudit.', 'The mapping to MSPO 2.0 principles (MS 2530:2022) is our suggestion and needs an auditor’s confirmation.')}</div>
  <div class="sec"><h2>${en ? 'References' : 'Rujukan'}</h2><ol class="refs" style="margin-top:12px">${Object.values(REFS).map(r => `<li><a href="${r[1]}">${esc(r[0])}</a></li>`).join('')}</ol></div>`;
}

/* ---------- files ---------- */
async function save(filename, data, type) {
  try {
    if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) return tell('dlNo'); await d.save({ filename, data }); }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    tell('dl');
  } catch { tell('dlNo'); }
}
const slug = () => ((S.v.name || 'ladang') + '-' + (S.v.year || '')).normalize('NFKD').replace(/[^\w-]+/g, '-').toLowerCase().slice(0, 80);
function csv() {
  const q = s => { s = String(s ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }, R = evaluate(S, W());
  const rows = [['estate', 'year', 'tier', 'indicator_id', 'indicator', 'status', 'value', 'unit', 'score', 'evidence_type', 'evidence_ref', 'evidence_date', 'na_reason']];
  IND.forEach(d => { const a = R.r[d.id], e = S.e[d.id] || {}; rows.push([S.v.name, S.v.year, d.tier, d.id, d.name[1], a.st, a.x != null ? a.x.toFixed(4) : '', Array.isArray(d.unit) ? d.unit[1] : d.unit.replace('BTB', 'FFB'), a.s != null ? a.s.toFixed(1) : '', e.t, e.ref, e.date, a.st === 'na' ? a.why[1] : '']); });
  TIERS.forEach(x => rows.push([S.v.name, S.v.year, x.id, 'tier', x.name[1], '', '', '', R.T[x.id].s?.toFixed(1), '', '', '', ''])); rows.push([S.v.name, S.v.year, '', 'index', 'Index', R.ready ? 'ok' : 'incomplete', '', '', R.idx?.toFixed(1), '', '', '', '']);
  return '\ufeff' + rows.map(r => r.map(q).join(',')).join('\r\n');
}
const DOC = (title, b) => `<!DOCTYPE html><html lang="${S.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>@page{size:A4;margin:14mm}body{font:13px/1.4 "Hanken Grotesk",Arial,sans-serif;color:#10201a;max-width:182mm;margin:20px auto;padding:0 12px}h1{font-size:25px;margin:0 0 4px}h2{font-size:18px;margin:22px 0 6px;break-after:avoid}table{border-collapse:collapse;width:100%}th,td{border:1px solid #b9c6bf;padding:4px 7px;text-align:left;vertical-align:top}th{background:#e7eeea}tr{break-inside:avoid}.k{font-size:44px;font-weight:700}.r{background:#ffe3cf;padding:8px 10px}p{margin:5px 0}.x{height:26px;min-width:90px}.g{font-size:11.5px}tr:has(th):not(:last-child){break-after:avoid}.g td:first-child{width:24%}ol{overflow-wrap:anywhere}</style></head><body>${b}</body></html>`;
const LOGO = () => `<img src="${location.origin}/img/Inquira_Solutions_logo_warna.png" alt="Inquira Solutions" style="height:46px;width:auto;display:block;margin:0 0 12px">`;
function reportBody() {
  const en = S.lang === 'en', R = evaluate(S, W()), b = bandOf(R), g = gains(R).slice(0, 5), sen = R.idx == null ? [] : sensitivity(S, W()).map(x => x.i).concat(R.idx);
  const H = en ? ['Indicator', 'Value', 'Score', 'Evidence', 'Reference and date'] : ['Petunjuk', 'Nilai', 'Skor', 'Bukti', 'Rujukan dan tarikh'];
  return LOGO() + `<h1>${en ? 'Estate sustainability report' : 'Laporan kelestarian ladang'}</h1><p>${esc(S.v.name)} · ${esc(S.v.year)} · ${esc(S.v.area)} ha${S.v.by ? ' · ' + t2(PROFILE.find(p => p.k === 'by').l) + ': ' + esc(S.v.by) : ''}</p>${S.sample ? `<p class="r">${t('smp')}</p>` : ''}
  <p class="k">${R.idx == null ? '–' : fmt(R.idx)}/100</p><p><b>${b == null ? t('wait') : L(X.bands[b])}</b></p><p>${R.n}/${R.app} ${t('filled')}. ${t('conf')}: ${fmt(R.conf)}%. ${sen.length ? t('range') + ': ' + fmt(Math.min(...sen), 1) + '–' + fmt(Math.max(...sen), 1) + '.' : ''} ${t('wts')}: ${TIERS.map(x => L(x.name) + ' ' + fmt(W()[x.id] * 100) + '%').join(', ')}.</p>
  ${R.flags.map(f => `<p class="r">${t('f_' + f)}</p>`).join('')}${R.idx != null ? `<h2>${t('todo')}</h2><ol>${g.map(x => `<li><b>${esc(L(x.d.name))} (+${fmt(x.g, 1)})</b>. ${esc(L(x.d.act))}</li>`).join('')}</ol>` : ''}
  ${TIERS.map(x => `<h2>${L(x.name)}: ${fmt(R.T[x.id].s)}</h2><table><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr>${IND.filter(d => d.tier === x.id).map(d => { const a = R.r[d.id], e = S.e[d.id] || {}; return `<tr><td>${esc(L(d.name))}</td><td>${a.st === 'ok' ? fmt(a.x, d.dp) + ' ' + esc(unit(d)) : a.st === 'na' ? 'N/A: ' + esc(L(a.why)) : '–'}</td><td>${a.st === 'ok' ? fmt(a.s) : '–'}</td><td>${e.t ? L(EVID.find(z => z[0] === e.t)?.[2] || ['', '']) : '–'}</td><td>${esc([e.ref, e.date].filter(Boolean).join(', ')) || '–'}</td></tr>`; }).join('')}</table>`).join('')}
  <p style="margin-top:18px">${en ? 'Self-assessment with the Inquira Lab estate metrics form. Not an MSPO, RSPO or EUDR certificate. Some thresholds are provisional.' : 'Penilaian kendiri menggunakan borang metrik ladang Inquira Lab. Bukan sijil MSPO, RSPO atau EUDR. Sebahagian ambang masih sementara.'}</p>`;
}
function report() { return DOC(`${S.v.name || ''} ${S.v.year || ''}`, reportBody()); }

/* ---------- PDF ---------- */
function loadScript(src) {
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = src; s.onload = res; s.onerror = rej;
    document.head.appendChild(s);
  });
}

async function savePdf(html, filename) {
  let lib = window.html2pdf;
  if (!lib) {
    try {
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js');
      lib = window.html2pdf;
    } catch (e) { lib = null; }
  }
  if (!lib) {
    // sandaran: buka tetingkap baharu dan guna cetakan pelayar (Simpan sebagai PDF)
    const w = window.open('', '_blank');
    if (!w) return tell('dlNo');
    w.document.write(html); w.document.close(); w.focus();
    setTimeout(() => { try { w.print(); } catch (e) {} }, 500);
    tell('dl');
    return;
  }
  const holder = document.createElement('div');
  holder.style.cssText = 'position:absolute;left:-12000px;top:0;width:794px;background:#fff';
  holder.innerHTML = html;
  document.body.appendChild(holder);
  try {
    await lib().set({
      margin: [10, 10, 10, 10],
      filename: filename,
      image: { type: 'jpeg', quality: 0.96 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
      pagebreak: { mode: ['avoid-all', 'css', 'legacy'] }
    }).from(holder).save();
    tell('dl');
  } catch (e) {
    tell('dlNo');
  } finally {
    holder.remove();
  }
}

const t2 = a => L(a);
function annex() { // meaning, how to fill in, example and sources for every box, numbered references
  const ids = [], no = r => { if (!ids.includes(r)) ids.push(r); return ids.indexOf(r) + 1; }, H = ['record', 'mean', 'fill', 'eg'].map(k => k === 'record' ? (S.lang === 'en' ? 'Record' : 'Rekod') : t(k));
  const row = (k, l) => { const h = HELP[k]; return `<tr><td><b>${esc(L(l))}</b></td><td>${esc(L(h[0]))}${h[3].length ? ' [' + h[3].map(no).join(', ') + ']' : ''}</td><td>${esc(L(h[1]))}</td><td>${esc(L(h[2]))}</td></tr>`; };
  const tab = (n, rows) => `<h2>${n}</h2><table class="g"><tr>${H.map(h => `<th>${h}</th>`).join('')}</tr>${rows}</table>`;
  const b = tab(t('prof'), PROFILE.map(p => row(p.k, p.l)).join('')) + TIERS.map(x => tab(L(x.name), IND.filter(d => d.tier === x.id).flatMap(d => d.in.map(i => row(i[0], i[2]))).join(''))).join('') + tab(S.lang === 'en' ? 'Evidence' : 'Bukti', row('_t', X.ev) + row('_r', X.ref) + row('_d', X.date));
  return `<h1 style="break-before:page;margin-top:30px">${t('guideF')}</h1>${b}<h2>${t('refs')}</h2><ol>${ids.map(r => `<li>${esc(REFS[r][0])} ${esc(REFS[r][1])}</li>`).join('')}</ol>`;
}
function blank() {
  const en = S.lang === 'en', H = en ? ['Record', 'Unit', 'Figure', 'Evidence no. and date'] : ['Rekod', 'Unit', 'Angka', 'No. bukti dan tarikh'], tr = (l, u) => `<tr><td>${esc(L(l))}</td><td>${esc(uName(u))}</td><td class="x"></td><td class="x"></td></tr>`, hd = `<tr>${H.map(h => `<th>${h}</th>`).join('')}</tr>`;
  return DOC(t('blankF'), `<h1>${t('h1')}</h1><p>${t('blankF')}</p><h2>${t('prof')}</h2><table>${hd}${PROFILE.map(p => tr(p.l, p.u)).join('')}</table>${TIERS.map(x => `<h2>${L(x.name)}</h2><table>${hd}${IND.filter(d => d.tier === x.id).map(d => `<tr><th colspan="4">${esc(L(d.name))}</th></tr>${d.in.map(i => tr(i[2], i[1])).join('')}`).join('')}</table>`).join('')}${annex()}`);
}

/* ---------- wiring ---------- */
function intro() {
  const has = !S.sample && !!(S.v.name || S.v.year || Object.keys(S.e || {}).length);
  $('view').innerHTML = `<div class="sec"><h2>${t('introT')}</h2><p style="max-width:70ch">${t('introP')}</p>
  <p style="max-width:70ch">${t('introSteps')}</p>
  <p style="max-width:70ch">${t('introBlank')}</p>
  <div class="acts" style="margin-top:22px"><button class="go" data-start="1">${has ? t('introContinue') : t('introStart')}</button></div></div>`;
}
function draw(top) {
  document.documentElement.lang = S.lang; $('h1').textContent = t('h1'); $('tag').textContent = t('tag'); $('lms').setAttribute('aria-pressed', S.lang === 'ms'); $('len').setAttribute('aria-pressed', S.lang === 'en');
  const locked = !S.started || !S.done;
  $('fnav').innerHTML = ['form', 'res', 'wts', 'how'].map(k => {
    const dis = (k === 'res' || k === 'wts') && locked;
    return `<button role="tab" id="n_${k}" data-tab="${k}" aria-selected="${S.tab === k}" ${dis ? 'disabled' : ''} title="${dis ? t('introLocked') : ''}">${t(k)}</button>`;
  }).join('');
  if ($('sample')) { $('sample').hidden = !S.sample || !S.started; $('sampleT').textContent = t('smp'); }
  if ($('start')) $('start').textContent = t('start');
  if (!S.started && S.tab !== 'how') { $('view').innerHTML = ''; intro(); if ($('side')) $('side').hidden = true; store(); if (top) scrollTo(0, 0); return; }
  if ($('side')) $('side').hidden = false;
  ({ form, res: results, wts: weights, how: method })[S.tab](); side(); store(); if (top) scrollTo(0, 0);
}
const setLang = l => { S.lang = l; draw(); }; $('lms').onclick = () => setLang('ms'); $('len').onclick = () => setLang('en');
if ($('start')) $('start').onclick = () => { S = { ...S, ...fresh(), sample: false, started: true, done: false, reached: 0, tab: 'form', step: 0, plan: [] }; draw(true); const f = $('f_name'); if (f) f.focus(); };
document.addEventListener('keydown', ev => { if (ev.key === 'Escape') closeInfo(true); });
document.addEventListener('input', ev => { const d = ev.target.dataset;
  if (d.k && ev.target.tagName !== 'SELECT') { S.v[d.k] = ev.target.value; live(); store(); }
  else if (d.e && d.p !== 'na') { (S.e[d.e] ||= {})[d.p] = ev.target.value; live(); store(); }
  else if (d.j) { const i = +d.j; S.judge[i] = -ev.target.value; $('jo_' + i).textContent = jt(PAIRS[i], S.judge[i]); $('jcr').textContent = crText(ahp([S.judge])); store(); } });
document.addEventListener('change', ev => { const d = ev.target.dataset, id = ev.target.id;
  if (d.k && ev.target.tagName === 'SELECT') { S.v[d.k] = ev.target.value; draw(); $(id)?.focus(); }
  else if (d.p === 'na') { (S.e[d.e] ||= {}).na = ev.target.checked; draw(); $(id)?.focus(); }
  else if (d.plan) { S.plan = ev.target.checked ? [...S.plan, d.plan] : S.plan.filter(x => x !== d.plan); $('proj').textContent = fmt(projected(evaluate(S, W()))); store(); } });
document.addEventListener('click', ev => { const b = ev.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.info) return openInfo(b); if (d.shut) return closeInfo(true);
  if (d.start) { S.started = true; S.tab = 'form'; draw(true); }
  else if (d.done) { S.done = true; S.tab = 'res'; draw(true); }
  else if (d.step) { S.step = +d.step; S.reached = Math.max(S.reached, +d.step); S.tab = 'form'; draw(true); }
  else if (d.tab) { if ((d.tab === 'res' || d.tab === 'wts') && (!S.started || !S.done)) return; S.tab = d.tab; draw(true); }
  else if (d.mode) { if (d.mode === 'ahp' && !S.experts.length) return tell('needE'); S.mode = d.mode; draw(); }
  else if (d.open) { const r = structuredClone(S.saved[+d.open]), old = structuredClone({ v: S.v, e: S.e, sample: S.sample }); Object.assign(S, r, { sample: false, tab: 'form', step: 0, plan: [] }); draw(true); tell(`${r.v.name} ${r.v.year}`, () => { Object.assign(S, old); draw(); }); }
  else if (d.del) { const i = +d.del, r = S.saved[i]; S.saved.splice(i, 1); draw(); tell(`${r.v.name} ${r.v.year}`, () => { S.saved.splice(i, 0, r); draw(); }); }
  else if (d.do) DO[d.do](); });
const gate = fn => (typeof window.inqGate === 'function' ? window.inqGate(fn) : fn());
const DO = {
  report: () => gate(() => savePdf(DOC(`${S.v.name || ''} ${S.v.year || ''}`, reportBody()), slug() + '-laporan.pdf')),
  csv: () => gate(() => save(slug() + '.csv', csv(), 'text/csv')),
  addE: () => { S.experts.push([...S.judge]); S.judge = [0, 0, 0, 0, 0, 0]; S.mode = 'ahp'; draw(true); }, rmE: () => { S.experts.pop(); if (!S.experts.length) S.mode = 'eq'; draw(); }
};
$('file').onchange = async ev => { const f = ev.target.files[0]; ev.target.value = ''; if (!f) return; let o; try { o = JSON.parse(await f.text()); } catch {} const c = o?.app === KEY && tidy(o); if (!c) return tell('badF'); const old = S; S = { ...c, lang: S.lang, tab: 'form', step: 0 }; draw(true); tell(f.name, () => { S = old; draw(); }); };
const boot = d => { let o = d && d.v ? d : null; if (!o) try { o = JSON.parse(localStorage.getItem(KEY)); } catch {} S = tidy(o) || S; draw(); };
const hot = window.claude?.hot; hot?.snapshot?.(() => S); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
