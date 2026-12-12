import {clamp,deck,smooth,stream} from './land.ts'
import {olympus} from './course.ts'
import type {Pilot} from './sim.ts'

// Loose patched panels beat more slowly. Ridge has a lighter, brighter
// rustle, while the tighter Apex leaves the airflow more exposed.
const fabrics=[
  {hz:1040,rate:34,level:1.38},{hz:1860,rate:54,level:1.09},
  {hz:1350,rate:45,level:1},{hz:1620,rate:61,level:.79}
]

// Each side starts at a different point in one reusable noise recording.
// The low rumble stays centred so it also translates to mono speakers.
function loop(c:AudioContext,noise:AudioBuffer,out:GainNode,pan:number,type:BiquadFilterType,q:number){
  const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
  source.buffer=noise;source.loop=true
  filter.type=type;filter.Q.value=q;gain.gain.value=0
  source.connect(filter).connect(gain)
  if(pan){
    const stereo=c.createStereoPanner()
    stereo.pan.value=pan;gain.connect(stereo).connect(out)
  }else gain.connect(out)
  source.start(0,Math.random()*noise.duration)
  return (hz:number,level:number,now:number)=>{
    filter.frequency.setTargetAtTime(hz,now,.057)
    gain.gain.setTargetAtTime(level,now,.033)
  }
}

function bus(c:AudioContext,out:AudioNode,volume:number){
  const node=c.createGain()
  node.gain.value=volume;node.connect(out)
  return node
}

function mixer(c:AudioContext,main:number,windLevel:number,fx:number){
  const guard=c.createDynamicsCompressor()
  guard.threshold.value=-9;guard.knee.value=6;guard.ratio.value=8
  guard.attack.value=.003;guard.release.value=.15;guard.connect(c.destination)
  const master=bus(c,guard,main),wind=bus(c,master,windLevel),effects=bus(c,master,fx)
  const air=bus(c,wind,0),motion=bus(c,effects,0)
  const noise=c.createBuffer(1,c.sampleRate*4,c.sampleRate)
  const data=noise.getChannelData(0)
  for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
  return {
    master,wind,effects,air,motion,noise,
    rumble:loop(c,noise,air,0,'lowpass',-3),
    left:loop(c,noise,air,-.86,'bandpass',.88),
    right:loop(c,noise,air,.86,'bandpass',.88),
    cloth:loop(c,noise,motion,0,'bandpass',1.45),
    reflection:loop(c,noise,motion,0,'bandpass',.84),
    river:loop(c,noise,motion,0,'lowpass',-2)
  }
}

export class Wind {
  private context?:AudioContext
  private mix?:ReturnType<typeof mixer>
  private master=.85
  private windLevel=.8
  private fx=.9
  private quiet=true
  private step=0
  private opening=0
  private mode:Pilot['mode']='walk'
  private nextMix=0
  private beat=0
  private voices=new Set<AudioScheduledSourceNode>()

  setLevels(master:number,wind:number,effects:number){
    this.master=clamp(master);this.windLevel=clamp(wind);this.fx=clamp(effects)
    if(!this.mix||!this.context)return
    const now=this.context.currentTime
    this.mix.master.gain.setTargetAtTime(this.master,now,.012)
    this.mix.wind.gain.setTargetAtTime(this.windLevel,now,.012)
    this.mix.effects.gain.setTargetAtTime(this.fx,now,.012)
  }
  start(){
    if(!this.master||typeof AudioContext==='undefined')return
    if(!this.context){
      try{
        this.context=new AudioContext()
        this.mix=mixer(this.context,this.master,this.windLevel,this.fx)
      }catch{
        // Audio can be restricted by the browser. Controls must keep working.
        void this.context?.close().catch(()=>{})
        this.context=undefined
        return
      }
    }
    if(this.context.state==='suspended')void this.context.resume().catch(()=>{})
  }
  reset(){
    this.step=this.opening=this.nextMix=this.beat=0;this.mode='walk'
    for(const source of this.voices)source.stop()
    this.voices.clear()
  }

  // Short, independently scheduled events. A pitched body under a noise
  // transient gives a boot, taut line or harness its own resonant character.
  private cue(hz:number,endHz:number,level:number,duration:number,delay=0,pan=0,tone=false){
    const c=this.context,m=this.mix
    if(!c||!m||!this.fx||!this.master)return
    const t=c.currentTime+delay,env=c.createGain(),stereo=c.createStereoPanner()
    stereo.pan.value=pan
    env.connect(stereo).connect(this.quiet?m.effects:m.motion)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(level,t+Math.min(.018,duration*.08))
    env.gain.exponentialRampToValueAtTime(.0001,t+duration)
    let source:AudioScheduledSourceNode
    if(tone){
      const osc=c.createOscillator()
      osc.frequency.setValueAtTime(hz,t)
      osc.frequency.exponentialRampToValueAtTime(endHz,t+duration*.66)
      osc.connect(env);osc.start(t);source=osc
    }else{
      const s=c.createBufferSource(),f=c.createBiquadFilter()
      f.type='lowpass';f.Q.value=-2
      f.frequency.setValueAtTime(hz,t)
      f.frequency.exponentialRampToValueAtTime(endHz,t+duration)
      s.buffer=m.noise;s.connect(f).connect(env)
      s.start(t,Math.random()*(m.noise.duration-duration));source=s
    }
    source.stop(t+duration)
    this.voices.add(source)
    source.onended=()=>this.voices.delete(source)
  }
  purchase(){
    // The shop can be opened before the first movement key is pressed.
    this.start()
    this.cue(3200,850,.24,.065)
    this.cue(620,620,.07,.17,.015,-.1,true)
    this.cue(930,930,.055,.22,.077,.1,true)
  }
  impact(p:Pilot){
    if(!this.mix)return
    this.update(p,true)
    const force=clamp(Math.hypot(p.speed,p.sink)/50,.24,1)
    if(p.reason==='Water landing'){
      this.cue(740,180,1.3,.55)
      this.cue(4700,1150,.46,1.35,.04,-.62)
      this.cue(3800,760,.5,1.4,.08,.62)
    }else{
      const soft=p.reason==='Landed'
      this.cue(soft?128:165,42,.35*force,.37,0,0,true)
      this.cue(soft?810:1850,90,1.36*force,.48)
      this.cue(3500,370,.42*force,.65,.062,.36)
      if(p.reason==='Tree contact'||p.reason==='Canopy contact'){
        this.cue(4200,960,.59,.78,0,-.68)
        this.cue(2600,210,.67,.24,.1,.51)
      }
    }
    if(p.opening>.45)this.cue(1900,380,.31,.92,.16,-.44)
  }

  private movement(p:Pilot,foot:number){
    if(p.mode==='walk'&&foot!==this.step&&p.motion>.26){
      const pan=foot%2?.28:-.28,wood=deck(p.x,p.z)
      const weight=p.motion*(.75+.3*p.run),pitch=.91+Math.random()*.09+.022*p.push
      this.cue((wood?850:2450)*pitch,140,.67*weight,.19,0,pan)
      if(wood)this.cue(159*pitch,81,.084*weight,.145,0,pan,true)
      this.cue(wood?1900:4200,560,.17*weight,.16,.036,pan)
    }
    if(this.mode==='walk'&&p.mode==='fly'&&p.clock<.3){
      this.cue(590,130,.85,.23)
      this.cue(2100,700,.32,.54,.055)
      if(p.suit>=0){
        this.cue(2900,860,.29,.45,.38,-.55)
        this.cue(2450,690,.28,.44,.43,.55)
        this.cue(510,145,.47,.54,.87)
      }
    }
    if(p.mode!=='chute')return
    // Extraction, line stretch and inflation follow the physical opening
    // fraction, so a pause or delayed frame cannot desynchronise the cues.
    if(this.mode!=='chute'){
      this.cue(3500,700,.59,.19,0,.37)
      this.cue(1100,3000,.23,.31,.065,-.25)
    }
    if(this.opening<.18&&p.opening>=.18){
      this.cue(4100,800,.38,.16,0,-.56)
      this.cue(3100,360,.44,.17,.034,.56)
    }
    if(this.opening<.42&&p.opening>=.42){
      this.cue(515,110,1.73,.86)
      this.cue(119,49,.16,.49,.032,0,true)
      this.cue(2300,680,.57,.68,.105,.38)
      this.cue(1550,490,.47,.74,.152,-.38)
    }
  }
  update(p:Pilot,quiet:boolean){
    const c=this.context,m=this.mix,foot=Math.floor(p.stride/Math.PI+p.stance)
    if(c&&m){
      const now=c.currentTime
      if(quiet!==this.quiet){
        this.quiet=quiet
        m.air.gain.setTargetAtTime(quiet?0:1,now,.022)
        m.motion.gain.setTargetAtTime(quiet?0:1,now,.012)
        this.nextMix=0
      }
      if(!quiet){
        this.movement(p,foot)
        // Events follow every frame. Continuous filters only need ~40 Hz.
        if(now>=this.nextMix){
          this.nextMix=now+.025
          const speed=clamp(p.airspeed/56,0,1.6),open=smooth(.2,.94,p.opening)
          const bare=p.suit<0?1-open:0
          const cross=p.windX*Math.cos(p.heading)-p.windZ*Math.sin(p.heading)
          const bias=clamp(.24*p.roll+.055*cross+.18*p.buffet+.17*p.canopyRoll,-.53,.53)
          const flutter=Math.abs(p.buffet)+Math.abs(p.left-p.right)
          const gust=.95+.08*Math.sin(1.37*now)+.06*Math.sin(2.4*now)+.12*flutter
          const dive=clamp(p.trim*(1-open)+open*2*p.canopyPitch),brake=clamp(-p.trim)
          const rush=(.045+.15*speed+.028*bare+.032*open*dive+.06*p.skim+.055*dive*speed)*gust
          const streamDistance=Math.hypot(p.x-stream(p.z),p.clear)
          const water=p.z>(olympus?3100:7100)?1-smooth(15,210,streamDistance):0
          m.river(1550,.29*water,now)
          m.reflection(290+510*speed+470*p.skim,.4*p.skim*speed,now)
          if(p.skim>.35&&now>this.beat){
            this.beat=now+.65-.23*p.skim
            this.cue(89,42,.108,.19,0,0,true)
            this.cue(73,35,.078,.16,.125,0,true)
          }
          const hz=450+speed*speed*960+185*bare+220*dive+250*p.tuck+110*flutter
          m.rumble(190+245*speed+160*p.skim,.18+speed*.32+.07*open+.21*p.skim,now)
          m.left(hz*.94,rush*(1-bias),now)
          m.right(hz*1.06,rush*(1+bias),now)
          const fabric=fabrics[p.suit]??fabrics[2]
          const phase=p.travel*fabric.rate/56
          const flap=.66+.24*Math.sin(phase)+.1*Math.sin(phase*1.57)
          const load=(p.left+p.right+p.tail)/3
          const wing=flap*fabric.level*load*(.069+.23*flutter+.056*brake+.21*p.tuck*(1-p.tuck))
          const canopy=open*(.071+.12*brake+.074*dive+.11*Math.abs(p.canopyRoll))
          const cloth=wing+(.74+.26*Math.sin(p.clock*33))*(canopy+.046*bare*speed)
          m.cloth(fabric.hz*(1-open)+1850*open+480*speed,cloth,now)
        }
      }
    }
    this.step=foot;this.opening=p.opening;this.mode=p.mode
  }
}
