import {replayBank} from '../src/replay.ts'
import {archZ,arch,archContact} from '../src/arch.ts'
import {dolomites,olympus,rise,launchHeight,leftLine,rightLine,bends} from '../src/course.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Pilot,step,freefallCue} from '../src/sim.ts'
import {meadows,bonusRadius,touchdown} from '../src/landing.ts'
import {hitsBuilding} from '../src/land.ts'
import {east,north,nx,heights,ground,hitsTree,trees,stream,lakeLevel,isWater} from '../src/land.ts'
test('precision meadows have dry ground, clear approaches and gentle slopes',()=>{
  assert.equal(meadows.length,8)
  for(const site of meadows){
    for(let i=-bonusRadius;i<=bonusRadius;i+=2)for(let j=-bonusRadius;j<=bonusRadius;j+=2){
      const x=site.x+i,z=site.z+j,y=ground(x,z)
      assert.ok(!isWater(x,z,y)&&!hitsBuilding(x,y+1,z)&&!hitsTree(x,y+3,z),site.name)
      assert.ok(Math.hypot(ground(x+1,z)-y,ground(x,z+1)-y)<.2,site.name)
    }
  }
})
test('the stock left line can earn a precision landing in every suit',()=>{
  for(let suit=0;suit<4;suit++){
    const p=Object.assign(new Pilot(),{suit})
    for(let i=0;i<400&&!p.move(1,0,0,step,true);i++){}
    p.action()
    for(let i=0;i<35000&&!p.reason;i++){
      p.tick(replayBank(p,i*step,-.4),p.mode==='chute'&&p.clear<=15?-1:0)
    }
    assert.ok(touchdown(p)?.bonus,JSON.stringify({suit,x:p.x,z:p.z}))
  }
})
const start=()=>{
  const p=new Pilot()
  p.z=-.42;p.action();return p
}
function run(bank,brake=true,rate=120,suit=2,tuning=0) {
  const p=start()
  p.suit=suit;p.tuning=tuning
  let n=0
  for(let f=1;f<=rate*280&&p.mode!=='end';f++){
    while(n<Math.floor(f*120/rate)&&p.mode!=='end'){
      const t=n++/120
      p.tick(replayBank(p,t,bank),
        p.mode==='chute'&&p.clear<15&&brake?-1:0)
    }
  }
  return p
}
test('the head follows both camera orbit directions smoothly across a face-on view',()=>{
  for(const direction of [-1,1]){
    const p=new Pilot()
    for(let i=0;i<=720;i++){
      const before=p.headYaw
      p.move(0,0,direction*i*Math.PI/180,step)
      assert.ok(Math.abs(p.headYaw-before)<.017)
      if(i%360===90)assert.ok(direction*p.headYaw<-.8)
      if(i%360===270)assert.ok(direction*p.headYaw>.8)
      if(i%360===180)assert.ok(Math.abs(p.headYaw)<.16)
    }
    // Even a very fast swipe should not snap between the two extremes.
    for(const angle of [Math.PI/2,-Math.PI/2,Math.PI]){
      for(let i=0;i<120;i++){
        const before=p.headYaw
        p.move(0,0,angle,step)
        assert.ok(Math.abs(p.headYaw-before)<.032)
      }
    }
    assert.ok(Math.abs(p.headYaw)<.001)
  }
})
test('walking can stop at the edge, a forward sprint triggers takeoff',()=>{
  const p=new Pilot()
  p.action();assert.equal(p.mode,'walk')
  for(let i=0;i<850;i++)assert.equal(p.move(1,0,0,step),false)
  assert.ok(p.edge&&p.z<0)
  for(let i=0;i<100;i++)p.move(-1,0,0,step)
  assert.ok(!p.edge)
  for(let i=0;i<200;i++)p.move(1,0,0,step)
  assert.equal(p.move(0,1,0,step,true),false)
  assert.ok(p.move(1,0,0,step,true))
  p.action();p.action();assert.equal(p.mode,'fly')
})
test('deck rails and the side ledge cannot be walked through',()=>{
  const p=new Pilot()
  p.z=-9 // inside the roped section of the deck
  for(let i=0;i<400;i++)p.move(0,1,0,step)
  assert.ok(p.x<1.8)
  p.x=4
  for(let i=0;i<800;i++)p.move(1,0,0,step)
  assert.ok(!p.edge&&p.z<=-4.3)
})
test('running accelerates and carries momentum through automatic takeoff',()=>{
  const walk=new Pilot(),run=new Pilot()
  run.move(1,0,0,step,true)
  assert.ok(run.walkZ>0&&run.walkZ<1)
  for(let n=0;n<150;n++){
    run.move(1,0,0,step,true)
    walk.move(1,0,0,step)
  }
  assert.ok(run.z>walk.z+2&&run.run>.95)
  let launch=false
  for(let n=0;n<240&&!launch;n++)launch=run.move(1,0,0,step,true)
  assert.ok(launch&&run.edge)
  run.action()
  assert.ok(run.speed>start().speed+2.5)
})
test('ram pressure, airspeed and asymmetric roll respond gradually to input',()=>{
  const p=start()
  p.tick(0,0)
  assert.ok(p.left<.01&&p.right<.01&&p.tail<.01)
  for(let n=1;n<1440;n++)p.tick(0,0)
  assert.ok(p.left>.8&&p.right>.8&&p.tail>.8)
  const vx=p.speed*Math.sin(p.heading)-p.windX,vz=p.speed*Math.cos(p.heading)-p.windZ
  assert.ok(Math.abs(Math.hypot(vx,vz,p.sink+p.windUp)-p.airspeed)<1e-8)
  const initial=p.roll
  p.tick(1,0)
  assert.ok(Math.abs(p.roll-initial)<.01)
  for(let n=0;n<48;n++)p.tick(1,0)
  assert.ok(p.left>p.right+.12&&p.roll>.6)
  const before=p.roll
  p.tick(-1,0)
  assert.ok(p.roll>before,'reversal must arrest angular momentum first')
  for(let n=0;n<110;n++)p.tick(-1,0)
  assert.ok(p.roll<-.75&&p.left<p.right)
  for(let n=0;n<180;n++)p.tick(0,0)
  assert.ok(Math.abs(p.roll)<.05)
})
test('sprint builds over multiple strides and each boot level improves the exit',()=>{
  let previous=0
  for(let boots=0;boots<=5;boots++){
    const p=Object.assign(new Pilot(),{boots})
    let mid=0
    for(let i=0;i<400;i++){
      if(i===45)mid=p.walkZ
      if(p.move(1,0,0,step,true))break
    }
    assert.ok(p.edge&&mid>3&&p.walkZ>mid+2)
    p.action()
    assert.ok(p.speed>previous&&p.sink< -2)
    previous=p.speed
    for(let n=0;n<100;n++)p.tick(0,0)
    assert.ok(p.tail>0&&p.left>p.tail*2&&p.right>p.tail*2)
  }
})
test('dive, inflation and brake improvements have measurable independent effects',()=>{
  let speed=0,opening=0,sink=Infinity
  for(let rank=0;rank<=5;rank++){
    const p=Object.assign(start(),{diveKit:rank})
    for(let i=0;i<1590;i++)p.tick(0,i>=1200?1:0)
    assert.ok(p.airspeed>speed)
    speed=p.airspeed
    p.slider=rank;p.action()
    for(let i=0;i<140;i++)p.tick(0,0)
    assert.ok(p.opening>opening&&p.opening<1)
    opening=p.opening
    const chute=Object.assign(descending(0,200,8300),{brakes:rank})
    for(let i=0;i<300;i++)chute.tick(0,-1)
    assert.ok(chute.sink<sink)
    sink=chute.sink
  }
})
test('Split Crag blocks a wide drift and rewards a low centered passage',()=>{
  for(const [x,expected] of [[-163,'Wing contact'],[0,'']]){
    const p=Object.assign(start(),{x,z:2000,y:552+rise,clock:45,speed:57,sink:21,left:.92,right:.92,tail:.9})
    for(let n=0;n<650&&!p.reason;n++)p.tick(0,0,step,false)
    assert.equal(p.reason,expected)
    assert.equal(p.throughGap,x===0)
  }
})
test('no free energy from lift, pitch changes or banking in still air',async()=>{
  const {fly}=await import('../src/air.ts')
  const p=Object.assign(start(),{speed:52,sink:17,clock:16,left:.93,right:.93,tail:.93})
  const energy=()=>9.81*p.y+.5*(p.speed**2+p.sink**2)
  for(let i=0;i<2400;i++){
    const before=energy()
    fly(p,Math.sin(i*.012),Math.sin(i*.022),step)
    p.y-=step*p.sink
    assert.ok(energy()<before)
  }
})
test('gusts vary in space and time, and the same route is replayable',async()=>{
  const {windAt}=await import('../src/air.ts')
  const sample=(x,clock)=>{
    const p=Object.assign(start(),{x,clock,z:1940,y:680,clear:65})
    windAt(p,step)
    return [p.windX,p.windZ,p.windUp,p.buffet]
  }
  assert.deepEqual(sample(65,40),sample(65,40))
  assert.notDeepEqual(sample(65,40),sample(65,45))
  assert.notDeepEqual(sample(65,40),sample(0,40))
})
test('ground heights match rendered vertex and triangle coordinates',()=>{
  for(let j=1;j<north.length-2;j+=13)for(let i=1;i<nx-2;i+=23){
    const k=j*nx+i,x=east[i],z=north[j]
    assert.equal(ground(x,z),heights[k])
    const center=ground((x+east[i+1])*.5,(z+north[j+1])*.5)
    assert.ok(Math.abs(center-(heights[k+1]+heights[k+nx])*.5)<1e-5)
  }
})
test('forest collision hash covers the tree crowns',()=>{
  for(let i=0;i<trees.length;i+=71){
    const {x,y,z,h}=trees[i]
    assert.ok(hitsTree(x,y+.67*h,z))
    assert.ok(!hitsTree(x,y+1000,z))
  }
})
const descending=(x,y,z)=>Object.assign(new Pilot(),{mode:'chute',clock:110,x,y,z,opening:1,speed:4,sink:2.7})
const waterZ=olympus?19000:11500
if(!dolomites)test('lake clearance, wing contact and parachute touchdown use the water surface',()=>{
  assert.ok(ground(0,waterZ)<-60)
  const p=descending(0,9,waterZ)
  p.tick(0,-1)
  assert.equal(p.clear,p.y-lakeLevel)
  for(let n=0;n<600&&p.mode!=='end';n++)p.tick(0,-1)
  assert.equal(p.reason,'Water landing')
  assert.ok(p.clear> .99&&p.clear<=1.02)
  const wing=Object.assign(start(),{y:lakeLevel+.57,z:waterZ,clock:110,roll:.89,speed:36,sink:12})
  wing.tick(1,0,step,false)
  assert.equal(wing.reason,'Wing contact')
})
test('valley floor is grass, river is water',()=>{
  const z=7400,x=stream(z)
  assert.ok(ground(0,z)>lakeLevel&&!isWater(0,z))
  for(const [east,reason] of [[0,'Landed'],[x,'Water landing']]){
    const p=descending(east,ground(east,z)+1.03,z)
    p.tick(0,-1)
    assert.equal(p.reason,reason)
  }
})
test('a tree can catch the outer cells while missing the pilot',()=>{
  const t=trees.find(t=>t.h>15&&!hitsTree(t.x-3.288,t.y+8,t.z)),p=descending(t.x-3.288,t.y+8,t.z)
  assert.ok(!hitsTree(p.x,p.y,p.z))
  p.tick(0,-1)
  assert.equal(p.reason,'Canopy contact')
})
test('rock warning gives time to turn, and the chute prompt follows deployment availability',()=>{
  const p=start()
  assert.equal(p.canDeploy,false)
  let first=0
  for(let n=0;n<3900&&p.mode!=='end';n++){
    p.tick(0,0)
    if(n===240)assert.equal(p.canDeploy,true)
    if(!first&&p.terrainAhead())first=p.clock
  }
  assert.ok(first>0&&p.clock-first>=3&&p.clock-first<=4.1)
  assert.equal(p.canDeploy,false)
  for(const bank of [-.4,.24]){
    const clear=start()
    for(let n=0;n<34000&&clear.mode==='fly';n++){
      const t=n*step
      clear.tick(replayBank(clear,t,bank),0)
      if(n%9===0)assert.equal(clear.terrainAhead(),false,'False warning at '+t+' s')
    }
    assert.equal(clear.mode,'chute')
  }
})
test('both routes work and the notch returns extra distance',()=>{
  const a=run(-.4),b=run(.24)
  assert.equal(a.reason,'Landed');assert.equal(b.reason,'Landed')
  assert.equal(a.line,leftLine);assert.equal(b.line,rightLine)
  assert.ok(a.range>8000&&b.range>a.range)
  for(const p of [a,b]){
    assert.ok(p.elapsed<125&&p.elapsed>90)
    assert.ok(p.maxSpeed*3.6>240&&p.maxSpeed*3.6<270)
  }
})
test('every suit and tuning step adds real displacement on both standard routes',()=>{
  for(const bank of [-.4,.24]){
    const previousSuit=[]
    for(let suit=0;suit<4;suit++){
      let previousTune=0
      for(let tuning=0;tuning<=5;tuning++){
        const p=run(bank,true,120,suit,tuning)
        const label=`suit ${suit}, tuning ${tuning}, bank ${bank}`
        assert.equal(p.reason,'Landed',label)
        assert.ok(p.range>previousTune+10,label)
        if(suit)assert.ok(p.range>previousSuit[tuning]+25,label)
        previousTune=previousSuit[tuning]=p.range
      }
    }
  }
})
test('a running launch unlocks different destinations and matches the shop estimate',async()=>{
  const {estimate,coursePay,destinations}=await import('../src/career.ts')
  const runs=[]
  for(let suit=0;suit<4;suit++)for(let tuning=0;tuning<=5;tuning++){
    const p=Object.assign(new Pilot(),{suit,tuning})
    let launched=false
    for(let i=0;i<400&&!launched;i++)launched=p.move(1,0,0,step,true)
    assert.ok(launched)
    p.action()
    let pull=0
    for(let i=0;i<34000&&!p.reason;i++){
      p.tick(replayBank(p,i*step,-.4),p.mode==='chute'&&p.clear<=20?-1:0)
      if(!pull&&p.mode==='chute')pull=p.elapsed
    }
    assert.ok(pull>=90&&pull<130,`Unexpected glide duration ${pull}`)
    assert.equal(p.reason,'Landed')
    assert.ok(Math.abs(estimate(suit,tuning)-p.range)<25)
    assert.ok(p.split>0)
    const pay=coursePay(p.split,p.progress,p.lowPay,true)
    if(!tuning)assert.equal(pay.place.name,destinations[suit].name)
    if(tuning===0)runs.push(p)
  }
  // Keep the first split competitive while preserving a reason to buy
  // each suit, especially Apex for the last stretch.
  for(let i=1;i<runs.length;i++){
    assert.ok(runs[i].range-runs[i-1].range>700)
    assert.ok(runs[i-1].split-runs[i].split>2)
  }
  const advantage=runs[0].split-runs[3].split
  assert.ok(advantage>9&&advantage<10)
  assert.ok(runs[3].range-runs[2].range>2000)
  assert.ok(runs[0].lowPay>0)
})
test('the manual pull prompt leaves time to respond on both approaches',()=>{
  for(const bank of [-.4,.24])for(let suit=0;suit<4;suit++)for(const delay of [0,.5,1]){
    const p=Object.assign(new Pilot(),{suit,z:-.5,push:4.65})
    p.action()
    let cue=Infinity
    for(let n=0;n<34000&&!p.reason;n++){
      if(p.y<=p.pullCue)cue=Math.min(cue,p.elapsed)
      if(p.canDeploy&&p.elapsed>=cue+delay)p.action()
      p.tick(replayBank(p,n*step,bank),p.mode==='chute'&&p.clear<=20?-1:0,step,false)
    }
    assert.ok(p.split&&p.range>2900)
    assert.equal(p.reason,'Landed',JSON.stringify({bank,suit,delay,z:p.z}))
  }
})
test('worn wings retain less ram pressure at the same airspeed',async()=>{
  const {fly}=await import('../src/air.ts')
  let retained=0
  for(let suit=0;suit<4;suit++){
    const p=Object.assign(start(),{suit,clock:12,speed:52,sink:19})
    fly(p,0,0,step)
    const pressure=p.left+p.right+p.tail
    assert.ok(pressure>retained)
    retained=pressure
  }
})
test('digital key holds can clear either route and land without analog input',()=>{
  for(const [side,duration] of [[-1,1.75],[1,.5]]){
    const p=start()
    let key=0
    for(let n=0;n<34000&&p.mode!=='end';n++){
      const t=n*step
      // Extend the return bank from the west to line up with Split Crag.
      if(n%42===0&&p.z>=2350){
        const cue=p.bendHint()
        key=cue.endsWith('left')?-1:cue.endsWith('right')?1:0
      }
      const turn=p.z>=2350?key:t>=12&&t<12+duration?side:t>=19&&t<19+(side<0?2.1:duration)?-side:0
      p.tick(turn,p.mode==='chute'&&p.clear<20?-1:0)
    }
    assert.equal(p.reason,'Landed')
    assert.equal(p.line,side===1?rightLine:leftLine)
  }
})
test('manual deployment stays in the hands of the player when assist is off',()=>{
  const p=start()
  for(let n=0;n<34000&&p.mode!=='end';n++){
    const t=n*step,b=.24
    p.tick(replayBank(p,t,b),0,step,false)
  }
  assert.equal(p.opening,0);assert.equal(p.mode,'end')
  assert.ok(p.range>3500)
})
test('an unsteered flight hits rock and an unbraked landing fails',()=>{
  const p=run(0)
  assert.ok(['Terrain impact','Wing contact'].includes(p.reason));assert.ok(p.range>=810&&p.range<900)
  assert.ok(p.clear<6)
  assert.equal(run(.24,false).reason,'Hard landing')
})
test('coasting after the opening spires cannot complete either standard line',()=>{
  for(const suit of [0,1,2,3])for(const rank of [0,5])for(const bank of [-.4,.24]){
    const p=Object.assign(new Pilot(),{suit,tuning:rank,boots:rank,brakes:rank,diveKit:rank,slider:rank,pitchKit:rank})
    for(let i=0;i<400&&!p.move(1,0,0,step,true);i++){}
    p.action()
    let cue=0
    for(let i=0;i<13000&&!p.reason;i++){
      p.tick(p.z<2340?replayBank(p,i*step,bank):0,0)
      if(!cue&&p.bendHint().includes('Turn'))cue=p.elapsed
    }
    assert.ok(cue>0&&p.elapsed-cue>=4)
    assert.ok(p.z>2750&&p.z<bends[0].z+150)
    assert.ok(['Wing contact','Terrain impact','Tree contact'].includes(p.reason))
  }
})
test('more turns are needed after the first bend, including above the lower valley in Apex',()=>{
  for(const suit of [0,1,2,3])for(const rank of [0,5]){
    const p=Object.assign(new Pilot(),{suit,tuning:rank,boots:rank})
    for(let i=0;i<400&&!p.move(1,0,0,step,true);i++){}
    assert.ok(p.edge)
    p.action()
    // Let go after the pilot has begun to turn. Retain the actual roll,
    // direction and speed. Keep the final approach clear for deployment.
    const count=[2,3,4,8][suit]
    for(const bend of bends.slice(0,count)){
      while(p.mode==='fly'&&p.z<bend.z+60&&p.clock<260)p.tick(replayBank(p,Math.round(p.clock/step)*step,-.4),0)
      assert.equal(p.mode,'fly')
      const idle=Object.assign(new Pilot(),p)
      while(idle.mode==='fly'&&idle.elapsed-p.elapsed<35)idle.tick(0,0)
      assert.ok(['Wing contact','Terrain impact','Tree contact'].includes(idle.reason),
        `Coasted through the valley in suit ${suit} level ${rank} from ${bend.z} m`)
    }
  }
})
test('turn hints leave time for a delayed key press and release on every suit',()=>{
  for(const suit of [0,1,2,3])for(const rank of [0,5])for(const bank of [-.4,.24]){
    const p=Object.assign(new Pilot(),{suit,tuning:rank,boots:rank,brakes:rank,slider:rank})
    for(let i=0;i<400&&!p.move(1,0,0,step,true);i++){}
    p.action()
    // Sample at the HUD refresh rate. React to the last visible hint
    // after 310 ms, using only full key presses or releases.
    const pending=[]
    let read=0,key=0
    for(let i=0;i<32000&&!p.reason;i++){
      if(p.z>=2350&&p.mode==='fly'){
        if(p.elapsed>read){
          const cue=p.bendHint()
          pending.push([p.elapsed+.31,cue==='Turn left'?-1:cue==='Turn right'?1:0])
          read=p.elapsed+.08
        }
        if(pending.length&&p.elapsed>=pending[0][0])key=pending.shift()[1]
      }
      const turn=p.mode==='chute'?0:p.z>=2350?key:replayBank(p,i*step,bank)
      p.tick(turn,p.mode==='chute'&&p.clear<=20?-1:0)
    }
    assert.equal(p.reason,'Landed',JSON.stringify({suit,rank,bank,z:p.z}))
  }
})
test('glide speeds up after launch but opens and lands at normal speed',()=>{
  const p=start()
  assert.equal(p.pace,1)
  for(let n=0;n<8*120;n++)p.tick(0,0)
  assert.ok(p.pace>=1.5&&p.elapsed<6.4)
  p.action()
  for(let n=0;n<120;n++)p.tick(0,0)
  assert.equal(p.pace,1)
  const rig=Object.assign(start(),{suit:-1})
  for(let n=0;n<8*120;n++)rig.tick(0,0)
  assert.equal(rig.pace,1)
})
test('the next opening is visible from the inside approach 200 m before each bend',()=>{
  // Sample a sightline from a mid-height glide, offset toward the rock,
  // to the lower part of the next gap. No turn prompts or steering script.
  for(let i=0;i<bends.length-1;i++){
    const b=bends[i],next=bends[i+1]
    const x=b.x-35*Math.sign(b.x),z=b.z-200
    const y=ground(b.x,b.z)+450
    const target=ground(next.x,next.z)+90
    for(let d=0;d<next.z-z;d+=4){
      const t=d/(next.z-z)
      const clearance=y+(target-y)*t-ground(x+(next.x-x)*t,z+d)
      assert.ok(clearance>0,`Bend at ${b.z} m hides the opening at ${next.z} m`)
    }
  }
})
test('all suits can leave the right line, pass under the arch and land',()=>{
  assert.equal(archContact(arch[26].x,arch[26].bottom+5,archZ),1)
  for(const suit of [0,1,2,3]){
    const p=Object.assign(new Pilot(),{suit,z:-.42})
    p.push=p.sprintSpeed
    p.action()
    for(let i=0;i<35000&&!p.reason;i++){
      let turn=replayBank(p,i*step,.24)
      if(p.z>966&&p.z<2340){
        const entry=p.z<archZ-100
        const heading=Math.atan2((entry?180:0)-p.x,Math.max(145,(entry?archZ:2200)-p.z))
        turn=Math.max(-.95,Math.min(.95,(heading-p.heading)*p.speed*.11-p.roll*.15))
      }
      p.tick(turn,p.mode==='chute'&&p.clear<18?-1:0)
    }
    assert.ok(p.underArch)
    assert.equal(p.reason,'Landed')
  }
})
test('changing weather and equipment still allow a full flight',()=>{
  for(const [weather,setup] of [[1,0],[2,0],[3,0],[0,1],[0,2],[0,3],[0,4],[0,5]]){
    for(const suit of [0,3]){
      const p=Object.assign(new Pilot(),{suit,setup,weather,z:-.42})
      p.push=p.sprintSpeed;p.action()
      for(let i=0;i<35000&&!p.reason;i++){
        p.tick(replayBank(p,i*step,-.4),p.mode==='chute'&&p.clear<18?-1:0)
      }
      assert.equal(p.reason,'Landed',JSON.stringify({weather,setup,suit,z:p.z}))
    }
  }
})
test('guidance changes sides between bends and quiets down on a good line',()=>{
  const p=start()
  for(const b of bends){
    Object.assign(p,{z:b.z-660,x:0,speed:60})
    assert.ok(p.bendHint().endsWith(b.x<0?'left':'right'))
    p.x=b.x
    assert.equal(p.bendHint(),'')
  }
  p.mode='chute';p.x=0
  assert.equal(p.bendHint(),'')
})
test('a fast pass beside a rock face scores even with open air below',()=>{
  const b=bends[0]
  const side=Math.sign(b.x)
  const p=Object.assign(start(),{speed:65,sink:20,clock:60,z:b.z,x:b.x-side*92})
  const wall=ground(p.x-side*42,p.z)
  p.y=wall-80
  p.tick(0,0)
  assert.ok(p.clear>110&&p.skim>.4&&p.lowPay>0)
  p.progress=p.z+100
  p.tick(0,0)
  assert.equal(p.skim,0)
})
test('flight outcomes agree for 30, 60, 120 and 180 Hz display frames',()=>{
  for(const bank of [-.4,.24,0]){
    const final=run(bank)
    for(const hz of [30,60,120,180])assert.deepEqual(run(bank,true,hz),final)
  }
})
test('diving trades altitude for speed, then flaring spends speed',()=>{
  const a=start(),b=start()
  for(let i=0;i<1850;i++){a.tick(0,0);b.tick(0,i>=1300?1:0)}
  assert.ok(a.y>b.y+10 && Math.hypot(b.speed,b.sink)>Math.hypot(a.speed,a.sink))
  const sink=b.sink
  for(let i=0;i<350;i++)b.tick(0,-1)
  assert.ok(b.sink<sink-5)
})
test('line stretch precedes inflation and deployment locks distance',()=>{
  const p=start()
  for(let i=0;i<1200;i++)p.tick(0,0)
  p.action();const meters=p.range,initial=p.speed
  for(let i=0;i<36;i++)p.tick(0,0)
  assert.ok(p.opening>0&&p.opening<.18&&p.speed===initial)
  for(let i=0;i<64;i++)p.tick(0,0)
  assert.ok(p.opening>.42&&p.opening<.5&&p.speed<initial&&p.canopyPitch<-.1)
  for(let i=0;i<200;i++)p.tick(0,0)
  assert.equal(p.opening,1);assert.equal(p.range,meters);assert.ok(p.speed>20&&p.speed<22)
  for(let i=0;i<240;i++)p.tick(0,0)
  assert.ok(Math.abs(p.speed-20)<.2)
})
test('the first jump can land on the upper shelf with assist or a manual pull',()=>{
  for(const push of [0,1.85,4.65]){
    for(const assist of [true,false]){
      const p=Object.assign(new Pilot(),{suit:-1,push,z:-.42})
      p.action()
      for(let i=0;i<3600&&p.mode!=='end';i++){
        if(!assist&&i===1200)p.action()
        p.tick(0,p.mode==='chute'&&p.clear<22?-1:0,step,assist)
      }
      assert.equal(p.reason,'Landed')
      assert.ok(p.range>50&&p.range<100&&p.z<180)
      assert.equal(p.left+p.right+p.tail,0)
    }
  }
})
test('a range of reaction times to the manual cue reaches the first landing',()=>{
  for(const push of [0,1.85,4.65,6.35,7.85])for(const pitch of [-1,0,1]){
    for(const delay of [0,.25,.5,.75,1]){
      const p=Object.assign(new Pilot(),{suit:-1,push,z:-.42,slider:push>7?3:0})
      p.action()
      let cue=Infinity
      for(let n=0;n<3000&&!p.reason;n++){
        if(p.y<freefallCue)cue=Math.min(cue,p.clock)
        if(p.canDeploy&&p.clock>=cue+delay)p.action()
        p.tick(0,p.mode==='fly'?pitch:p.clear<=22?-1:0,step,false)
      }
      assert.equal(p.reason,'Landed',JSON.stringify({push,pitch,delay,z:p.z}))
      assert.ok(p.z<275)
    }
  }
})
test('a one-second delay after the diving canopy warning leaves time to flare',()=>{
  for(const bank of [-.4,.24])for(let suit=0;suit<4;suit++){
    const p=Object.assign(new Pilot(),{suit,push:6.3,z:-.5})
    p.action()
    let cue=Infinity
    for(let i=0;i<34000&&!p.reason;i++){
      if(p.brakeNow)cue=Math.min(cue,p.elapsed)
      if(p.elapsed>=cue)assert.ok(p.brakeNow)
      p.tick(replayBank(p,i*step,bank),p.mode==='chute'?(p.elapsed>=cue+1?-1:1):0)
    }
    assert.ok(Number.isFinite(cue))
    assert.equal(p.reason,'Landed')
  }
})
test('crag guidance anticipates lateral drift without steering for the player',()=>{
  const p=Object.assign(new Pilot(),{z:1400,heading:.15})
  assert.match(p.cragHint(),/left/)
  p.heading=-.15
  assert.match(p.cragHint(),/right/)
  p.x=120
  assert.match(p.cragHint(),/between/)
  p.roll=.6
  assert.equal(p.cragHint(),'')
})
test('freefall responds to body position and missing the pull results in impact',()=>{
  const fall=(bank,pitch)=>{
    const p=Object.assign(start(),{suit:-1})
    for(let i=0;i<960;i++)p.tick(bank,pitch,step,false)
    return p
  }
  assert.ok(fall(-.3,0).x<-10&&fall(.3,0).x>10)
  assert.ok(fall(0,1).sink>fall(0,-1).sink+9)
  const p=fall(0,0)
  for(let i=0;i<600&&p.mode!=='end';i++)p.tick(0,0,step,false)
  assert.equal(p.reason,'Terrain impact');assert.equal(p.opening,0)
  assert.ok(p.sink>45)
})
test('the four suits trade bank response against cruising speed',()=>{
  const [patched,ridge,kestrel,apex]=[0,1,2,3].map(suit=>{
    const p=Object.assign(start(),{suit})
    for(let i=0;i<1440;i++)p.tick(0,0)
    for(let i=0;i<18;i++)p.tick(1,1)
    return p
  })
  assert.ok(patched.roll<apex.roll&&apex.roll<kestrel.roll&&kestrel.roll<ridge.roll)
  assert.ok(ridge.trim>kestrel.trim&&kestrel.trim>patched.trim)
  assert.ok(run(-.4,true,120,3).maxSpeed>run(-.4,true,120,1).maxSpeed+3)
})
test('the open canopy drifts, rolls in gusts and banks into a turn',async()=>{
  const {canopy}=await import('../src/air.ts')
  const p=Object.assign(descending(0,200,3800),{speed:17,sink:11,windX:4,windZ:-2,buffet:.4})
  for(let i=0;i<120;i++)canopy(p,0,0,step)
  assert.ok(Math.abs(p.x-4)<1e-8&&Math.abs(p.z-3798)<1e-8)
  assert.ok(p.canopyRoll>.05&&p.heading>0)
  for(let i=0;i<120;i++)canopy(p,-1,0,step)
  assert.ok(p.canopyRoll<-.4&&p.heading<-.3&&p.sink>13)
})
test('canopy banks progressively, harness lags and released steering settles',async()=>{
  const {canopy}=await import('../src/air.ts')
  const p=Object.assign(descending(0,200,3800),{speed:20,sink:11.8})
  const advance=(turn,pitch,steps)=>{for(let i=0;i<steps;i++)canopy(p,turn,pitch,step)}
  advance(1,0,12)
  assert.ok(p.canopyRoll>p.roll&&p.roll>0&&p.canopyRoll<.2)
  advance(1,0,108)
  assert.ok(p.heading>.3&&p.heading<.58)
  const bank=p.canopyRoll
  advance(-1,0,1)
  assert.ok(p.canopyRoll>bank-.01)
  advance(-1,0,120)
  assert.ok(p.canopyRoll<-.4)
  advance(0,1,240)
  assert.ok(Math.abs(p.canopyRoll)<.01&&Math.abs(p.roll)<.01)
  assert.ok(p.speed>31&&p.sink>25)
  advance(0,-1,60)
  assert.ok(p.swing>.03&&p.speed<18&&p.sink<10)
  advance(0,-1,360)
  assert.ok(Math.abs(p.swing)<.002&&p.speed<7)
})
test('stock brakes can land through a mild crosswind and a late correction',()=>{
  for(const turn of [-1,1])for(const weather of [0,1,2,3]){
    // At 8,100 m the centre of Kestrel Pass is inside a ridge.
    const p=Object.assign(descending(0,58,7400),{speed:20,sink:11.8,weather})
    for(let i=0;i<1800&&!p.reason;i++){
      p.tick(p.clear<22?.45*turn:0,p.brakeNow?-1:0)
    }
    assert.equal(p.reason,'Landed',JSON.stringify({turn,weather,x:p.x,z:p.z}))
  }
})
test('a canopy dive builds speed and a timely brake recovers on either route',()=>{
  for(const bank of [-.4,.24]){
    const p=start()
    let dive=false
    for(let i=0;i<34000&&p.mode!=='end';i++){
      p.tick(replayBank(p,i*step,bank),p.mode==='chute'?(p.clear<22?-1:1):0)
      if(p.speed>26&&p.sink>22&&p.canopyPitch>.4)dive=true
    }
    assert.ok(dive&&p.canopyPitch<-.1&&p.sink<5)
    assert.equal(p.reason,'Landed')
    assert.ok(p.clock<run(bank).clock-2)
  }
})
test('aggressive alternating controls stay finite and bounded',()=>{
  for(let j=1;j<=16;j++){
    const rank=[0,2,4,5][Math.floor((j-1)/4)]
    const p=Object.assign(start(),{suit:j%4,tuning:rank,boots:rank,brakes:rank,diveKit:rank,slider:rank,pitchKit:rank})
    for(let i=0;i<34000&&p.mode!=='end';i++){
      p.tick(Math.sin(i*.009*j),Math.cos(i*.003*j))
      assert.ok(p.speed>0&&p.y<=launchHeight+2&&Number.isFinite(p.clear))
    }
    assert.equal(p.mode,'end')
  }
})
test('each pitch level reduces dive and pullout delay without changing full travel',()=>{
  let last=Infinity
  for(let rank=0;rank<=5;rank++){
    const p=Object.assign(start(),{pitchKit:rank})
    for(let i=0;i<1200;i++)p.tick(0,0)
    let time=0
    for(const dir of [1,-1]){
      while(dir*p.trim<.8&&time<300){p.tick(0,dir);time++}
      for(let i=0;i<150;i++)p.tick(0,dir)
      assert.ok(Math.abs(p.trim-dir)<.02)
    }
    assert.ok(time<last&&time<300)
    last=time
  }
})
test('every equipment tier has usable landing zones on both routes',()=>{
  for(let suit=0;suit<4;suit++)for(const bank of [-.4,.24]){
    for(let tuning=0;tuning<=5;tuning++)for(const rank of new Set([0,tuning])){
      const p=Object.assign(new Pilot(),{suit,tuning,boots:rank,brakes:rank,diveKit:rank,slider:rank,pitchKit:rank})
      for(let i=0;i<400&&!p.move(1,0,0,step,true);i++){}
      p.action()
      for(let i=0;i<34000&&!p.reason;i++)p.tick(replayBank(p,i*step,bank),p.mode==='chute'&&p.clear<=20?-1:0)
      assert.equal(p.reason,'Landed',JSON.stringify({suit,bank,tuning,rank,x:p.x,z:p.z}))
    }
  }
})
test('holding tuck trades height for airspeed and forward speed across all suits',()=>{
  for(let suit=0;suit<4;suit++)for(const rank of [0,5]){
    const p=Object.assign(new Pilot(),{suit,tuning:rank,diveKit:rank,z:-.4,push:6.35})
    p.action()
    for(let i=0;i<27*120;i++)p.tick(replayBank(p,i*step,-.4),0,step,false)
    const normal=Object.assign(new Pilot(),p)
    for(let i=0;i<600;i++){
      const before=p.tuck
      p.tick(0,0,step,false,true)
      normal.tick(0,0,step,false)
      assert.ok(p.tuck>=before&&p.tuck-before<.06)
    }
    assert.equal(p.mode,'fly')
    assert.ok(p.tuck>.99&&p.spanScale<.75)
    assert.ok(p.airspeed>normal.airspeed+2&&p.speed>normal.speed)
    assert.ok(p.y<normal.y-10&&p.sink>normal.sink)
    const sink=p.sink
    p.tick(0,0,step,false)
    assert.ok(p.tuck>.9)
    for(let i=0;i<360;i++)p.tick(0,0,step,false)
    assert.ok(p.tuck<.001&&p.sink<sink)
  }
})
test('tuck respects launch, freefall, parachute deployment and release',()=>{
  const rig=Object.assign(start(),{suit:-1}),p=start()
  for(let i=0;i<360;i++){
    rig.tick(0,0,step,false,true)
    p.tick(0,0,step,false,true)
    if(i<180)assert.equal(p.tuck,0)
  }
  assert.equal(rig.tuck,0)
  assert.ok(p.tuck>.99)
  p.action()
  for(let i=0;i<300;i++)p.tick(0,0,step,false,true)
  assert.equal(p.opening,1)
  assert.ok(p.tuck<.001)
})
test('cycling tuck with dive and flare cannot add energy in still air',async()=>{
  const {fly}=await import('../src/air.ts')
  const p=Object.assign(start(),{suit:3,tuning:5,diveKit:5,speed:82,sink:19,clock:30,left:.96,right:.96,tail:.93})
  const energy=()=>9.81*p.y+.5*(p.speed**2+p.sink**2)
  for(let i=0;i<3000;i++){
    const before=energy()
    p.tuck=.5+.5*Math.sin(i*.024)
    fly(p,Math.sin(i*.012),Math.sin(i*.022),step)
    p.y-=step*p.sink
    assert.ok(energy()<before)
  }
})

test('sustained lift cannot strand a fully braked canopy above the plain',async()=>{
  const {canopy}=await import('../src/air.ts')
  const p=Object.assign(descending(0,320,8400),{brakes:5,windUp:4.6})
  for(let i=0;i<1200;i++)canopy(p,0,-1,step)
  assert.ok(p.sink>=1.2)
})
