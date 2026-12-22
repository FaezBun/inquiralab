/* ---------- hub ---------- */
        const BCARD=[['/sustainability','inquiraSustainability','Plantation sustainability observatory: trade flows, weather and water balance, EUDR, market rules and a four-tier metric framework.','#0f3d2e','Open the observatory'],
         ['/farm','inquiraFarm','Free farm greenhouse gas calculator and net zero planner, with corporate licences for branded reports and EUDR checks.','#1f6b4f','Measure a farm'],
         ['/iot','inquiraIOT','Low-cost solar sensors, camera and manual protocols for regenerative metrics, rolled into one index, with an estate dashboard and alerts.','#0e7490','See the kits'],
         ['/farmdoc','inquiraFarmDoc','Weekly data-backed briefs by researchers, an academy for SLR, bibliometrics and MSPO/ESG, and sponsor slots.','#b23a0a','Read the briefs'],
         ['https://ojs.inquiralab.com','inquiraJournals','Open access, peer-reviewed journals on plantation science and sustainability, run on OJS.','#0b4f8a','See the journals']];
        $('brandCards').innerHTML=BCARD.map(c=>`<a class="brandc" href="${c[0]}"${/^https?:/.test(c[0])?' target="_blank" rel="noopener"':''} style="background:${c[3]}"><h3>${c[1]}</h3><p>${c[2]}</p><span>${c[4]} →</span></a>`).join('');
