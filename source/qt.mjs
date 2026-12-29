/*! @license
 * QT (Quarterly Theory). This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Port of the Pine Script "QT[✦] Ultimate++" (© Enigma, MPL-2.0), by way of the C# port QtCore.cs in Blitz Journal.
 */
// Bám sát từng bước của QtCore.cs để so được kết quả. Nến: {timestamp,open,high,low,close}, giờ mở nến UTC (ms).
import {toNy,dow,DAY} from './ny-time.mjs'
const SESSION=21600,CYCLE=5400,MICRO=1350
function when(local){
 const d=local+6*3600000,day=Math.floor(d/DAY)
 return {day,s:Math.floor((d-day*DAY)/1000),dow:dow(local)}
}
export const atNy=t=>when(toNy(t))
// Pine tính quý SSMT theo UTC-4 cố định, không đổi giờ mùa hè
export const atFixed=t=>when(t-4*3600000)
const key=(w,p)=>w.day*(86400/p)+Math.floor(w.s/p)
const quarter=(w,p)=>Math.floor(w.s/p)%4+1
export function firstDay(w,days){
 let day=w.at(-1).day
 for(let i=w.length-2,seen=1;i>=0&&seen<days;i--)if(w[i].day!==day){day=w[i].day;seen++}
 return day
}
/** Khối chu kỳ 90', khung phiên 6 giờ, vạch micro 22.5' và các giá mở (kind: 0 TMSO, 1 phiên, 2 TDO, 3 TWO). */
export function layout(bars,w,days){
 const out={sess:[],cyc:[],mic:[],opens:[]}
 if(!bars.length)return out
 const first=firstDay(w,days),opens=out.opens
 let sessKey=-1,cycKey=-1,micKey=-1,dayKey=-1,tdo=null,two=null,tmso=null,sessOpen=null
 const stop=o=>{if(o)o.active=false}
 const start=(i,price,kind,sub=0)=>{const o={i0:i,i1:i,price,kind,sub,active:true};opens.push(o);return o}
 const grow=(b,i,h,l)=>{b.i1=i;b.hi=Math.max(b.hi,h);b.lo=Math.min(b.lo,l)}
 bars.forEach((c,i)=>{
 const a=w[i],{open:O,high:H,low:L}=c,draw=a.day>=first
 if(a.day!==dayKey){
 dayKey=a.day
 if(a.dow===1&&a.s<CYCLE){stop(two);two=start(i,O,3)}
 }
 const sk=key(a,SESSION),ck=key(a,CYCLE),mk=key(a,MICRO)
 if(sk!==sessKey){
 sessKey=sk;stop(sessOpen);sessOpen=null
 if(Math.floor(a.s/SESSION)===1&&a.s<SESSION+CYCLE){stop(tdo);tdo=start(i,O,2)}
 if(draw)out.sess.push({i0:i,i1:i,hi:H,lo:L,k:Math.floor(a.s/SESSION)})
 }else if(draw&&out.sess.length)grow(out.sess.at(-1),i,H,L)
 if(ck!==cycKey){
 cycKey=ck;stop(tmso);tmso=null
 const ci=Math.floor(a.s%SESSION/CYCLE)
 if(ci===1&&draw)sessOpen=start(i,O,1,Math.floor(a.s/SESSION))
 if(draw)out.cyc.push({i0:i,i1:i,hi:H,lo:L,k:ci})
 }else if(draw&&out.cyc.length)grow(out.cyc.at(-1),i,H,L)
 if(mk!==micKey){
 micKey=mk
 const q=Math.floor(a.s%CYCLE/MICRO)+1
 if(q===2&&draw)tmso=start(i,O,0)
 if(draw)out.mic.push({i0:i,q,box:out.cyc.length-1})
 }
 for(const o of [tdo,two,tmso,sessOpen])if(o?.active)o.i1=i
 })
 const keep=firstDay(w,days+1)
 out.opens=opens.filter(o=>o.active||o.kind<2||w[o.i0].day>=keep)
 return out
}
// ---------- SSMT + tCISD ----------
const series=()=>({cur:null,prev:null})
function begin(i,b){
 const ch=Math.max(b.open,b.close),cl=Math.min(b.open,b.close)
 return {hi:b.high,lo:b.low,hiI:i,loI:i,ch,cl,chI:i,clI:i}
}
function extend(x,i,b){
 if(b.high>=x.hi){x.hi=b.high;x.hiI=i}
 if(b.low<=x.lo){x.lo=b.low;x.loI=i}
 const ch=Math.max(b.open,b.close),cl=Math.min(b.open,b.close)
 if(ch>=x.ch){x.ch=ch;x.chI=i}
 if(cl<=x.cl){x.cl=cl;x.clI=i}
}
const diverge=(a1,a0,b1,b0)=>(a1>=a0&&b1<=b0||a1<=a0&&b1>=b0)&&!(a1===a0&&b1===b0)
/** pairs: mỗi mã so sánh là một mảng nến cùng chỉ số với bars, chỗ thiếu để trống. */
export function ssmt(bars,start,w,pairs,options={}){
 const opt={micro:true,cycle90:true,hiddenMicro:false,hidden90:false,history:50,cisdMicro:true,cisd90:false,cisdMax:10,bias:1,...options}
 const cisd=[],stats={swept:0,dropped:0,invalidated:0,matched:pairs.map(()=>0)}
 const cycles=[]
 const cycle=(id,period)=>cycles.push({id,period,key:null,q:0,q1:0,a:series(),old:{},pairs:pairs.map(()=>({b:series(),bear:false,bull:false,hbear:false,hbull:false,lines:{bear:[],bull:[],hbear:[],hbull:[]}}))})
 if(opt.cycle90||opt.hidden90)cycle(1,CYCLE)
 if(opt.micro||opt.hiddenMicro)cycle(0,MICRO)
 const last=pairs.map(()=>null)
 function add(list,line){list.unshift(line);if(list.length>opt.history)list.pop()}
 function prune(list,fresh,prev,now,i,price,side){
 if(!list.length)return
 if(!fresh&&prev&&!now){list.shift();stats.dropped++}
 for(let j=list.length-1;j>=0;j--)if(i>list[j].i1&&(side===-1?price>=list[j].v1:price<=list[j].v1)){list.splice(j,1);stats.swept++}
 }
 function newCisd(side,y,i,c,piv,moved){
 const p=bars[piv],own=side===-1?p.close>p.open:p.close<p.open
 if(!own&&piv===0)return
 const at=own?piv:piv-1,lvl=bars[at].open,hp=opt.bias===side
 let skip=false
 for(let j=cisd.length-1;j>=0;j--){
 const e=cisd[j]
 if(e.side!==side||e.cycle!==y.id)continue
 if(e.ci0===piv||e.ci0===piv-1){if(e.hp===hp)skip=true;else cisd.splice(j,1)}
 else if(moved)cisd.splice(j,1)
 }
 if(skip)return
 const conf=side===-1?c.close<lvl:c.close>lvl
 cisd.unshift({side,cycle:y.id,ci0:at,created:i,lvl,hp,conf,confI:conf?i:-1,retestI:-1,pending:false})
 }
 function step(y,i,c,current){
 const k=key(w[i],y.period),fresh=k!==y.key
 if(fresh){
 if(y.key!==null){
 y.a.prev=y.a.cur;y.q1=y.q
 for(const p of y.pairs)p.b.prev=p.b.cur
 }
 y.key=k;y.q=quarter(w[i],y.period);y.a.cur=begin(i,c)
 y.pairs.forEach((p,n)=>p.b.cur=current[n]?begin(i,current[n]):null)
 }else{
 extend(y.a.cur,i,c)
 y.pairs.forEach((p,n)=>{if(current[n]){if(p.b.cur)extend(p.b.cur,i,current[n]);else p.b.cur=begin(i,current[n])}})
 }
 const {cur:a,prev:a1}=y.a,o=y.old
 const normal=y.id===0?opt.micro:opt.cycle90,hidden=y.id===0?opt.hiddenMicro:opt.hidden90,cisdOn=y.id===0?opt.cisdMicro:opt.cisd90
 y.pairs.forEach((p,pair)=>{
 const {cur:b,prev:b1}=p.b,ok=a1&&b&&b1,L=p.lines
 const line=(side,isHidden,i0,v0,i1,v1)=>({side,cycle:y.id,pair,hidden:isHidden,i0,v0,i1,v1,q0:y.q1,q1:y.q})
 if(normal){
 const bear=!!ok&&diverge(a1.hi,a.hi,b1.hi,b.hi),bull=!!ok&&diverge(a1.lo,a.lo,b1.lo,b.lo)
 if(bear&&(fresh||!p.bear||a.hiI!==o.hiI))add(L.bear,line(-1,false,a1.hiI,a1.hi,a.hiI,a.hi))
 if(bull&&(fresh||!p.bull||a.loI!==o.loI))add(L.bull,line(1,false,a1.loI,a1.lo,a.loI,a.lo))
 prune(L.bear,fresh,p.bear,bear,i,c.high,-1);prune(L.bull,fresh,p.bull,bull,i,c.low,1)
 if(cisdOn){
 if(bear&&(!p.bear||a.hiI!==o.hiI))newCisd(-1,y,i,c,a.hiI,a.hiI!==o.hiI)
 if(bull&&(!p.bull||a.loI!==o.loI))newCisd(1,y,i,c,a.loI,a.loI!==o.loI)
 }
 p.bear=bear;p.bull=bull
 }
 if(hidden){
 const bear=!!ok&&diverge(a1.ch,a.ch,b1.ch,b.ch),bull=!!ok&&diverge(a1.cl,a.cl,b1.cl,b.cl)
 if(bear&&(fresh||!p.hbear||a.chI!==o.chI))add(L.hbear,line(-1,true,a1.chI,a1.ch,a.chI,a.ch))
 if(bull&&(fresh||!p.hbull||a.clI!==o.clI))add(L.hbull,line(1,true,a1.clI,a1.cl,a.clI,a.cl))
 prune(L.hbear,fresh,p.hbear,bear,i,Math.max(c.open,c.close),-1);prune(L.hbull,fresh,p.hbull,bull,i,Math.min(c.open,c.close),1)
 p.hbear=bear;p.hbull=bull
 }
 })
 y.old={hiI:a.hiI,loI:a.loI,chI:a.chI,clI:a.clI}
 }
 function manage(i,c){
 cisd.length=Math.min(cisd.length,opt.cisdMax)
 for(let j=cisd.length-1;j>=0;j--){
 const e=cisd[j],up=e.side===1,lvl=e.lvl
 const wrong=n=>n>=0&&(up?bars[n].close<lvl&&bars[n].open<lvl:bars[n].close>lvl&&bars[n].open>lvl)
 if(!e.conf&&(up?c.close>lvl:c.close<lvl)){e.conf=true;e.confI=i}
 e.pending=wrong(i)
 if(e.pending&&wrong(i-1)&&wrong(i-2)){cisd.splice(j,1);stats.invalidated++;continue}
 if(up?c.low<=lvl&&c.close>lvl:c.high>=lvl&&c.close<lvl)e.retestI=i
 }
 }
 for(let i=Math.max(0,start);i<bars.length;i++){
 const current=pairs.map((list,p)=>{if(list[i]){last[p]=list[i];stats.matched[p]++}return last[p]})
 for(const y of cycles)step(y,i,bars[i],current)
 manage(i,bars[i])
 }
 const lines=cycles.flatMap(y=>y.pairs.flatMap(p=>[...p.lines.bear,...p.lines.bull,...p.lines.hbear,...p.lines.hbull])).sort((a,b)=>a.i1-b.i1)
 return {lines,cisd,stats}
}
