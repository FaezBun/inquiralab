/* inquiraFarmDoc — briefs, academy and sponsors (shared across the three pages). */
const ARTS = [['Climate', 'ENSO is warming again: what a 2027 El Niño would mean for FFB yield in 2028', 'Water deficit history from NASA POWER and MPOB yield by state.'], ['EUDR', 'EUDR applies on 30 December: the five documents a smallholder group needs', 'Checklist mapped to MSPO 2.0 evidence.'], ['Carbon', 'POME methane is the cheapest tonne of carbon in palm oil', 'Calculator runs for three mill sizes, with capture costs.'], ['Landscape', 'Riparian buffers: how much carbon and biodiversity do they really hold?', 'Review of recent studies and what MSPO asks.'], ['Livelihoods', 'Who pays for regenerative practice? Yield gaps and smallholder cash flow', 'Links to the social equity themes raised by industry workshops in 2026.'], ['Market', 'India, China, EU: where Malaysian palm oil went this year and why', 'MPOB export tables and World Bank prices.']];
const cats = ['All', ...new Set(ARTS.map(a => a[0]))];
let dc = 'All';
const arts = () => { const el = $('arts'); if (!el) return; el.innerHTML = ARTS.filter(a => dc === 'All' || a[0] === dc).map(a => `<div class="art"><span class="pill p-pend">${a[0]}</span><h3>${a[1]}</h3><p style="margin:0">${a[2]}</p><small>Inquira Lab research team · 5 min read</small></div>`).join('') };

if ($('docF')) {
  $('docF').innerHTML = cats.map(c => `<button data-c="${c}" class="${c === dc ? 'on' : ''}">${c}</button>`).join('');
  $('docF').onclick = e => { const b = e.target.closest('button'); if (!b) return; dc = b.dataset.c; [...$('docF').children].forEach(x => x.classList.toggle('on', x === b)); arts() };
  arts();
}

if ($('courses')) $('courses').innerHTML = [['SLR & Bibliometric Bootcamp', '3 days', 'Search, screen and map a literature with PRISMA and bibliometric software; leave with a draft review protocol.', 'RM350 to 600 (academic) · RM1,200 to 2,500 (corporate)'], ['MSPO 2.0 and ESG for estate executives', '1 day', 'Principles, evidence files and the links to EUDR and buyer questionnaires.', 'RM1,200 to 2,500'], ['Farm GHG accounting with inquiraFarm', 'Half day', 'Run the calculator on your own estate data and read the result.', 'RM350 to 600']].map(c => `<div class="tierp"><h3>${c[0]}</h3><span class="pill p-in" style="align-self:flex-start">${c[1]}</span><p style="margin:0">${c[2]}</p><b>${c[3]}</b></div>`).join('');

if ($('spons')) $('spons').innerHTML = [['Brief sponsor', 'RM5,000 a year', 'Name on the weekly brief and archive page.'], ['Index sponsor', 'RM10,000 a year', 'Name on the Inquira Sustainability Index page and annual report.'], ['Webinar partner', 'RM15,000 a year', 'Co-host four webinars; name on recordings.']].map(s => `<div class="tierp"><h3>${s[0]}</h3><div class="price">${s[1]}</div><p style="margin:0">${s[2]}</p></div>`).join('');
