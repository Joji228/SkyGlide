import {fly,windAt} from './air.ts'
import {clamp,footing,ground,hitsTree,isWater,lakeLevel,props,smooth,mix,surface} from './land.ts'
export const step=1/120
export const autoHeight=115
export type Mode='walk'|'fly'|'chute'|'end'
export const damp=(x:number,y:number,rate:number,dt:number)=>mix(x,y,1-Math.exp(-rate*dt))
export const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
export class Pilot {
  mode:Mode='walk'
  suit=2;tuning=0
  x=0;z=-10;y=1650;yaw=0;heading=0
  stride=0;motion=0;clock=0;speed=0;sink=0;roll=0;lift=0;range=0;clear=0;opening=0
  walkX=0;walkZ=0;run=0;push=0
  windX=0;windZ=0;windUp=0;buffet=0;airspeed=0;travel=0
  left=0;right=0;tail=0;trim=0;trimRate=0;rollRate=0
  reason='';launchX=0;line='';maxSpeed=0
  get edge(){return this.z>-.98 && Math.abs(this.x)<1.86}
  get canDeploy(){return this.mode==='fly'&&this.clock>1.3}
  get overMeadow(){return this.z>2760}
  get stepLength(){return mix(.78,1.32,this.run)}
  get stance(){return mix(.51,.305,this.run)}
  // Advisory only. Project the current glide over the terrain at HUD frequency.
  terrainAhead(){
    if(this.mode!=='fly'||this.clock<4)return false
    const dx=this.speed*Math.sin(this.heading),dz=this.speed*Math.cos(this.heading)
    const horizon=4-2.5*Math.abs(this.roll)
    for(let t=.25;t<=horizon;t+=.25){
      if(this.y-this.sink*t<surface(this.x+t*dx,this.z+t*dz)+2)return true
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
    const pace=sprint?4.65:1.85
    const response=forward||side?(sprint?6:9):13
    this.walkX=damp(this.walkX,dx*pace,response,dt)
    this.walkZ=damp(this.walkZ,dz*pace,response,dt)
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
    this.stride+=speed*dt*Math.PI/this.stepLength
  }
  action(){
    if(this.mode==='walk' && this.edge){
      this.mode='fly';this.launchX=this.x;this.z=0;this.y=1651.05
      this.speed=4.75+this.push*.66;this.airspeed=this.speed;this.sink=-1.2;this.yaw=0;this.clear=1.05
    }else if(this.canDeploy)this.mode='chute'
  }
  private canopyContact(){
    // Sample the centre of each inflated cell using the same arc as the model.
    const spread=.01+.99*smooth(.16,1,this.opening),rise=smooth(0,.64,this.opening)
    const dx=.548*spread*Math.cos(this.heading),dz=-.548*spread*Math.sin(this.heading)
    for(let i=-6;i<=6;i++){
      const x=this.x+i*dx,z=this.z+i*dz,y=this.y+(5.75-i*i*.033)*rise
      if(y<surface(x,z)||hitsTree(x,y,z))return true
    }
    return false
  }
  private wingContact(){
    const span=.87*Math.cos(this.roll)
    const dx=span*Math.cos(this.yaw),dz=-span*Math.sin(this.yaw),dy=-.85*Math.sin(this.roll)
    for(let s=-1;s<=1;s+=2){
      const x=this.x+s*dx,z=this.z+s*dz,y=this.y+s*dy
      if(y<surface(x,z)+.13||this.clear<26&&hitsTree(x,y,z))return true
    }
    return false
  }
  finish(reason:string){this.reason=reason;this.mode='end'}
  tick(turn:number,pitch:number,dt=step,assist=true){
    if(this.mode==='walk'||this.mode==='end')return
    const t=this.clock+=dt
    const chute=this.mode==='chute'
    turn=clamp(turn,-1,1);pitch=clamp(pitch,-1,1)
    windAt(this,dt)
    if(!chute)fly(this,turn,pitch,dt)
    else{
      this.opening=Math.min(1,this.opening+dt/1.65)
      const f=smooth(.08,.95,this.opening),brake=clamp(-pitch)
      const deflate=Math.exp(-dt*5)
      this.left*=deflate;this.right*=deflate;this.tail*=Math.exp(-dt*4)
      this.roll=damp(this.roll,turn*.39,3,dt)
      this.speed=damp(this.speed,13-8*brake,2.9*f,dt)
      this.sink=damp(this.sink,8.2+Math.abs(turn)*2.6-5.3*brake-this.windUp,3.8*f,dt)
      this.heading+=this.roll*1.62*dt*f
      this.yaw=this.heading
      this.airspeed=Math.hypot(this.speed,this.sink+this.windUp)
      this.x+=this.windX*dt*f;this.z+=this.windZ*dt*f
    }
    this.x+=this.speed*Math.sin(this.heading)*dt
    this.z+=this.speed*Math.cos(this.heading)*dt
    this.y-=this.sink*dt
    const bed=ground(this.x,this.z)
    this.clear=this.y-Math.max(lakeLevel,bed)
    if(!chute)this.range=Math.floor(Math.hypot(this.x-this.launchX,this.z))
    if(!this.line&&this.z>900)this.line=this.x<0?'West bowl':'East notch'
    const open=chute&&this.opening===1
    const feet=mix(.32,1.02,smooth(.08,.9,this.opening))
    if(this.clear<feet&&isWater(this.x,this.z,bed))this.finish('Water landing')
    else if(this.clear<26&&hitsTree(this.x,this.y,this.z))this.finish('Tree contact')
    else if(chute&&this.opening>.16&&this.clear<32&&this.canopyContact())this.finish('Canopy contact')
    else if(this.clear<feet){
      const flat=Math.abs(ground(this.x+2,this.z)-ground(this.x-2,this.z))<1.6&&Math.abs(ground(this.x,this.z+2)-ground(this.x,this.z-2))<1.6
      this.finish(open&&flat&&this.sink<5.5?'Landed':open?'Hard landing':'Terrain impact')
    }else if(!chute&&t>1&&this.wingContact())this.finish('Wing contact')
    if(this.mode==='fly'&&this.y<=autoHeight&&this.overMeadow&&assist)this.action()
  }
}
