const firstDate='2023-01-01';
function lastClosedDate(now=new Date()){
 const local=new Date(now.getTime()+8*3600000);
 if(local.getUTCHours()*60+local.getUTCMinutes()<810)local.setUTCDate(local.getUTCDate()-1);
 return local.toISOString().slice(0,10);
}
function validDay(s){return /^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s)}
function historicalSignals(bars,start,end,mode){
 const hits=[],points=[],closes=bars.map(b=>b.c);
 let days=0;
 for(let i=0;i<bars.length;i++){
  const b=bars[i];
  if(b.date>end)break;
  if(i>=7){
   const k=i-2,window=bars.slice(i-7,i+1);
   const high=bars[k].h===Math.max(...window.map(x=>x.h)),low=bars[k].l===Math.min(...window.map(x=>x.l));
   if(high!==low){
    const value=high?bars[k].h:bars[k].l,last=points.at(-1),point={high,value,k};
    if(last?.high!==high){points.push(point);if(points.length>4)points.shift()}
    else if(high?value>=last.value:value<=last.value)points[points.length-1]=point;
   }
  }
  if(b.date<start)continue;
  days++;
  if(b.v<500||i<19)continue;
  const last20=closes.slice(i-19,i+1),ma20=avg(last20);
  const base={date:b.date,close:b.c,volume:b.v};
  if(mode==='all'||mode==='floor'){
   const band=ma20-2*Math.sqrt(avg(last20.map(x=>(x-ma20)**2)));
   const volumeBase=avg(bars.slice(i-5,i).map(x=>x.v));
   if(bars.length>=25&&b.c<=band&&volumeBase>0&&b.v>=2*volumeBase)
    hits.push({...base,type:'地板股',band,distance:(b.c-band)/band*100,ratio:b.v/volumeBase});
  }
  if(mode==='floor'||bars.length<70||i<59||points.length<4)continue;
  const [a,f,d,e]=points,long=e.high;
  if(mode!=='all'&&mode!==(long?'long':'short'))continue;
  const prev=bars[i-1],gain=(b.c-prev.c)/prev.c,body=b.c-b.o;
  if(!crossesPreviousExtreme(!long,b.c,prev)||prev.v<=0||b.v/prev.v<1.3||i-e.k>30)continue;
  const swing=bars.slice(e.k+1,i+1),ma60=avg(closes.slice(i-59,i+1));
  const H=long?e.value:d.value,L=long?d.value:e.value;
  if(long){
   if(H<=f.value||L<=a.value||swing.some(x=>x.c<L)||(H-Math.min(...swing.map(x=>x.l)))/H<.03||prev.c>=H||prev.c>closes[i-2]||gain<.01||body<=0||b.h-b.c>1.2*body||!(b.c>ma20&&ma20>ma60))continue;
  }else{
   if(L>=f.value||H>=a.value||swing.some(x=>x.c>H)||(Math.max(...swing.map(x=>x.h))-L)/L<.03||prev.c<=L||prev.c<closes[i-2]||-gain<.01||body>=0||b.c-b.l>1.2*(-body)||!(b.c<ma20&&ma20<ma60))continue;
  }
  hits.push({...base,type:long?'回後買上漲':'彈後空下跌',gain:gain*100,H,L,distance:100*(long?b.c-L:H-b.c)/b.c,ratio:b.v/prev.v});
 }
 return {hits,days};
}
async function historicalBatch(m,ids,u){
 const start=u.searchParams.get('start'),end=u.searchParams.get('end'),mode=u.searchParams.get('strategy');
 if(!validDay(start)||!validDay(end)||start<firstDate||start>end||end>lastClosedDate()||!['all','long','short','floor'].includes(mode)||ids.length>8)return Response.json({error:'查詢日期或策略無效'},{status:400});
 const period1=Date.parse(firstDate)/1000-28800,period2=Date.parse(end)/1000+57600;
 const results=await Promise.all(ids.map(async code=>{
  try{
   const url='https://query1.finance.yahoo.com/v8/finance/chart/'+code+(m==='tse'?'.TW':'.TWO')+'?interval=1d&period1='+period1+'&period2='+period2;
   const r=(await json(url)).chart.result[0],raw=r.indicators.quote[0],adjusted=r.indicators.adjclose[0].adjclose;
   const bars=r.timestamp.flatMap((t,i)=>{
    const scale=adjusted[i]/raw.close[i];
    if(![raw.open[i],raw.close[i],raw.high[i],raw.low[i],scale].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(raw.volume[i]))return [];
    return [{date:new Date((t+28800)*1000).toISOString().slice(0,10),c:adjusted[i],o:raw.open[i]*scale,h:raw.high[i]*scale,l:raw.low[i]*scale,v:raw.volume[i]/1000}];
   });
   if(!bars.length)throw Error();
   return {code,...historicalSignals(bars,start,end,mode)};
  }catch{return {code,error:true}}
 }));
 return Response.json(results);
}
