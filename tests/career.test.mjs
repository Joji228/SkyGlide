import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readCareer,chooseSuit,tune,suits,upgrades,reward} from '../src/career.ts'

test('fresh and corrupt saves cannot equip a locked suit or give invalid funds',()=>{
  const starter={credits:0,highest:0,equipped:0,tuning:0}
  for(const raw of [null,'null','{','{"credits":-100,"highest":9,"equipped":2,"tuning":1.5}']){
    assert.deepEqual(readCareer(raw),starter)
  }
  assert.deepEqual(readCareer('{"credits":100,"highest":1,"equipped":3,"tuning":1}'),
    {...starter,credits:100,highest:1,tuning:1})
})

test('practice aside, distance pays even on impact, with clean landing bonuses',()=>{
  assert.equal(reward(0,false,'').total,0)
  assert.equal(reward(819,false,'').total,40)
  assert.equal(reward(3200,false,'East notch').total,160)
  assert.equal(reward(3200,true,'West bowl').total,470)
  assert.equal(reward(3200,true,'East notch').total,570)
})

test('suits unlock in sequence, cannot overdraw and only charge once',()=>{
  const c=readCareer(null)
  assert.equal(chooseSuit(c,1),false)
  c.credits=5000
  assert.equal(chooseSuit(c,2),false)
  for(const i of [1,2,3]){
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
  c.credits=upgrades.reduce((sum,u)=>sum+u.price,0)+suits[1].price
  assert.ok(tune(c))
  assert.ok(chooseSuit(c,1))
  assert.ok(tune(c))
  assert.ok(tune(c))
  assert.equal(tune(c),false)
  assert.equal(c.credits,0)
  assert.equal(c.tuning,3)
})
