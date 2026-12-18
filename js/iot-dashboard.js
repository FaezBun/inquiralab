        const NODES=[['N01','Block 3, mineral soil',275,75,0],['N02','Block 7, slope',290,170,1],['N03','Block 9, near river buffer',75,260,2],['N04','Block 12, peat edge',385,255,3]];
        const IOT=NODES.map((n,ni)=>{const r=rnd(500+ni*31);const o={sm15:[],sm45:[],vpd:[],rain:[],bat:[]};let m15=32-ni*3,m45=36-ni*2,b=4.05;
         for(let h=0;h<168;h++){const hr=h%24,day=Math.max(0,Math.sin((hr-6)/12*Math.PI));const rn=(hr>14&&hr<19&&r()<.12)?r()*14:0;
          m15=Math.max(8,Math.min(45,m15+rn*.6-.09-day*.12-(ni===1?.05:0)));m45=Math.max(15,Math.min(45,m45+rn*.15-.03));b=Math.max(3.2,b+(day>.3?.006:-.004)-(ni===3?.0015:0));
          o.sm15.push(+m15.toFixed(1));o.sm45.push(+m45.toFixed(1));o.vpd.push(+(0.3+day*1.9*(.8+r()*.4)).toFixed(2));o.rain.push(+rn.toFixed(1));o.bat.push(+b.toFixed(2))}
         if(ni===2){for(let h=150;h<168;h++){['sm15','sm45','vpd','rain','bat'].forEach(k=>o[k][h]=null)}}
         return o});
        const last=(a)=>{for(let i=a.length-1;i>=0;i--)if(a[i]!=null)return [a[i],i];return [null,-1]};
        const ALR=ni=>{const d=IOT[ni],out=[];const [s15,i15]=last(d.sm15);const [bt]=last(d.bat);const mv=Math.max(...d.vpd.filter(x=>x!=null).slice(-24));
         if(i15<167)out.push([C.terra2,'Node offline',`No data for ${167-i15} hours. Check the gateway link or battery.`]);
         if(s15<20)out.push([C.terra2,'Water stress at 15 cm',`Soil moisture ${s15}% is below the 20% threshold.`]);
         if(mv>2)out.push([C.sand2,'High VPD',`Peak ${mv} kPa in the last 24 h; stomata likely closing at midday.`]);
         if(bt<3.4)out.push([C.sand2,'Low battery',`${bt} V. Clean the solar panel or replace cells.`]);
         if(ni===3)out.push([C.terra2,'Tamper: lid opened','Reed switch triggered at 02:14 last night. Ask the patrol to check Block 12.']);
         if(ni===1)out.push([C.sand2,'Rat activity up','Camera at bait station counted 23 rat visits in 3 nights, up from 9.']);
         return out};
        const stat=ni=>{const a=ALR(ni);return a.some(x=>x[0]===C.terra2)?C.terra2:a.length?C.sand2:C.sage2};
        let sel=0;
        function estate(){const svg=$('estate');const W=svg.clientWidth||500,H=340,sx=W/460,sy=H/320;
         const blk=[];for(let i=0;i<4;i++)for(let j=0;j<3;j++)blk.push(`<rect class="blk" x="${(20+i*105)*sx}" y="${(20+j*95)*sy}" width="${100*sx}" height="${90*sy}" rx="6"/><text x="${(28+i*105)*sx}" y="${(38+j*95)*sy}">Block ${j*4+i+1}</text>`);
         svg.innerHTML=blk.join('')+`<path d="M0 ${300*sy} C ${150*sx} ${270*sy}, ${300*sx} ${330*sy}, ${W} ${290*sy}" stroke="#2f6fa8" stroke-width="8" fill="none" opacity=".6"/>`+
         NODES.map((n,i)=>`<g data-n="${i}" style="cursor:pointer"><circle cx="${n[2]*sx}" cy="${n[3]*sy}" r="${i===sel?16:12}" fill="${stat(i)}" stroke="#fff" stroke-width="3"/><text x="${n[2]*sx+18}" y="${n[3]*sy+4}" style="fill:var(--ink);font-weight:600;font-size:13px">${n[0]}</text></g>`).join('');}
        function iot(){estate();
         $('nodes').innerHTML=NODES.map((n,i)=>`<button class="node ${i===sel?'sel':''}" data-n="${i}"><span class="dot" style="background:${stat(i)}"></span><b>${n[0]}</b><br><small>${n[1]}</small></button>`).join('');
         const d=IOT[sel];$('nodeT').textContent=NODES[sel][0]+' · '+NODES[sel][1];
         $('nodeK').innerHTML=[['Soil 15 cm',last(d.sm15)[0],'%'],['Soil 45 cm',last(d.sm45)[0],'%'],['VPD',last(d.vpd)[0],'kPa'],['Battery',last(d.bat)[0],'V']].map(k=>`<div class="kpi"><span>${k[0]}</span><b>${k[1]??'–'}</b><small>${k[2]}</small></div>`).join('');
         const a=ALR(sel);$('alerts').innerHTML=a.length?a.map(x=>`<div class="alert"><span class="dot" style="background:${x[0]};margin-top:6px"></span><span><b>${x[1]}</b><br>${x[2]}</span></div>`).join(''):'<p>No alerts. All readings within range.</p>';
         const lab=d3.range(168).map(h=>{const t=new Date();t.setHours(t.getHours()-167+h);return t.getDate()+'/'+(t.getMonth()+1)});
         const IC=[['Soil moisture 15 cm (%)','sm15',C.sage2,[[20,C.terra2]]],['Soil moisture 45 cm (%)','sm45',C.sage,[]],['VPD (kPa)','vpd',C.terra,[[2,C.sand2]]],['Rain (mm/hour)','rain',C.dark,[]],['Battery (V)','bat',C.gray,[[3.4,C.terra2]]]];
         $('iotCharts').innerHTML=IC.map(c=>`<div class="ch"><h4>${c[0]}</h4><svg id="i_${c[1]}"></svg></div>`).join('');
         IC.forEach(c=>{const y=d[c[1]].map(v=>v??NaN);const ok=y.filter(v=>!isNaN(v));chart($('i_'+c[1]),{y:y.map(v=>isNaN(v)?ok[ok.length-1]:v),lab,type:c[1]==='rain'?'bar':'line',c:c[2],zero:c[1]==='rain',refs:c[3]})});}
        $('nodes').onclick=e=>{const b=e.target.closest('[data-n]');if(!b)return;sel=+b.dataset.n;iot()};
        $('estate').onclick=e=>{const g=e.target.closest('[data-n]');if(!g)return;sel=+g.dataset.n;iot()};
        new ResizeObserver(()=>estate()).observe($('estate'));
        iot();
