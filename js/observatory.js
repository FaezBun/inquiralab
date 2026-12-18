/* Observatory page: exporter switch, corridor rows, globe, tiles */
$('gctl').innerHTML=Object.keys(EXN).map(k=>`<button data-e="${k}" class="${k===ex?'on':''}">${EXN[k]}</button>`).join('');
        function corrRows(){const f=Object.entries(FLOW[ex]).sort((a,b)=>b[1]-a[1]);const mx=f[0][1];const tot=d3.sum(f,d=>d[1]);
         $('corr').innerHTML=f.slice(0,8).map(([d,v])=>`<div class="obs-row"><span>${d}</span><div class="t"><i style="width:${v/mx*100}%"></i></div><em>${fmt(v,2)} Mt</em></div>`).join('');
         $('homeKpi').innerHTML=[['Exports mapped',fmt(tot,1),'Mt'],['Corridors',f.length,''],['Top-3 share',fmt(d3.sum(f.slice(0,3),d=>d[1])/tot*100,0),'%']].map(k=>`<div class="kpi"><span>${k[0]}</span><b>${k[1]}</b><small>${k[2]}</small></div>`).join('');}
        $('gctl').onclick=e=>{const b=e.target.closest('button');if(!b)return;ex=b.dataset.e;[...$('gctl').children].forEach(x=>x.classList.toggle('on',x===b));corrRows();drawGlobe&&drawGlobe();};
        corrRows();

/* ---------- globe ---------- */
        let drawGlobe=null;
        fetch('/land.json').then(r=>r.json()).then(topo=>{
         const land=topojson.feature(topo,topo.objects.land);const svg=d3.select('#globe');const proj=d3.geoOrthographic().rotate([-85,-12]).clipAngle(90);const path=d3.geoPath(proj);const grat=d3.geoGraticule10();
         drawGlobe=()=>{const el=$('globe');const W=el.clientWidth,H=el.clientHeight;proj.translate([W/2,H/2]).scale(Math.min(W,H)/2.2);svg.selectAll('*').remove();
          svg.append('path').datum({type:'Sphere'}).attr('d',path).attr('fill',C.dark).attr('stroke','#ffffff30');
          svg.append('path').datum(grat).attr('d',path).attr('fill','none').attr('stroke','#ffffff14');
          svg.append('path').datum(land).attr('d',path).attr('fill',C.sage).attr('stroke','#B9D6C6').attr('stroke-width',.4);
          const f=Object.entries(FLOW[ex]);const mx=d3.max(f,d=>d[1]);const o=PORT[ex];
          svg.append('g').selectAll('path').data(f).join('path').attr('d',([d])=>path({type:'LineString',coordinates:[o,DEST[d]]})).attr('fill','none').attr('stroke',C.terra).attr('stroke-linecap','round').attr('stroke-width',([,v])=>1+v/mx*7).attr('opacity',.85);
          const vis=c=>d3.geoDistance(c,[-proj.rotate()[0],-proj.rotate()[1]])<Math.PI/2;
          f.filter(([d])=>vis(DEST[d])).forEach(([d,v])=>{const p=proj(DEST[d]);svg.append('circle').attr('cx',p[0]).attr('cy',p[1]).attr('r',2+v/mx*5).attr('fill',C.sand);svg.append('text').attr('x',p[0]+7).attr('y',p[1]+4).style('fill','#fff').style('font-size','12px').text(d)});
          if(vis(o)){const p=proj(o);svg.append('circle').attr('cx',p[0]).attr('cy',p[1]).attr('r',6).attr('fill','#fff').attr('stroke',C.terra).attr('stroke-width',3)}};
         drawGlobe();new ResizeObserver(()=>drawGlobe()).observe($('globe'));
         let spin=!matchMedia('(prefers-reduced-motion:reduce)').matches;
         svg.call(d3.drag().on('start',()=>spin=false).on('drag',e=>{const r=proj.rotate();proj.rotate([r[0]+e.dx*.4,Math.max(-60,Math.min(60,r[1]-e.dy*.4))]);drawGlobe()}));
         d3.timer(()=>{if(spin){const r=proj.rotate();proj.rotate([r[0]+.12,r[1]]);drawGlobe()}});
        }).catch(()=>{$('globe').outerHTML='<p style="padding:20px">Globe could not load.</p>'});

/* ---------- home tiles ---------- */
        const TILES=[['/sustainability/weather','Weather & water balance','Estate forecasts, evapotranspiration and the water deficit that drives yield two years later.'],['/farm/ghg','GHG calculator','Screen an estate and mill footprint by source, with every IPCC factor visible.'],['/sustainability/eudr','EUDR readiness','Key dates, Malaysia\'s standard-risk status and a supplier self-check.'],['/sustainability/metrics','Metric framework','Landscape, regenerative, circular and custodian indicators traced to their data.']];
        $('tiles').innerHTML=TILES.map(t=>`<a class="custom-block custom-block-bg" href="${t[0]}"><h3>${t[1]}</h3><p style="margin:0">${t[2]}</p></a>`).join('');
