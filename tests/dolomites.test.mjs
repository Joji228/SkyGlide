import {test} from 'node:test'
import assert from 'node:assert/strict'
globalThis.location={search:'?map=dolomites'}
await import('./flight.test.mjs')
const {hamlet,hitsBuilding}=await import('../src/land.ts')
test('the tower and houses have solid roofs with open air above',()=>{
  assert.ok(hamlet.length>15)
  for(const {x,y,z,h} of hamlet){
    assert.ok(hitsBuilding(x,y+h,z))
    assert.ok(!hitsBuilding(x,y+h+16,z))
  }
})
