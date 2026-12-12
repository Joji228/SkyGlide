import type {Pilot} from './sim'
export class Wind {
  context?:AudioContext
  master!:GainNode
  gust!:BiquadFilterNode
  noise!:AudioBuffer
  lastStep=-1;opened=false
  reset(){this.lastStep=-1;this.opened=false}
  start(){
    if(!this.context){
      try{this.context=new AudioContext()}catch{return}
      const ctx=this.context
      this.master=ctx.createGain();this.master.gain.value=0;this.master.connect(ctx.destination)
      this.noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate)
      const data=this.noise.getChannelData(0)
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
      const stream=ctx.createBufferSource();stream.buffer=this.noise;stream.loop=true
      this.gust=ctx.createBiquadFilter();this.gust.type='lowpass';this.gust.frequency.value=350
      stream.connect(this.gust).connect(this.master);stream.start()
    }
    if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }
  burst(hz:number,duration:number){
    const c=this.context!
    const f=c.createBiquadFilter(),v=c.createGain(),s=c.createBufferSource()
    f.type='lowpass';f.frequency.value=hz;s.buffer=this.noise
    s.connect(f).connect(v).connect(this.master)
    v.gain.setValueAtTime(2.4,c.currentTime)
    v.gain.exponentialRampToValueAtTime(.001,c.currentTime+duration)
    s.start();s.stop(c.currentTime+duration)
  }
  update(p:Pilot,quiet:boolean){
    const c=this.context
    if(!c)return
    const u=Math.min(1.6,p.airspeed/56)
    const flutter=Math.abs(p.buffet)*u+Math.abs(p.left-p.right)
    const volume=.11+.29*u+.046*flutter+.02*Math.sin(c.currentTime*1.7)
    this.master.gain.setTargetAtTime(quiet?0:volume,c.currentTime,.075)
    if(quiet)return
    this.gust.frequency.setTargetAtTime(350+u*u*1100+flutter*420+Math.abs(p.roll)*210,c.currentTime,.08)
    if(p.mode==='walk'){
      const step=Math.floor(p.stride/Math.PI+p.stance)
      if(step!==this.lastStep&&p.motion>.32)this.burst(Math.abs(p.x)<2.24?520:1600,.16)
      this.lastStep=step;this.opened=false
    }
    if(!this.opened&&p.opening>.4){this.opened=true;this.burst(1850,.7)}
  }
}
