import * as T from 'three'
import {clamp,smooth} from './land'
import {group,mesh} from './models'
import {ripstop,type Wardrobe} from './textile'
import {canopyBank,canopySway,canopyTrail,cellHeight,cellWidth,inflation} from './rig'
import {panelGrids,type Limb} from './fabric'
import type {Pilot} from './sim'

// Each cell has its own pair of curved skins. Shared positions and split
// normals at the ribs give the fabric a pinched seam without extra draws.
const width=6,depth=16,row=width+1,skin=row*(depth+1),cell=skin*2
const count=13*cell
const chord=Array.from({length:depth+1},(_,j)=>{
  const v=j/depth
  return {v,camber:Math.sin(Math.PI*v)*.149,
    radius:Math.sqrt(Math.max(0,1-(v*2-1)**2))*(.37-.23*v)+.104*(1-v)}
})
const columns=Array.from({length:row},(_,i)=>.68+.32*Math.sqrt(Math.sin(Math.PI*i/width)))

function airfoil(rig:T.Group,rack:Wardrobe){
  // Continuous cutting pattern across the ribs. The top and bottom share
  // a print, with light filtering through the lower skin at the inlets.
  const map=rack.map(1040,384,(g,d,suit)=>{
    const dye=g.createLinearGradient(0,0,0,384)
    dye.addColorStop(0,d.light);dye.addColorStop(.63,d.main);dye.addColorStop(1,d.dark)
    g.fillStyle=dye;g.fillRect(0,0,1040,384)
    for(const side of [-1,1]){
      g.save();g.translate(520,0);g.scale(side,1)
      const cut=(path:string,colour:string)=>{g.fillStyle=colour;g.fill(new Path2D(path))}
      cut('M0 338 Q224 318 460 38 L520 0 V384 H0Z',d.ink)
      cut('M0 334 Q224 310 460 26 L460 94 Q254 302 0 354Z',d.tape)
      cut('M0 293 Q205 285 375 93 Q192 258 0 253Z',d.light)
      cut('M420 0H520V384H420Z',d.ink)
      cut('M378 0H408V384H378Z',d.tape)
      cut('M445 0H490V384H445Z',d.main)
      if(suit===3){
        for(let i=0;i<4;i++)for(let j=0;j<12;j++){
          g.fillStyle=(i+j)%2?d.ink:d.tape
          g.fillRect(408+i*28,j*32,28,32)
        }
      }
      g.restore()
    }
    // Double-stitched reinforcements, cross seams and dark inlet binding.
    ripstop(g,1040,384,93)
    for(let i=0;i<=13;i++){
      const x=i*80
      g.fillStyle='#06132055';g.fillRect(x-2,0,4,384)
      g.fillStyle='#fff7dd88';g.fillRect(x+2,0,1.3,384)
    }
    for(const y of [65,239,372]){
      g.fillStyle='#15203755';g.fillRect(0,y,1040,2)
      g.fillStyle='#fff7dd66';g.fillRect(0,y+2,1040,1)
    }
    g.fillStyle=d.ink;g.fillRect(0,0,1040,7);g.fillRect(0,379,1040,5)
  })
  const geo=new T.BufferGeometry(),indices:number[]=[]
  const {xyz:points,finish}=panelGrids(geo,width,depth,13)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const colours=new T.BufferAttribute(new Float32Array(count*3),3)
  for(let n=0;n<13;n++){
    const start=n*cell
    for(let j=0;j<=depth;j++)for(let i=0;i<=width;i++){
      const k=start+j*row+i,u=(n+i/width)/13,v=1-j/depth
      uv.setXY(k,u,v);uv.setXY(k+skin,u,v)
      const c=(i===0||i===width)?.75:1
      colours.setXYZ(k,c,c,c)
      const shade=j===0?.12:c*.92
      colours.setXYZ(k+skin,shade,shade,shade)
    }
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
  geo.setIndex(indices);geo.setAttribute('color',colours);geo.setAttribute('uv',uv)
  const surface=mesh(rig,geo,new T.MeshStandardMaterial({map,vertexColors:true,roughness:.86,side:T.DoubleSide}),0,0,0)
  surface.frustumCulled=false
  return {surface,points,finish}
}

// Suspension, steering lines and the two webbing risers share one batch.
function suspension(rig:T.Group){
  const cords=new T.InstancedMesh(new T.CylinderGeometry(1,1,1,5),new T.MeshStandardMaterial({roughness:.8}),64)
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

export function canopy(root:T.Group,pack:T.Group,limbs:Limb[],rack:Wardrobe){
  const rig=group(root)
  const {surface,points,finish}=airfoil(rig,rack)
  const {cords,connect}=suspension(rig)
  const drogue=pilotChute(rig)
  const bridle=new T.Vector3(),rim=new T.Vector3()
  const anchor=new T.Vector3(),riser=new T.Vector3(),tie=new T.Vector3()
  const junction=new T.Vector3(),outer=new T.Vector3()
  const inverse=new T.Matrix4()
  return (p:Pilot,time:number)=>{
    const t=p.opening
    rig.visible=t>0
    if(!rig.visible)return
    const pull=smooth(0,.18,t),rise=smooth(.14,.46,t),fill=smooth(.37,.96,t)
    const span=.03+.97*fill,trail=canopyTrail(p,rise,fill)
    const bank=-canopyBank(p),pitch=p.canopyPitch*fill
    const sine=Math.sin(pitch),cos=Math.cos(pitch)
    const sway=canopySway(p)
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
      for(let n=-6;n<=6;n++)for(let i=0;i<=width;i++){
        const column=n+i/width-.5,u=column/6.5
        const pressure=inflation(t,u)
        const x=column*cellWidth*span+sway*rise
        const y=cellHeight(u,pressure)*rise
        const flutter=(.012+.023*Math.abs(p.buffet)+.11*(1-pressure))*Math.sin(time*10+u*6)
        const brake=clamp(-p.trim+u*p.canopyRoll*1.76)
        const radius=columns[i]*(.11+.89*pressure)*(1-.28*u**4)
        const twist=u*(.085*p.buffet+.43*sway)+.05*p.canopyRoll
        for(let j=0;j<=depth;j++){
          const {v,camber,radius:r}=chord[j]
          const offset=(v-.5)*2.92*(1-.23*u*u)*(.09+.91*pressure)
          const flex=flutter*(.22+v*v)+twist*(.35+v)
          const bow=camber-.51*brake*v**3*(.6+.7*Math.abs(u))+.075*u*u
          const mid=y+(flex+bow*cos+offset*sine)*rise+anchor.y*(1-rise)
          const back=trail+.38*u*u*fill+(offset*cos-bow*sine)*rise+anchor.z*(1-rise)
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
        // Cascaded A and C lines fan out from a reinforced junction.
        for(let n=1;n<=5;n+=2)for(let j=3;j<=11;j+=8){
          const rib=(6+s*n)*cell+skin+j*row
          tie.fromBufferAttribute(points,rib+(s>0?0:width))
          outer.fromBufferAttribute(points,rib+(s>0?width:0))
          junction.lerpVectors(tie,outer,.5).lerp(riser,.41)
          connect(riser,junction,.009)
          connect(junction,tie,.005)
          connect(junction,outer,.005)
        }
        if(t>.42){
          anchor.set(0,-.077,0).applyMatrix4(hand.matrixWorld).applyMatrix4(inverse)
          tie.fromBufferAttribute(points,(6+5*s)*cell+skin+depth*row+3)
          junction.lerpVectors(anchor,tie,.63)
          connect(anchor,junction,.009,0xff842d)
          for(let n=3;n<=6;n++){
            tie.fromBufferAttribute(points,(6+s*n)*cell+skin+depth*row+3)
            connect(junction,tie,.006,0xffb661)
          }
        }
      }
    }
    if(drogue.visible){
      if(surface.visible)anchor.fromBufferAttribute(points,6*cell+8*row+3)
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
