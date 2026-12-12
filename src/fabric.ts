import * as T from 'three'
import {mesh,canvasMap} from './models'
import {mix,smooth,rng} from './land'
import type {Pilot} from './sim'

const tau=Math.PI*2
const squash=(x:number)=>Math.sin(Math.PI*x)
export type Limb={
  arm:T.Group, fore:T.Group, hand:T.Group,
  hip:T.Group, knee:T.Group, boot:T.Group
}

// Draw the actual cutting pattern in panel coordinates. Mipmaps filter the
// stitches and ripstop pattern when the chase camera moves away from the pilot.
function panelPrint(tail:boolean){
  const map=canvasMap(1024,1024,g=>{
    g.scale(1024,1024)
    function cut(d:string,color:string){
      g.fillStyle=color;g.fill(new Path2D(d))
    }
    function seam(d:string,width:number,color:string){
      g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(d))
    }
    const ink='#142032',ash='#344256',ivory='#fff6df'
    const gradient=g.createLinearGradient(0,0,.1,1)
    gradient.addColorStop(0,'#ff912a');gradient.addColorStop(.52,'#ff5513');gradient.addColorStop(1,'#e13412')
    g.fillStyle=gradient;g.fillRect(0,0,1,1)
    if(tail){
      cut('M0 0 H1 V.76 L.5 .57 L0 .76Z',ink)
      cut('M0 .53 L.5 .43 L1 .53 V.63 L.5 .50 L0 .63Z',ash)
      seam('M0 .77 L.5 .578 L1 .77',.021,ivory)
      cut('M0 .98 H1 V1 H0Z',ink)
      seam('M0 .936 H1',.018,ivory)
    }else{
      cut('M0 0 H1 V.14 Q.47 .24 0 .30Z',ink)
      cut('M0 0 H1 V.071 L0 .137Z',ash)
      cut('M0 .28 Q.44 .19 1 .12 V.178 Q.44 .266 0 .32Z',ivory)
      cut('M0 .62 Q.62 .44 1 .31 V.37 L0 .86Z','#f8731b')
      cut('M0 .93 Q.48 .63 1 .43 V.51 Q.39 .80 0 1Z',ivory)
      cut('M0 1 Q.35 .78 1 .50 V1Z',ink)
      cut('M0 1 Q.45 .83 1 .57 V.62 Q.45 .88 0 1Z',ash)
      cut('M0 0 H.08 Q.18 .41 .12 1 H0Z',ink)
      seam('M.101 0 Q.20 .42 .136 1',.009,ivory)
      seam('M.975 0 V1',.045,ink)
      seam('M.946 0 V1',.012,'#ff8b21')
      cut('M.914 .01 H1 V.26 L.959 .28 L.93 .22Z','#141c26')
      seam('M.94 .052 V.225',.005,'#e1e0cf')
      seam('M.21 .1 L.85 .06',.012,'#ff5922')
    }
    const ribs=tail?12:10
    for(let i=0;i<=ribs;i++){
      const u=i/ribs
      seam('M'+u+' 0 V1',.004,'#0c182634')
      g.setLineDash([.005,.004])
      seam('M'+(u+.003)+' 0 V1',.0015,'#fff6dd75')
      g.setLineDash([])
    }
    const weave=rng(613)
    for(let i=0;i<1024;i++){
      g.fillStyle='rgba(6,10,15,'+(weave()*.06)+')'
      g.fillRect(i/1024,0,.001,1);g.fillRect(0,i/1024,1,.001)
    }
  })
  map.flipY=false
  return new T.MeshStandardMaterial({map,roughness:.52,metalness:.035,side:T.DoubleSide,vertexColors:true})
}

// A ribbed upper and lower skin share their perimeter. Keeping the same
// vertices through deployment prevents disappearing or detached fabric.
function skin(body:T.Group,mat:T.Material,cols:number,rows:number,mirror=false,tail=false){
  const g=new T.BufferGeometry(),indices:number[]=[],uv:number[]=[],colors:number[]=[]
  const stride=cols+1,layer=stride*(rows+1)
  const xyz=new T.BufferAttribute(new Float32Array(2*layer*3),3).setUsage(T.DynamicDrawUsage)
  for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=mirror?1-i/cols:i/cols,v=j/rows
    uv.push(u,v)
    const root=tail?Math.min(u,1-u)*2:u
    const shade=(.58+.42*smooth(0,.24,root))*(.82+.18*smooth(0,.13,v))*(side?.79:1)
    colors.push(shade,shade,shade)
    const k=layer*side+j*stride+i
    if(i<cols&&j<rows){
      if(side)indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride)
      else indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
    }
  }
  g.setIndex(indices);g.setAttribute('position',xyz)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const m=mesh(body,g,mat,0,0,0)
  m.frustumCulled=false
  return {
    write(i:number,j:number,x:number,y:number,z:number,radius:number){
      const k=j*stride+i
      xyz.setXYZ(k,x,y,z+radius)
      xyz.setXYZ(k+layer,x,y,z-radius)
    },
    finish(){xyz.needsUpdate=true;g.computeVertexNormals()}
  }
}

export function membranes(body:T.Group,limbs:Limb[]){
  const armMat=panelPrint(false)
  const outer=limbs.map((_,k)=>skin(body,armMat,50,24,k===0))
  const tail=skin(body,panelPrint(true),60,24,false,true)
  const local=new T.Matrix4(),point=new T.Vector3()
  const ankles=[new T.Vector3(),new T.Vector3()]
  const knees=[new T.Vector3(),new T.Vector3()]
  const elbows=[new T.Vector3(),new T.Vector3()]
  const wrists=[new T.Vector3(),new T.Vector3()]
  return (spread:number,p:Pilot,clock:number,open:number)=>{
    body.updateWorldMatrix(true,true)
    local.copy(body.matrixWorld).invert()
    // Pressure and load come from the same cells that produce lift. Use
    // distance through the air for wave phase so fabric slows with the flow.
    const phase=p.travel*.76,press=p.tail
    const tension=smooth(12,65,p.airspeed)*spread
    const ripple=tension*(.009+.011*Math.abs(p.buffet)+.006*Math.abs(p.trimRate))
    const load=Math.min(1.7,p.lift)
    for(let k=0;k<2;k++){
      const {hand,fore,knee,boot}=limbs[k],sign=2*k-1
      const elbow=elbows[k].setFromMatrixPosition(fore.matrixWorld).applyMatrix4(local)
      const wrist=wrists[k].set(0,-.076,0).applyMatrix4(hand.matrixWorld).applyMatrix4(local)
      const mid=knees[k].setFromMatrixPosition(knee.matrixWorld).applyMatrix4(local)
      const ankle=ankles[k].set(0,-.055,0).applyMatrix4(boot.matrixWorld).applyMatrix4(local)
      const edge=outer[k]
      const pressure=k?p.right:p.left
      const twist=tension*(sign*(.09*p.roll+.045*p.rollRate)+.072*p.trim)
      const flight=spread*(1-open)
      const fold=1-flight,reach=mix(.88,.58,flight)
      for(let j=0;j<=24;j++){
        const v=j/24,arc=squash(v)
        // The wingtip runs down a short rigid gripper before scooping
        // inwards and blending into the outside edge of the leg.
        const scoop=smooth(.29,.50,v)
        const wave=Math.sin(phase-13*v+sign*1.7)+.4*Math.sin(1.46*phase-19*v+sign)
        const flutter=ripple*wave*arc*(.55+v)
        const endX=mix(wrist.x,ankle.x,scoop*reach+(1-reach)*smooth(.42,1,v))
        const endY=mix(wrist.y,ankle.y,v)-.032*squash(v)
        const endZ=mix(wrist.z,ankle.z,v)
        // Keep the seam inside the torso until it reaches the hip. The
        // upper surface then rides up from the seam onto the wing.
        const baseX=mix(.10*sign,mid.x,smooth(.52,.98,v))
        const baseY=mix(.48,mid.y,v)
        const baseZ=mix(.014,mid.z,v)
        for(let i=0;i<=50;i++){
          const u=i/50,curve=squash(u)
          // The top edge follows both arm segments as the elbow bends.
          const shoulder=limbs[k].arm.position
          if(u<.5)point.lerpVectors(shoulder,elbow,2*u)
          else point.lerpVectors(elbow,wrist,2*u-1)
          const strength=1-smooth(0,.41,v)
          let x=mix(baseX,endX,u),y=mix(baseY,endY,u),z=mix(baseZ,endZ,u)
          x+=strength*(point.x-mix(.10*sign,wrist.x,u))
          y+=strength*(point.y-mix(.48,wrist.y,u))
          z+=strength*(point.z-mix(.014,wrist.z,u))
          // Pull the inboard seam tight to the leg from thigh to ankle.
          const leg=smooth(.48,.98,v)
          x=mix(x,mix(mid.x,ankle.x,u)+sign*.048*arc,leg)
          y=mix(y,mix(mid.y,ankle.y,u),leg)
          z=mix(z,mix(mid.z,ankle.z,u),leg)
          const rib=Math.pow(Math.abs(Math.sin(u*10*Math.PI)),.57)
          const slack=fold*arc
          const pleat=Math.sin(8*Math.PI*u+3*v+.7*Math.sin(clock*2.7+v))
          x+=sign*(.044*slack*(1+.68*pleat)+.025*pressure*arc)*smooth(0,.52,u)
          // Keep the fabric under the folded sleeve. Let the gripper hang
          // vertically from the outside of the palm as the pilot walks.
          const drape=fold*(1-open)*smooth(0,.18,v)
          x-=sign*.048*drape*(1-smooth(.22,.69,v))
          x+=sign*.076*pressure*(scoop-v)*squash(u)
          y-=.13*slack*curve
          z+=.098*pressure*arc*(1-.38*v)*smooth(0,.38,u)+slack*(.049+.051*pleat)
          z-=.075*slack*(1-smooth(.24,.6,v))
          z+=arc*pressure*((load-1)*.042-twist*u)*smooth(0,.35,u)
          z+=flutter*(.54*curve+.7*u)*smooth(0,.25,u)
          const thick=Math.sqrt(curve*arc)*(.012+.067*pressure+(.007+.012*pressure)*rib)
          edge.write(k?i:50-i,j,x,y,z,thick)
        }
      }
      edge.finish()
    }
    for(let j=0;j<=24;j++){
      const v=j/24,arc=squash(v)
      const wash=ripple*(Math.sin(phase-10*v)+.45*Math.sin(phase*1.28-14*v))
      const trailing=v*v*tension*(wash+.062*p.trim+.022*(load-1))
      const leg=smooth(0,.55,v),below=smooth(.43,1,v)
      const a=knees[0],b=knees[1],l=ankles[0],r=ankles[1]
      for(let i=0;i<=60;i++){
        const u=i/60,c=squash(u)
        const x=mix(mix((u-.5)*.24,mix(a.x,b.x,u),leg),mix(l.x,r.x,u),below)
        const y=mix(.015,mix(l.y,r.y,u),v)-(.009+.065*press)*c*v-.056*(1-press)*arc-.065*press*v
        const pleat=Math.sin(u*9*Math.PI+v*1.1+Math.sin(clock*2)*.38)
        const z=mix(mix(.035,mix(a.z,b.z,u),leg),mix(l.z,r.z,u),below)
          +.078*arc+.032*press*arc+.069*(1-press)*c*(1+.48*pleat)-.036*press*v*v
          +c*(trailing+arc*wash*.75+(u-.5)*tension*.045*p.rollRate)
        const rib=Math.abs(Math.sin(u*12*Math.PI))
        tail.write(i,j,x,y,z,Math.sqrt(c*arc)*(.016+press*(.049+.021*rib)))
      }
    }
    tail.finish()
  }
}
