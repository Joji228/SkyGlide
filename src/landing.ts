import {dolomites,olympus} from './course.ts'
import type {Pilot} from './sim.ts'

// Fixed sites in the valley, shared by every suit, the map and terrain.
export type Meadow={name:string,x:number,z:number}
export const meadows:Meadow[]=dolomites?[
  {name:'Passo Verde',x:-112,z:8120},
  {name:'Pine Flat',x:60,z:8600},
  {name:'Valle Bianca',x:140,z:9360},
  {name:'Mill Field',x:-96,z:10390},
  {name:'Bell Meadow',x:130,z:11280},
  {name:'South Orchard',x:25,z:13065},
  {name:'Farm Lane',x:170,z:13765},
  {name:'Chestnut Field',x:92,z:14935}
]:olympus?[
  {name:'Litochoro',x:-125,z:7650},
  {name:'Olive Grove',x:-22,z:8170},
  {name:'Pieria',x:122,z:8980},
  {name:'Plane Trees',x:-125,z:9930},
  {name:'Lower Fields',x:32,z:10970},
  {name:'Coastal Road',x:-150,z:12910},
  {name:'East Field',x:45,z:13660},
  {name:'Aegean Coast',x:80,z:15100}
]:[
  {name:'River Bend',x:-125,z:7980},
  {name:'Larch Field',x:0,z:8510},
  {name:'North Pasture',x:195,z:9240},
  {name:'Lake Approach',x:17,z:10040},
  {name:'West Beach',x:-120,z:10940},
  {name:'Far Bank',x:135,z:12660},
  {name:'Spruce Flat',x:-70,z:13250},
  {name:'Lower Valley',x:-60,z:14230}
]

export const bonusRadius=40
export const precisionMax=240
export function precisionPrize(distance:number){
  if(!(distance>=0&&distance<=bonusRadius))return 0
  return Math.round(precisionMax-5*distance)
}
export function closestMeadow(x:number,z:number){
  let site=meadows[0],distance=Infinity
  for(const meadow of meadows){
    const d=Math.hypot(meadow.x-x,meadow.z-z)
    if(d<distance){site=meadow;distance=d}
  }
  return {site,distance}
}
export function touchdown(p:Pilot){
  if(p.reason!=='Landed'||p.suit<0)return
  const {site,distance}=closestMeadow(p.x,p.z)
  return {site,distance,bonus:precisionPrize(distance)}
}
