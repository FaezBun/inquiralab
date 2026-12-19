/* ---------- Metrics ---------- */
const TIERS = [
    ['Landscape-level approach', 'The estate in its catchment and jurisdiction.', C.dark, [
        ['Forest cover change, 5 km buffer', 'GFW (open)'],
        ['HCV/HCS area protected (%)', 'Estate maps'],
        ['Riparian buffer compliance (%)', 'Drone/GIS'],
        ['Fire hotspots per 1,000 ha', 'NASA FIRMS (open)'],
        ['Peat water table (cm)', 'Inquira IoT'],
        ['Smallholders MSPO-certified in district (%)', 'MPOCC']
    ], 72],
    ['Regenerative agriculture', 'Soil, water and biology on the planted area.', C.sage2, [
        ['Soil organic carbon (%)', 'Lab tests'],
        ['Ground and legume cover (%)', 'Field survey'],
        ['Soil moisture stability', 'Inquira IoT'],
        ['Nitrogen use efficiency (kg FFB/kg N)', 'Estate records'],
        ['Pesticide toxicity load', 'Estate records'],
        ['Yield gap to site potential (%)', 'MPOB + estate']
    ], 61],
    ['Circular economy', 'What leaves the mill comes back as value.', C.sage, [
        ['EFB returned to field (%)', 'Mill records'],
        ['POME methane captured (%)', 'Mill records'],
        ['Biogas power (kWh/t FFB)', 'Mill meter'],
        ['Water use (m³/t FFB)', 'Mill meter'],
        ['Replanting biomass retained (%)', 'Estate records'],
        ['Residue sold or reused (%)', 'Mill records']
    ], 48],
    ['Environment custodian', 'Stewardship and people beyond compliance.', C.terra, [
        ['GHG intensity (t CO₂e/t CPO)', 'Inquira calculator'],
        ['Biodiversity monitoring effort', 'Camera traps'],
        ['Wildlife conflict incidents', 'Estate log'],
        ['Grievances resolved in 60 days (%)', 'Grievance log'],
        ['Living wage gap (%)', 'Payroll + DOSM'],
        ['Smallholder net income per ha', 'Survey + MPOB prices'],
        ['Community outreach hours', 'Estate log']
    ], 55]
];

/* Mock/draft overrides per estate (pending formal metrics data & formulae) */
const ESTATE_MOCK_SCORES = {
    'alor-gajah': [72, 61, 48, 55],
    'kluang': [74, 64, 52, 58],
    'kuala-pilah': [68, 59, 46, 54],
    'kuala-selangor': [65, 62, 50, 57],
    'miri': [70, 58, 45, 53]
};

const tiersEl = $('tiers');
if (tiersEl) {
    tiersEl.innerHTML = TIERS.map((t, i) =>
        `<div class="tier" style="background:${t[2]};margin-left:${i * 3}%"><div><h3>${i + 1}. ${t[0]}</h3><p>${t[1]}</p></div><ul>${t[3].map((x) => `<li>${x[0]} <span style="opacity:.75">· ${x[1]}</span></li>`).join('')}</ul></div>`
    ).join('');
}

function renderScorecard(estateKey) {
    const fallback = TIERS.map((t) => t[4]);
    const scores = ESTATE_MOCK_SCORES[estateKey] || fallback;

    const scoreEl = $('score');
    if (scoreEl) {
        scoreEl.innerHTML = TIERS.map((t, idx) => {
            const val = Number.isFinite(scores[idx]) ? scores[idx] : t[4];
            return `<div class="obs-row"><span>${t[0].split(' ')[0]}</span><div class="t"><i style="width:${val}%;background:${t[2]}"></i></div><em>${val}/100</em></div>`;
        }).join('');
    }

    const idxEl = $('sIdx');
    if (idxEl) {
        const s0 = Number.isFinite(scores[0]) ? scores[0] : TIERS[0][4];
        const s1 = Number.isFinite(scores[1]) ? scores[1] : TIERS[1][4];
        const s2 = Number.isFinite(scores[2]) ? scores[2] : TIERS[2][4];
        const s3 = Number.isFinite(scores[3]) ? scores[3] : TIERS[3][4];
        idxEl.textContent = Math.round(s0 * 0.3 + s1 * 0.25 + s2 * 0.25 + s3 * 0.2) + '/100';
    }
}

const selectEl = $('estateSelect') || document.getElementById('estateSelect');
if (selectEl) {
    renderScorecard(selectEl.value);
    selectEl.addEventListener('change', (e) => renderScorecard(e.target.value));
} else {
    renderScorecard('alor-gajah');
}