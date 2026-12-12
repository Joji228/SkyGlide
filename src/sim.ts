import {clamp,footing,ground,hitsTree,isWater,lakeLevel,props,smooth,mix,surface} from './land.ts'
export const step=1/120
export const autoHeight=180
export type Mode='walk'|'fly'|'chute'|'end'
export const damp=(x:number,y:number,rate:number,dt:number)=>mix(x,y,1-Math.exp(-rate*dt))
export const wrap=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v))
export class Pilot {
  mode:Mode='walk'
  x=0;z=-10;y=1650;yaw=0;heading=0
  stride=0;motion=0;clock=0;speed=0;sink=0;roll=0;lift=0;range=0;clear=0;opening=0
  reason='';launchX=0;line='';maxSpeed=0
  get edge(){return this.z>-.98 && Math.abs(this.x)<1.86}
  get canDeploy(){return this.mode==='fly'&&this.clock>1.3}
  get overMeadow(){return this.z>2760}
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
  move(forward:number,side:number,view:number,dt:number){
    const len=Math.max(1,Math.hypot(forward,side)),s=Math.sin(view),c=Math.cos(view)
    const dx=(forward*s+side*c)/len,dz=(forward*c-side*s)/len
    const legal=(x:number,z:number)=>{
      if(Math.abs(x)>14||z< -21||z>-.23||z> -4.3&&Math.abs(x)>1.85)return false
      if(z> -10.4 && Math.abs(Math.abs(x)-2.09)<.35)return false
      return !props.some(p=>(x-p.x)**2+(z-p.z)**2<p.r*p.r)
    }
    const nx=this.x+dx*dt*1.95,nz=this.z+dz*dt*1.95
    const a=legal(nx,this.z)?dx:0
    this.x+=a*dt*1.95
    const b=legal(this.x,nz)?dz:0
    this.z+=b*dt*1.95
    this.motion=damp(this.motion,Math.hypot(a,b),14,dt)
    this.y=damp(this.y,footing(this.x,this.z),24,dt)
    if(a||b)this.yaw+=wrap(Math.atan2(a,b)-this.yaw)*(1-Math.exp(-18*dt))
    this.stride+=this.motion*dt*8.6
  }
  action(){
    if(this.mode==='walk' && this.edge){
      this.mode='fly';this.launchX=this.x;this.z=0;this.y=1651.05
      this.speed=4.75+this.motion*.5;this.sink=-1.2;this.yaw=0;this.clear=1.05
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
  finish(reason:string){this.reason=reason;this.mode='end'}
  tick(turn:number,pitch:number,dt=step,assist=true){
    if(this.mode==='walk'||this.mode==='end')return
    const t=this.clock+=dt
    const chute=this.mode==='chute'
    this.roll=damp(this.roll,clamp(turn,-1,1)*(chute?.39:.97)*smooth(.45,2.4,t),chute?3:4,dt)
    if(!chute){
      const v=this.speed,w=this.sink,u=Math.hypot(v,w),k=2.6
      const cruise=clamp(1+(w-v/k)*.024,.6,1.38)
      const target=mix(cruise,pitch>0?.48:1.55,Math.abs(clamp(pitch,-1,1)))
      this.lift=damp(this.lift,target*Math.min(1,t/2.5),4.2,dt)
      const q=9.81/Math.hypot(1,1/k)*u*u/1600
      const lift=q*this.lift,drag=q*((1+this.lift*this.lift)/(2*k)+Math.max(0,this.lift-1.38)*1.25)
      this.heading+=lift*Math.sin(this.roll)/Math.max(v,3)*dt
      this.speed+=dt*(lift*Math.cos(this.roll)*w-drag*v)/u
      this.sink+=dt*(9.81-(lift*Math.cos(this.roll)*v+drag*w)/u)
      this.maxSpeed=Math.max(this.maxSpeed,u)
    }else{
      this.opening=Math.min(1,this.opening+dt/1.65)
      const f=smooth(.08,.95,this.opening),brake=clamp(-pitch)
      this.speed=damp(this.speed,11-7*brake,2.9*f,dt)
      this.sink=damp(this.sink,6.8+Math.abs(turn)*2-4.1*brake,3.8*f,dt)
      this.heading+=this.roll*1.62*dt*f
    }
    this.x+=this.speed*Math.sin(this.heading)*dt
    this.z+=this.speed*Math.cos(this.heading)*dt
    this.y-=this.sink*dt
    this.yaw=this.heading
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
    }else if(!chute&&t>1){
      for(const s of [-1,1]){
        const x=this.x+s*.87*Math.cos(this.heading),z=this.z-s*.87*Math.sin(this.heading)
        const h=this.y-s*Math.sin(this.roll)*.85
        if(h<surface(x,z)+.13||this.clear<26&&hitsTree(x,h,z))this.finish('Wing contact')
      }
    }
    if(this.mode==='fly'&&this.y<=autoHeight&&this.overMeadow&&assist)this.action()
  }
}
