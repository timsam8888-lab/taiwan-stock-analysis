const cache=new Map();
async function json(url,ttl=0){
 const saved=cache.get(url);
 if(saved&&saved.end>Date.now())return saved.data;
 const res=await fetch(url,{signal:AbortSignal.timeout(14000),headers:{Accept:'application/json','User-Agent':'Mozilla/5.0'}});
 if(!res.ok)throw Error('行情來源回應 '+res.status);
 const data=await res.json();
 if(ttl){if(cache.size>120)cache.delete(cache.keys().next().value);cache.set(url,{end:Date.now()+ttl,data});}
 return data;
}
function companyName(row){
 const candidates=[row['公司簡稱'],row.CompanyAbbreviation,row.CompanyNameAbbreviation,row.SecuritiesCompanyName,row.SecurityName,row.Name,row['公司名稱'],row.CompanyName];
 return candidates.find(name=>typeof name==='string'&&/\p{Script=Han}/u.test(name))?.trim()||'';
}
const marketNames=new Map();
async function loadNames(m){
 const names=new Map((await universe(m,true).catch(()=>[])).filter(row=>row.name).map(row=>[row.code,row.name]));
 if(!names.size){
  const url=m==='tse'?'https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL':'https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes';
  for(const row of await json(url,3600000)){
   const code=String(row.Code??row.SecuritiesCompanyCode??row.SecuritiesCode??'').trim(),name=companyName(row);
   if(name)names.set(code,name);
  }
 }
 return names;
}
function namesForMarket(m){
 const saved=marketNames.get(m);
 if(saved&&saved.until>Date.now())return saved.pending;
 const entry={until:Date.now()+3600000};
 entry.pending=loadNames(m).catch(()=>new Map()).then(names=>{
  if(!names.size)entry.until=Date.now()+60000;
  entry.names=names.size?names:(saved?.names||names);
  return entry.names;
 });
 marketNames.set(m,entry);
 return entry.pending;
}
async function universe(m,details=false){
 const listed=m==='tse';
 const primary=listed?'https://openapi.twse.com.tw/v1/opendata/t187ap03_L':'https://www.tpex.org.tw/openapi/v1/mopsfin_t187ap03_O';
 const codeOf=r=>String(r['公司代號']??r.SecuritiesCompanyCode??r.SecuritiesCode??r.Code??r.CompanyCode??'').trim();
 let rows;
 try{
  rows=await json(primary,3600000);
  if(!Array.isArray(rows)||!rows.some(r=>/^\d{4}$/.test(codeOf(r))))throw Error('市場名單無效');
 }catch(error){
  if(listed)throw error;
  rows=await json('https://www.tpex.org.tw/openapi/v1/tpex_mainboard_daily_close_quotes',3600000);
 }
 const codes=rows.map(codeOf).filter(x=>/^\d{4}$/.test(x));
 if(!codes.length)throw Error('市場名單無法讀取');
 if(details)return rows.map(r=>{
 const key=Object.keys(r).find(k=>k.includes('實收資本')||(/paid/i.test(k)&&/capital/i.test(k)));
 const num=Number(String(r[key]??'').replaceAll(',',''));
 return {code:codeOf(r),name:companyName(r),capital:num>0?num/1e8:null};
 }).filter(r=>/^\d{4}$/.test(r.code));
 return codes;
}
function quoteUrl(m,ids){
 const keys=ids.map(x=>m+'_'+x+'.tw').join('|');
 return 'https://mis.twse.com.tw/stock/api/getStockInfo.jsp?json=1&delay=0&ex_ch='+encodeURIComponent(keys);
}
const observedTrades=new Map();
function parseQuote(r,market){
 const q={code:r.c,name:r.n,p:+r.z,o:+r.o,h:+r.h,l:+r.l,y:+r.y,v:+r.v,date:r.d,time:r.t};
 const key=market+':'+q.code;
 const previous=observedTrades.get(key);
 const stamp=q.date+' '+q.time;
 if(!/^\d{8} \d{2}:\d{2}:\d{2}$/.test(stamp)||!(q.v>0))return q;
 if(q.p>0&&Number.isFinite(q.p)){
  q.tradeTime=q.time;
  if(!previous||stamp>=previous.stamp){
   if(observedTrades.size>=5000&&!previous)observedTrades.delete(observedTrades.keys().next().value);
   observedTrades.set(key,{stamp,date:q.date,time:q.time,p:q.p,v:q.v});
  }
 }else if(previous?.date===q.date&&previous.stamp<=stamp&&previous.v===q.v&&previous.p>=q.l&&previous.p<=q.h){
  q.p=previous.p;
  q.tradeTime=previous.time;
 }
 return q;
}
function invalidFields(q){
 const fields={p:'成交價',o:'開盤',h:'最高',l:'最低',y:'昨收'};
 const missing=Object.keys(fields).filter(k=>!(q[k]>0)).map(k=>fields[k]);
 if(!(q.v>=0))missing.push('成交量');
 if(!/^\d{8}$/.test(q.date))missing.push('日期');
 if(!/^\d\d:\d\d/.test(q.time))missing.push('時間');
 return missing;
}
async function quotes(m,ids){
 const url=quoteUrl(m,ids);
 const data=await json(url,15000);
 const rows=(Array.isArray(data?.msgArray)?data.msgArray:[]).map(r=>parseQuote(r,m)).filter(q=>!invalidFields(q).length);
 const received=new Set(rows.map(q=>q.code));
 if(ids.some(id=>!received.has(id)))cache.delete(url);
 return rows;
}
function taipeiStamp(ms){
 return new Date(ms+8*3600000).toISOString();
}
function yahooScanDate(now){
 const taipei=new Date(now+8*3600000);
 const day=taipei.getUTCDay();
 if(day===6)taipei.setUTCDate(taipei.getUTCDate()-1);
 if(day===0)taipei.setUTCDate(taipei.getUTCDate()-2);
 return taipei.toISOString().slice(0,10).replaceAll('-','');
}
async function yahooQuote(m,code){
 const symbol=code+(m==='tse'?'.TW':'.TWO');
 const url='https://query1.finance.yahoo.com/v8/finance/chart/'+symbol+'?range=1d&interval=1d';
 // The bundled OTC names cover the backup roster. Quote retrieval must
 // also work when the exchange's company directory is unavailable.
 const [body,names]=await Promise.all([json(url,10000),m==='tse'?namesForMarket(m):null]);
 const chart=body?.chart?.result?.[0],meta=chart?.meta;
 if(meta?.symbol!==symbol)throw Error('無此代碼的行情');
 const ms=Number(meta.regularMarketTime)*1000,now=Date.now();
 if(!(ms>0)||ms>now+10000)throw Error('行情時間無效');
 const stamp=taipeiStamp(ms),date=stamp.slice(0,10),time=stamp.slice(11,19);
 const index=chart.timestamp?.findIndex(t=>Number.isFinite(t)&&taipeiStamp(t*1000).startsWith(date))??-1;
 const daily=chart.indicators?.quote?.[0];
 const quote={code,name:names?.get(code)||(m==='otc'?OTC_NAMES[code]:null)||meta.shortName||meta.longName||code,p:meta.regularMarketPrice,
  o:daily?.open?.[index],h:meta.regularMarketDayHigh,l:meta.regularMarketDayLow,
  y:meta.chartPreviousClose,v:Number(meta.regularMarketVolume??NaN)/1000,
  date:date.replaceAll('-',''),time,source:'Yahoo Finance'};
 if(invalidFields(quote).length||!(quote.v>0)||quote.p<quote.l||quote.p>quote.h)throw Error('行情欄位不足');
 const fresh=date===taipeiStamp(now).slice(0,10)&&time>='09:00:00'&&(now-ms<=180000||time>='13:30:00');
 return {quote,fresh};
}
async function misTest(m,code){
 const result=(state,extra={})=>({state,...extra});
 let response;
 try{
  response=await fetch(quoteUrl(m,[code]),{signal:AbortSignal.timeout(14000),headers:{Accept:'application/json','User-Agent':'Mozilla/5.0'}});
 }catch(error){return result(error.name==='TimeoutError'||error.name==='AbortError'?'MIS 連線逾時':'網站後端無法連到 MIS',{retryable:true})}
 if(!response.ok)return result('MIS 回傳 HTTP '+response.status,{retryable:response.status>=500||response.status===408});
 let data;
 try{data=await response.json()}catch{return result('MIS 回傳的內容無法解析為 JSON')}
 const row=Array.isArray(data?.msgArray)&&data.msgArray.find(item=>String(item?.c)===code);
 if(!row)return result('MIS 有回應，但沒有回傳這個代碼的報價');
 const quote=parseQuote(row,m),missing=invalidFields(quote);
 return result(missing.length?'有收到報價，但欄位不足':'已收到可用報價',{quote,missing,retryable:missing.includes('成交價')});
}
async function testQuote(m,code,source){
 let result;
 if(source==='mis')result=await misTest(m,code);
 else{
  try{
   const {quote,fresh}=await yahooQuote(m,code);
   result={state:fresh?'已取得行情':'已取得較早行情，請留意報價時間',quote};
  }catch{result={state:'Yahoo Finance 未取得可用行情',retryable:true}}
 }
 return Response.json(result,{headers:{'Cache-Control':'no-store'}});
}
async function history(m,q){
 const u='https://query1.finance.yahoo.com/v8/finance/chart/'+q.code+(m==='tse'?'.TW':'.TWO')+'?range=1y&interval=1d';
 const payload=await json(u,300000).catch(()=>json(u.replace('query1.','query2.'),300000));
 const r=payload.chart.result[0],bar=r.indicators.quote[0],adj=r.indicators.adjclose?.[0].adjclose;
 const series=r.timestamp.flatMap((t,i)=>{
 const date=new Date((t+28800)*1000).toISOString().slice(0,10).replaceAll('-',''),scale=adj?.[i]>0?adj[i]/bar.close[i]:1;
 if(date>=q.date||![bar.close[i],bar.high[i],bar.low[i]].every(x=>x>0)||bar.volume[i]==null)return [];
 return [{c:bar.close[i]*scale,h:bar.high[i]*scale,l:bar.low[i]*scale,v:bar.volume[i]/1000}];
 });
 return series;
}
async function stockChart(m,code){
 const symbol=code+(m==='tse'?'.TW':'.TWO');
 const url='https://query1.finance.yahoo.com/v8/finance/chart/'+symbol+'?range=6mo&interval=1d';
 const result=(await json(url)).chart?.result?.[0];
 if(!result)throw Error('無法取得日線資料');
 const quote=result.indicators?.quote?.[0];
 const bars=(result.timestamp??[]).flatMap((timestamp,i)=>{
  const open=quote?.open?.[i],high=quote?.high?.[i],low=quote?.low?.[i],close=quote?.close?.[i],volume=quote?.volume?.[i];
  if(![open,high,low,close,volume].every(Number.isFinite)||Math.min(open,high,low,close)<=0||volume<0)return [];
  const date=new Date((timestamp+28800)*1000).toISOString().slice(0,10);
  return [{date,open,high,low,close,volume}];
 });
 return Response.json({symbol,bars});
}
async function routeRequest(req){
 const u=new URL(req.url),route=u.pathname,m=u.searchParams.get('market');
 try{
 if(route==='/history')return new Response(HISTORY_PAGE,{headers:{'content-type':'text/html;charset=utf-8'}});
 if(route==='/')return new Response(PAGE,{headers:{'content-type':'text/html;charset=utf-8'}});
 if(!['tse','otc'].includes(m))return new Response('市場無效',{status:400});
 if(route==='/companies')return Response.json(await universe(m,true));
 if(route==='/list')return Response.json(await universe(m));
 const ids=(u.searchParams.get('ids')||'').split(',');
 if(ids.length>30||ids.some(x=>!/^\d{4}$/.test(x)))return new Response('代碼無效',{status:400});
 const source=u.searchParams.get('source')||(route==='/scan'?'yahoo':'mis');
 if(!['mis','yahoo'].includes(source))return new Response('報價來源無效',{status:400});
 if(route==='/stock-chart'&&ids.length===1)return await stockChart(m,ids[0]);
 if(route==='/quote-test'&&ids.length===1)return testQuote(m,ids[0],source);
 if(route==='/historical-scan')return historicalBatch(m,ids,u);
 if(route==='/scan'){
 let rows;
 const matched=[],pending=[];
 if(source==='mis')rows=await quotes(m,ids).catch(()=>[]);
 else{
  const results=await Promise.allSettled(ids.map(id=>yahooQuote(m,id)));
  const scanDate=yahooScanDate(Date.now());
  rows=results.filter(item=>item.status==='fulfilled'&&item.value.quote.date===scanDate).map(item=>item.value.quote);
 }
 for(const q of rows){if(q.v>=500)pending.push(q);}
 const failures=[];
 await Promise.all(pending.map(async q=>{try{for(const [id,ratio,band,distance] of evaluate(await history(m,q),q,u.searchParams.get('volume')==='relaxed'))matched.push({...q,id,ratio,band,distance});}catch{failures.push(q.code)}}));
 const received=new Set(rows.map(q=>String(q.code)));
 const missingQuotes=ids.filter(id=>!received.has(id));
 const latest=rows.reduce((last,q)=>!last||q.date+q.time>last.date+last.time?q:last,null);
 return Response.json({matched,missingQuotes,missingHistory:failures,quoteMissing:missingQuotes.length,historyMissing:failures.length,missing:missingQuotes.length+failures.length,date:latest?.date,time:latest?.time});
 }return new Response('找不到頁面',{status:404});
 }catch{return Response.json({error:'外部行情暫時無法讀取。'},{status:502})}
}

const pagesOrigin='https://timsam8888-lab.github.io';
const pagesApiRoutes=new Set(['/companies','/list','/quote-test','/historical-scan','/scan','/stock-chart']);
export default {async fetch(req){
 const response=await routeRequest(req);
 if(req.method!=='GET'||!pagesApiRoutes.has(new URL(req.url).pathname))return response;
 const headers=new Headers(response.headers);
 headers.append('Vary','Origin');
 if(req.headers.get('Origin')===pagesOrigin)headers.set('Access-Control-Allow-Origin',pagesOrigin);
 return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
}};
