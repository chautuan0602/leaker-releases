/*! @license
 * ICT Killzones & Pivots. This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0.
 * If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.
 * Port of the killzone / pivot / range part of the Pine Script "ICT INDICATOR" (© fadizeidan, MPL-2.0),
 * by way of the C# port IctCore.cs in Blitz Journal.
 */
// Bám sát từng bước của IctCore.cs để so được kết quả. Giờ phiên tính bằng phút trong ngày New York.
import {toNy,dow,DAY} from './ny-time.mjs'
export const zones=[
 {name:'Asia',hi:'AS.H',lo:'AS.L',start:1200,end:0},
 {name:'London',hi:'LO.H',lo:'LO.L',start:120,end:300},
 {name:'NY AM',hi:'NYAM.H',lo:'NYAM.L',start:570,end:660},
 {name:'NY Lunch',hi:'NYL.H',lo:'NYL.L',start:720,end:780},
 {name:'NY PM',hi:'NYPM.H',lo:'NYPM.L',start:810,end:960}
]
export const inSession=(min,start,end)=>{const e=end||1440;return start<e?min>=start&&min<e:min>=start||min<e}
export function killzones(bars,options={}){
 const opt={days:3,past:false,all:false,stopMid:true,average:5,cutoff:null,enabled:zones.map(()=>true),hours:zones.map(z=>[z.start,z.end]),...options}
 const state=zones.map(()=>({sessions:[],store:[],inSession:false}))
 const close=st=>{const s=st.sessions[0];s.active=false;st.store.unshift(s.high-s.low);st.store.length=Math.min(st.store.length,opt.average)}
 let before=null
 bars.forEach(({timestamp,high:h,low:l},bar)=>{
 const ny=toNy(timestamp),day=Math.floor(ny/DAY),min=Math.floor((ny-day*DAY)/60000)
 let cut=false
 if(opt.cutoff!==null&&before!==null){
 let at=day*DAY+opt.cutoff*60000
 if(at>ny)at-=DAY
 cut=before<at
 }
 before=ny
 opt.hours.forEach(([from,to],z)=>{
 if(!opt.enabled[z])return
 const st=state[z],t=inSession(min,from,to),was=st.inSession,e=to||1440
 const date=from>=e&&min<e?day-1:day
 if(t&&(!was||!st.sessions.length||st.sessions[0].date!==date)){
 if(was&&st.sessions.length)close(st)
 st.sessions.unshift({zone:z,date,start:bar,end:bar,high:h,low:l,highBar:bar,lowBar:bar,active:true,hiValid:true,loValid:true,midValid:true,hiEnd:bar,loEnd:bar,midStart:bar,midEnd:bar,hiBreak:-1,loBreak:-1,midTouch:-1})
 st.sessions.length=Math.min(st.sessions.length,Math.max(1,opt.days))
 }else if(t){
 const s=st.sessions[0]
 s.end=s.hiEnd=s.loEnd=s.midStart=s.midEnd=bar
 if(h>s.high){s.high=h;s.highBar=bar}
 if(l<s.low){s.low=l;s.lowBar=bar}
 }else if(was&&st.sessions.length)close(st)
 st.inSession=t
 for(const [i,s] of st.sessions.entries()){
 if(!opt.all&&i)break
 if(s.active&&!i&&t)continue
 if(opt.past||s.hiValid)s.hiEnd=bar
 if(h>s.high&&s.hiValid){s.hiValid=false;s.hiBreak=bar}
 else if(cut)s.hiValid=false
 if(opt.past||s.loValid)s.loEnd=bar
 if(l<s.low&&s.loValid){s.loValid=false;s.loBreak=bar}
 else if(cut)s.loValid=false
 if(!t&&(!opt.stopMid||s.midValid)){
 const mid=(s.high+s.low)/2
 s.midEnd=bar
 if(s.midValid&&l<=mid&&h>=mid){s.midValid=false;s.midTouch=bar}
 }
 }
 })
 })
 for(const st of state){
 st.range=st.sessions.length?st.sessions[0].high-st.sessions[0].low:null
 st.average=st.store.length?st.store.reduce((a,b)=>a+b)/st.store.length:null
 }
 const stored=state.filter((st,z)=>opt.enabled[z]&&st.store.length).map(st=>st.store.length)
 return {zones:state,stored:stored.length?Math.min(...stored):0}
}
/** Ngày / tuần / tháng: giá mở, cao thấp kỳ này và kỳ trước. Phần tử đầu mỗi danh sách là kỳ mới nhất. */
export function periods(bars,options={}){
 const {days=3,dayStart=1080}=options,lists=[[],[],[]]
 bars.forEach(({timestamp,open,high,low},bar)=>{
 const ny=toNy(timestamp),date=Math.floor((dayStart?ny+(1440-dayStart)*60000:ny)/DAY),d=new Date(date*DAY)
 const keys=[date,date-dow(date*DAY),Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1)/DAY]
 lists.forEach((list,i)=>{
 let p=list[0]
 if(!p||p.key!==keys[i]){
 // complete: kỳ trước có đủ từ đầu kỳ, không bị cắt ở nến đầu tiên của dữ liệu
 list.unshift(p={key:keys[i],start:bar,end:bar,open,high,low,prevHigh:p?p.high:null,prevLow:p?p.low:null,complete:!!p&&p.start>0,hitHigh:-1,hitLow:-1})
 list.length=Math.min(list.length,Math.max(2,days))
 }else{p.end=bar;p.high=Math.max(p.high,high);p.low=Math.min(p.low,low)}
 if(p.hitHigh<0&&p.prevHigh!==null&&high>p.prevHigh)p.hitHigh=bar
 if(p.hitLow<0&&p.prevLow!==null&&low<p.prevLow)p.hitLow=bar
 })
 })
 return lists
}
