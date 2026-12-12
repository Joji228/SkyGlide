import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readJournal,logFlight,equip,calendar,routeBits,routes} from '../src/journal.ts'
import {Recorder,readPoint,parseTrack} from '../src/recorder.ts'
import {readCareer,destinations} from '../src/career.ts'
import {Pilot} from '../src/sim.ts'
import {mapId,leftLine} from '../src/course.ts'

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
