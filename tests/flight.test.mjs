import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Pilot,step} from '../src/sim.ts'
import {east,north,nx,heights,ground,hitsTree,trees,lakeLevel,isWater} from '../src/land.ts'
const start=()=>{
  const p=new Pilot()
  p.z=-.42;p.action();return p
}
function run(bank,brake=true,rate=120) {
  const p=start()
  let n=0
  for(let f=1;f<=rate*145&&p.mode!=='end';f++){
    while(n<Math.floor(f*120/rate)&&p.mode!=='end'){
      const t=n++/120
      p.tick(t<20?0:t<24?bank:t<32?-bank:t<36?bank:0,
        p.mode==='chute'&&p.clear<15&&brake?-1:0)
    }
  }
  return p
}
test('walk to the lip, stop, walk back and launch deliberately',()=>{
  const p=new Pilot()
  p.action();assert.equal(p.mode,'walk')
  for(let i=0;i<800;i++)p.move(1,0,0,step)
  assert.ok(p.edge&&p.z<0)
  for(let i=0;i<100;i++)p.move(-1,0,0,step)
  assert.ok(!p.edge)
  for(let i=0;i<200;i++)p.move(1,0,0,step)
  p.action();p.action();assert.equal(p.mode,'fly')
})
test('deck rails and the side ledge cannot be walked through',()=>{
  const p=new Pilot()
  for(let i=0;i<400;i++)p.move(0,1,0,step)
  assert.ok(p.x<1.8)
  p.x=4
  for(let i=0;i<800;i++)p.move(1,0,0,step)
  assert.ok(!p.edge&&p.z<=-4.3)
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
test('lake clearance, wing contact and parachute touchdown use the water surface',()=>{
  assert.ok(ground(0,4600)<-60)
  const p=descending(0,9,4600)
  p.tick(0,-1)
  assert.equal(p.clear,p.y-lakeLevel)
  for(let n=0;n<600&&p.mode!=='end';n++)p.tick(0,-1)
  assert.equal(p.reason,'Water landing')
  assert.ok(p.clear> .99&&p.clear<=1.02)
  const wing=Object.assign(start(),{y:lakeLevel+.57,z:4600,clock:110,roll:.89,speed:36,sink:12})
  wing.tick(1,0,step,false)
  assert.equal(wing.reason,'Wing contact')
})
test('slightly negative meadow elevations are grass, river is water',()=>{
  const z=4000,x=-193.5+43*Math.sin(z*.011)+12*Math.sin(z*.022)
  assert.ok(ground(0,z)<0&&!isWater(0,z))
  for(const [east,reason] of [[0,'Landed'],[x,'Water landing']]){
    const p=descending(east,ground(east,z)+1.03,z)
    p.tick(0,-1)
    assert.equal(p.reason,reason)
  }
})
test('a tree can catch the outer cells while missing the pilot',()=>{
  const t=trees[0],p=descending(t.x-3.288,t.y+8,t.z)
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
  assert.ok(first>20&&p.clock-first>=3)
  assert.equal(p.canDeploy,false)
  for(const bank of [-.575,.36]){
    const clear=start()
    for(let n=0;n<15000&&clear.mode==='fly';n++){
      const t=n*step
      clear.tick(t<20?0:t<24?bank:t<32?-bank:t<36?bank:0,0)
      if(n%9===0)assert.equal(clear.terrainAhead(),false,'False warning at '+t+' s')
    }
    assert.equal(clear.mode,'chute')
  }
})
test('both routes work and the notch returns extra distance',()=>{
  const a=run(-.575),b=run(.36)
  assert.equal(a.reason,'Landed');assert.equal(b.reason,'Landed')
  assert.equal(a.line,'West bowl');assert.equal(b.line,'East notch')
  assert.ok(a.range>3150&&b.range>a.range)
})
test('digital key holds can clear either route and land without analog input',()=>{
  for(const [side,duration] of [[-1,1.5],[1,1]]){
    const p=start()
    for(let n=0;n<18000&&p.mode!=='end';n++){
      const t=n*step
      const turn=t>14&&t<14+duration?side:t>20&&t<20+duration?-side:0
      p.tick(turn,p.mode==='chute'&&p.clear<20?-1:0)
    }
    assert.equal(p.reason,'Landed')
    assert.equal(p.line,side===1?'East notch':'West bowl')
  }
})
test('manual deployment stays in the hands of the player when assist is off',()=>{
  const p=start()
  for(let n=0;n<15000&&p.mode!=='end';n++){
    const t=n*step,b=.36
    p.tick(t<20?0:t<24?b:t<32?-b:t<36?b:0,0,step,false)
  }
  assert.equal(p.opening,0);assert.equal(p.mode,'end')
  assert.ok(p.range>3500)
})
test('an unsteered flight hits rock and an unbraked landing fails',()=>{
  const p=run(0)
  assert.ok(['Terrain impact','Wing contact'].includes(p.reason));assert.ok(p.range>810&&p.range<900)
  assert.equal(run(.36,false).reason,'Hard landing')
})
test('flight outcomes agree for 30, 60, 120 and 180 Hz display frames',()=>{
  for(const bank of [-.575,.36,0]){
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
test('deployment locks distance, opening spans several steps',()=>{
  const p=start()
  for(let i=0;i<1200;i++)p.tick(0,0)
  p.action();const meters=p.range
  for(let i=0;i<100;i++)p.tick(0,0)
  assert.ok(p.opening>0&&p.opening<1)
  for(let i=0;i<200;i++)p.tick(0,0)
  assert.equal(p.opening,1);assert.equal(p.range,meters);assert.ok(p.speed<12)
})
test('aggressive alternating controls stay finite and bounded',()=>{
  for(let j=1;j<=16;j++){
    const p=start()
    for(let i=0;i<18000&&p.mode!=='end';i++){
      p.tick(Math.sin(i*.009*j),Math.cos(i*.003*j))
      assert.ok(p.speed>0&&p.y<=1652&&Number.isFinite(p.clear))
    }
    assert.equal(p.mode,'end')
  }
})
