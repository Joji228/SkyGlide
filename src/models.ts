import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {rng,ground,props,smooth,type Tree} from './land'
export type Paint=number|T.Material
const materials=new Map<number,T.Material>()
function paint(c:Paint){
  if(typeof c!=='number')return c
  if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,roughness:.78}))
  return materials.get(c)!
}
function put(o:T.Object3D,p:T.Object3D,x:number,y:number,z:number){
  p.add(o);o.position.set(x,y,z);return o
}
function group(p:T.Object3D,x=0,y=0,z=0){const g=new T.Group();put(g,p,x,y,z);return g}
function mesh(p:T.Object3D,geo:T.BufferGeometry,col:Paint,x:number,y:number,z:number){
  const m=new T.Mesh(geo,paint(col));put(m,p,x,y,z);m.castShadow=true;m.receiveShadow=true;return m
}
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,20,14)
function box(p:T.Object3D,c:Paint,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
  const m=mesh(p,r?new RoundedBoxGeometry(w,h,d,2,r):cube,c,x,y,z)
  if(!r)m.scale.set(w,h,d)
  return m
}
function oval(p:T.Object3D,c:Paint,x:number,y:number,z:number,w:number,h:number,d:number){
  const m=mesh(p,sphere,c,x,y,z);m.scale.set(w,h,d);return m
}
function rod(p:T.Object3D,c:Paint,x:number,y:number,z:number,r:number,h:number,r2=r,n=12){
  return mesh(p,new T.CylinderGeometry(r,r2,h,n),c,x,y,z)
}
function line(p:T.Object3D,c:Paint,a:number[],b:number[],r:number,r2=r){
  const u=new T.Vector3(...a),v=new T.Vector3(...b),dir=v.clone().sub(u)
  const m=rod(p,c,(u.x+v.x)/2,(u.y+v.y)/2,(u.z+v.z)/2,r,dir.length(),r2)
  m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m
}
// Bake static parts together so bolts, seams, posts and limbs don't cost a draw each.
function batch(p:T.Object3D){
  const map=new Map<T.Material,T.BufferGeometry[]>()
  p.updateWorldMatrix(true,true)
  const inverse=p.matrixWorld.clone().invert()
  p.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    const a=map.get(o.material)||[]
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld))
    a.push(g);map.set(o.material,a)
  })
  p.clear()
  map.forEach((g,c)=>{mesh(p,mergeGeometries(g),c,0,0,0)})
}
function canvasMap(w:number,h:number,fn:(ctx:CanvasRenderingContext2D)=>void){
  const el=document.createElement('canvas');el.width=w;el.height=h;fn(el.getContext('2d')!)
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;return tex
}
const dark=0x171e25,gray=0x36434b,white=0xe6e5dc,red=0xff4c0b,deep=0xbb300c
export function treesGeometry(scene:T.Scene,trees:Tree[]){
  const random=rng(495)
  function pine(detail:number){
    const pts:number[]=[],colors:number[]=[],col=new T.Color()
    const tiers=detail?8:3,segments=detail?8:5
    for(let i=0;i<tiers;i++){
      const y=.09+.82*i/tiers,r=.148*(1-.78*i/tiers)
      for(let j=0;j<segments;j++){
        const a=j*6.283/segments+i*1.72,b=a+6.283/segments
        const shade=.53+random()*.38+i/tiers*.44
        const tip=i===tiers-1?1:Math.min(.98,y+(detail?.24:.42))
        pts.push(0,tip,0,r*Math.sin(a),y+random()*.064,r*Math.cos(a),r*Math.sin(b),y+random()*.064,r*Math.cos(b))
        col.setHex(0x456637).multiplyScalar(shade)
        colors.push(col.r*1.7,col.g*1.5,col.b*1.2,col.r*.58,col.g*.56,col.b*.64,col.r,col.g,col.b)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();return geo
  }
  const sets=[pine(0),pine(1)]
  const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const blocks=new Map<number,Tree[]>()
  for(const tree of trees){
    const k=Math.floor(tree.x/520)*50+Math.floor(tree.z/520)
    if(!blocks.has(k))blocks.set(k,[])
    blocks.get(k)!.push(tree)
  }
  const o=new T.Object3D(),list:T.InstancedMesh[]=[]
  blocks.forEach(ts=>{
    const ins=new T.InstancedMesh(sets[1],mat,ts.length)
    ts.forEach((t,i)=>{
      o.position.set(t.x,t.y-t.h*.08,-t.z)
      o.scale.set(t.h*1.03,t.h*1.08,t.h*1.03)
      o.rotation.y=random()*6.28;o.updateMatrix();ins.setMatrixAt(i,o.matrix)
      ins.setColorAt(i,new T.Color().setRGB(.63+random()*.55,.66+random()*.41,.76+random()*.58))
    })
    ins.computeBoundingSphere();list.push(ins);scene.add(ins)
  })
  return (pos:T.Vector3,q:number)=>{
    for(const ins of list){
      const d=ins.boundingSphere!.distanceToPoint(pos)
      ins.geometry=sets[d<[120,480,1050][q]?1:0]
    }
  }
}

export function summit(scene:T.Scene){
  const hill=group(scene,0,1650,0),stage=group(hill)
  const random=rng(219)
  const wood=canvasMap(1024,256,g=>{
    g.fillStyle='#987459';g.fillRect(0,0,1024,256)
    for(let i=0;i<11000;i++){
      g.fillStyle=random()>.45?'rgba(42,27,17,.13)':'rgba(255,239,210,.17)'
      g.fillRect(random()*1100-90,random()*256,random()*212,random()*1.9)
    }
    for(let i=0;i<11;i++){
      const x=random()*1024,y=random()*256
      for(let j=1;j<10;j++){g.strokeStyle='rgba(62,41,20,.29)';g.beginPath();g.ellipse(x,y,j*4,j*.84,0,0,6.29);g.stroke()}
    }
  })
  const planks=[0xe8dfce,0xffffee,0xcac6b9,0xddd4c6].map(color=>new T.MeshStandardMaterial({map:wood,color}))
  const steel=new T.MeshStandardMaterial({color:0x43525b,metalness:.42,roughness:.43})
  box(stage,dark,0,-.17,6.25,4.41,.1,12.5)
  for(let i=0;i<50;i++){
    const z=.125+.25*i
    const plank=box(stage,planks[Math.floor(random()*4)],0,-.065,z,4.47,.128,.241)
    if(random()>.5)plank.rotation.y=Math.PI
    for(const x of [-1.94,1.94])rod(stage,steel,x,.001,z,.023,.005)
  }
  for(const s of [-1,1]){
    box(stage,steel,s*2.15,-.26,6.24,.15,.41,12.5)
    box(stage,white,s*1.78,.004,6.1,.046,.006,11.94)
    for(let i=0;i<5;i++){
      const z=1.6+i*2.16,x=2.1*s
      box(stage,steel,x,.47,z,.092,1.14,.095)
      box(stage,steel,x,.04,z,.25,.085,.23)
      box(stage,red,x,.93,z,.10,.138,.101)
      if(i)for(const y of [.44,.89]){
        const curve=new T.CatmullRomCurve3([new T.Vector3(x,y,z),new T.Vector3(x,y-.16,z-1.08),new T.Vector3(x,y,z-2.16)])
        mesh(stage,new T.TubeGeometry(curve,10,.019,6),0xc5b394,0,0,0)
      }
    }
  }
  box(stage,red,0,.005,.22,4.4,.009,.29)
  for(const i of [-1,1])box(stage,white,i*.29,.011,.99,.69,.005,.092).rotation.y=-i*.5
  for(const [x,z,r] of props.slice(3).map(p=>[p.x,-p.z,p.r])){
    const geo=new T.DodecahedronGeometry(r,1)
    const m=mesh(stage,geo,0x616163,x,0,z)
    m.scale.set(1.05,.72,.95);m.rotation.set(random(),random(),random())
  }
  for(let i=0;i<260;i++){
    const x=(random()-.5)*36,z=4+random()*19
    if(Math.abs(x)<2.7&&z<13)continue
    const r=random()**3*.18+.026
    const m=mesh(stage,new T.IcosahedronGeometry(r),i%2?0x7d7a70:0x565654,x,ground(x,-z)-1650,z)
    m.scale.set(1,.5,1.45);m.rotation.y=random()*6
  }
  const blades:number[]=[]
  for(let i=0;i<3200;i++){
    const x=(random()-.5)*39,z=4+random()*19
    if(Math.abs(x)<2.7||Math.sin(x*.72+z)*.4+random()<.58)continue
    const y=ground(x,-z)-1650
    for(let j=0;j<6;j++){
      const a=x+random()*.21,b=z+random()*.2
      blades.push(a,y-.04,b,a+.036,y-.04,b,a+random()*.24-.11,y+random()*.28,b+.082)
    }
  }
  const grass=new T.BufferGeometry();grass.setAttribute('position',new T.Float32BufferAttribute(blades,3))
  const tuft=mesh(hill,grass,new T.MeshBasicMaterial({color:0x999049,side:T.DoubleSide}),0,0,0)
  tuft.castShadow=false
  const post=group(stage,-4.7,0,7)
  rod(post,steel,0,.43,0,.056,1.6)
  const board=canvasMap(768,302,g=>{
    g.fillStyle='#19282d';g.fillRect(0,0,768,302)
    g.fillStyle='#ff591e';g.fillRect(0,0,19,302)
    g.font='bold 80px Arial';g.fillStyle='white';g.fillText('KESTREL PASS',55,124)
    g.font='bold 47px Arial';g.fillStyle='#f9b17d';g.fillText('2 840 M    /    EXIT 01',60,221)
  })
  box(post,new T.MeshStandardMaterial({map:board}),0,1.37,0,1.85,.73,.081)
  post.rotation.y=.35
  const pole=group(stage,4.7,0,5)
  rod(pole,steel,0,1.65,0,.036,4,.059)
  for(let i=0;i<6;i++)rod(pole,i%2?red:white,0,2.4+i*.19,0,.053,.19)
  const sock=group(hill,4.7,3.54,5)
  for(let i=0;i<6;i++){
    const m=rod(sock,i%2?white:red,.16+.31*i,0,0,.24-.024*(i+1),.316,.24-.024*i)
    m.rotation.z=-Math.PI/2
  }
  const bench=group(stage,6.2,0,12)
  for(let i=0;i<3;i++)box(bench,planks[0],0,.21,i*.18,2.3,.09,.16)
  for(const s of [-1,1])box(bench,steel,.89*s,-.08,.18,.09,.57,.45)
  box(bench,dark,-.45,.47,.16,.71,.45,.45,.12)
  for(const s of [-1,1])box(bench,red,-.45+.19*s,.475,.16,.06,.465,.46,.02)
  batch(stage)
  return (t:number,distance:number)=>{
    hill.visible=distance<850
    sock.rotation.set(0,.35+.14*Math.sin(t*1.8),-.21+.064*Math.sin(t*3))
  }
}

export {group,mesh,box,oval,line,rod,canvasMap}
