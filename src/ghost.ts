import * as T from 'three'
import {readPoint,type Point} from './recorder'
import {smooth} from './land'
import type {Pilot} from './sim'

// Only a distant silhouette and the last two seconds of the best run.
// Fade near the pilot so a matched start never hides the player's suit.
export function makeGhost(scene:T.Scene){
  const rig=new T.Group()
  const material=new T.MeshBasicMaterial({color:0x9dffed,transparent:true,opacity:.63,depthWrite:false,side:T.DoubleSide})
  const wing=new T.BufferGeometry()
  wing.setAttribute('position',new T.Float32BufferAttribute([
    0,.15,-1,-1,0,-.46,-.32,0,.98,.32,0,.98,1,0,-.46,0,.16,.65],3))
  wing.setIndex([0,1,5,1,2,5,5,2,3,5,3,4,0,5,4])
  rig.add(new T.Mesh(wing,material))
  const head=new T.Mesh(new T.SphereGeometry(.19,8,6),material)
  head.position.set(0,.15,-1);rig.add(head)
  const n=28,points=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage)
  const tail=new T.Line(new T.BufferGeometry().setAttribute('position',points),
    new T.LineBasicMaterial({color:0xa2ffe8,transparent:true,depthWrite:false}))
  tail.frustumCulled=false
  scene.add(rig,tail)
  const point:Point={x:0,y:0,z:0,elapsed:0,heading:0,roll:0,opening:0}
  rig.visible=tail.visible=false
  return (p:Pilot,track:Point[],enabled:boolean)=>{
    rig.visible=tail.visible=false
    if(!enabled||p.mode!=='fly'||!readPoint(track,p.elapsed,point)||point.opening>0)return ''
    const gap=Math.round(p.z-point.z)
    const comparison=p.elapsed<2?'':Math.abs(gap)<2?'Level with ghost':
      Math.abs(gap)+' m '+(gap>0?'ahead of':'behind')+' ghost'
    const d=Math.hypot(p.x-point.x,p.y-point.y,p.z-point.z)
    if(d<3||d>800)return comparison
    rig.visible=tail.visible=true
    const fade=smooth(3,14,d)*(1-smooth(500,800,d))
    material.opacity=.78*fade;tail.material.opacity=.58*fade
    rig.position.set(point.x,point.y,-point.z)
    rig.rotation.set(-.31,-point.heading,-point.roll,'YXZ')
    for(let i=0;i<n;i++){
      readPoint(track,Math.max(0,p.elapsed-i*.072),point)
      points.setXYZ(i,point.x,point.y,-point.z)
    }
    points.needsUpdate=true
    return comparison
  }
}
