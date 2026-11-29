const sum=a=>a.reduce((x,y)=>x+y,0),avg=a=>sum(a)/a.length,hi=a=>Math.max(...a),lo=a=>Math.min(...a);
function crossesPreviousExtreme(short,price,previous){
 return short ? price < previous.l : price > previous.h;
}
function pivots(h,l){
 const list=[];
 for(let k=5;k<h.length-2;k++){
  const high=h[k]===hi(h.slice(k-5,k+3)),low=l[k]===lo(l.slice(k-5,k+3));
  if(high===low)continue;
  const v=high?h[k]:l[k],last=list.at(-1);
  if(last?.high!==high)list.push({high,k,v});
  else if(high?v>=last.v:v<=last.v)list[list.length-1]={high,k,v};
 }
 return list;
}
export function evaluate(bars,q,relaxed=false){
 const c=bars.map(b=>b.c),h=bars.map(b=>b.h),l=bars.map(b=>b.l),v=bars.map(b=>b.v),n=c.length;
 if(n<20)throw Error('歷史資料不足');
 const hits=[],p=q.p,y=c.at(-1),g=(p-q.y)/q.y,vol=q.v,dy=v.at(-1),m5=avg(v.slice(-5));
 const minute=Number(q.time.slice(0,2))*60+Number(q.time.slice(3,5))-540;
 const factor=minute>0&&minute<270?Math.min(4,270/Math.max(15,minute)):1;
 const adj=Math.abs(q.y/y-1)>.005?q.y/y:1;
 const live=(len,a=adj)=>(sum(c.slice(1-len))*a+p)/len;
 const bull=(a=adj)=>p>live(20,a)&&live(20,a)>live(60,a);
 const red=k=>p>q.o&&q.h-p<=(p-q.o)*k;
 const thresholds=relaxed?[1.5,1.5,1.5,1,1,1,1.5]:[1.8,2,1.8,1.3,1.3,1.3,2];
 const five=vol*factor/m5,one=vol*factor/dy;
 if(vol<500)return hits;
 const lowerBand=values=>{
  const mean=avg(values);
  return mean-2*Math.sqrt(avg(values.map(value=>(value-mean)**2)));
 };
 const previous=c.slice(-19),minimum=y*.89;
 if(m5>0&&five>=thresholds[6]&&minimum<=lowerBand([...previous,minimum])){
  const band=lowerBand([...previous.map(value=>value*adj),p]);
  if(band>0&&p<=band)hits.push([6,five,band,(p-band)/band*100]);
 }
 if(n<65)return hits;
 const evaluateDirection=short=>{
 const direction=short?-1:1,offset=short?7:0;
 const c=bars.map(b=>direction*b.c);
 const h=bars.map(b=>short?-b.l:b.h),l=bars.map(b=>short?-b.h:b.l);
 const p=direction*q.p,y=c.at(-1),g=direction*(q.p-q.y)/q.y;
 const open=direction*q.o,high=short?-q.l:q.h,low=short?-q.h:q.l;
 const live=len=>(sum(c.slice(1-len))*adj+p)/len;
 const bull=()=>p>live(20)&&live(20)>live(60);
 const red=k=>p>open&&high-p<=(p-open)*k;
 const move=(price,pct)=>price+Math.abs(price)*pct;
 const top=hi(h.slice(-20)),base=lo(l.slice(-20)),range=(top-base)/Math.abs(short?top:base);
 if(move(y,.11)>top&&p>top*adj&&bull()&&m5>0){
 if(range<=.15&&g>=.02&&red(1)&&five>=thresholds[0])hits.push([offset+0,five]);
 if(range<=.25&&open>=move(h.at(-1)*adj,.005)&&low>h.at(-1)*adj&&g>=.03&&p>=move(open,-.015)&&five>=thresholds[1])hits.push([offset+1,five]);
 }
 const mas=[5,10,20,60].map(d=>avg(c.slice(-d)));
 if((hi(mas)-lo(mas))/Math.abs(short?hi(mas):lo(mas))<=.03&&y<=move(hi(mas),.015)&&move(y,.11)>hi(mas)&&p>hi([5,10,20,60].map(d=>live(d)))&&live(5)>live(10)&&live(5)>live(20)&&red(1)&&g>=.02&&m5>0&&five>=thresholds[2])hits.push([offset+2,five]);
 if(dy<=0||one<thresholds[3])return;
 if(red(1.2)&&g>=.015&&bull()){
 for(let k=n-2;k>=n-8;k--){
  const neck=hi(h.slice(k-20,k)),bv=avg(v.slice(k-5,k));
  if(bv<=0||c[k]<=move(neck,.01)||v[k]<bv*1.5||lo(c.slice(k+1))<move(neck,-.015)||y>move(neck,.04))continue;
  const level=neck*adj;
  if(Math.min(lo(l.slice(k+1))*adj,low)<=move(level,.025)&&p>=move(level,-.015)&&p<=move(level,.06))hits.push([offset+3,one]);
  break;
 }}
 };
 evaluateDirection(false);
 evaluateDirection(true);
 if(dy<=0||one<thresholds[4])return hits;
 if(n<70)return hits;
 const ps=pivots(h,l).slice(-4);
 if(ps.length<4)return hits;
 const [a,b,d,e]=ps,post=e.k+1;
 if(n-e.k>30||n-e.k<2)return hits;
 if(e.high&&crossesPreviousExtreme(false,p,bars.at(-1))&&e.v>b.v&&d.v>a.v&&lo(c.slice(post))>=d.v&&y<e.v&&y<=c.at(-2)&&p>=d.v&&(e.v-Math.min(q.l,lo(l.slice(post))))/e.v>=.03&&g>=.01&&red(1.2)&&bull(1))hits.push([4,one]);
 if(!e.high&&crossesPreviousExtreme(true,p,bars.at(-1))&&e.v<b.v&&d.v<a.v&&hi(c.slice(post))<=d.v&&(hi(h.slice(post))-e.v)/e.v>=.03&&y>e.v&&y>=c.at(-2)&&p<=d.v&&-g>=.01&&q.o>p&&p-q.l<=(q.o-p)*1.2&&p<live(20,1)&&live(20,1)<live(60,1))hits.push([5,one]);
 return hits;
}
