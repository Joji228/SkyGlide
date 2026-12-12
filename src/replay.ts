import {bends} from './course.ts'
import type {Pilot} from './sim.ts'

// Only for deterministic tests and #test replays. Use normal steering
// inputs throughout the run, including the turns after the first split.
export function replayBank(p:Pilot,t:number,bank:number){
  if(!bank||p.mode!=='fly')return 0
  if(p.z<2340){
    const phase=(t-(bank<0?12:14.5))/(bank<0?5.75:4)
    return phase<0?0:phase<1?bank:phase<3?-bank:phase<4?bank:0
  }
  const bend=bends.find(b=>b.z>p.z+p.speed*p.speed*.04)
  const target=bend?.x??0
  const forward=bend?Math.max(270,bend.z-p.z):Math.max(800,15600-p.z)
  const heading=Math.atan2(target-p.x,forward)
  return Math.max(-.84,Math.min(.84,(heading-p.heading)*p.speed*.095-p.roll*.18))
}
