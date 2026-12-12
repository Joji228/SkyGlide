import * as T from 'three'
import {clamp,rng,smooth,surface} from './land'
import {Pilot} from './sim'

const up=new T.Vector3(0,1,0)
const radius=.19
const count=146

function normal(x:number,z:number,target:T.Vector3){
  return target.set(surface(x-.18,-z)-surface(x+.18,-z),.36,
    surface(x,-z+.18)-surface(x,-z-.18)).normalize()
}

export const fatal=(p:Pilot)=>p.reason!=='Landed'&&
  (p.opening<1||p.reason!=='Water landing'&&Math.hypot(p.speed,p.sink)>25)

// A short post-impact scene. The flight result has already been banked.
// Keep its pose and velocities separate from the scored run.
export class Impact {
  pose=Object.assign(new Pilot(),{impactTime:0})
  private active=false
  private center=new T.Vector3()
  private velocity=new T.Vector3()
  private n=new T.Vector3()
  private scratch=new T.Vector3()
  private eye=new T.Vector3()
  private yaw=0
  private spin=0
  private elapsed=0
  private age=0
  private stains=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshStandardMaterial({roughness:.48}),count)
  private transform=new T.Object3D()
  private drops=Array.from({length:count},()=>({
    pos:new T.Vector3(),v:new T.Vector3(),width:0,stretch:1,settled:false
  }))
  constructor(scene:T.Scene,private actor:T.Scene){
    this.stains.visible=false
    this.stains.frustumCulled=false
    this.stains.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(this.stains)
  }
  get playing(){return this.active&&this.elapsed<1.85}
  get visible(){return this.active}
  reset(){
    this.active=false
    this.stains.visible=false
    this.actor.position.set(0,0,0)
    this.actor.quaternion.identity()
  }
  begin(p:Pilot,blood:boolean){
    this.active=true
    this.age=this.elapsed=0
    Object.assign(this.pose,p,{opening:0,roll:0,clear:100,impactTime:.001})
    this.center.set(p.x,Math.max(p.y,surface(p.x,p.z)+radius),-p.z)
    this.yaw=p.heading
    this.velocity.set(Math.sin(this.yaw)*p.speed,-p.sink,-Math.cos(this.yaw)*p.speed)
    const n=normal(p.x,-p.z,this.n)
    // Resolve the collision into a kick away from the face and a short skid.
    const strike=Math.max(0,-this.velocity.dot(n))
    this.velocity.addScaledVector(n,strike).multiplyScalar(.16).clampLength(0,7)
    this.velocity.addScaledVector(n,Math.min(3.1,strike*.05))
    this.spin=(p.roll<0?-1:1)*Math.min(6,p.airspeed*.115)
    this.stains.visible=blood
    if(!blood)return
    const random=rng(616+p.range),tint=new T.Color()
    for(let i=0;i<count;i++){
      const d=this.drops[i]
      d.pos.copy(this.center)
      d.settled=false
      d.width=i===0?.23:.008+.058*random()**3
      d.stretch=.32+random()*.65
      d.v.set(random()-.5,random()-.5,random()-.5).multiplyScalar(3+random()*7)
      d.v.addScaledVector(n,.3+random()*3-d.v.dot(n)).addScaledVector(this.velocity,.45)
      if(i<34)d.v.multiplyScalar(.23).addScaledVector(this.velocity,random()).addScaledVector(n,-1.2)
      this.stains.setColorAt(i,tint.setRGB(.09+random()*.23,.001,.004))
    }
    this.stains.instanceColor!.needsUpdate=true
  }
  private advance(dt:number){
    const c=this.center,v=this.velocity
    this.age+=dt
    v.y-=9.81*dt
    c.addScaledVector(v,dt)
    const h=surface(c.x,-c.z)
    if(c.y<=h+radius){
      c.y=h+radius
      const n=normal(c.x,c.z,this.n)
      v.addScaledVector(n,-1.16*Math.min(0,n.dot(v)))
      v.multiplyScalar(Math.exp(-dt*12))
    }
    this.yaw+=this.spin*dt
    this.spin*=Math.exp(-dt*4)
    if(!this.stains.visible)return
    for(let i=0;i<count;i++){
      const d=this.drops[i]
      if(d.settled)continue
      // Deposit the last drops along the actual skid, including the
      // resting position. Keep the decal oriented to the terrain.
      if(i>=count-32){
        const k=count-i
        d.pos.copy(c)
        if(this.age<.5+k*.029)continue
        d.pos.x+=.22*Math.cos(k*11)
        d.pos.z+=.24*Math.sin(k*7)
        d.width=.05+.085*(k%5)/4
        d.pos.y=surface(d.pos.x,-d.pos.z)+.012
        normal(d.pos.x,d.pos.z,d.v)
        d.settled=true
        continue
      }
      d.v.y-=12*dt
      d.pos.addScaledVector(d.v,dt)
      const floor=surface(d.pos.x,-d.pos.z)
      if(d.pos.y<=floor+.012){
        d.pos.y=floor+.012
        normal(d.pos.x,d.pos.z,d.v)
        d.settled=true
      }
    }
  }
  draw(dt:number,camera:T.PerspectiveCamera,steady:boolean){
    this.elapsed+=dt
    let time=dt*(.34+.66*smooth(.17,.85,this.elapsed))
    while(time>0){
      const step=Math.min(time,1/120)
      this.advance(step);time-=step
    }
    const c=this.center,p=this.pose,n=this.n
    p.x=c.x;p.z=-c.z;p.y=c.y;p.yaw=this.yaw;p.impactTime=Math.max(.001,this.age)
    p.clear=c.y-surface(p.x,p.z)
    // Rotate around the hips so the final pose follows inclined rock.
    this.actor.quaternion.setFromUnitVectors(up,n)
    this.actor.position.copy(c).sub(this.scratch.copy(c).applyQuaternion(this.actor.quaternion))
    if(this.stains.visible){
      const o=this.transform
      this.drops.forEach((d,i)=>{
        o.position.copy(d.pos)
        if(d.settled){
          o.quaternion.setFromUnitVectors(up,d.v)
          const r=d.width*(1.3+.75*smooth(.12,1.25,this.age))
          o.rotateY(i*1.73)
          o.scale.set(r,.012,r*d.stretch)
        }else if(i>=count-32){
          o.scale.setScalar(0)
        }else{
          o.quaternion.setFromUnitVectors(up,this.scratch.copy(d.v).normalize())
          o.scale.set(d.width*.42,Math.min(.11,d.width*1.8),d.width*.42)
        }
        o.updateMatrix()
        this.stains.setMatrixAt(i,o.matrix)
      })
      this.stains.instanceMatrix.needsUpdate=true
    }
    const shake=steady?0:.15*(1-smooth(0,.35,this.elapsed))
    this.eye.set(-Math.sin(p.heading)+.7*Math.cos(p.heading),.55,Math.cos(p.heading)+.7*Math.sin(p.heading))
    this.eye.addScaledVector(n,1.75).normalize().multiplyScalar(3.85+1.55*smooth(0,1.8,this.elapsed))
    this.eye.add(c)
    this.eye.y=Math.max(this.eye.y,surface(this.eye.x,-this.eye.z)+.68)
    this.eye.x+=shake*Math.sin(this.elapsed*104)
    camera.position.copy(this.eye)
    camera.lookAt(c)
    camera.rotateZ(shake*.4)
    if(this.elapsed>1.3&&camera.aspect>1.4)camera.rotateY(-.22*clamp((this.elapsed-1.3)/.55))
    camera.fov=55
    camera.updateProjectionMatrix()
  }
}
