/* ---------- weather (sample) ---------- */
        const SITES=[['Alor Gajah, Melaka',2.38,102.21],['Kluang, Johor',2.03,103.32],['Kuala Pilah, N. Sembilan',2.74,102.25],['Kuala Selangor, Selangor',3.34,101.25],['Miri, Sarawak',4.4,113.99]];
        $('site').innerHTML=SITES.map((s,i)=>`<option value="${i}">${s[0]} (${s[1]}, ${s[2]})</option>`).join('');
        let kind='daily';
        const today=new Date();
        function wx(){const si=+$('site').value;const r=rnd(101+si*17);const n=kind==='daily'?14:72;const W={et:[],rain:[],rh:[],t:[],wind:[],sol:[]};const lab=[];
         for(let i=0;i<n;i++){if(kind==='daily'){const d=new Date(today);d.setDate(d.getDate()+i);lab.push(d.getDate()+'/'+(d.getMonth()+1));
          const wet=r()<.65;W.rain.push(+(wet?r()*14*(si===4?1.4:1):r()*.6).toFixed(1));W.et.push(+(3.6+r()*2.3-(wet?.6:0)).toFixed(2));W.rh.push(+(80+r()*15).toFixed(1));W.t.push(+(24.3+r()*2.4).toFixed(1));W.wind.push(+(.7+r()*1.1).toFixed(2));W.sol.push(+(6+r()*17).toFixed(1));}
         else{const h=(today.getHours()+i)%24;lab.push(String(h).padStart(2,'0')+'h');const day=Math.max(0,Math.sin((h-6)/12*Math.PI));
          W.et.push(+(day*.55*(.7+r()*.3)).toFixed(2));W.rain.push(+(h>14&&h<19&&r()<.3?r()*5:0).toFixed(1));W.rh.push(+(95-day*35-r()*5).toFixed(1));W.t.push(+(23.5+day*8+r()).toFixed(1));W.wind.push(+(.8+day*1.5+r()*.8).toFixed(2));W.sol.push(Math.round(day*850*(.6+r()*.4)));}}
         return {W,lab,n};}
        const WDEF=[['et','ETo','mm/day','mm/hr',C.sage2,'line'],['rain','Rainfall','mm/day','mm',C.dark,'bar'],['rh','Relative humidity','%','%',C.sage,'line'],['t','Temperature','°C','°C',C.terra,'line'],['wind','Wind speed','m/s','m/s',C.gray,'line'],['sol','Solar radiation','MJ/m²/day','W/m²',C.sand2,'line']];
        let WX;
        function wRender(){WX=wx();$('wSlide').max=WX.n-1;if(+$('wSlide').value>WX.n-1)$('wSlide').value=0;
         $('wCharts').innerHTML=WDEF.map(d=>`<div class="ch"><h4>${d[1]} (${kind==='daily'?d[2]:d[3]})</h4><svg id="w_${d[0]}"></svg></div>`).join('');wStep();
         const bal=[];let c=0;WX.W.rain.forEach((r,i)=>{c+=r-(kind==='daily'?WX.W.et[i]:WX.W.et[i]);bal.push(+c.toFixed(1))});
         chart($('wDef'),{y:bal,lab:WX.lab,type:'bar',c:C.sage2,neg:C.terra2});}
        function wStep(){const i=+$('wSlide').value;
         $('wKpi').innerHTML=WDEF.map(d=>`<div class="kpi"><span>${d[1]}</span><b>${fmt(WX.W[d[0]][i],d[0]==='sol'&&kind==='hourly'?0:1)}</b><small>${kind==='daily'?d[2]:d[3]}</small></div>`).join('');
         $('wDate').textContent=WX.lab[i]+(kind==='daily'?' (daily)':' (hourly, MYT)');
         WDEF.forEach(d=>chart($('w_'+d[0]),{y:WX.W[d[0]],lab:WX.lab,type:d[5],c:d[4],zero:d[0]==='rain'||d[0]==='et',cur:i,refs:d[0]==='et'?(kind==='daily'?[[5.5,C.terra2],[4.8,C.sand2]]:[[.55,C.terra2],[.45,C.sand2]]):[]}));}
        $('site').onchange=wRender;$('wSlide').oninput=wStep;
        $('kind').onclick=e=>{const b=e.target.closest('button');if(!b)return;kind=b.dataset.k;[...$('kind').children].forEach(x=>x.classList.toggle('on',x===b));wRender()};
        const ENSO=[['JJA 2026',-0.1],['JAS 2026',0.1],['ASO 2026',0.3],['SON 2026',0.5]];
        $('enso').innerHTML=ENSO.map(([s,v])=>`<div class="obs-row"><span>${s}</span><div class="t"><i style="width:${Math.abs(v)/2*100}%;background:${v>=.5?C.terra2:v<=-.5?C.dark:C.sage2}"></i></div><em>${v>0?'+':''}${v.toFixed(1)}</em></div>`).join('')+'<p style="font-size:14px;margin:.4em 0 0">At or above +0.5 °C for five overlapping seasons is El Niño. Dry El Niño years cut Malaysian FFB yield with a lag of about a year.</p>';

wRender();

/* ---------- MVP extensions (draft / mock) ---------- */
const ENSO_STRIP = [
  ['ONI', '+0.5 °C', 'Watch'],
  ['RONI', '+0.4 °C', 'Neutral'],
  ['Niño 3.4', '+0.6 °C', 'Draft'],
  ['IOD', '+0.2 °C', 'Neutral']
];

const MET_7DAY = [
  ['Hari 1', 'Ribut petir', '25–33 °C', 'Draft'],
  ['Hari 2', 'Hujan setempat', '25–32 °C', 'Draft'],
  ['Hari 3', 'Berawan', '26–34 °C', 'Draft'],
  ['Hari 4', 'Hujan petang', '24–32 °C', 'Draft'],
  ['Hari 5', 'Cerah / berawan', '26–34 °C', 'Draft'],
  ['Hari 6', 'Ribut petir', '25–32 °C', 'Draft'],
  ['Hari 7', 'Hujan setempat', '25–33 °C', 'Draft']
];

function wbMockBySite(si) {
  const presets = [
    { d30: -42,  d60: -95,  d90: -140, rain30: 118 }, // Alor Gajah - Watch
    { d30: -185, d60: -260, d90: -340, rain30: 26  }, // Kluang - Dry
    { d30: 18,   d60: 5,    d90: -20,  rain30: 175 }, // Kuala Pilah - Normal
    { d30: -88,  d60: -162, d90: -210, rain30: 84  }, // Kuala Selangor - Watch
    { d30: 64,   d60: 112,  d90: 90,   rain30: 240 }  // Miri - Normal
  ];
  const p = presets[si] || presets[0];
  let status = 'Normal', cls = 'p-sample', adv = 'Imbangan air terkawal; teruskan pemantauan hujan ladang dan sensor tanah.';
  if (p.d30 < -150 || p.d60 < -150 || p.rain30 < 30) {
    status = 'Dry';
    cls = 'p-warn';
    adv = 'Defisit ketara (draf): utamakan penjimatan air, sungkupan pelepah, dan semak blok berisiko tinggi.';
  } else if (p.d30 < 0 || p.d60 < 0 || p.d90 < 0) {
    status = 'Watch';
    cls = 'p-draft';
    adv = 'Amaran awal (draf): pantau baki 30/60/90 hari dan selaraskan jadual pemeriksaan saliran.';
  }
  return { ...p, status, cls, adv };
}

function renderMvpExtensions() {
  const si = +$('site').value || 0;
  const isoDate = today.toISOString().slice(0, 10);

  if ($('ensoStrip')) {
    $('ensoStrip').innerHTML = ENSO_STRIP.map(([k, v, st]) =>
      `<div class="kpi"><span>${k}</span><b>${v}</b><small>${st} (mock)</small></div>`
    ).join('');
  }
  if ($('ensoAnalogue')) {
    $('ensoAnalogue').textContent = 'Rujukan sejarah (mock): episod 2015/16 menunjukkan tekanan hasil sawit menyusul selepas defisit berpanjangan.';
  }

  const wb = wbMockBySite(si);
  if ($('wbStatus')) {
    $('wbStatus').textContent = `${wb.status} · Draft`;
    $('wbStatus').className = `pill ${wb.cls}`;
  }
  if ($('wbDataDate')) {
    $('wbDataDate').textContent = `Data rujukan: ${isoDate} (mock)`;
  }
  if ($('wbWindows')) {
    $('wbWindows').innerHTML = [
      ['30 hari', wb.d30],
      ['60 hari', wb.d60],
      ['90 hari', wb.d90]
    ].map(([lbl, val]) =>
      `<div class="kpi"><span>${lbl}</span><b>${val > 0 ? '+' : ''}${val} mm</b><small>Mock balance</small></div>`
    ).join('');
  }
  if ($('wbAdvisory')) {
    $('wbAdvisory').textContent = wb.adv;
  }

  if ($('metForecast')) {
    $('metForecast').innerHTML = MET_7DAY.map(([day, cond, temp, tag]) =>
      `<div class="card" style="padding:12px"><strong>${day}</strong><div class="note">${cond}</div><div>${temp}</div><small class="demo">${tag}</small></div>`
    ).join('');
  }
  if ($('tgLink')) {
    $('tgLink').textContent = `Telegram bot · ${SITES[si][0]} (draft)`;
  }
}

const _origWRender = wRender;
wRender = function () {
  _origWRender();
  renderMvpExtensions();
};
renderMvpExtensions();