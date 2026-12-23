/* Market requirements page. Data: /config/markets.json (edit the JSON, not this file). */
(function () {
  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const PILL = {in_force: 'p-in', applies: 'p-soon', pending: 'p-pend'};
  const fmtDate = iso => new Date(iso + 'T00:00').toLocaleDateString('en-GB', {day: 'numeric', month: 'short', year: 'numeric'});

  const ASSET_V = window.INQ_MARKETS_ASSET_V || '';
  const CONFIG_URL = '/config/markets.json' + (ASSET_V ? '?v=' + ASSET_V : '');
  fetch(CONFIG_URL)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(init)
    .catch(() => { $('mktT').innerHTML = '<tbody><tr><td>Market data could not be loaded. Please refresh or try again later.</td></tr></tbody>'; });

  function init(D) {
    const rows = D.rows;
    const markets = ['All', ...new Set(rows.map(r => r.market))];
    let active = 'All';

    $('mktF').innerHTML = markets.map(m => `<button data-m="${esc(m)}" class="${m === active ? 'on' : ''}" aria-pressed="${m === active}">${esc(m)}</button>`).join('');

    function draw() {
      const list = rows.filter(r => active === 'All' || r.market === active);
      $('mktT').innerHTML =
        '<thead><tr><th>Market</th><th>Requirement</th><th>What the exporter needs</th><th>Status</th><th>Source</th></tr></thead><tbody>' +
        list.map(r => `<tr>
          <td>${esc(r.market)}</td>
          <td><b>${esc(r.requirement)}</b></td>
          <td>${esc(r.needs)}</td>
          <td><span class="pill ${PILL[r.status] || 'p-pend'}">${esc(r.status_label)}</span></td>
          <td><a href="${esc(r.source_url)}" target="_blank" rel="noopener">${esc(r.source_label || 'Official text')}</a><br><small>${r.reviewed_on ? 'Reviewed ' + fmtDate(r.reviewed_on) + (r.basis ? '. ' + esc(r.basis) : '') : 'Not yet reviewed'}</small></td>
        </tr>`).join('') + '</tbody>';
    }

    $('mktF').onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      active = b.dataset.m;
      [...$('mktF').children].forEach(x => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', String(on)); });
      draw();
    };

    // last review date = oldest reviewed_on across rows (a row never reviewed means no overall date)
    const dates = rows.map(r => r.reviewed_on);
    const note = $('mktNote');
    if (note) {
      const base = 'Summary for orientation only. Status as understood in Dec 2026; confirm each rule with the regulator text before client advice.';
      note.textContent = dates.every(Boolean)
        ? `${base} All rows last reviewed on or after ${fmtDate(dates.slice().sort()[0])}.`
        : `${base} ${dates.filter(Boolean).length} of ${rows.length} rows reviewed so far.`;
    }
    draw();
  }
})();
