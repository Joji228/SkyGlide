import {launchHeight,rise,leftLine,rightLine,bends} from './course.ts'
import {canopy,fly,freefall,windAt} from './air.ts'
import {sprintSpeed} from './gear.ts'
import {canopyBank,canopySway,canopyTrail,cellHeight,cellWidth,inflation} from './rig.ts'
import {archContact,archZ} from './arch.ts'
import {clamp,footing,ground,hitsTree,hitsBuilding,isWater,lakeLevel,props,smooth,mix,surface} from './land.ts'
export const step=1/120
export const autoHeight=115
export const freefallHeight=1318+rise
export const freefallCue=freefallHeight+45
export const meadow=2900
export const startZ=-12
export type Mode='walk'|'fly'|'chute'|'end'
export const damp=(x:number,y:number,rate:number,dt:number)=>mix(x,y,1-Math.exp(-rate*dt))
export const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
export class Pilot {
  mode:Mode='walk'
  suit=2;tuning=0
  weather=0;setup=0;paint=0
  boots=0;diveKit=0;slider=0;brakes=0;pitchKit=0
  throughGap=false
  underArch=false
  brakeNow=false
  x=0;z=startZ;y=launchHeight;yaw=0;heading=0;headYaw=0
  elapsed=0;split=0;lowPay=0;skim=0;progress=0
  stride=0;motion=0;clock=0;speed=0;sink=0;roll=0;lift=0;range=0;clear=0;opening=0
  walkX=0;walkZ=0;run=0;push=0
  windX=0;windZ=0;windUp=0;buffet=0;airspeed=0;travel=0
  tuck=0;left=0;right=0;tail=0;trim=0;trimRate=0;rollRate=0
  canopyPitch=0;canopyRoll=0;canopyRate=0
  swing=0;swingRate=0
  reason='';launchX=0;line='';maxSpeed=0
  get edge(){return this.mode==='walk'&&this.z>-.64&&Math.abs(this.x)<1.86}
  // Compress the long glide, fading back to real time as the lines load.
  // All physics steps remain 1/120 s, independent of display refresh rate.
  get pace(){
    if(this.suit<0||this.opening>=.35)return 1
    const cruise=.2+.33*smooth(150,300,this.y)
    return 1+cruise*smooth(.5,4,this.clock)*(1-smooth(0,.35,this.opening))
  }
  get spanScale(){return 1-.29*this.tuck}
  get canDeploy(){return this.mode==='fly'&&this.clock>1.3}
  // Give steep dives more warning. At normal glide speed this leaves
  // about half a second between the manual cue and the assisted pull.
  get pullCue(){return Math.max(autoHeight+10,this.sink*3.5)}
  // Give the player time to release a dive, then flare. Keep the warning
  // while the wing levels out so the instruction doesn't flash off.
  get brakeHeight(){return 28+21*Math.max(0,this.trim)}
  get overMeadow(){return this.z>4900}
  get sprintSpeed(){return sprintSpeed(this.boots)}
  get stepLength(){return mix(.78,1.32,this.run)+.47*smooth(4,8.85,this.push)}
  get stance(){return mix(.51,.265,this.run)-.072*smooth(4,8.85,this.push)}
  get spring(){return this.run*smooth(-2.75,-1.42,this.z)*(1-smooth(-1.42,-.64,this.z))}
  cragHint(){
    if(this.z<1210||this.z>1840||Math.cos(this.heading)<.75||Math.abs(this.roll)>.32)return ''
    const crossing=this.x+(2220-this.z)*Math.tan(this.heading)
    if(crossing< -60)return 'Turn right'
    if(crossing>74)return 'Turn left'
    return this.z<1560?'Fly between the rocks':''
  }
  // Estimate where the current bank will carry the pilot after release.
  // At high speed, start the next turn before passing the tip of the ridge.
  bendHint(){
    if(this.mode!=='fly'||this.z<2350||Math.cos(this.heading)<.62)return ''
    const bend=bends.find(b=>b.z>this.z+this.speed*this.speed*.04)
    if(!bend&&this.z>15000)return ''
    const distance=Math.max(270,(bend?.z??15600)-this.z)
    const heading=this.heading+.55*9.81*this.lift*Math.sin(this.roll)/Math.max(20,this.speed)
    const error=(bend?.x??0)-this.x-distance*Math.tan(heading)
    const margin=clamp(distance*.065,32,90)
    if(Math.abs(error)<margin)return Math.abs(this.roll)>.32?'Stop turning':''
    return error<0?'Turn left':'Turn right'
  }
  // Advisory only. Project the current glide over the terrain at HUD frequency.
  terrainAhead(){
    if(this.mode!=='fly'||this.clock<4)return false
    const sin=Math.sin(this.heading),cos=Math.cos(this.heading)
    // Include lateral acceleration so banking through a notch doesn't
    // trigger a warning for the wall on the outside of the turn.
    const lateral=9.81*this.lift*Math.sin(this.roll)
    const horizon=4-3.3*Math.abs(this.roll)-Math.min(.85,Math.abs(this.rollRate))
    for(let t=.25;t<=horizon;t+=.25){
      const side=.5*t*t*lateral,ahead=t*this.speed
      const x=this.x+ahead*sin+side*cos,z=this.z+ahead*cos-side*sin,y=this.y-this.sink*t
      if(y<surface(x,z)+2||archContact(x,y,z)===1||hitsBuilding(x,y,z))return true
    }
    return false
  }
  move(forward:number,side:number,view:number,dt:number,sprint=false){
    const len=Math.max(1,Math.hypot(forward,side)),s=Math.sin(view),c=Math.cos(view)
    const dx=(forward*s+side*c)/len,dz=(forward*c-side*s)/len
    const legal=(x:number,z:number)=>{
      if(Math.abs(x)>14||z< -21||z>-.23||z> -4.3&&Math.abs(x)>1.85)return false
      if(z> -10.4 && Math.abs(Math.abs(x)-2.09)<.35)return false
      return !props.some(p=>(x-p.x)**2+(z-p.z)**2<p.r*p.r)
    }
    // Accelerate through the first few strides, then lengthen the stride
    // as the runner builds speed. Keep strafing and stopping responsive.
    const pace=sprint?mix(4.3,this.sprintSpeed,Math.max(0,dz)):1.85
    const response=forward||side?(sprint?2.15:9):13
    this.walkX=damp(this.walkX,dx*pace,response,dt)
    this.walkZ=damp(this.walkZ,dz*pace,this.walkZ*dz<0?10:response,dt)
    if(!legal(this.x+this.walkX*dt,this.z))this.walkX=0
    this.x+=this.walkX*dt
    if(!legal(this.x,this.z+this.walkZ*dt))this.walkZ=0
    this.z+=this.walkZ*dt
    const speed=Math.hypot(this.walkX,this.walkZ)
    this.push=Math.max(this.walkZ,this.push*Math.exp(-dt*5))
    this.motion=damp(this.motion,clamp(speed/1.65),19,dt)
    this.run=damp(this.run,smooth(1.85,4.4,speed),12,dt)
    this.y=damp(this.y,footing(this.x,this.z),24,dt)
    if(speed>.08)this.yaw+=wrap(Math.atan2(this.walkX,this.walkZ)-this.yaw)*(1-Math.exp(-15*dt))
    // The sideways component of the view passes smoothly through zero
    // at a face-on view, where a wrapped angle would flip from +π to -π.
    const gaze=.85*Math.sin(this.yaw-view)
    const next=damp(this.headYaw,gaze,13,dt)
    this.headYaw+=clamp(next-this.headYaw,-3.8*dt,3.8*dt)
    this.stride+=speed*dt*Math.PI/this.stepLength
    // Walking and side-stepping stop safely. A positive sprint command
    // also lets a player who already walked to the lip run straight off.
    return this.edge&&sprint&&dz>.45
  }
  action(){
    if(this.mode==='walk' && this.edge){
      this.mode='fly';this.launchX=this.x;this.z=0;this.y=launchHeight+.96
      this.speed=4.75+this.push*.56;this.sink=-1.2-.15*this.push
      this.airspeed=Math.hypot(this.speed,this.sink);this.yaw=0;this.clear=.96
    }else if(this.canDeploy)this.mode='chute'
  }
  private canopyContact(){
    // Sample the centre of each inflated cell including its bank about the harness.
    const fill=smooth(.37,.96,this.opening),spread=.03+.97*fill,rise=smooth(.14,.46,this.opening)
    const sin=Math.sin(this.yaw),cos=Math.cos(this.yaw)
    const bank=canopyBank(this),s=Math.sin(bank),c=Math.cos(bank)
    const trail=canopyTrail(this,rise,fill),sway=canopySway(this)*rise
    for(let i=-6;i<=6;i++){
      const u=i/6.5,offset=i*cellWidth*spread+sway
      const height=cellHeight(u,inflation(this.opening,u))*rise
      const side=offset*c+height*s,back=trail+.38*u*u*fill
      const x=this.x+side*cos-back*sin,z=this.z-side*sin-back*cos,y=this.y+height*c-offset*s
      if(y<surface(x,z)||hitsTree(x,y,z)||hitsBuilding(x,y,z)||archContact(x,y,z)===1)return true
    }
    return false
  }
  // Pay for a close pass beside a cliff even when the floor is far below.
  // A pair of probes across the flight path only runs near the bends.
  private proximity(){
    const below=1-smooth(10,110,this.clear)
    if(below>=.5||this.z<2800||this.z>14500)return below
    const dx=42*Math.cos(this.heading),dz=42*Math.sin(this.heading)
    const wall=Math.max(ground(this.x+dx,this.z-dz),ground(this.x-dx,this.z+dz))
    return Math.max(below,.5*smooth(-10,65,wall-this.y))
  }
  private wingContact(){
    const span=.87*this.spanScale*Math.cos(this.roll)
    const dx=span*Math.cos(this.yaw),dz=-span*Math.sin(this.yaw),dy=-.85*this.spanScale*Math.sin(this.roll)
    for(let s=-1;s<=1;s+=2){
      const x=this.x+s*dx,z=this.z+s*dz,y=this.y+s*dy
      if(y<surface(x,z)+.13||this.clear<26&&hitsTree(x,y,z)||archContact(x,y,z)===1||hitsBuilding(x,y,z))return true
    }
    return false
  }
  private softLanding(){
    // Sample a few metres around the feet so a single uneven triangle
    // doesn't spoil the landing. Flying into an upslope increases impact.
    const dx=(ground(this.x+2,this.z)-ground(this.x-2,this.z))/4
    const dz=(ground(this.x,this.z+2)-ground(this.x,this.z-2))/4
    const grade=Math.hypot(dx,dz)
    const vx=this.speed*Math.sin(this.heading)+this.windX
    const vz=this.speed*Math.cos(this.heading)+this.windZ
    const impact=(this.sink+vx*dx+vz*dz)/Math.hypot(1,grade)
    return grade<.6&&this.sink<5.5&&impact<6.2
  }
  finish(reason:string){this.reason=reason;this.mode='end'}
  tick(turn:number,pitch:number,dt=step,assist=true,tucking=false){
    if(this.mode==='walk'||this.mode==='end')return
    this.elapsed+=dt/this.pace
    const t=this.clock+=dt
    const chute=this.mode==='chute'
    turn=clamp(turn,-1,1);pitch=clamp(pitch,-1,1)
    // Let the launch finish before folding. Reopening takes a little
    // longer as the fabric catches air. Deployment takes priority.
    const tuck=tucking&&!chute&&this.suit>=0&&t>1.55
    if(tuck||this.tuck>0){
      this.tuck=damp(this.tuck,tuck?1:0,chute?13:tuck?7:5,dt)
      if(this.tuck<.0001)this.tuck=0
    }
    windAt(this,dt)
    if(chute)canopy(this,turn,pitch,dt)
    else if(this.suit<0)freefall(this,turn,pitch,dt)
    else fly(this,turn,pitch,dt)
    this.x+=this.speed*Math.sin(this.heading)*dt
    this.z+=this.speed*Math.cos(this.heading)*dt
    this.y-=this.sink*dt
    const bed=ground(this.x,this.z)
    this.clear=this.y-Math.max(lakeLevel,bed)
    if(chute){
      // Avoid flashing the prompt off as the pilot releases the dive.
      // Clear it if the pilot flies over the edge of a shelf.
      if(this.clear>53)this.brakeNow=false
      else if(this.clear<this.brakeHeight)this.brakeNow=true
    }
    if(!chute)this.range=Math.floor(Math.hypot(this.x-this.launchX,this.z))
    if(!chute&&this.suit>=0){
      // Only new ground down the valley earns money. Circling a slope or
      // waiting under the parachute cannot accumulate extra distance.
      const advance=Math.max(0,this.z-this.progress)
      if(this.progress<archZ&&this.z>=archZ&&archContact(this.x,this.y,this.z)===2)this.underArch=true
      if(this.progress<2220&&this.z>=2220&&Math.abs(this.x)<78&&this.clear<120)this.throughGap=true
      this.progress=Math.max(this.progress,this.z)
      this.skim=this.z>300&&advance>0?smooth(39,54,this.airspeed)*this.proximity():0
      this.lowPay+=advance*this.skim*.56
      if(!this.split&&this.z>=meadow&&Math.abs(this.x)<320)this.split=this.elapsed
    }else this.skim=0
    if(!chute&&!this.line&&this.z>900)this.line=this.x<0?leftLine:rightLine
    const open=chute&&this.opening===1
    const feet=mix(.32,1.02,smooth(.08,.9,this.opening))
    if(hitsBuilding(this.x,this.y,this.z))this.finish('Building contact')
    else if(archContact(this.x,this.y,this.z)===1)this.finish('Terrain impact')
    else if(this.clear<feet&&isWater(this.x,this.z,bed))this.finish('Water landing')
    else if(this.clear<26&&hitsTree(this.x,this.y,this.z))this.finish('Tree contact')
    else if(chute&&this.opening>.16&&(this.clear<55||Math.abs(this.z-archZ)<90)&&this.canopyContact())this.finish('Canopy contact')
    else if(this.clear<feet)this.finish(!open?'Terrain impact':this.softLanding()?'Landed':'Hard landing')
    else if(!chute&&this.suit>=0&&t>1&&this.wingContact())this.finish('Wing contact')
    if(assist&&this.mode==='fly'){
      const due=this.suit<0?this.y<=freefallHeight:this.y<=autoHeight&&this.overMeadow
      if(due)this.action()
    }
  }
}
