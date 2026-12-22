/* EUDR readiness page. Data: /config/eudr.json (edit the JSON, not this file). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const link = (u, t) => u ? `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>` : esc(t);
  const fmtDate = iso => new Date(iso + 'T00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});

  const ASSET_V = window.INQ_EUDR_ASSET_V || '';
  const CONFIG_URL = '/config/eudr.json' + (ASSET_V ? '?v=' + ASSET_V : '');
  fetch(CONFIG_URL)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => { $('eudrLead').textContent = 'EUDR data could not be loaded. Please refresh or try again later.'; });

  function init(D) {
    // visitor's local date, as YYYY-MM-DD
    const n = new Date();
    const today = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
    const dates = D.dates.slice().sort((a, b) => a.date.localeCompare(b.date));
    const next = dates.find(e => e.date >= today);

    $('eudrTl').innerHTML = dates.map(e =>
      `<div class="${e === next ? 'now' : ''}"><b>${fmtDate(e.date)}: ${link(e.source_url, e.title)}</b>${esc(e.detail)}</div>`).join('');

    if (next) {
      const days = Math.round((new Date(next.date + 'T00:00') - new Date(today + 'T00:00')) / 864e5);
      const when = days === 0 ? 'today' : `in ${days} day${days === 1 ? '' : 's'}`;
      $('eudrLead').textContent = `${next.title} ${when}. ${D.covered}`;
    } else {
      $('eudrLead').textContent = `All key dates have passed. ${D.covered}`;
    }

    const src = $('eudrSrc');
    if (src) src.innerHTML = 'Sources: ' + D.sources.map(s => link(s.url, s.label)).join(' · ') +
      `. Last reviewed ${fmtDate(D.last_reviewed)}. Check the MPOC hub for the latest changes before advising clients.`;

    const Q = D.checklist;
    $('eudrChk').innerHTML = Q.map(q =>
      `<label><input type="checkbox" id="eq_${esc(q.id)}"><span><b>${esc(q.title)}</b><small>${esc(q.detail)}</small></span></label>`).join('');

    function score() {
      const done = Q.filter(q => $('eq_' + q.id).checked);
      const gaps = Q.filter(q => !$('eq_' + q.id).checked);
      $('eudrScore').textContent = Math.round(done.length / Q.length * 100) + '%';
      $('eudrGap').innerHTML = gaps.length
        ? '<p style="margin:.6em 0 .2em;font-weight:600">Close these gaps first</p>' + gaps.slice(0, 3).map(q => `<div>• ${esc(q.title)}</div>`).join('')
        : '<p>All items in place. Ask Inquira for an independent evidence review.</p>';
    }
    $('eudrChk').onchange = score;
    score();
  }
})();
