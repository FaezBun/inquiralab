/* Inquira Lab — shared helpers */
const $=i=>document.getElementById(i);
const C={dark:'#0A2B20',forest:'#1C3C31',sage:'#81B29A',sage2:'#5E8F78',sand:'#F2CC8F',sand2:'#D9A85C',terra:'#E07A5F',terra2:'#B4552F',gray:'#717275',line:'#E3DFCC',white:'#ffffff'};
const fmt=(x,d=1)=>Number(x).toLocaleString('en-MY',{maximumFractionDigits:d,minimumFractionDigits:d});
let rnd=s=>()=>((s=Math.imul(48271,s)%2147483647)&0x7fffffff)/2147483647;
/* ---------- generic SVG chart ---------- */
        function chart(svg,o){const draw=()=>{const W=svg.clientWidth||300,H=svg.clientHeight||170,m={l:34,r:8,t:8,b:20};
         const x=d3.scaleLinear().domain([0,o.y.length-1]).range([m.l,W-m.r]);
         const lo=o.min??d3.min(o.y),hi=o.max??d3.max(o.y);const y=d3.scaleLinear().domain([Math.min(0,lo)<0?lo:o.zero?0:lo-(hi-lo)*.1,hi+(hi-lo)*.1||1]).nice().range([H-m.b,m.t]);
         const s=d3.select(svg);s.selectAll('*').remove();
         s.append('g').attr('transform',`translate(${m.l},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-(W-m.l-m.r))).call(g=>{g.select('.domain').remove();g.selectAll('line').attr('stroke',C.line)});
         const step=Math.ceil(o.y.length/6);
         s.append('g').attr('transform',`translate(0,${H-m.b})`).call(d3.axisBottom(x).tickValues(d3.range(0,o.y.length,step)).tickFormat(i=>o.lab[i]).tickSize(0)).call(g=>g.select('.domain').attr('stroke',C.line));
         if(o.type==='bar'){const bw=Math.max(1,(W-m.l-m.r)/o.y.length-2);
          s.append('g').selectAll('rect').data(o.y).join('rect').attr('x',(d,i)=>x(i)-bw/2).attr('width',bw).attr('y',d=>y(Math.max(0,d))).attr('height',d=>Math.abs(y(d)-y(0))).attr('fill',d=>d<0&&o.neg?o.neg:o.c);}
         else{s.append('path').attr('d',d3.area().x((d,i)=>x(i)).y0(y(y.domain()[0])).y1(d=>y(d))(o.y)).attr('fill',o.c).attr('opacity',.12);
          s.append('path').attr('d',d3.line().x((d,i)=>x(i)).y(d=>y(d))(o.y)).attr('fill','none').attr('stroke',o.c).attr('stroke-width',2);}
         (o.refs||[]).forEach(([v,c])=>{s.append('line').attr('x1',m.l).attr('x2',W-m.r).attr('y1',y(v)).attr('y2',y(v)).attr('stroke',c).attr('stroke-dasharray','4 3');s.append('text').attr('x',W-m.r).attr('y',y(v)-3).attr('text-anchor','end').style('fill',c).text(v)});
         if(o.cur!=null){s.append('line').attr('x1',x(o.cur)).attr('x2',x(o.cur)).attr('y1',m.t).attr('y2',H-m.b).attr('stroke',C.terra).attr('stroke-width',1.5)}
        };svg._draw=draw;draw();if(!svg._ro){svg._ro=new ResizeObserver(()=>svg._draw());svg._ro.observe(svg)}}
