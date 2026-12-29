// Giờ New York có đổi giờ mùa hè. Độ lệch được nhớ theo từng giờ vì đổi giờ luôn rơi vào đầu giờ.
const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'})
const cache=new Map()
export const DAY=86400000
export function toNy(t){
 const hour=Math.floor(t/3600000)
 let shift=cache.get(hour)
 if(shift===undefined){
 const at=hour*3600000,v=Object.fromEntries(parts.formatToParts(at).map(p=>[p.type,+p.value]))
 shift=Date.UTC(v.year,v.month-1,v.day,v.hour,v.minute)-at
 if(cache.size>50000)cache.clear()
 cache.set(hour,shift)
 }
 return t+shift
}
export const dow=local=>new Date(local).getUTCDay()
