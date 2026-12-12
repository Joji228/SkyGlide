import {armSpan,legSpan,shoulders} from './launch'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {group,mesh,rod,canvasMap,type Paint} from './models'
import {trailBoot,ankleHeight} from './footwear'
import {membranes,type Limb} from './fabric'
import {canopy} from './canopy'
import {Wardrobe,patch,ripstop} from './textile'
import {clamp,surface,mix,smooth,rng} from './land'
import type {Pilot} from './sim'

const ink=0x141d2a, carbon=0x232e3b, slate=0x465564, trim=0xe6e7dc
const blaze=0xff5214, orange=0xff8421, rubber=0x0d1117, buckle=0x8999a2
const TAU=Math.PI*2
const signed=(a:number,p:number)=>Math.sign(a)*Math.pow(Math.abs(a),p)
type Ring=[height:number,halfWidth:number,halfDepth:number,back?:number,offset?:number]

// Smaller hardware is baked into the joint. A single bevel segment is
// enough to keep edge highlights at the normal chase-camera distance.
const detail=new T.SphereGeometry(1,12,8),cube=new T.BoxGeometry()
function oval(p:T.Object3D,c:Paint,x:number,y:number,z:number,w:number,h:number,d:number){
  const o=mesh(p,detail,c,x,y,z)
  o.scale.set(w,h,d)
  return o
}
function box(p:T.Object3D,c:Paint,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
  const o=mesh(p,r?new RoundedBoxGeometry(w,h,d,1,r):cube,c,x,y,z)
  if(!r)o.scale.set(w,h,d)
  return o
}

// Cross-sections are listed from bottom to top in metres. Blend the outlines
// with cubic curves, then wrap a fabric grain and local folds around the form.
function loft(parent:T.Object3D,paint:Paint,sections:Ring[],power=.9,wrinkle=0,n=24){
  const steps=(sections.length-1)*(n<16?2:3)
  const p:number[]=[],tri:number[]=[],uv:number[]=[],shades:number[]=[]
  const value=(i:number,j:number)=>sections[clamp(i,0,sections.length-1)][j]??0
  for(let k=0;k<=steps;k++){
    const row=Math.min(Math.floor(k/3),sections.length-2),t=k/3-row
    function interp(j:number){
      const a=value(row-1,j),b=value(row,j),c=value(row+1,j),d=value(row+2,j)
      return b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)))
    }
    const y=interp(0),w=interp(1),r=interp(2),z=interp(3),x=interp(4)
    for(let i=0;i<=n;i++){
      const u=i/n,angle=(u-.5)*TAU
      const fold=wrinkle*(.62*Math.sin(74*y+3*Math.sin(angle*2)+1.4*Math.cos(5*angle))+
        .38*Math.cos(41*y-4*angle+2*Math.cos(3*angle)))*Math.sin(Math.PI*k/steps)
      p.push(x+signed(Math.sin(angle),power)*(w+fold),y,z+signed(Math.cos(angle),power)*(r+fold))
      uv.push(u,(y-sections[0][0])/(sections.at(-1)![0]-sections[0][0]))
      const v=.93+fold*9
      shades.push(v,v,v)
      const idx=k*(n+1)+i
      if(i<n&&k<steps)tri.push(idx,idx+1,idx+n+1,idx+1,idx+n+2,idx+n+1)
    }
  }
  for(const idx of [0,steps*(n+1)])for(let i=1;i<n-1;i++){
    if(idx)tri.push(idx,idx+i,idx+i+1)
    else tri.push(idx,idx+i+1,idx+i)
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(tri);geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
  geo.computeVertexNormals()
  return mesh(parent,geo,paint,0,0,0)
}

function cord(parent:T.Object3D,c:Paint,r:number,...pts:number[][]){
  const path=new T.CatmullRomCurve3(pts.map(a=>new T.Vector3(...a)))
  return mesh(parent,new T.TubeGeometry(path,Math.max(6,pts.length*3),r,6),c,0,0,0)
}

// Merge the static detail of each rigid segment in its own local space.
// Tinted hardware, boots and tapes share a single draw per joint.
function tailor(parent:T.Group,cloth:T.Material){
  const parts:T.BufferGeometry[]=[]
  const remove:T.Object3D[]=[]
  const bands:number[][]=[]
  let start=0
  for(const o of parent.children){
    if(!(o instanceof T.Mesh)||o.material.map||o.material.metalness>0)continue
    o.updateMatrix()
    const g:T.BufferGeometry=o.geometry.clone()
    g.applyMatrix4(o.matrix)
    const rgb=o.material.color, count=g.getAttribute('position').count
    // Keep the shared vertices when combining detailed indexed surfaces.
    if(!g.index)g.setIndex(Array.from({length:count},(_,i)=>i))
    if(rgb.getHex()===blaze)bands.push([start,count])
    start+=count
    const colors=g.getAttribute('color')||new T.BufferAttribute(new Float32Array(count*3).fill(1),3)
    for(let i=0;i<count;i++)colors.setXYZ(i,colors.getX(i)*rgb.r,colors.getY(i)*rgb.g,colors.getZ(i)*rgb.b)
    g.setAttribute('color',colors)
    g.deleteAttribute('uv')
    parts.push(g);remove.push(o)
  }
  if(parts.length){
    parent.remove(...remove)
    const piece=mesh(parent,mergeGeometries(parts),cloth,0,0,0)
    if(bands.length)piece.userData.trim=bands
  }
}

function packPrint(rack:Wardrobe){
  const map=rack.map(1024,640,(g,d,suit)=>{
    g.fillStyle=d.ink;g.fillRect(0,0,1024,640)
    function stroke(path:string,width:number,color:string){
      g.strokeStyle=color;g.lineWidth=width;g.stroke(new Path2D(path))
    }
    for(const s of [-1,1]){
      g.save();g.translate(512,0);g.scale(s,1)
      g.fillStyle=d.edge;g.fill(new Path2D('M0 16H178L129 198L0 272Z'))
      g.fillStyle='#0c1521';g.fill(new Path2D('M0 407L158 282V475L0 550Z'))
      stroke('M173 5 Q158 133 119 189L-2 268',13,'#0e131c')
      stroke('M177 5 Q162 136 123 193L-2 272',2,'#82909d')
      stroke('M147 317L0 424',6,'#354554')
      stroke('M201 -1L143 238L161 490L189 640',suit===3?38:22,d.main)
      stroke('M181 -1L130 238L145 490L167 640',4,d.light)
      stroke('M66 109L0 149',19,d.tape)
      stroke('M43 149L0 175',11,d.main)
      if(suit===3)stroke('M114 43L97 118L0 202',10,d.tape)
      if(suit===1)stroke('M145 58L108 169L0 240',16,d.light)
      g.setLineDash([6,4])
      stroke('M172 36L121 236L132 491L161 639',2,'#85919c')
      g.restore()
    }
    if(suit<0){
      for(const x of [387,600]){
        g.fillStyle='#121a24';g.fillRect(x,26,38,479)
        for(let y=42;y<493;y+=52){
          g.fillStyle='#56616c';g.fillRect(x,y,38,15)
        }
      }
      g.fillStyle='#c9d0c9';g.fillRect(439,65,146,112)
      g.fillStyle=d.ink;g.fillRect(445,71,134,100)
      stroke('M461 147L507 91L540 131L554 119L572 147Z',8,d.main)
      stroke('M421 425V479H603V425',12,d.main)
    }else if(suit===1){
      stroke('M395 136L467 30L514 103L548 68L628 172',26,d.light)
      stroke('M385 354L451 480H573L633 354',30,d.main)
      stroke('M391 342L453 463H571L627 342',7,d.light)
    }else if(suit===3){
      g.fillStyle=d.main;g.fill(new Path2D('M401 0H636L582 272H420Z'))
      stroke('M454 212L512 66L571 212',27,d.tape)
      for(let x=0;x<8;x++)for(let y=0;y<2;y++){
        g.fillStyle=(x+y)%2?d.ink:d.tape
        g.fillRect(428+x*21,414+y*21,21,21)
      }
    }else if(!suit){
      patch(g,429,169,86,111,.26)
      stroke('M368 387L621 280',5,'#c8af83')
    }
    g.fillStyle='#e3ecf1';g.textAlign='center';g.font='italic bold 27px Arial'
    g.fillText('SKYGLIDE',512,348)
    g.fillStyle='#11161f';g.fillRect(414,505,196,45)
    g.fillStyle='#c1cbd2';g.font='bold 18px monospace'
    g.fillText(['FIELD  /  00','RIDGE  /  01','KESTREL  /  02','APEX  /  03'][suit]??'BASE  /  01',512,535,160)
    ripstop(g,1024,640,173)
    if(!suit)patch(g,592,428,81,61,-.3)
    const random=rng(43)
    for(let i=0;i<1800;i++){
      g.fillStyle=random()>.5?'#ffffff1d':'#00000025'
      g.fillRect(306+random()*412,random()*640,2.1,1.3)
    }
  })
  return new T.MeshStandardMaterial({map,roughness:.72})
}

function rig(body:T.Group,cloth:T.Material,rack:Wardrobe){
  const torso=group(body)
  const jacket=rack.map(512,512,(g,d,suit)=>{
    g.fillStyle=suit<0?d.main:d.ink;g.fillRect(0,0,512,512)
    g.fillStyle=suit===3?d.tape:suit===1?d.main:d.edge;g.fillRect(0,0,512,127)
    g.fillStyle=d.dark;g.fillRect(0,418,512,94)
    g.fillStyle=d.tape;g.fillRect(0,119,512,7)
    ripstop(g,512,512,71)
  })
  loft(torso,new T.MeshStandardMaterial({map:jacket,vertexColors:true,roughness:.72}),[
    [-.105,.161,.115,.016],[-.045,.202,.139,.01],[.05,.195,.133],
    [.15,.174,.127],[.275,.183,.156,-.006],[.39,.212,.165,-.012],
    [.485,.244,.146],[.534,.226,.119],[.598,.096,.091]
  ],.82,.006)
  loft(torso,rubber,[[.54,.12,.116],[.598,.1,.104],[.679,.081,.087]],.95,.002)
  loft(torso,ink,[[.028,.208,.15],[.088,.205,.157]],.77)
  for(const s of [-1,1]){
    // Padded shoulder yoke, reserve handle, waist webbing and hip clips.
    cord(torso,ink,.039,[s*.167,.16,-.085],[s*.14,.38,-.146],[s*.14,.525,-.109],[s*.14,.555,.008],[s*.137,.486,.142],[s*.142,.2,.161])
    cord(torso,slate,.012,[s*.14,.33,-.177],[s*.14,.503,-.144],[s*.14,.589,.006],[s*.14,.536,.129])
    box(torso,buckle,s*.151,.28,-.141,.061,.071,.024,.008)
    box(torso,ink,s*.151,.283,-.153,.038,.045,.009)
    box(torso,s>0?orange:0xce2c17,s*.146,.227,-.149,.043,.081,.021,.009)
    cord(torso,ink,.028,[s*.196,.05,-.012],[s*.182,.117,.091],[s*.14,.21,.188])
    box(torso,slate,s*.194,.068,.075,.033,.076,.044,.008)
  }
  box(torso,ink,0,.37,-.177,.28,.044,.015)
  box(torso,buckle,.02,.37,-.188,.045,.053,.011)
  cord(torso,blaze,.004,[0,.104,-.142],[0,.336,-.181],[0,.49,-.155],[0,.58,-.10])
  const pack=group(body)
  loft(pack,packPrint(rack),[
    [.006,.105,.041,.177],[.036,.163,.067,.185],[.15,.182,.087,.179],
    [.286,.162,.083,.18],[.416,.145,.07,.175],[.51,.118,.053,.164],[.552,.066,.029,.135]
  ],.55,.002)
  for(const s of [-1,1]){
    cord(pack,ink,.014,[s*.095,.018,.206],[s*.159,.065,.216],[s*.177,.156,.207],[s*.139,.435,.194],[s*.103,.49,.138])
    cord(pack,slate,.004,[s*.09,.02,.217],[s*.156,.067,.23],[s*.171,.155,.225],[s*.136,.429,.214])
  }
  cord(pack,ink,.019,[-.132,.037,.239],[0,.022,.226],[.158,.039,.242])
  rod(pack,0xde3617,.157,.021,.235,.022,.087).rotation.z=1.38
  tailor(torso,cloth);tailor(pack,cloth)
  return pack
}

function helmet(body:T.Group,cloth:T.Material,rack:Wardrobe){
  const head=group(body,0,.594,-.01)
  const shell=rack.map(768,384,(g,d,suit)=>{
    g.fillStyle=suit<0?d.main:suit===0?'#657066':suit===1?d.main:suit===3?d.ink:'#fffcf2'
    g.fillRect(0,0,768,384)
    for(let i=0;i<2;i++){
      g.save();g.translate(384,0);g.scale(i?1:-1,1)
      if(suit===1){
        g.fillStyle=d.ink;g.fill(new Path2D('M0 0H119L44 163L220 84L88 307H0Z'))
        g.fillStyle=d.light;g.fill(new Path2D('M114 290L168 170L87 203L163 38L135 157L223 103Z'))
      }else if(suit===3){
        g.fillStyle=d.main;g.fillRect(0,0,29,384)
        g.fillStyle=d.tape;g.fillRect(29,0,7,384)
        for(let x=0;x<4;x++)for(let y=0;y<3;y++){
          g.fillStyle=(x+y)%2?d.main:d.tape
          g.fillRect(82+x*29,141+y*36-14*x,29,36)
        }
      }else if(suit!==2){
        g.fillStyle=d.ink;g.fillRect(0,20,44,364)
        g.fillStyle=d.tape;g.fillRect(44,23,11,361)
        if(suit<0)g.fillRect(96,196,86,18)
      }
      g.restore()
    }
    if(!suit){
      const wear=rng(623)
      for(let i=0;i<190;i++){
        g.fillStyle=i%2?'#0000004b':'#ffffff65'
        g.fillRect(wear()*768,wear()*384,wear()*11,2)
      }
    }
  })
  const lacquer=new T.MeshStandardMaterial({map:shell,roughness:.26,metalness:.1})
  loft(head,lacquer,[
    [.02,.084,.085,.014],[.048,.119,.122,.01],[.105,.136,.154,-.002],
    [.176,.138,.159,-.008],[.229,.122,.137],[.266,.091,.106,.007],[.288,.057,.063,.01],[.296,.009,.012,.01]
  ],.88,0,32)
  loft(head,rubber,[[.0,.091,.106],[.016,.115,.118],[.045,.122,.136],[.064,.122,.131]],.86)
  // Wide mirrored visor with a painted sky gradient and a dark gasket.
  const lens=canvasMap(512,256,g=>{
    const tint=g.createLinearGradient(0,0,0,256)
    for(const [at,color] of [[0,'#152637'],[.22,'#1b4964'],[.42,'#d7f0ff'],[.46,'#ffad45'],[.64,'#893a16'],[1,'#141423']] as const)tint.addColorStop(at,color)
    g.fillStyle=tint;g.fillRect(0,0,512,256)
    for(let i=0;i<512;i++){
      g.fillStyle='#152834bd';g.fillRect(i,121+Math.sin(i*.082)*10+Math.sin(i*.23)*3,1,71)
    }
    const glare=g.createRadialGradient(151,57,1,151,57,93)
    glare.addColorStop(0,'#fffef3');glare.addColorStop(.09,'#fdf6cf97')
    glare.addColorStop(.42,'#e1f3fc46');glare.addColorStop(1,'#ffffff00')
    g.fillStyle=glare;g.fillRect(0,0,512,256)
  })
  // Wrap the shield around the cheekbones. Both the rim and shield are
  // curved sections with the same profile.
  const visor=new T.MeshStandardMaterial({map:lens,metalness:.16,roughness:.17})
  for(const border of [true,false]){
    const xyz:number[]=[],uv:number[]=[],idx:number[]=[]
    for(let j=0;j<=12;j++)for(let i=0;i<=36;i++){
      const u=i/36,v=j/12,t=(u-.5)*(border?2.91:2.79)
      const mid=Math.cos(t),curve=Math.sin(v*Math.PI)
      const y=.15+(v-.5)*((border?.125:.11)+.04*mid)+.009*mid
      const d=(border?0:.004)+.011*curve
      xyz.push((.14+d*.7)*Math.sin(t),y,-.028-(.167+d)*mid)
      uv.push(u,v)
      const k=j*37+i
      if(i<36&&j<12)idx.push(k,k+37,k+1,k+1,k+37,k+38)
    }
    const geo=new T.BufferGeometry()
    geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
    mesh(head,geo,border?rubber:visor,0,0,0)
  }
  loft(head,ink,[[.008,.085,.123,-.042],[.045,.123,.149,-.038],[.084,.13,.155,-.039],[.101,.113,.121,-.02]],.69)
  for(let i=-2;i<=2;i++)box(head,slate,i*.014,.057,-.19,.006,.02,.005)
  for(const s of [-1,1]){
    const path=[[s*.048,.05,.14],[s*.05,.123,.155],[s*.049,.205,.143],[s*.036,.28,.066],[s*.029,.292,-.028],[s*.031,.244,-.116]]
    cord(head,blaze,.011,...path)
    cord(head,ink,.005,...path.map(([x,y,z])=>[x+s*.013,y-.001,z-.002]))
    oval(head,carbon,s*.126,.119,-.006,.023,.056,.057)
    oval(head,buckle,s*.146,.119,-.006,.005,.021,.02)
    oval(head,ink,s*.15,.119,-.006,.004,.013,.012)
    for(let j=0;j<3;j++)box(head,ink,s*(.066+.017*j),.098+.007*j,.14-.014*j,.014,.032,.008,.003).rotation.z=-s*.48
    box(head,trim,s*.026,.164,.158,.061,.012,.009,.003).rotation.z=s*.48
  }
  box(head,ink,0,.157,.154,.094,.049,.012,.007)
  oval(head,blaze,0,.065,.142,.03,.008,.006)
  // Compact helmet camera with a recessed lens and rear indicator.
  box(head,carbon,0,.291,-.044,.067,.012,.062,.005)
  box(head,rubber,0,.307,-.044,.045,.022,.027,.005)
  box(head,carbon,0,.34,-.05,.072,.054,.041,.006)
  box(head,ink,0,.34,-.028,.06,.04,.004)
  box(head,0x596a76,0,.34,-.025,.052,.033,.003)
  oval(head,0xec4520,.024,.351,-.023,.004,.004,.002)
  rod(head,ink,.014,.343,-.074,.018,.016).rotation.x=Math.PI/2
  oval(head,0x334863,.014,.343,-.084,.014,.014,.004)
  tailor(head,cloth)
  return head
}

// Print the seam allowances, reinforcements and reflective trim on one
// continuous shell, so bending a limb never exposes a second sleeve.
function sleeve(rack:Wardrobe,kind:'upper'|'forearm'|'shin'){
  const map=rack.map(512,512,(g,d,suit)=>{
    const upper=kind==='upper',leg=kind==='shin'
    g.fillStyle=d.ink;g.fillRect(0,0,512,512)
    const band=(y:number,h:number,ink:string)=>{
      g.beginPath()
      for(let j=0;j<=2;j++){
        for(let i=0;i<=64;i++){
          const x=j===1?512-8*i:8*i
          const off=12*Math.sin(x*TAU/512)+8*Math.cos(x*TAU/256)
          g.lineTo(x,y+(j===1?h:0)+off)
        }
      }
      g.closePath();g.fillStyle=ink;g.fill()
    }
    const start=upper?196:leg?175:157,end=upper?421:leg?322:388
    if(suit<0){
      if(!leg){
        band(0,445,d.main)
        band(268,71,d.edge)
        band(285,15,d.tape)
      }else{
        band(0,244,d.edge)
        band(370,16,d.dark)
      }
    }else{
      band(start,end-start,d.main)
      band(start+11,15,d.light)
      if(upper||leg)band(upper?start:end-25,33,d.tape)
    }
    if(suit===1){
      band(0,start,d.main)
      band(start+55,32,d.light)
      band(start+103,12,d.light)
    }
    if(suit===3){
      band(0,start-24,d.tape)
      band(start-16,9,d.main)
    }
    band(end+18,5,'#515d68')
    for(let i=0;i<5;i++)band(end+33+i*9,3,'#334254')
    for(const x of [115,397]){
      g.fillStyle='#162031';g.fillRect(x-12,0,24,512)
      g.fillStyle=suit<0&&leg?d.edge:d.light;g.fillRect(x-5,0,5,512)
      g.fillStyle='#b3bcca'
      for(let y=0;y<512;y+=9)g.fillRect(x+5,y,1.3,5)
    }
    if(upper){
      for(const x of [158,354]){
        g.fillStyle='#141e2e';g.fillRect(x-26,284,52,68)
        g.fillStyle=d.tape;g.font='bold 21px Arial';g.textAlign='center';g.fillText(suit<0?'SG':'0'+suit,x,327)
      }
    }
    ripstop(g,512,512,476)
    if(!suit){
      if(leg)patch(g,260,116,76,81,-.15)
      if(upper)patch(g,240,310,66,79,.16)
      const scuff=rng(632)
      for(let i=0;i<235;i++){
        g.fillStyle=scuff()>.4?'#ebddbf48':'#14171860'
        g.fillRect(scuff()*512,scuff()*512,1+12*scuff(),1+3*scuff())
      }
    }
  })
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.65})
}
function limb(body:T.Group,s:number,cloth:T.Material,panels:T.Material[]):Limb{
  const arm=group(body,s*.205,.486,0)
  loft(arm,panels[0],[
    [-.321,.074,.078],[-.275,.083,.089],[-.22,.087,.092],[-.164,.093,.099],[-.106,.094,.102],[-.047,.098,.101],
    [.031,.087,.091],[.071,.058,.068],[.081,.018,.026]
  ],.87,.0035)
  const fore=group(arm,0,-.309,0)
  loft(fore,panels[1],[
    [-.28,.052,.056,-.015],[-.206,.062,.069,-.01],[-.179,.071,.077,-.01],[-.102,.082,.088],[-.033,.079,.084],[.034,.073,.075],[.061,.042,.044]
  ],.87,.003)
  loft(fore,ink,[[-.282,.06,.062,-.017],[-.24,.061,.071,-.015]],.81)
  for(const a of [-.259,-.233])rod(fore,slate,0,a,-.013,.064,.007,.064,20)
  if(s<0){
    box(fore,rubber,s*.063,-.203,-.023,.022,.086,.073,.007)
    box(fore,slate,s*.075,-.203,-.023,.009,.071,.061,.003)
    box(fore,0xb6c7bd,s*.081,-.203,-.023,.004,.049,.043)
  }
  const hand=group(fore,0,-.273,-.018)
  loft(hand,rubber,[[-.098,.023,.049],[-.072,.032,.054],[-.012,.039,.048],[.01,.037,.039]],.84,0,16)
  for(let f=0;f<4;f++){
    const z=(f-1.5)*.025,tip=-[.166,.174,.168,.148][f]
    // Segmented, gently curled fingers. The knuckle pads are on the
    // outside of each glove and the thumb wraps across the palm.
    loft(hand,ink,[
      [tip,.004,.005,z,-s*.027],[tip+.009,.012,.011,z,-s*.024],
      [tip+.029,.015,.013,z,-s*.007],[-.103,.019,.013,z,s*.009],[-.084,.014,.012,z,s*.011]
    ],.89,0,9)
    oval(hand,slate,s*.027,-.096+f*.002,z,.007,.016,.0095)
  }
  loft(hand,carbon,[
    [-.124,.008,.01,-.043,-s*.051],[-.111,.015,.015,-.053,-s*.047],
    [-.089,.018,.02,-.058,-s*.033],[-.064,.018,.023,-.046,-s*.019],
    [-.038,.014,.019,-.036,-s*.012]
  ],.9,0,10)
  cord(hand,blaze,.004,[s*.026,-.048,-.039],[s*.034,-.06,.002],[s*.025,-.052,.042])
  const hip=group(body,s*.107,.003,0)
  loft(hip,ink,[
    [-.45,.082,.085,-.013],[-.39,.091,.092,-.008],[-.28,.099,.106,-.011],
    [-.102,.117,.123],[-.03,.115,.126],[.053,.088,.092]
  ],.89,.005)
  loft(hip,carbon,[[-.163,.118,.128],[-.113,.119,.13]],.88,.002)
  box(hip,slate,s*.088,-.138,.079,.049,.055,.036,.008)
  cord(hip,blaze,.012,[s*.079,-.387,.036],[s*.088,-.27,.039],[s*.106,-.143,.048],[s*.087,-.032,.065])
  const knee=group(hip,0,-.425,-.011)
  loft(knee,panels[2],[
    [-.415,.047,.055,.01],[-.371,.053,.058,.013],[-.342,.064,.071,.016],[-.265,.077,.089,.019],[-.221,.083,.097,.02],
    [-.108,.091,.105,.018],[-.016,.087,.095],[.061,.079,.084]
  ],.79,.004)
  const boot=group(knee,0,-.411,.012)
  trailBoot(boot,s,blaze)
  for(const piece of [arm,fore,hand,hip,knee,boot])tailor(piece,cloth)
  return {arm,fore,hand,hip,knee,boot}
}

const footTarget=new T.Vector3(),hipOffset=new T.Vector3()
const thighQ=new T.Quaternion(),kneeQ=new T.Quaternion(),shoeQ=new T.Quaternion(),localQ=new T.Quaternion()
const angles=new T.Euler()
const femur=Math.hypot(.425,.011),shin=Math.hypot(.411,.012)
const hipBias=Math.atan2(.011,.425),shinBias=Math.atan2(.012,.411)

// Hold the tread against the deck through heel strike, stance and toe-off.
// The hip is animated in torso space. Solve in walking space so breathing,
// leaning, counter-rotation and lateral weight shifts don't slide the feet.
function plantFoot(p:Pilot,limb:Limb,s:number,height:number,shift:number,body:T.Group,weight:number){
  const {hip,knee,boot}=limb
  const phase=(p.stride/(2*Math.PI)+(s>0?.5:0)+p.stance*.5)%1
  const support=clamp(phase/p.stance)
  const swing=clamp((phase-p.stance)/(1-p.stance))
  const arch=Math.sin(swing*Math.PI)**2
  const kick=arch*(1-swing)*p.run
  const toe=smooth(.62,1,support)*(1-smooth(0,.45,swing))
  const angle=p.motion*(.13*(1-smooth(0,.38,support)+smooth(.62,.95,swing))-(.27+.11*p.run)*toe-.72*kick)
  // Match ground velocity at both ends of the airborne stride. Let
  // the heel travel back just past toe-off and sweep under the hip.
  const follow=swing*(1-swing)*(2*swing-1)
  const stride=p.stepLength*(p.stance*(1-2*support+2*smooth(0,1,swing))+
    2*(1-p.stance)*follow*(1-3.68*swing*(1-swing)))
  const roll=(angle<0?-.159:.058)*(Math.cos(angle)-1)-.119*Math.sin(angle)
  const forward=mix(-s*.041,stride-.11*kick,p.motion)+roll
  const yaw=-s*mix(.14,.049,p.motion)
  const lift=ankleHeight(angle)+p.motion*(.106*arch+.34*kick)
  hipOffset.copy(hip.position).applyQuaternion(body.quaternion)
  footTarget.set(s*mix(.14,.091,p.motion)-shift,lift-height,-forward).sub(hipOffset)
  const x=footTarget.x*Math.cos(yaw)-footTarget.z*Math.sin(yaw)
  const z=footTarget.z*Math.cos(yaw)+footTarget.x*Math.sin(yaw)
  const drop=Math.hypot(x,footTarget.y)
  // Soften the last few centimetres of extension. A hard reach limit
  // makes the knee snap straight as the heel comes down.
  const reach=femur+shin,soft=mix(.035,.065,p.run)
  const distance=Math.max(.18,Math.hypot(z,drop))
  const length=distance<reach-soft?distance:reach-soft*Math.exp((reach-soft-distance)/soft)
  const thigh=Math.atan2(-z,drop)+Math.acos(clamp((femur*femur+length*length-shin*shin)/(2*femur*length),-1,1))
  const bend=-Math.acos(clamp((length*length-femur*femur-shin*shin)/(2*femur*shin),-1,1))
  thighQ.setFromEuler(angles.set(thigh-hipBias,yaw,Math.atan2(x,-footTarget.y),'YZX'))
  kneeQ.setFromEuler(angles.set(bend+hipBias+shinBias,0,0,'XYZ'))
  shoeQ.copy(thighQ).multiply(kneeQ).invert().multiply(localQ.setFromEuler(angles.set(angle,yaw,0,'YXZ')))
  hip.quaternion.slerp(localQ.copy(body.quaternion).invert().multiply(thighQ),weight)
  knee.quaternion.slerp(kneeQ,weight)
  boot.quaternion.slerp(shoeQ,weight)
}

export function avatar(scene:T.Scene){
  const root=group(scene),body=group(root)
  const cloth=new T.MeshStandardMaterial({vertexColors:true,roughness:.71,metalness:.015})
  const rack=new Wardrobe()
  const pack=rig(body,cloth,rack),head=helmet(body,cloth,rack)
  const panels=[sleeve(rack,'upper'),sleeve(rack,'forearm'),sleeve(rack,'shin')]
  const limbs=[limb(body,-1,cloth,panels),limb(body,1,cloth,panels)]
  const shape=membranes(body,limbs,rack)
  const chute=canopy(root,pack,limbs,rack)
  const shade=new T.MeshBasicMaterial({
    map:canvasMap(96,96,g=>{
      const grad=g.createRadialGradient(48,48,1,48,48,48)
      grad.addColorStop(0,'#0009');grad.addColorStop(1,'#0000')
      g.fillStyle=grad;g.fillRect(0,0,96,96)
    }),transparent:true,depthWrite:false})
  const shadow=mesh(scene,new T.PlaneGeometry(1.11,1.11),shade,0,0,0)
  shadow.rotation.x=-Math.PI/2;shadow.castShadow=false
  return (p:Pilot & {impactTime?:number},time:number,tilt=.17,helmetEye?:T.Vector3)=>{
    rack.dress(root,p.suit,p.suit<0?0:p.paint)
    const impact=p.impactTime??0,collapse=smooth(0,.37,impact)
    const recoil=Math.sin(Math.PI*smooth(0,.34,impact))+.21*Math.sin(Math.PI*smooth(.34,.61,impact))
    const walk=p.mode==='walk',open=smooth(.24,.81,p.opening)
    // Load the last stride, drive one knee up, then sweep the arms out.
    // The leg wing trails the arms until the hips and ankles straighten.
    const spring=walk?p.spring:0
    const leap=walk?0:smooth(0,.32,p.clock)*(1-smooth(.32,1.1,p.clock))
    const drive=walk?0:smooth(.01,.22,p.clock)*(1-smooth(.22,.82,p.clock))
    const lead=Math.cos(p.stride)>=0?1:-1
    const extend=walk?0:1-smooth(.11,.56,p.opening)
    const sweep=extend*shoulders(p.clock)
    const reach=extend*armSpan(p.clock)
    const tuck=p.tuck*extend
    const legs=extend*legSpan(p.clock)*(1-.32*tuck)
    const glide=walk?0:smooth(.13,1.42,p.clock)*(1-open)
    const free=p.suit<0?reach:0
    const dive=clamp(p.trim),brake=clamp(-p.trim)
    const cut=p.suit===1?-.13:p.suit===3?.16:p.suit===0?-.065:0
    const speed=p.motion*(walk?1:1-smooth(0,.38,p.clock)),cycle=Math.sin(p.stride)*speed
    const run=p.run*speed
    const roll=p.roll,attack=clamp(.24*(p.lift-1)-.68*p.trim,-.82,.85)*glide
    const breath=Math.sin(time*2.7),twist=roll*glide
    const idle=walk?1-speed:0
    const shift=.009*idle*Math.sin(1.34*time)+.021*Math.cos(p.stride)*speed
    // Step length rises before contact duration shortens. Keep the pelvis
    // low enough for the front heel to reach during that crossover.
    const crouch=.062*p.run*(1-p.run)
    const height=mix(.937,mix(.884,.826,p.run)-crouch+mix(.037,-.031,p.run)*Math.cos(2*p.stride),speed)-.059*spring
    const offset=walk?height:mix(height-.96,0,smooth(0,.18,p.clock))+.28*recoil
    root.position.set(p.x+shift*Math.cos(p.yaw),p.y+offset,-p.z+shift*Math.sin(p.yaw))
    root.rotation.y=-p.yaw
    shadow.visible=walk||p.clear<32
    if(shadow.visible)shadow.position.set(p.x,(walk?p.y:surface(p.x,p.z))+.022,-p.z)
    shadow.scale.setScalar(walk?1:p.opening>.8?6:2)
    if(impact>0)shadow.scale.set(1.7,2.4,1)
    shade.opacity=walk?1:1-smooth(3,32,p.clear)
    const pitch=Math.atan2(p.sink+p.windUp,p.speed)
    const pitchDown=mix(1.145+Math.min(.86,pitch),1.45+.53*dive-.095*brake,free)
    body.rotation.set(-.047-.062*speed-.13*run-.009*breath-glide*pitchDown+.21*attack-.19*spring-.44*leap-.072*tuck
      +open*(.16-.37*p.canopyPitch+1.12*p.swing),
      -(.08+.06*run)*cycle-.038*twist,-roll*.94+.028*cycle+.68*shift,'ZXY')
    const look=p.headYaw*(walk?1:1-smooth(0,.36,p.clock))
    head.rotation.set(.051+.86*glide+.012*breath+.22*leap+.11*spring+.045*tuck-(walk?.6*(tilt-.17):0),
      look-.31*roll+.062*Math.sin(time*.96),roll*.18,'YXZ')
    pack.scale.z=1-.24*smooth(.08,.36,p.opening)
    if(impact>0){
      body.rotation.set(mix(body.rotation.x,-1.57,collapse)-.21*recoil,
        .56*recoil-.035*collapse,-.18*recoil-.095*collapse,'ZXY')
      head.rotation.set(.16*recoil,-.78*collapse,.18*collapse,'YXZ')
    }
    for(let i=0;i<2;i++){
      const s=i*2-1,{arm,fore,hand,hip,knee,boot}=limbs[i]
      const swing=s*cycle,flex=Math.max(0,s*Math.cos(p.stride))*speed
      const elbow=1-reach
      const pull=open*clamp(brake+s*p.canopyRoll*1.62)
      const air=reach*((i?p.right:p.left)-.9)
      const settle=(sweep-reach)*(.84+.16*s*lead)
      arm.rotation.set(-.255*elbow-(.40+.25*run)*swing-.068*reach+.055*open+.14*s*twist+.036*idle*s*breath+.17*air
        -.28*spring+(.61-.28*s*lead)*leap-.23*settle,0,
        s*(.225+.19*leap+sweep*(.89+cut+.13*attack)-(.42+.64*cut)*tuck+2.195*open+.017*breath*elbow-1.09*pull),'ZXY')
      fore.rotation.set(.44*elbow+.71*run+.062*reach+.01*open-.12*air+.31*drive+.33*settle+.11*tuck,0,s*(.037*reach-.27*tuck-.34*settle+1.07*open-.084*elbow+.55*pull))
      hand.rotation.set(-.05,s*(.24*elbow+.31*tuck),.05*s)
      hip.rotation.set((.465+.31*run)*swing+.104*speed+.19*run+.19*flex-.061*glide+.55*open+.055*twist*s
        +drive*(s===lead?.81:-.26),s*(.04+.23*legs),s*(.089+.314*legs+.032*open),'ZXY')
      knee.rotation.x=-.044-(.65+.65*run)*flex-.06*legs-.52*open-drive*(s===lead?.87:.24)
      if(open){
        const swing=open*(p.swing+.09*s*p.canopyRoll+.025*Math.sin(p.clock*3+s))
        const brace=open*(1-smooth(1,8,p.clear))
        hip.rotation.x+=swing-.34*brace
        knee.rotation.x+=.29*brace-.52*swing
      }
      boot.rotation.set(.24*flex-.26*swing-.32*glide-.39*leap,-s*(.09+.21*legs),s*(.07*legs-.089*(1-legs)))
      if(free>0){
        // Box position in a stable fall. Draw the elbows and shins back
        // into the slipstream when diving, spread them wide to arrest it.
        const gust=.045*Math.sin(p.travel*.19+s)+.06*p.buffet
        arm.rotation.x+=free*(-.085+.21*s*roll+gust)
        arm.rotation.z+=s*free*(.58-.88*dive+.20*brake+.05*breath)
        fore.rotation.z+=s*free*(.92-.81*dive+.1*brake+.09*s*roll)
        fore.rotation.x+=free*(-.13+gust)
        hip.rotation.z+=s*free*(.085-.32*dive+.14*brake)
        hip.rotation.x+=free*(-.17+.19*dive+.04*breath)
        knee.rotation.x-=free*(.87-.73*dive+.2*brake+s*.17*roll+gust)
      }
      if(impact>0){
        arm.rotation.set(-.14*collapse-.32*recoil,0,s*(mix(Math.abs(arm.rotation.z),1.01+s*.38,collapse)+.31*recoil),'ZXY')
        fore.rotation.set(.05*collapse-.37*recoil,0,s*(.45+.23*s)*collapse)
        hip.rotation.set(.02-.14*recoil,s*.21*collapse,s*(.22+.12*s+.23*recoil),'ZXY')
        knee.rotation.x=-.12-.69*recoil
        boot.rotation.set(-.39,s*.54,s*.19)
      }
      const plant=walk?1:1-smooth(0,s===lead?.29:.19,p.clock)
      if(plant>0&&!impact)plantFoot(p,limbs[i],s,height,shift,body,plant)
    }
    shape(reach*(1-collapse),p,time,open,collapse)
    chute(p,time)
    // Sample the visor after posing. Leave the hands, suit and risers in view.
    head.visible=!helmetEye
    if(helmetEye)head.localToWorld(helmetEye.set(0,.15,-.09))
    return limbs
  }
}
