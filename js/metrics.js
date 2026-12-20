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

const METRICS_WEIGHT_CONFIG = {
    scheme: 'equal-25-oecd-jrc-draft',
    baseWeights: [0.25, 0.25, 0.25, 0.25],
    scenarios: {
        'baseline': { label: 'Baseline (25/25/25/25)', deltaIndex: null, deltaFactor: 1 },
        'tier0-up': { label: 'Tier 1 +10% (normalized)', deltaIndex: 0, deltaFactor: 1.1 },
        'tier0-down': { label: 'Tier 1 -10% (normalized)', deltaIndex: 0, deltaFactor: 0.9 },
        'tier1-up': { label: 'Tier 2 +10% (normalized)', deltaIndex: 1, deltaFactor: 1.1 },
        'tier2-up': { label: 'Tier 3 +10% (normalized)', deltaIndex: 2, deltaFactor: 1.1 },
        'tier3-up': { label: 'Tier 4 +10% (normalized)', deltaIndex: 3, deltaFactor: 1.1 }
    }
};

/* Mock/draft overrides per estate (pending formal metrics data & formulae) */
const ESTATE_MOCK_SCORES = {
    'alor-gajah': [72, 61, 48, 55],
    'kluang': [74, 64, 52, 58],
    'kuala-pilah': [68, 59, 46, 54],
    'kuala-selangor': [65, 62, 50, 57],
    'miri': [70, 58, 45, 53]
};

let activeScenarioKey = 'baseline';

function getNormalizedWeights(scenarioKey) {
    const base = METRICS_WEIGHT_CONFIG.baseWeights.slice();
    const sc = METRICS_WEIGHT_CONFIG.scenarios[scenarioKey] || METRICS_WEIGHT_CONFIG.scenarios.baseline;

    if (sc.deltaIndex !== null && Number.isInteger(sc.deltaIndex)) {
        base[sc.deltaIndex] = Math.max(0, base[sc.deltaIndex] * sc.deltaFactor);
    }

    const sum = base.reduce((a, b) => a + b, 0) || 1;
    return base.map((w) => w / sum);
}

function computeWeightedIndex(scores, weights) {
    const total = TIERS.reduce((acc, t, idx) => {
        const val = Number.isFinite(scores[idx]) ? scores[idx] : t[4];
        return acc + val * weights[idx];
    }, 0);
    return Math.round(total);
}

function getRankings(weights) {
    const entries = Object.entries(ESTATE_MOCK_SCORES).map(([key, scores]) => ({
        key,
        index: computeWeightedIndex(scores, weights)
    }));
    entries.sort((a, b) => b.index - a.index || a.key.localeCompare(b.key));
    return entries.map((e) => e.key);
}

function syncSensitivityButtons() {
    const box = document.getElementById('sensBtns');
    if (!box) return;
    [...box.querySelectorAll('button')].forEach((btn) => {
        const active = btn.dataset.s === activeScenarioKey;
        btn.classList.toggle('on', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.style.appearance = 'none';
        btn.style.border = '0';
        btn.style.borderRight = '1px solid #cbd5e1';
        btn.style.padding = '6px 11px';
        btn.style.font = 'inherit';
        btn.style.fontSize = '13px';
        btn.style.fontWeight = active ? '600' : '500';
        btn.style.background = active ? '#14532d' : 'transparent';
        btn.style.color = active ? '#fff' : '#0f172a';
        btn.style.cursor = 'pointer';
    });
}

const tiersEl = $('tiers');
if (tiersEl) {
    tiersEl.innerHTML = TIERS.map((t, i) =>
        `<div class="tier" style="background:${t[2]};margin-left:${i * 3}%"><div><h3>${i + 1}. ${t[0]}</h3><p>${t[1]}</p></div><ul>${t[3].map((x) => `<li>${x[0]} <span style="opacity:.75">· ${x[1]}</span></li>`).join('')}</ul></div>`
    ).join('');
}

function renderScorecard(estateKey) {
    const fallback = TIERS.map((t) => t[4]);
    const scores = ESTATE_MOCK_SCORES[estateKey] || fallback;
    const weights = getNormalizedWeights(activeScenarioKey);
    const pct = weights.map((w) => Math.round(w * 100));

    const scoreEl = $('score');
    if (scoreEl) {
        scoreEl.innerHTML = TIERS.map((t, idx) => {
            const val = Number.isFinite(scores[idx]) ? scores[idx] : t[4];
            return `<div class="obs-row"><span>${t[0].split(' ')[0]} (${pct[idx]}%)</span><div class="t"><i style="width:${val}%;background:${t[2]}"></i></div><em>${val}/100</em></div>`;
        }).join('');
    }

    const idxEl = $('sIdx');
    if (idxEl) {
        idxEl.textContent = computeWeightedIndex(scores, weights) + '/100';
    }

    const noteEl = document.getElementById('sNote');
    if (noteEl) {
        const sc = METRICS_WEIGHT_CONFIG.scenarios[activeScenarioKey];
        noteEl.textContent = `Active weights (${sc.label}): ${pct[0]}% landscape, ${pct[1]}% regenerative, ${pct[2]}% circular, ${pct[3]}% custodian. Mock draft config (AHP pending post-MVP).`;
    }

    const rankNoteEl = document.getElementById('sensRankNote');
    if (rankNoteEl) {
        const baseOrder = getRankings(METRICS_WEIGHT_CONFIG.baseWeights);
        const curOrder = getRankings(weights);
        const changed = baseOrder.some((k, i) => k !== curOrder[i]);
        rankNoteEl.textContent = activeScenarioKey === 'baseline'
            ? 'Sensitivity check: baseline equal-weight ranking.'
            : changed
                ? `Sensitivity check (±10%): estate ranking CHANGED vs baseline (${curOrder.join(' > ')}).`
                : 'Sensitivity check (±10%): estate ranking UNCHANGED vs baseline.';
    }
}

const selectEl = $('estateSelect') || document.getElementById('estateSelect');
const sensBtnsEl = document.getElementById('sensBtns');

if (sensBtnsEl) {
    sensBtnsEl.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-s]');
        if (!btn) return;
        activeScenarioKey = btn.dataset.s;
        syncSensitivityButtons();
        renderScorecard(selectEl ? selectEl.value : 'alor-gajah');
    });
}

syncSensitivityButtons();

if (selectEl) {
    renderScorecard(selectEl.value);
    selectEl.addEventListener('change', (e) => renderScorecard(e.target.value));
} else {
    renderScorecard('alor-gajah');
}