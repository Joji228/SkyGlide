import * as T from 'three'
import {mesh} from './models'
import {clamp,mix,smooth} from './land'
import {Wardrobe,patch,ripstop,tear} from './textile'
import type {Pilot} from './sim'

const squash=(x:number)=>Math.sin(Math.PI*x)
export type Limb={
  arm:T.Group, fore:T.Group, hand:T.Group,
  hip:T.Group, knee:T.Group, boot:T.Group
}

// Draw the actual cutting pattern in panel coordinates. Mipmaps filter the
// stitches and ripstop pattern when the chase camera moves away from the pilot.
function panelPrint(rack:Wardrobe,tail:boolean){
  const size=tail?1024:768
  const count=tail?1:2
  const map=rack.map(size*count,size,(g,d,suit)=>{
    if(suit<0)return
    for(let side=0;side<count;side++){
      g.save()
      g.translate(side*size,0)
      g.scale(size,size)
      function cut(d:string,color:string){
        g.fillStyle=color;g.fill(new Path2D(d))
      }
      function seam(d:string,width:number,color:string){
        g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(d))
      }
      const ink=d.ink,ash=d.edge,ivory=d.tape
      const gradient=g.createLinearGradient(0,0,.1,1)
      gradient.addColorStop(0,d.light);gradient.addColorStop(.52,d.main);gradient.addColorStop(1,d.dark)
      g.fillStyle=gradient;g.fillRect(0,0,1,1)
      if(suit===1){
        // Ridge: a broken skyline with a cold cyan rim. The arm and leg
        // panels share the same diagonal sawtooth motif.
        if(tail){
          cut('M0 0H1V1H0Z',ink)
          cut('M0 .14L.5 .35L1 .14V.93L.5 .78L0 .93Z',d.main)
          cut('M0 .52L.31 .66L.53 .21L.64 .45L1 .56V.69L.68 .58L.58 .45L.4 .81L0 .64Z',d.light)
          cut('M0 .55L.28 .69L.46 .38L.31 .74L0 .62Z',ivory)
          seam('M0 .98L.5 .85L1 .98',.027,d.light)
        }else{
          cut('M0 0H1V.45L.81 .23L.60 .27L.33 .12L0 .6Z',ink)
          cut('M0 .74L.34 .18L.57 .38L.8 .19L1 .4V1H0Z',d.dark)
          cut('M0 .75L.37 .12L.57 .32L.82 .14L1 .36V.54L.81 .28L.56 .49L.37 .34L0 1Z',d.light)
          seam('M0 .63L.33 .17L.50 .31',.022,ivory)
          cut('M0 .93L.4 .42L.53 .61L.89 .36L1 .64V1H0Z',d.main)
          seam('M0 .95L.42 .63L.52 .74L.9 .48L1 .66',.057,ink)
          seam('M.975 0V1',.049,d.light)
        }
      }else if(suit===3){
        // Apex: offset rally stripe down the tail, contrasting bibs on
        // the two wings and chequered end plates.
        if(tail){
          cut('M0 0H1V1H0Z',ivory)
          cut('M0 0H.95L.67 1H0Z',d.main)
          cut('M0 0H.27L.48 1H0Z',ink)
          cut('M.68 0H.84L.64 1H.53Z',ink)
          seam('M.64 0L.50 1',.032,ivory)
          seam('M0 .975H1',.05,ink)
        }else{
          cut('M0 0H1V1H0Z',side?ivory:d.main)
          cut('M.13 0H.87L.27 .49L.85 .85L.27 1H0V.35Z',side?d.main:ivory)
          cut('M0 0H.54L0 .51Z',ink)
          cut('M0 .72L.99 .09V.31L.18 .86H0Z',ink)
          seam('M0 .75L.86 .2',.019,ivory)
          seam('M.98 0V1',.055,d.main)
          for(let x=0;x<3;x++)for(let y=0;y<11;y++){
            g.fillStyle=(x+y)%2?ivory:ink
            g.fillRect(.75+x*.067,.3+y*.039,.067,.039)
          }
        }
      }else if(suit===0){
        // Old surplus fabric with an olive replacement panel and faded hems.
        cut('M0 0 H1 V.25 L0 .13Z',ink)
        cut('M0 .81L1 .61V1H0Z',d.dark)
        seam('M0 .81L1 .61',.065,d.tape)
        if(tail){
          cut('M0 0H.22V1H0Z',d.edge)
          seam('M.25 0V1',.016,d.tape)
          seam('M0 .94H1',.048,ink)
        }else{
          if(!side)cut('M.77 0H1V1H.77Z',d.edge)
          seam('M0 .22L1 .26',.024,ivory)
          seam('M.95 0V1',.085,ink)
          seam('M.91 0V1',.019,ivory)
        }
      }else if(tail){
        cut('M0 0 H1 V.76 L.5 .57 L0 .76Z',ink)
        cut('M0 .53 L.5 .43 L1 .53 V.63 L.5 .50 L0 .63Z',ash)
        seam('M0 .77 L.5 .578 L1 .77',.021,ivory)
        cut('M0 .98 H1 V1 H0Z',ink)
        seam('M0 .936 H1',.018,ivory)
      }else{
        cut('M0 0 H1 V.14 Q.47 .24 0 .30Z',ink)
        cut('M0 0 H1 V.071 L0 .137Z',ash)
        cut('M0 .28 Q.44 .19 1 .12 V.178 Q.44 .266 0 .32Z',ivory)
        cut('M0 .62 Q.62 .44 1 .31 V.37 L0 .86Z',d.light)
        cut('M0 .93 Q.48 .63 1 .43 V.51 Q.39 .80 0 1Z',ivory)
        cut('M0 1 Q.35 .78 1 .50 V1Z',ink)
        cut('M0 1 Q.45 .83 1 .57 V.62 Q.45 .88 0 1Z',ash)
        cut('M0 0 H.08 Q.18 .41 .12 1 H0Z',ink)
        seam('M.101 0 Q.20 .42 .136 1',.009,ivory)
        seam('M.975 0 V1',.045,ink)
        seam('M.946 0 V1',.012,d.light)
        cut('M.914 .01 H1 V.26 L.959 .28 L.93 .22Z','#141c26')
        seam('M.94 .052 V.225',.005,'#e1e0cf')
        seam('M.21 .1 L.85 .06',.012,d.main)
      }
      const ribs=tail?12:10
      for(let i=0;i<=ribs;i++){
        const u=i/ribs
        seam('M'+u+' 0 V1',.004,'#0c182634')
        g.setLineDash([.005,.004])
        seam('M'+(u+.003)+' 0 V1',.0015,'#fff6dd75')
        g.setLineDash([])
      }
      g.restore()
    }
    ripstop(g,size*count,size,613)
    if(!suit){
      if(tail){
        patch(g,664,390,182,155,.12)
        tear(g,343,641,58,32,-.27)
        tear(g,443,612,18,14,.32)
        tear(g,685,826,44,21,.14)
      }else{
        patch(g,342,274,127,83,-.2)
        tear(g,546,254,51,21,-.37)
        tear(g,478,284,18,11,-.28)
        tear(g,size+392,253,30,31,.54)
        patch(g,size+575,332,103,84,.25)
      }
    }
  })
  map.flipY=false
  return new T.MeshStandardMaterial({map,alphaTest:.45,roughness:.52,metalness:.035,side:T.DoubleSide,vertexColors:true})
}

// Each panel is a pair of regular grids. Cross two local tangents for
// normals, with a one-sided derivative at the seam of each stitched cell.
// The same update fits the wings, leg panel and all thirteen chute cells.
export function panelGrids(g:T.BufferGeometry,cols:number,rows:number,cells=1){
  const stride=cols+1,layer=stride*(rows+1)
  const attr=()=>new T.BufferAttribute(new Float32Array(2*layer*cells*3),3).setUsage(T.DynamicDrawUsage)
  const xyz=attr(),normal=attr()
  g.setAttribute('position',xyz);g.setAttribute('normal',normal)
  const left=new Int32Array(layer),right=new Int32Array(layer)
  const up=new Int32Array(layer),down=new Int32Array(layer)
  for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const k=j*stride+i
    left[k]=3*(k-(i>0?1:0));right[k]=3*(k+(i<cols?1:0))
    up[k]=3*(k-(j>0?stride:0));down[k]=3*(k+(j<rows?stride:0))
  }
  function finish(){
    const a=xyz.array,n=normal.array
    for(let side=0;side<2*cells;side++){
      const base=3*layer*side,sign=side%2?-1:1
      for(let k=0;k<layer;k++){
        const d=base+down[k],u=base+up[k],l=base+left[k],r=base+right[k]
        const x=a[d]-a[u],y=a[d+1]-a[u+1],z=a[d+2]-a[u+2]
        const dx=a[r]-a[l],dy=a[r+1]-a[l+1],dz=a[r+2]-a[l+2]
        const nx=y*dz-z*dy,ny=z*dx-x*dz,nz=x*dy-y*dx
        const inv=sign/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-24),o=base+k*3
        n[o]=nx*inv;n[o+1]=ny*inv;n[o+2]=nz*inv
      }
    }
    xyz.needsUpdate=normal.needsUpdate=true
  }
  return {xyz,finish}
}

// A ribbed upper and lower skin share their perimeter. Keeping the same
// vertices through deployment prevents disappearing or detached fabric.
function skin(body:T.Group,mat:T.Material,cols:number,rows:number,mirror=false,tail=false){
  const g=new T.BufferGeometry(),indices:number[]=[],uv:number[]=[],colors:number[]=[]
  const stride=cols+1,layer=stride*(rows+1)
  const {xyz,finish}=panelGrids(g,cols,rows)
  for(let side=0;side<2;side++)for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
    const u=mirror?1-i/cols:i/cols,v=j/rows
    uv.push(tail?u:((mirror?0:1)+u)*.5,v)
    const root=tail?Math.min(u,1-u)*2:u
    const shade=(.58+.42*smooth(0,.24,root))*(.82+.18*smooth(0,.13,v))*(side?.79:1)
    colors.push(shade,shade,shade)
    const k=layer*side+j*stride+i
    if(i<cols&&j<rows){
      if(side)indices.push(k,k+1,k+stride,k+1,k+stride+1,k+stride)
      else indices.push(k,k+stride,k+1,k+1,k+stride,k+stride+1)
    }
  }
  g.setIndex(indices)
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const m=mesh(body,g,mat,0,0,0)
  m.frustumCulled=false
  return {
    mesh:m,
    write(i:number,j:number,x:number,y:number,z:number,radius:number){
      const k=j*stride+i
      xyz.setXYZ(k,x,y,z+radius)
      xyz.setXYZ(k+layer,x,y,z-radius)
    },
    finish
  }
}

export function membranes(body:T.Group,limbs:Limb[],rack:Wardrobe){
  const armMat=panelPrint(rack,false)
  const outer=limbs.map((_,k)=>skin(body,armMat,50,24,k===0))
  const tail=skin(body,panelPrint(rack,true),60,24,false,true)
  const local=new T.Matrix4(),point=new T.Vector3()
  const ankles=[new T.Vector3(),new T.Vector3()]
  const knees=[new T.Vector3(),new T.Vector3()]
  const elbows=[new T.Vector3(),new T.Vector3()]
  const wrists=[new T.Vector3(),new T.Vector3()]
  const armCols=Array.from({length:51},(_,i)=>{
    const u=i/50,curve=squash(u)
    return {u,curve,sin:Math.sin(8*Math.PI*u),cos:Math.cos(8*Math.PI*u),rib:Math.abs(Math.sin(u*10*Math.PI))**.57,
      width:smooth(0,.52,u),bulge:smooth(0,.38,u),load:smooth(0,.35,u),
      flutter:(.54*curve+.7*u)*smooth(0,.25,u)}
  })
  const tailCols=Array.from({length:61},(_,i)=>({
    u:i/60,c:squash(i/60),sin:Math.sin(i/60*9*Math.PI),cos:Math.cos(i/60*9*Math.PI),rib:Math.abs(Math.sin(i/60*12*Math.PI))
  }))
  const seam=Array.from({length:51},()=>new T.Vector3())
  return (spread:number,p:Pilot,clock:number,open:number,collapse=0)=>{
    outer[0].mesh.visible=outer[1].mesh.visible=tail.mesh.visible=p.suit>=0
    if(p.suit<0)return
    // Only the two limb chains supply seam positions. Skip the helmet,
    // pack and other attachments until the renderer traverses the model.
    body.updateWorldMatrix(true,false)
    local.copy(body.matrixWorld).invert()
    // Pressure and load come from the same cells that produce lift. Use
    // distance through the air for wave phase so fabric slows with the flow.
    const phase=p.travel*.76,press=p.tail*(1-collapse)
    // Loose fabric catches the initial airflow before the cells stiffen.
    const tension=smooth(8,38,p.airspeed)*spread
    const billow=spread*(1-press)*(1-smooth(1.6,3,p.clock))
    const ripple=tension*(.009+.016*p.tuck*(1-p.tuck)+.027*billow+.011*Math.abs(p.buffet)+.006*Math.abs(p.trimRate))*(p.suit===0?1.32:1)
    const load=Math.min(1.7,p.lift)
    const ridge=p.suit===1,apex=p.suit===3,surplus=p.suit===0
    const length=apex?.18:ridge?-.08:surplus?-.035:0
    const flare=apex?.12:ridge?-.11:surplus?-.045:0
    for(let k=0;k<2;k++){
      const {hand,fore,knee,boot}=limbs[k],sign=2*k-1
      hand.updateWorldMatrix(true,false)
      boot.updateWorldMatrix(true,false)
      const elbow=elbows[k].setFromMatrixPosition(fore.matrixWorld).applyMatrix4(local)
      const wrist=wrists[k].set(0,-.076,0).applyMatrix4(hand.matrixWorld).applyMatrix4(local)
      const mid=knees[k].setFromMatrixPosition(knee.matrixWorld).applyMatrix4(local)
      const ankle=ankles[k].set(0,-.055,0).applyMatrix4(boot.matrixWorld).applyMatrix4(local)
      const edge=outer[k]
      const pressure=(k?p.right:p.left)*(1-collapse)
      const twist=tension*(sign*(.09*p.roll+.045*p.rollRate)+.072*p.trim)
      const flight=spread*(1-open)*(1-.25*p.tuck)
      const fold=1-flight,reach=mix(.88,.58,flight)
      const shoulder=limbs[k].arm.position
      const hip=limbs[k].hip.position
      for(let i=0;i<=50;i++){
        const u=i/50
        if(u<.5)point.lerpVectors(shoulder,elbow,2*u)
        else point.lerpVectors(elbow,wrist,2*u-1)
        seam[i].set(point.x-mix(.10*sign,wrist.x,u),point.y-mix(.48,wrist.y,u),point.z-mix(.014,wrist.z,u))
      }
      for(let j=0;j<=24;j++){
        const v=j/24,arc=squash(v)
        // The wingtip runs down a short rigid gripper before scooping
        // inwards and blending into the outside edge of the leg.
        const scoop=smooth(.29,.50,v)
        const wave=Math.sin(phase-13*v+sign*1.7)+.4*Math.sin(1.46*phase-19*v+sign)
        const flutter=ripple*wave*arc*(.55+v)
        const endX=mix(wrist.x,ankle.x,scoop*reach+(1-reach)*smooth(.42,1,v))+sign*flare*arc*flight
        const endY=mix(wrist.y,ankle.y,v)-(.032+length*flight)*arc
        const endZ=mix(wrist.z,ankle.z,v)
        // Keep the seam inside the torso until it reaches the hip. The
        // upper surface then rides up from the seam onto the wing.
        const baseX=mix(.10*sign,mid.x,smooth(.52,.98,v))
        const baseY=mix(.48,mid.y,v)
        const baseZ=mix(.014,mid.z,v)
        const strength=1-smooth(0,.41,v),leg=smooth(.48,.98,v)
        // Gather each folded side against its own thigh and calf.
        // A straight wrist-to-ankle seam cuts across a bent knee.
        const gather=fold*smooth(.19,.57,v)
        const slack=fold*arc*(1-.64*gather),crease=3*v+.7*(1-collapse)*Math.sin(clock*2.7+v)
        const sin=Math.sin(crease),cos=Math.cos(crease)
        const drape=fold*(1-open)*smooth(0,.18,v)*(1-smooth(.22,.69,v))
        const tuck=.075*slack*(1-smooth(.24,.6,v))
        for(let i=0;i<=50;i++){
          const col=armCols[i],{u,curve,rib}=col
          // The top edge follows both arm segments as the elbow bends.
          let x=mix(baseX,endX,u)+strength*seam[i].x
          let y=mix(baseY,endY,u)+strength*seam[i].y
          let z=mix(baseZ,endZ,u)+strength*seam[i].z
          // Pull the inboard seam tight to the leg from thigh to ankle.
          x=mix(x,mix(mid.x,ankle.x,u)+sign*.048*arc,leg)
          y=mix(y,mix(mid.y,ankle.y,u),leg)
          z=mix(z,mix(mid.z,ankle.z,u),leg)
          if(gather>0){
            const along=(v-.30)*.76+u*.465
            const thigh=clamp(along*2),shin=clamp(along*2-1)
            x=mix(x,mix(mix(hip.x,mid.x,thigh),ankle.x,shin)+sign*(.105-.044*shin+.013*curve),gather)
            y=mix(y,mix(mix(hip.y,mid.y,thigh),ankle.y,shin),gather)
            z=mix(z,mix(mix(hip.z,mid.z,thigh),ankle.z,shin),gather)
          }
          const pleat=slack?col.sin*cos+col.cos*sin:0
          x+=sign*(.044*slack*(1+.68*pleat)+.025*pressure*arc)*col.width
          // Keep the fabric under the folded sleeve. Let the gripper hang
          // vertically from the outside of the palm as the pilot walks.
          x-=sign*.048*drape
          x+=sign*.076*pressure*(scoop-v)*curve
          y-=.10*slack*curve*(1-gather)
          z+=.098*pressure*arc*(1-.38*v)*col.bulge+slack*(.049+.051*pleat)-tuck
          z+=arc*pressure*((load-1)*.042-twist*u)*col.load
          z+=(flutter+.08*billow*arc*curve)*col.flutter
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
      const folded=1-spread
      const leg=mix(smooth(0,.55,v),clamp(v*2),folded)
      const below=mix(smooth(.43,1,v),clamp(v*2-1),folded)
      const crease=v*1.1+Math.sin(clock*2)*.38*(1-collapse)
      const sin=Math.sin(crease),cos=Math.cos(crease)
      const a=knees[0],b=knees[1],l=ankles[0],r=ankles[1]
      for(let i=0;i<=60;i++){
        const {u,c,rib}=tailCols[i]
        const x=mix(mix((u-.5)*.24,mix(a.x,b.x,u),leg),mix(l.x,r.x,u),below)
        const hem=mix(l.y,r.y,u)
        const tucked=mix(mix(.015,mix(a.y,b.y,u),leg),hem,below)
        const y=mix(mix(.015,hem,v),tucked,folded)-(.009+(.065+length*.54)*press)*c*v-.056*(1-press)*arc-.065*press*v
        const pleat=tailCols[i].sin*cos+tailCols[i].cos*sin
        const z=mix(mix(.035,mix(a.z,b.z,u),leg),mix(l.z,r.z,u),below)
          +(.078-.034*folded+.032*press+.06*billow)*arc+.069*(1-press)*c*(1+.48*pleat)-.036*press*v*v
          +c*(trailing+arc*wash*.75+(u-.5)*tension*.045*p.rollRate)
        tail.write(i,j,x,y,z,Math.sqrt(c*arc)*(.016+press*(.049+.021*rib)))
      }
    }
    tail.finish()
  }
}
