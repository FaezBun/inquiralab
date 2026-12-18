/* ---------- trade charts (sample) ---------- */
        {const r=rnd(7);const mon=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];const lab=d3.range(24).map(i=>mon[i%12]+(i<12?' 25':' 26'));
         let p=4100,pr=[],xp=[],st=[];for(let i=0;i<24;i++){p+= (r()-.5)*260;pr.push(Math.round(p));xp.push(+(1.1+r()*.5+(i%12>7?.2:0)).toFixed(2));st.push(+(1.5+Math.sin(i/2)*.4+r()*.2).toFixed(2))}
         const TC=[['CPO price (RM/tonne)',pr,'line',C.terra],['Palm oil exports (Mt/month)',xp,'bar',C.sage2],['End-month stocks (Mt)',st,'line',C.dark]];
         $('tradeCharts').innerHTML=TC.map((c,i)=>`<div class="ch"><h4>${c[0]}</h4><svg id="tc${i}"></svg></div>`).join('');
         TC.forEach((c,i)=>chart($('tc'+i),{y:c[1],lab,type:c[2],c:c[3],zero:c[2]==='bar'}));}

        /* ---------- export corridor table with exporter switch ---------- */
        const sw=document.createElement('div');sw.className='btns';sw.style.margin='0 0 10px';
        sw.innerHTML=Object.keys(EXN).map(k=>`<button data-e="${k}" class="${k===ex?'on':''}">${EXN[k]}</button>`).join('');
        $('corrTable').parentNode.before(sw);
        function corrTable(){const f=Object.entries(FLOW[ex]).sort((a,b)=>b[1]-a[1]);const tot=d3.sum(f,d=>d[1]);
         $('corrTable').innerHTML='<thead><tr><th>Exporter</th><th>Destination</th><th>Volume (Mt)</th><th>Share</th><th>EUDR applies</th></tr></thead><tbody>'+f.map(([d,v])=>`<tr><td>${EXN[ex]}</td><td>${d}</td><td>${fmt(v,2)}</td><td>${fmt(v/tot*100,1)}%</td><td>${['Netherlands','Spain'].includes(d)?'Yes':'No'}</td></tr>`).join('')+'</tbody>';}
        sw.onclick=e=>{const b=e.target.closest('button');if(!b)return;ex=b.dataset.e;[...sw.children].forEach(x=>x.classList.toggle('on',x===b));corrTable()};
        corrTable();
