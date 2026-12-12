import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readJournal,logFlight,equip,calendar,routeBits,routes} from '../src/journal.ts'
import {Recorder,readPoint,parseTrack} from '../src/recorder.ts'
import {readCareer,destinations} from '../src/career.ts'
import {Pilot} from '../src/sim.ts'
import {mapId,leftLine,rightLine} from '../src/course.ts'
import {compareFlight,difference,sectionKey} from '../src/sections.ts'
import {meadows,precisionPrize} from '../src/landing.ts'

test('accuracy uses touchdown position, pays once per safe flight and keeps the closest mark',()=>{
  const log=readJournal(null),date=calendar()
  const {x,z}=meadows[0]
  const p=Object.assign(new Pilot(),{suit:1,reason:'Landed',range:7100,x:x+24,z:z+32})
  const pay=()=>logFlight(log,p,date,30).prizes
  assert.deepEqual(pay(),[['Precision landing',40]])
  p.z+=.01
  assert.deepEqual(pay(),[])
  p.x=x;p.z=z
  p.reason='Hard landing'
  assert.deepEqual(pay(),[])
  p.reason='Landed';p.suit=-1
  assert.deepEqual(pay(),[])
  p.suit=1
  assert.deepEqual(pay(),[['Precision landing',240]])
  p.x+=10
  assert.deepEqual(pay(),[['Precision landing',190]])
  const restored=readJournal(JSON.stringify({journal:log}))
  assert.equal(restored.records[mapId+'-1'].accuracy,0)
  for(const d of [NaN,-1,Infinity,40.01])assert.equal(precisionPrize(d),0)
})
test('section times ignore the canopy and compare independent stretches by route and suit',()=>{
  const log=readJournal(null),p=Object.assign(new Pilot(),{mode:'fly',suit:1,line:leftLine})
  const tape=new Recorder()
  tape.start(p)
  for(const [progress,elapsed] of [[2900,40],[5500,70],[7000,90],[9000,110]]){
    Object.assign(p,{progress,elapsed,split:40})
    tape.sample(p)
  }
  Object.assign(p,{mode:'chute',elapsed:120,z:11000})
  tape.sample(p)
  assert.deepEqual(tape.times,[40,30,20,20])
  compareFlight(p,tape.times,log.sections,0)
  const saved=readJournal(JSON.stringify({journal:log})).sections
  const result=compareFlight(p,[38,31,20],saved,9500)
  assert.deepEqual(result.previous,[40,30,20,20])
  assert.deepEqual(saved[sectionKey(p)],[38,30,20,20])
  assert.equal(difference(38,40),'2.00 s faster')
  assert.equal(difference(31,30),'1.00 s slower')
  assert.equal(difference(20.0001,20),'Matched best')
  p.line=rightLine
  assert.equal(saved[sectionKey(p)],undefined)
  p.line=leftLine;p.suit=2
  assert.equal(saved[sectionKey(p)],undefined)
  const bad=readJournal('{"journal":{"sections":{"olympus-0-left":[31,null,10],"kestrel-0-right":"bad","other":[1]}}}')
  assert.deepEqual(bad.sections,{'olympus-0-left':[31]})
})

test('flight log unlocks match the paid distance milestones',()=>{
  for(const [index,goal] of [[4,destinations[1]],[5,destinations[3]]]){
    const p=Object.assign(new Pilot(),{progress:goal.z-1})
    assert.equal(routes[index].name,goal.name)
    assert.equal(routeBits(p)&(1<<index),0)
    p.progress++
    assert.ok(routeBits(p)&(1<<index))
  }
})
test('existing careers keep their gear and new equipment is charged once',()=>{
  const raw=JSON.stringify({highest:3,equipped:1,credits:760,boots:2})
  const log=readJournal(raw),c=readCareer(raw)
  assert.equal(log.setup,0)
  assert.equal(equip(log,c,2),false)
  assert.equal(equip(log,c,1),true)
  assert.equal(equip(log,c,0),true)
  assert.equal(equip(log,c,1),true)
  assert.equal(c.credits,90)
  const saved=JSON.stringify({...c,journal:log})
  assert.deepEqual(readCareer(saved),c)
  assert.deepEqual(readJournal(saved),log)
  const bad=readJournal('{"journal":{"owned":-1,"setup":5,"paint":8,"forecast":10,"records":{"olympus-0":{"distance":"oops"}}}}')
  assert.deepEqual([bad.setup,bad.paint,bad.forecast],[0,0,0])
})
test('daily and weekly payouts require landings and never repeat in the same period',()=>{
  const log=readJournal(null),monday=Date.UTC(2026,11,7),date=calendar(monday)
  const p=Object.assign(new Pilot(),{suit:0,reason:'Terrain impact',progress:7800,range:7800,split:40,line:leftLine,maxSpeed:62,weather:date.sky})
  assert.equal(logFlight(log,p,date,8).prizes.length,0)
  assert.equal(log.weekly,0)
  p.reason='Landed';p.weather=(date.sky+1)%4
  assert.equal(logFlight(log,p,date,13).prizes.length,0)
  p.weather=date.sky
  assert.deepEqual(logFlight(log,p,date,17).prizes,[['Daily flight',280]])
  assert.equal(logFlight(log,p,date,18).prizes.length,0)
  assert.deepEqual(logFlight(log,p,date,6).prizes,[['30 km week',850]])
  assert.equal(logFlight(log,p,date,32).prizes.length,0)
  assert.equal(log.colours,15)
  assert.equal(log.records[mapId+'-0'].low,6)
  assert.equal(log.landings,5)
  const next=calendar(monday+7*86400000)
  p.weather=next.sky
  assert.deepEqual(logFlight(log,p,next,12).prizes,[['Daily flight',280]])
  assert.equal(log.weekly,7800)
})
test('a chute lesson does not earn wingsuit records, bonuses or dyes',()=>{
  const log=readJournal(null),p=Object.assign(new Pilot(),{suit:-1,reason:'Landed',range:170})
  assert.equal(logFlight(log,p,calendar(),Infinity).prizes.length,0)
  assert.equal(log.colours,1)
  assert.deepEqual(log.records,{})
})
test('replays keep the touchdown, interpolate safely and never touch live state',()=>{
  const tape=new Recorder(),p=Object.assign(new Pilot(),{mode:'fly',x:0,z:1000,clear:30})
  tape.start(p)
  for(let i=1;i<=21;i++){
    p.elapsed=i/10;p.x=i;p.z=1000+i*5;p.clear=30-i
    if(i===21)p.mode='end'
    tape.sample(p)
  }
  const pose=new Pilot()
  tape.read(1.05,pose)
  assert.equal(pose.x,10.5)
  assert.equal(p.x,21)
  assert.equal(tape.duration,2.1)
  const track=parseTrack(JSON.stringify(tape.compact()))
  assert.equal(track.at(-1).x,21)
  assert.equal(readPoint(track,1.05,pose),true)
  assert.equal(pose.x,10.5)
  assert.equal(readPoint(track,2.2,pose),false)
  for(const raw of ['{','[{}]','null','[[0,0,1,1,0,0,0],[0,0,0,0,0,0,0]]'])assert.deepEqual(parseTrack(raw),[])
})
