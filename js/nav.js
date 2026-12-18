/* Inquira Lab — shared navbar behaviour (active states, sub pages, crop). */
(function () {
  const norm = p => (p || '/').replace(/\/index\.html$/, '').replace(/\/$/, '') || '/';
  const path = norm(location.pathname);

  const SUBS = {
    hub:  [['/', 'Home']],
    sus:  [['/sustainability', 'Observatory'], ['/sustainability/trade', 'Market & trade'], ['/sustainability/weather', 'Weather'], ['/sustainability/eudr', 'EUDR'], ['/sustainability/markets', 'Market requirements'], ['/sustainability/metrics', 'Metrics'], ['/sustainability/crops', 'Crops'], ['/sustainability/data', 'Data sources']],
    farm: [['/farm', 'Overview'], ['/farm/ghg', 'GHG calculator'], ['/farm/netzero', 'Net zero']],
    iot:  [['/iot', 'Overview'], ['/iot/metrics', 'Regenerative metrics'], ['/iot/dashboard', 'Live dashboard'], ['/iot/kits', 'Modules & packages'], ['/iot/roadmap', 'Roadmap']],
    doc:  [['/farmdoc', 'Briefs'], ['/farmdoc/academy', 'Academy'], ['/farmdoc/sponsors', 'Sponsors']],
    jnl:  [['/journals', 'Journals']]
  };
  const NAMES = { hub: '', sus: 'inquiraSustainability', farm: 'inquiraFarm', iot: 'inquiraIOT', doc: 'inquiraFarmDoc', jnl: 'inquiraJournals' };

  let prod = 'hub';
  if (path.indexOf('/sustainability') === 0) prod = 'sus';
  else if (path.indexOf('/farm') === 0) prod = 'farm';
  else if (path.indexOf('/iot') === 0) prod = 'iot';
  else if (path.indexOf('/farmdoc') === 0) prod = 'doc';
  else if (path.indexOf('/journals') === 0) prod = 'jnl';

  document.querySelectorAll('#brands a').forEach(a => a.classList.toggle('on', a.dataset.b === prod));

  const tag = document.getElementById('brandName');
  if (tag) tag.textContent = NAMES[prod] ? '· ' + NAMES[prod] : '';

  const nav = document.getElementById('nav');
  if (nav) {
    nav.innerHTML = SUBS[prod].map(([u, n]) => `<a href="${u}">${n}</a>`).join('');
    nav.querySelectorAll('a').forEach(a => a.classList.toggle('on', norm(a.getAttribute('href')) === path));
  }

  const cropWrap = document.getElementById('cropWrap');
  if (cropWrap) cropWrap.style.display = prod === 'sus' ? '' : 'none';

  const crop = document.getElementById('crop');
  if (crop) crop.addEventListener('change', () => {
    if (crop.value !== 'palm') {
      const v = crop.value;
      crop.value = 'palm';
      location.href = '/sustainability/crops?crop=' + encodeURIComponent(v);
    }
  });
})();
