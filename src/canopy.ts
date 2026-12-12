import * as T from 'three'
import {clamp,smooth} from './land'
import {group,mesh} from './models'
import {dyeFor} from './textile'
import {panelGrids,type Limb} from './fabric'
import type {Pilot} from './sim'

// Each cell has its own pair of curved skins. Shared positions and split
// normals at the ribs give the fabric a pinched seam without extra draws.
const width=6,depth=12,row=width+1,skin=row*(depth+1),cell=skin*2
const count=13*cell
const chord=Array.from({length:depth+1},(_,j)=>{
  const v=j/depth
  return {v,camber:Math.sin(Math.PI*v)*.117,
    radius:Math.sqrt(Math.max(0,1-(v*2-1)**2))*(.32-.21*v)+.084*(1-v)}
})
const columns=Array.from({length:row},(_,i)=>.68+.32*Math.sqrt(Math.sin(Math.PI*i/width)))

function airfoil(rig:T.Group){
  const geo=new T.BufferGeometry(),indices:number[]=[]
  const {xyz:points,finish}=panelGrids(geo,width,depth,13)
  const colours=new T.BufferAttribute(new Float32Array(count*3),3)
  for(let n=0;n<13;n++){
    const start=n*cell
    for(let j=0;j<depth;j++){
      for(let i=0;i<width;i++){
        const a=start+j*row+i,b=a+skin
        indices.push(a,a+row,a+1,a+1,a+row,a+row+1,b,b+1,b+row,b+1,b+row+1,b+row)
      }
      for(const i of [0,width]){
        // Adjacent cells share a wall. A second coincident wall flickers
        // when viewed through the open leading edge.
        if(!i&&n>0)continue
        const a=start+j*row+i,b=a+skin
        if(i)indices.push(a,a+row,b,b,a+row,b+row)
        else indices.push(a,b,a+row,b,b+row,a+row)
      }
    }
  }
  geo.setIndex(indices);geo.setAttribute('color',colours)
  const surface=mesh(rig,geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.7,side:T.DoubleSide}),0,0,0)
  surface.frustumCulled=false
  let lastSuit:number|undefined
  function tint(suit:number){
    if(lastSuit===suit)return
    lastSuit=suit
    const d=dyeFor(suit),c=new T.Color()
    for(let n=-6;n<=6;n++)for(let j=0;j<=depth;j++)for(let i=0;i<=width;i++){
      const k=(n+6)*cell+j*row+i
      const edge=Math.abs(n)
      const colour=edge===5?d.tape:edge>=4?d.ink:j===depth?d.dark:
        j+edge===10?d.light:j+edge===11?d.ink:d.main
      c.set(colour).multiplyScalar((i===0||i===width)?.66:1)
      colours.setXYZ(k,c.r,c.g,c.b)
      if(!j)c.set(d.ink)
      colours.setXYZ(k+skin,c.r,c.g,c.b)
    }
    colours.needsUpdate=true
  }
  return {surface,points,tint,finish}
}

// Suspension, steering lines and the two webbing risers share one batch.
function suspension(rig:T.Group){
  const cords=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5),new T.MeshStandardMaterial({roughness:.8}),24)
  rig.add(cords)
  cords.frustumCulled=false
  cords.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),rod=new T.Object3D(),colour=new T.Color()
  function connect(a:T.Vector3,b:T.Vector3,r=.007,shade=0xefe9d9){
    axis.subVectors(b,a)
    rod.position.lerpVectors(a,b,.5)
    rod.scale.set(r,axis.length(),r)
    rod.quaternion.setFromUnitVectors(up,axis.normalize())
    rod.updateMatrix()
    cords.setMatrixAt(cords.count,rod.matrix)
    cords.setColorAt(cords.count++,colour.setHex(shade))
  }
  return {cords,connect}
}

function pilotChute(rig:T.Group){
  // Eight sewn gores around a vent. Bunch the seams slightly, then
  // gather the open skirt into the bridle as the canopy accelerates away.
  const shell=new T.SphereGeometry(1,48,14,0,Math.PI*2,.115,Math.PI*.56).toNonIndexed()
  const vertices=shell.getAttribute('position'),tint=new T.Color()
  const colors=new T.BufferAttribute(new Float32Array(vertices.count*3),3)
  for(let i=0;i<vertices.count;i++){
    const x=vertices.getX(i),z=vertices.getZ(i),y=vertices.getY(i)
    const phase=Math.atan2(z,x)*4/Math.PI
    const fold=Math.abs(Math.sin(phase*Math.PI))
    const radius=.92+.08*fold
    vertices.setXYZ(i,radius*x,y+.055*fold,radius*z)
    const sector=Math.floor((Math.floor(i/6)%48)/6)
    tint.set(y<-.03||y>.98?0x202838:sector%2?0xfff1d6:0xf1601d)
    tint.multiplyScalar(.62+.38*fold)
    colors.setXYZ(i,tint.r,tint.g,tint.b)
  }
  shell.setAttribute('color',colors)
  shell.computeVertexNormals()
  return mesh(rig,shell,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),0,0,0)
}

export function canopy(root:T.Group,pack:T.Group,limbs:Limb[]){
  const rig=group(root)
  const {surface,points,tint,finish}=airfoil(rig)
  const {cords,connect}=suspension(rig)
  const drogue=pilotChute(rig)
  const bridle=new T.Vector3(),rim=new T.Vector3()
  const anchor=new T.Vector3(),riser=new T.Vector3(),tie=new T.Vector3()
  const inverse=new T.Matrix4()
  return (p:Pilot,time:number)=>{
    const t=p.opening
    rig.visible=t>0
    if(!rig.visible)return
    const pull=smooth(0,.18,t),rise=smooth(.14,.46,t),fill=smooth(.37,.96,t)
    const span=.03+.97*fill,trail=2*rise*(1-span)
    const bank=-.58*p.canopyRoll,pitch=p.canopyPitch*fill
    const sine=Math.sin(pitch),cos=Math.cos(pitch)
    const sideWind=p.windX*Math.cos(p.yaw)-p.windZ*Math.sin(p.yaw)
    const sway=clamp(sideWind*.015,-.09,.09)+.022*p.buffet
    rig.rotation.z=bank
    rig.updateWorldMatrix(true,false)
    inverse.copy(rig.matrixWorld).invert()
    pack.updateWorldMatrix(true,false)
    anchor.set(.085,.04,.235).applyMatrix4(pack.matrixWorld).applyMatrix4(inverse)
    cords.count=0
    const drag=pull*(1-smooth(.39,.73,t))
    drogue.visible=drag>0
    if(drogue.visible){
      drogue.position.set(anchor.x+pull*(.9+sway+.09*Math.sin(time*8)),
        anchor.y+pull*1.42+5.23*rise,anchor.z+pull*.83+trail)
      drogue.rotation.set(.45*(1-rise),0,-.51*drag)
      drogue.scale.set(.32*drag,.23*drag,.32*drag)
    }
    surface.visible=rise>0
    if(surface.visible){
      tint(p.suit)
      for(let n=-6;n<=6;n++)for(let i=0;i<=width;i++){
        const column=n+i/width-.5,u=column/6.5
        const x=column*.548*span+sway*rise
        const y=(5.75-.033*column*column)*rise
        const flutter=(.016+.014*Math.abs(p.buffet)+.055*(1-fill))*Math.sin(time*9+u*5)
        const brake=clamp(-p.trim+u*p.canopyRoll*1.36)
        const radius=columns[i]*(.11+.89*fill)
        for(let j=0;j<=depth;j++){
          const {v,camber,radius:r}=chord[j]
          const offset=(v-.5)*2.59*(1-.12*u*u)*(.09+.91*fill)
          const flex=flutter*(.22+v*v)+sway*u*.7
          const bow=camber-.32*brake*v**4+.075*u*u
          const mid=y+(flex+bow*cos+offset*sine)*rise+anchor.y*(1-rise)
          const back=trail+(offset*cos-bow*sine)*rise+anchor.z*(1-rise)
          const h=radius*r*rise,k=(n+6)*cell+j*row+i
          points.setXYZ(k,x,mid+h*cos,back-h*sine)
          points.setXYZ(k+skin,x,mid-h*cos,back+h*sine)
        }
      }
      finish()
      for(let i=0;i<2;i++){
        const s=i*2-1
        const {arm,hand}=limbs[i]
        hand.updateWorldMatrix(true,false)
        anchor.set(-s*.056,.03,.044).applyMatrix4(arm.matrixWorld).applyMatrix4(inverse)
        riser.set(s*.318,1.1,-.048+trail*.22).lerp(anchor,1-rise)
        connect(anchor,riser,.02,0x1e2732)
        for(let n=0;n<=6;n+=2)for(let j=2;j<=9;j+=7){
          tie.fromBufferAttribute(points,(6+s*n)*cell+skin+j*row+3)
          connect(riser,tie)
        }
        if(t>.42){
          anchor.set(0,-.077,0).applyMatrix4(hand.matrixWorld).applyMatrix4(inverse)
          tie.fromBufferAttribute(points,(6+5*s)*cell+skin+depth*row+3)
          connect(anchor,tie,.008,0xff871a)
        }
      }
    }
    if(drogue.visible){
      if(surface.visible)anchor.fromBufferAttribute(points,6*cell+6*row+3)
      drogue.updateMatrix()
      bridle.set(0,-2.1,0).applyMatrix4(drogue.matrix)
      connect(anchor,bridle,.014,0x282e34)
      for(let j=0;j<3;j++){
        const a=j*2*Math.PI/3
        rim.set(.91*Math.cos(a),-.25,.91*Math.sin(a)).applyMatrix4(drogue.matrix)
        connect(bridle,rim,.006)
      }
    }
    cords.instanceMatrix.needsUpdate=true
    if(cords.instanceColor)cords.instanceColor.needsUpdate=true
  }
}
