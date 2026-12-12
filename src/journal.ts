import {mapId,rightLine,leftLine,landmark} from './course.ts'
import {destinations} from './career.ts'
import {readSections,type SectionBests} from './sections.ts'
import {touchdown} from './landing.ts'
import {archName} from './arch.ts'
import {weather,setups} from './conditions.ts'
import type {Pilot} from './sim.ts'
import type {Career} from './career.ts'

export const routes=[
  {name:leftLine,hint:'Pass the first rock on the left.'},
  {name:rightLine,hint:'Take the narrow gap on the right.'},
  {name:archName,hint:'After the first rock, bank right under the stone bridge and turn back left.'},
  {name:landmark,hint:'Fly through the gap between the two spires and reach 2,900 m.'},
  ...[destinations[1],destinations[3]].map(d=>({name:d.name,hint:'Reach '+d.z.toLocaleString('en-US')+' m before deploying.'}))
]
export function routeBits(p:Pilot){
  if(p.suit<0)return 0
  return Number(p.line===leftLine)+2*Number(p.line===rightLine)+4*Number(p.underArch)+
    8*Number(p.split>0)+16*Number(p.progress>=destinations[1].z)+32*Number(p.progress>=destinations[3].z)
}
export const finishes=['Original','Glacier','Wild honey','Aurora']
export const unlocks=['','Land a wingsuit flight','Finish one daily flight','Complete a 30 km week']
export type RecordEntry={distance:number,speed:number,low:number,accuracy?:number}
export type Journal={
  flights:number;landings:number;total:number;daily:number;week:number;weekly:number
  owned:number;setup:number;paint:number;colours:number;ghost:boolean;forecast:number
  found:Record<string,number>;records:Record<string,RecordEntry>;sections:SectionBests
}
const number=(n:unknown,max=Number.MAX_SAFE_INTEGER)=>typeof n==='number'&&n>=0&&n<=max&&Number.isFinite(n)?n:0
const int=(n:unknown,max?:number)=>Math.floor(number(n,max))
export const recordId=(suit:number)=>mapId+'-'+suit
export function readJournal(raw:string|null):Journal{
  let data:Partial<Journal>={}
  try{data=JSON.parse(raw||'{}')?.journal??{}}catch{}
  const owned=int(data.owned,63)|1,colours=int(data.colours,15)|1
  const setup=int(data.setup,setups.length-1),paint=int(data.paint,finishes.length-1)
  const found:Journal['found']={},records:Journal['records']={}
  for(const key of ['olympus','kestrel','dolomites']){
    found[key]=int(data.found?.[key],63)
    for(let i=0;i<4;i++){
      const id=key+'-'+i,rec=data.records?.[id]
      if(rec){
        records[id]={distance:int(rec.distance),speed:number(rec.speed,999),low:number(rec.low,9999)}
        if(typeof rec.accuracy==='number'&&Number.isFinite(rec.accuracy)&&rec.accuracy>=0)
          records[id].accuracy=rec.accuracy
      }
    }
  }
  return {flights:int(data.flights),landings:int(data.landings),total:int(data.total),daily:int(data.daily),
    week:int(data.week),weekly:int(data.weekly),owned,colours,setup:owned&(1<<setup)?setup:0,paint:colours&(1<<paint)?paint:0,
    ghost:data.ghost===true,forecast:int(data.forecast,weather.length),found,records,sections:readSections(data.sections)}
}
export function equip(log:Journal,career:Career,index:number){
  const item=setups[index]
  if(!item||!Number.isInteger(index)||career.highest<0)return false
  if(!(log.owned&(1<<index))){
    if(career.credits<item.price)return false
    career.credits-=item.price
    log.owned|=1<<index
  }
  log.setup=index
  return true
}
export const weeklyTarget=30000
// One common UTC calendar even when switching mountains. The date at
// takeoff owns the flight if the clock rolls over before touchdown.
export function calendar(now=Date.now()){
  const day=Math.floor(now/86400000),week=Math.floor((day+3)/7)
  const missions=[
    {text:'Fly 4,000 m',done:(p:Pilot)=>p.progress>=4000},
    {text:'Reach the 2,900 m split in 45 s',done:(p:Pilot)=>p.split>0&&p.split<=45},
    {text:'Fly 5,500 m',done:(p:Pilot)=>p.progress>=5500},
    {text:'Take the left route past 3,500 m',done:(p:Pilot)=>p.line===leftLine&&p.progress>=3500},
    {text:'Reach 190 km/h and glide 3,000 m',done:(p:Pilot)=>p.maxSpeed*3.6>=190&&p.progress>=3000}
  ]
  return {day,week,sky:day%weather.length,mission:missions[day%missions.length]}
}
export function logFlight(log:Journal,p:Pilot,date:ReturnType<typeof calendar>,low:number){
  const prizes:[string,number][]=[],notes:string[]=[]
  let best=false
  log.flights++
  log.found[mapId]|=routeBits(p)
  if(p.reason!=='Landed')return {best,prizes,notes}
  log.landings++
  if(p.suit<0)return {best,prizes,notes}
  log.total+=p.range
  const id=recordId(p.suit)
  const record=log.records[id]??={distance:0,speed:0,low:0}
  best=p.range>record.distance
  const landing=touchdown(p)
  if(landing?.bonus){
    prizes.push(['Precision landing',landing.bonus])
    record.accuracy=Math.min(record.accuracy??Infinity,landing.distance)
  }
  record.distance=Math.max(p.range,record.distance)
  record.speed=Math.max(p.maxSpeed*3.6,record.speed)
  if(low>0&&Number.isFinite(low)&&(!record.low||low<record.low))record.low=low
  const unlock=(id:number)=>{
    if(log.colours&(1<<id))return
    log.colours|=1<<id;notes.push(finishes[id]+' paint unlocked')
  }
  unlock(1)
  if(date.day>log.daily&&date.sky===p.weather&&date.mission.done(p)){
    prizes.push(['Daily flight',280]);log.daily=date.day;unlock(2)
  }
  if(date.week>log.week){log.week=date.week;log.weekly=0}
  if(date.week===log.week){
    const was=log.weekly
    log.weekly+=p.range
    if(was<weeklyTarget&&log.weekly>=weeklyTarget){
      prizes.push(['30 km week',850]);unlock(3)
    }
  }
  if(p.underArch)prizes.push([archName,175])
  return {best,prizes,notes}
}
