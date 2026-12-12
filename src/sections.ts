import {mapId,rightLine} from './course.ts'
import type {Pilot} from './sim.ts'

// Non-overlapping segments of the glide. The first ends at the existing
// timed split. Later times exclude any advantage built in earlier sections.
export const sections=[2900,5500,7000,9000,11000,12400,14000].map((z,i,list)=>({
  z,
  label:(i?list[i-1]/1000:0)+'–'+z/1000+' km'
}))
export type SectionBests=Record<string,number[]>
export const sectionKey=(p:Pilot)=>mapId+'-'+p.suit+'-'+(p.line===rightLine?'right':'left')

export function readSections(raw:unknown):SectionBests{
  const result:SectionBests={}
  if(!raw||typeof raw!=='object')return result
  for(const [key,list] of Object.entries(raw)){
    if(!/^(olympus|kestrel|dolomites)-[0-3]-(left|right)$/.test(key)||!Array.isArray(list))continue
    const times:number[]=[]
    for(const n of list.slice(0,sections.length)){
      if(!Number.isFinite(n)||n<=0||n>600)break
      times.push(n)
    }
    if(times.length)result[key]=times
  }
  return result
}
export type Comparison={times:number[],previous:number[],distance:number,line:string,suit:number}
export function compareFlight(p:Pilot,times:number[],bests:SectionBests,distance:number):Comparison{
  const key=sectionKey(p),previous=bests[key]??[]
  const next=previous.slice()
  times.forEach((time,i)=>{if(!previous[i]||time<previous[i])next[i]=time})
  if(times.length)bests[key]=next
  return {times:times.slice(),previous,distance,line:p.line,suit:p.suit}
}
export const hundredths=(seconds:number)=>Math.round(seconds*100)
export function difference(seconds:number,previous:number){
  if(!previous)return 'First time'
  const delta=hundredths(seconds)-hundredths(previous)
  if(!delta)return 'Matched best'
  return (Math.abs(delta)/100).toFixed(2)+' s '+(delta<0?'faster':'slower')
}
