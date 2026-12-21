const EXN = { MY: 'Malaysia', ID: 'Indonesia' };
let ex = 'MY';

const EU27 = ['European Union', 'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia', 'Lithuania', 'Luxembourg', 'Malta', 'Netherlands', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden'];
const isEU = d => EU27.includes(d);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => /^https:\/\//.test(u || '') ? u : '';
const loadJSON = url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });

function corridorsOf(doc, e, year) {
  const y = +(year ?? doc.exporters[e].latest);
  return doc.series.filter(s => s.exporter === e && s.year === y).sort((a, b) => b.volume_t - a.volume_t);
}
function yearMeta(doc, e, year) {
  const m = doc.exporters[e];
  return Object.assign({ name: m.name, origin: m.origin, year: +(year ?? m.latest) }, m.years[String(year ?? m.latest)]);
}
const euShare = ym => ym.total_exports_t ? ym.eu_t / ym.total_exports_t * 100 : null;

/* sample badges removed — live data is shown without a sample tag */
const SAMPLE_PILL = '';

function sourceBox(doc, extra) {
  const url = safeUrl(doc.source_url);
  const src = url ? `<a href="${esc(url)}" target="_blank" rel="noopener" style="display:inline">${esc(doc.source)}</a>` : esc(doc.source);
  const upd = doc.updated_at ? new Date(doc.updated_at).toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
  return `<p class="demo srcbox">${doc.is_sample ? SAMPLE_PILL + ' ' : ''}Source: ${src}. Licence: ${esc(doc.licence)}.${extra ? ' ' + esc(extra) : ''}${upd ? ` Updated ${esc(upd)}.` : ''}</p>`;
}

function csvLink(filename, rows, label = 'Download CSV') {
  const cell = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const url = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  return `<a class="dl" style="color:inherit;text-decoration:underline;white-space:nowrap" href="${url}" download="${esc(filename)}">${esc(label)}</a>`;
}
