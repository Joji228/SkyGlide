import {Pilot} from './sim.ts'
import {recordId} from './journal.ts'
import {sections,type Comparison} from './sections.ts'

const fields=['x','y','z','yaw','heading','roll','clock','elapsed','opening','speed','airspeed','sink','clear',
  'trim','tuck','left','right','tail','travel','rollRate','buffet','canopyPitch','canopyRoll','swing','lift','skim','windX','windZ','windUp'] as const
export type Point={elapsed:number;x:number;y:number;z:number;roll:number;heading:number;opening:number}
function segment(track:Point[],t:number){
  let a=0,b=track.length-1
  while(b-a>1){
    const i=(a+b)>>1
    if(track[i].elapsed<=t)a=i
    else b=i
  }
  const span=track[b].elapsed-track[a].elapsed
  return {a,b,u:span?Math.max(0,Math.min(1,(t-track[a].elapsed)/span)):0}
}

// Record poses, not input events. Playback never ticks the pilot, advances
// the clock in the live world, awards money or relies on a particular GPU.
export class Recorder{
  frames:Pilot[]=[]
  times:number[]=[]
  comparison?:Comparison
  private lastSplit=0
  low=Infinity
  start(p:Pilot){
    this.frames.length=0;this.low=Infinity
    this.times=[];this.lastSplit=0;this.comparison=undefined
    this.sample(p)
  }
  sample(p:Pilot){
    // Measure crossings at physics frequency before decimating the replay.
    const section=sections[this.times.length]
    if(section&&p.split&&p.mode==='fly'&&p.progress>=section.z){
      this.times.push(p.elapsed-this.lastSplit)
      this.lastSplit=p.elapsed
    }
    if(p.mode==='fly'&&p.z>350&&p.suit>=0)this.low=Math.min(this.low,p.clear)
    const interval=p.opening===1?.1:.08
    if(p.mode!=='end'&&this.frames.length&&p.elapsed<this.frames.at(-1)!.elapsed+interval)return
    const pose=Object.assign(new Pilot(),p)
    if(pose.mode==='end')pose.mode=p.opening?'chute':'fly'
    this.frames.push(pose)
  }
  get duration(){return this.frames.at(-1)?.elapsed??0}
  read(time:number,pose:Pilot){
    const {a,b,u}=segment(this.frames,time)
    const start=this.frames[a],end=this.frames[b]
    Object.assign(pose,u<.5?start:end)
    for(const k of fields)pose[k]=start[k]+(end[k]-start[k])*u
  }
  compact(){
    // About 25 KB per suit. Keep the final point even for short flights.
    return this.frames.filter((_,i)=>!(i%4)||i===this.frames.length-1).map(p=>[
      Math.round(p.elapsed*1000),Math.round(p.x*10),Math.round(p.y*10),Math.round(p.z*10),
      Math.round(p.roll*1000),Math.round(p.heading*1000),Math.round(p.opening*1000)])
  }
}
export const ghostPrefix='skyglide-ghost-1-'
export const ghostKey=(suit:number)=>ghostPrefix+recordId(suit)
export function parseTrack(raw:string|null):Point[]{
  if(!raw)return []
  try{
    const rows=JSON.parse(raw)
    if(!Array.isArray(rows)||rows.length>12000)return []
    let last=-1
    return rows.map(row=>{
      if(!Array.isArray(row)||row.length!==7||!row.every(Number.isSafeInteger)||row[0]<=last)throw Error()
      const [t,x,y,z,r,h,o]=row
      last=t
      return {elapsed:t/1000,x:x/10,y:y/10,z:z/10,roll:r/1000,heading:h/1000,opening:o/1000}
    })
  }catch{return []}
}
export function readPoint(track:Point[],t:number,result:Point){
  if(!track.length||t<0||t>track.at(-1)!.elapsed)return false
  const {a,b,u}=segment(track,t)
  for(const k of ['x','y','z','roll','heading','opening'] as const)result[k]=track[a][k]+(track[b][k]-track[a][k])*u
  result.elapsed=t
  return true
}
