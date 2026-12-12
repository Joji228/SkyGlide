import {rightLine} from '../src/course.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCareer,redeem,chooseSuit,tune,suits,upgrades,reward,tracks,installed,capacity,collect} from '../src/career.ts'

test('fresh and corrupt saves cannot equip a locked suit or give invalid funds',()=>{
  const starter={credits:0,highest:-1,equipped:-1,tuning:0,boots:0,diveKit:0,slider:0,brakes:0,pitchKit:0,badges:0,pin:-1}
  for(const raw of [null,'null','{','{"credits":-100,"highest":9,"equipped":2,"tuning":1.5}']){
    assert.deepEqual(readCareer(raw),starter)
  }
  assert.deepEqual(readCareer('{"credits":100,"highest":1,"equipped":3,"tuning":1}'),
    {...starter,credits:100,highest:1,equipped:0,tuning:1})
})

test('one deployment funds the patched suit and older players retain their kit',()=>{
  const save={credits:74,highest:0,equipped:0,tuning:1}
  assert.deepEqual(readCareer(JSON.stringify(save)),{...readCareer(null),...save})
  const c=readCareer(null)
  assert.equal(chooseSuit(c,0),false)
  c.credits=reward(0,false,'',true).total
  assert.equal(tune(c),false)
  assert.ok(chooseSuit(c,0))
  assert.equal(c.credits,0)
  assert.ok(chooseSuit(c,-1))
  assert.deepEqual(readCareer(JSON.stringify(c)),c)
  assert.ok(chooseSuit(c,0))
  assert.equal(c.credits,0)
})
test('practice aside, distance pays even on impact, with clean landing bonuses',()=>{
  assert.equal(reward(0,false,'').total,0)
  assert.equal(reward(819,false,'').total,81)
  assert.equal(reward(3200,false,rightLine).total,320)
  assert.equal(reward(3200,true,'West bowl').total,630)
  assert.equal(reward(3200,true,rightLine).total,730)
})

test('a clean first jump buys both starter items and repeat short jumps pay less per minute',()=>{
  const c=readCareer(null)
  const first=reward(62,true,'',true)
  assert.deepEqual(first,{distance:9,landing:40,notch:0,starter:40,total:89})
  c.credits=first.total
  assert.ok(chooseSuit(c,0))
  assert.ok(tune(c))
  assert.equal(c.credits,9)
  const repeat=reward(62,true,'')
  assert.equal(repeat.total,49)
  // Representative upper shelf and full valley runs, in seconds.
  assert.ok(repeat.total/17<reward(3367,true,'West bowl').total/80)
  assert.ok(repeat.total/17<reward(3400,true,rightLine).total/80)
})

test('bonuses ramp up after the pass and reach full value at 2 km before deployment',()=>{
  assert.deepEqual(reward(900,true,rightLine),
    {distance:135,landing:40,notch:0,starter:0,total:175})
  assert.deepEqual(reward(1450,true,rightLine),
    {distance:217,landing:95,notch:50,starter:0,total:362})
  assert.deepEqual(reward(1999,true,rightLine),
    {distance:299,landing:149,notch:99,starter:0,total:547})
  assert.deepEqual(reward(2000,true,rightLine),
    {distance:300,landing:150,notch:100,starter:0,total:550})
  assert.equal(reward(2000,true,'West bowl').total,450)
  assert.equal(reward(2000,false,rightLine).total,200)
  for(const range of [-1,NaN,Infinity])assert.equal(reward(range,false,'').total,0)
})

test('a rookie can buy Ridge and a glide upgrade in three attempts at the first rock face',()=>{
  const c=readCareer(null)
  c.credits=reward(0,false,'',true).total
  assert.ok(chooseSuit(c,0))
  for(let i=0;i<3;i++)c.credits+=reward(819,false,'').total
  assert.ok(chooseSuit(c,1))
  assert.ok(tune(c))
  assert.equal(c.credits,3)
})

test('repeated crashes fund the full upgrade tree while safe arrivals always pay more',()=>{
  const cost=tracks.flatMap(track=>track.items).reduce((sum,item)=>sum+item.price,0)
  assert.equal(cost,14930)
  assert.ok(reward(2200,false,'').total*4>=suits[2].price)
  for(const distance of [0,80,900,2200,3200,9000,12400]){
    const crash=reward(distance,false,rightLine)
    assert.equal(crash.total,Math.floor(distance/10))
    assert.ok(reward(distance,true,rightLine).total>=crash.total*1.5+40)
  }
})

test('suits unlock in sequence, cannot overdraw and only charge once',()=>{
  const c=readCareer(null)
  assert.equal(chooseSuit(c,1),false)
  c.credits=5000
  assert.equal(chooseSuit(c,2),false)
  for(const i of [0,1,2,3]){
    const balance=c.credits
    assert.ok(chooseSuit(c,i))
    assert.ok(chooseSuit(c,0))
    assert.ok(chooseSuit(c,i))
    assert.equal(c.equipped,i)
    assert.equal(c.credits,balance-suits[i].price)
  }
  assert.deepEqual(readCareer(JSON.stringify(c)),c)
})
test('tuning carries over between suits and stops at the last upgrade',()=>{
  const c=readCareer(null)
  assert.equal(tune(c),false)
  c.credits=upgrades.reduce((sum,u)=>sum+u.price,0)+suits[1].price+suits[0].price
  assert.ok(chooseSuit(c,0))
  assert.ok(tune(c))
  assert.ok(chooseSuit(c,1))
  assert.ok(tune(c))
  assert.ok(tune(c))
  assert.ok(tune(c))
  assert.ok(tune(c))
  assert.equal(tune(c),false)
  assert.equal(c.credits,0)
  assert.equal(c.tuning,5)
})
test('speed, proximity and far bank pay only after landing',async()=>{
  const {coursePay}=await import('../src/career.ts')
  assert.equal(coursePay(33,12500,46.8,false).total,0)
  assert.equal(coursePay(33,12500,46.8,true).total,70+180+46)
  assert.equal(coursePay(43,3100,6.4,true).total,6)
  assert.equal(coursePay(0,0,0,true).total,0)
})
test('all equipment lines are independent, persistent and capped',()=>{
  const c=readCareer('{"highest":2,"equipped":1,"credits":30000,"tuning":2,"boots":6,"slider":-2,"pin":10}')
  assert.equal(installed(c),2)
  assert.equal(c.pin,-1)
  let balance=c.credits
  for(const track of [...tracks].reverse()){
    assert.equal(track.items.length,5)
    while(c[track.key]<track.items.length){
      balance-=track.items[c[track.key]].price
      assert.ok(tune(c,track))
      assert.equal(c.credits,balance)
    }
    assert.ok(!tune(c,track))
  }
  assert.equal(installed(c),capacity)
  assert.deepEqual(readCareer(JSON.stringify(c)),c)
})
test('challenge prizes can stack and cannot be claimed again after reloading',()=>{
  const c=readCareer('{"highest":2,"equipped":1,"pin":1}')
  const f={throughGap:true,split:34.99,progress:3300,line:rightLine,lowPay:89.99}
  assert.deepEqual(collect(c,f).map(t=>t.prize),[180,230,400])
  assert.equal(c.pin,-1)
  const reload=readCareer(JSON.stringify(c))
  assert.deepEqual(collect(reload,f),[])
  assert.deepEqual(collect(reload,{...f,lowPay:90,progress:12400}).map(t=>t.prize),[320,550])
})
test('joji grants repeatable credits without changing progression',()=>{
  const c=readCareer(null)
  assert.equal(redeem(c,'joji!'),0)
  assert.equal(redeem(c,'joji'),10000)
  assert.equal(redeem(c,'joji'),10000)
  assert.deepEqual(readCareer(JSON.stringify(c)),{...readCareer(null),credits:20000})
  assert.ok(chooseSuit(c,0))
  assert.equal(c.credits,19960)
})
