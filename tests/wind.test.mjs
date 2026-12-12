import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Wind} from '../src/wind.ts'
import {Pilot} from '../src/sim.ts'

// Stub the Web Audio clock and record scheduled events without a sound device.
class Param {
  setTargetAtTime(v,t,rate){
    assert.ok(Number.isFinite(v)&&t>=0&&rate>0)
    this.value=v
  }
  setValueAtTime(v,t){assert.ok(Number.isFinite(v)&&t>=0)}
  linearRampToValueAtTime(v,t){assert.ok(v>=0&&t>=0)}
  exponentialRampToValueAtTime(v,t){assert.ok(v>0&&t>=0)}
}
class Node {
  connect(node){return node}
}
class Context {
  destination=new Node()
  currentTime=0
  sampleRate=48000
  starts=0
  createGain(){return Object.assign(new Node(),{gain:new Param()})}
  createBiquadFilter(){return Object.assign(new Node(),{frequency:new Param(),Q:new Param()})}
  createStereoPanner(){return Object.assign(new Node(),{pan:new Param()})}
  createDynamicsCompressor(){
    return Object.assign(new Node(),{threshold:{},knee:{},ratio:{},attack:{},release:{}})
  }
  createBuffer(_,size){return {duration:size/this.sampleRate,getChannelData:()=>new Float32Array(size)}}
  createBufferSource(){
    return Object.assign(new Node(),{start:()=>this.starts++,stop:()=>{}})
  }
  createOscillator(){return Object.assign(this.createBufferSource(),{frequency:new Param()})}
}

test('opening cues fire once per stage, with independent quiet and mute controls',t=>{
  const previous=globalThis.AudioContext
  globalThis.AudioContext=Context
  t.after(()=>{if(previous)globalThis.AudioContext=previous;else delete globalThis.AudioContext})
  const wind=new Wind(),p=new Pilot()
  wind.start()
  const ctx=wind.context
  const update=quiet=>{ctx.currentTime+=.04;wind.update(p,quiet)}
  update(false)
  const ambient=ctx.starts
  p.mode='chute'
  for(const amount of [.01,.19,.43]){
    const before=ctx.starts
    p.opening=amount;update(false)
    const after=ctx.starts
    assert.ok(after>before)
    update(true);update(false)
    assert.equal(ctx.starts,after)
  }
  assert.ok(ctx.starts>ambient)
  p.reason='Water landing';p.mode='end'
  wind.impact(p)
  const impact=ctx.starts
  assert.equal(wind.mix.air.gain.value,0)
  wind.setLevels(1,.4,0)
  wind.purchase()
  assert.equal(ctx.starts,impact)
  wind.setLevels(1,0,1)
  wind.purchase()
  assert.ok(ctx.starts>impact)
  wind.reset()
  assert.equal(wind.voices.size,0)
})
