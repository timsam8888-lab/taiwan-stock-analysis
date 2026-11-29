const chartDialog = $('stock-chart');
const chartStatus = $('chart-status');
const chartPlot = $('chart-plot');
let chartRequest;
chartDialog.addEventListener('close', () => chartRequest?.abort());

async function openStockChart(stock) {
 const request = new AbortController();
 chartRequest?.abort();
 chartRequest = request;
 $('chart-title').textContent = stock.code + ' ' + stock.name;
 chartPlot.replaceChildren();
 chartStatus.textContent = '正在載入日線行情…';
 if (!chartDialog.open) chartDialog.showModal();
 try {
  const params = new URLSearchParams({market:stock.market, ids:stock.code});
  const {bars} = await api('/stock-chart?' + params, {signal:request.signal});
  if (request.signal.aborted) return;
  if (!bars.length) {
   chartStatus.textContent = '這檔股票目前沒有可用的日線資料。';
   return;
  }
  drawStockChart(bars);
  chartStatus.textContent = bars[0].date + ' 至 ' + bars.at(-1).date + ' · Yahoo Finance 日線，行情可能延遲';
 } catch {
  if (!request.signal.aborted) chartStatus.textContent = '暫時無法讀取日線行情。請關閉圖表後重新點選股票。';
 }
}

function drawStockChart(bars) {
 const width=840, height=420, left=76, right=width-18;
 const priceTop=20, priceBottom=276, volumeTop=303, volumeBottom=378;
 const high=Math.max(...bars.map(b=>b.high)), low=Math.min(...bars.map(b=>b.low));
 const span=high-low || Math.max(high*.02,.01);
 const top=high+span*.06, bottom=low-span*.06;
 const maxVolume=Math.max(1,...bars.map(b=>b.volume));
 const step=(right-left)/bars.length, body=Math.min(10,step*.68);
 const x=i=>left+step*(i+.5);
 const y=price=>priceTop+(top-price)/(top-bottom)*(priceBottom-priceTop);
 const ns='http://www.w3.org/2000/svg';
 function svg(tag, attrs, label) {
  const element=document.createElementNS(ns,tag);
  for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
  if (label) element.textContent=label;
  return element;
 }
 const chart=svg('svg',{viewBox:'0 0 '+width+' '+height,role:'img','aria-label':'日 K 線、5 日均線、20 日均線與成交量'});
 const grid='#d9e3e6', ink='#465b62';
 for (let i=0;i<5;i++) {
  const price=top-i*(top-bottom)/4, yy=y(price);
  chart.append(svg('line',{x1:left,y1:yy,x2:right,y2:yy,stroke:grid}),
   svg('text',{x:left-8,y:yy+4,'text-anchor':'end',fill:ink,'font-size':13},price.toLocaleString('zh-TW',{maximumFractionDigits:2})));
 }
 chart.append(svg('text',{x:8,y:volumeTop+12,fill:ink,'font-size':13},'成交量'),
  svg('line',{x1:left,y1:volumeBottom,x2:right,y2:volumeBottom,stroke:grid}));
 bars.forEach((bar,i)=>{
  const xx=x(i), color=bar.close>=bar.open?'#b62736':'#147154';
  const candleY=y(Math.max(bar.open,bar.close)), barHeight=bar.volume/maxVolume*(volumeBottom-volumeTop);
  const group=svg('g',{});
  group.append(svg('title',{},bar.date+'　開 '+bar.open+'　高 '+bar.high+'　低 '+bar.low+'　收 '+bar.close+'　量 '+bar.volume.toLocaleString('zh-TW')+' 股'),
   svg('line',{x1:xx,y1:y(bar.high),x2:xx,y2:y(bar.low),stroke:color}),
   svg('rect',{x:xx-body/2,y:candleY,width:body,height:Math.max(1,Math.abs(y(bar.open)-y(bar.close))),fill:color}),
   svg('rect',{x:xx-body/2,y:volumeBottom-barHeight,width:body,height:barHeight,fill:color,opacity:.7}));
  chart.append(group);
 });
 for (const [days,color] of [[5,'#2563eb'],[20,'#a65708']]) {
  const points=bars.slice(days-1).map((_,i)=>{
   const mean=bars.slice(i,i+days).reduce((sum,b)=>sum+b.close,0)/days;
   return x(i+days-1)+','+y(mean);
  });
  chart.append(svg('polyline',{points:points.join(' '),fill:'none',stroke:color,'stroke-width':2}));
 }
 const ticks=[...new Set([0,Math.floor((bars.length-1)/3),Math.floor((bars.length-1)*2/3),bars.length-1])];
 ticks.forEach((i,j)=>chart.append(svg('text',{x:x(i),y:404,'text-anchor':j===0?'start':j===ticks.length-1?'end':'middle',fill:ink,'font-size':13},bars[i].date)));
 const crosshair=svg('g',{'pointer-events':'none',visibility:'hidden','aria-hidden':'true'});
 const guide={stroke:'#465b62','stroke-width':1,'stroke-dasharray':'4 3'};
 const vertical=svg('line',{...guide,y1:priceTop,y2:volumeBottom});
 const horizontal=svg('line',{...guide,x1:left,x2:right});
 const priceBadge=svg('g',{});
 const priceText=svg('text',{x:left-8,y:4,'text-anchor':'end',fill:'white','font-size':13});
 priceBadge.append(svg('rect',{x:2,y:-10,width:left-2,height:20,rx:3,fill:'#163d44'}),priceText);
 const dateBadge=svg('g',{});
 const dateText=svg('text',{y:404,'text-anchor':'middle',fill:'white','font-size':13});
 dateBadge.append(svg('rect',{x:-44,y:389,width:88,height:21,rx:3,fill:'#163d44'}),dateText);
 crosshair.append(vertical,horizontal,priceBadge,dateBadge);
 chart.append(crosshair);

 const formatPrice=new Intl.NumberFormat('zh-TW',{minimumFractionDigits:2,maximumFractionDigits:2});
 function hideCrosshair() {
  crosshair.setAttribute('visibility','hidden');
 }
 chart.addEventListener('pointerleave',hideCrosshair);
 chart.addEventListener('pointercancel',hideCrosshair);
 function moveCrosshair(event) {
  const matrix=chart.getScreenCTM();
  if (!matrix) return;
  const point=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
  if (point.x<left || point.x>right || point.y<priceTop || point.y>volumeBottom) {
   hideCrosshair();
   return;
  }
  const index=Math.min(bars.length-1,Math.floor((point.x-left)/step));
  const xx=x(index);
  vertical.setAttribute('x1',xx);
  vertical.setAttribute('x2',xx);
  dateBadge.setAttribute('transform','translate('+Math.max(left+44,Math.min(right-44,xx))+' 0)');
  dateText.textContent=bars[index].date;
  const close=bars[index].close, closeY=y(close);
  horizontal.setAttribute('y1',closeY);
  horizontal.setAttribute('y2',closeY);
  priceBadge.setAttribute('transform','translate(0 '+closeY+')');
  priceText.textContent=formatPrice.format(close);
  crosshair.setAttribute('visibility','visible');
 }
 chart.addEventListener('pointermove',moveCrosshair);
 chart.addEventListener('pointerdown',moveCrosshair);
 chartPlot.append(chart);
}
