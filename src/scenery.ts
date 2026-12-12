import * as T from 'three'
import {batch,box,group,line,oval,rod} from './models'
import {ground,rng,hamlet} from './land'
import {olympus,dolomites} from './course'
import type {Pilot} from './sim'

// Stone walls extend into the ridge below the terrace. The ridge path
// crosses the east end of the terrace before turning back downhill.
function refuge(scene:T.Scene){
  const x=164,z=1330
  const house=group(scene,x,ground(x,z),-z)
  box(house,0x948474,0,-7,0,34,21,14)
  box(house,0xe4d6bb,0,6,0,32,5,12)
  for(const side of [-1,1]){
    box(house,0xa4422c,0,9.3,side*3.4,34,.5,7.9).rotation.x=.38*side
    box(house,0x573b2c,0,3.8,side*7.2,33,.4,2.4)
    for(let i=-14;i<=14;i+=4){
      box(house,0x3e4543,i,6.1,side*6.05,1.9,2.5,.4)
      box(house,0x453531,i,4.4,side*8,.21,1.25,.21)
    }
    box(house,0x5c4232,0,5,side*8,33,.18,.2)
  }
  box(house,0x8b7b6e,-9,10,2,2,6,2)
  batch(house)
  return house
}

function village(scene:T.Scene){
  const village=group(scene),roll=rng(404)
  for(let i=0;i<80;i++){
    const x=445+roll()*228,z=7080+roll()*385+.47*(x-445)
    const y=ground(x,z),width=10+8*roll()
    box(village,0xead8b9,x,y-1,-z,width,16,11)
    for(const s of [-1,1])box(village,i%3?0xb45534:0x9d694d,x,y+8,-z+3*s,width+1,.6,6.8).rotation.x=.32*s
  }
  batch(village)
  return village
}

function bellTower(scene:T.Scene){
  const town=group(scene)
  for(const {x,z,y,h} of hamlet){
    const wall=group(town,x,y,-z)
    if(h>20){
      box(wall,0xe2c880,0,h/2-2,0,10,h+4,10)
      box(wall,0x76513b,0,h-8,0,11,.8,11)
      for(const s of [-1,1]){
        box(wall,0x402b21,0,h-4,s*5,4,5,.25)
        box(wall,0x402b21,s*5,h-4,0,.25,5,4)
      }
      rod(wall,0x395457,0,h+7,0,0,14,8.48,4).rotation.y=Math.PI/4
    }else{
      box(wall,h>10?0xe8c798:0xf3ebd8,0,h/2-2,0,18,h+4,12)
      for(const s of [-1,1]){
        box(wall,h>9?0x9b4435:0x544137,0,h+1.5,s*3.5,20,.75,7.62).rotation.x=.41*s
        box(wall,0x513827,0,h-2,s*6,18,1.3,.25)
      }
      box(wall,0xdfcebb,5,h+2,-2,1.7,4,1.5)
    }
  }
  batch(town)
  return town
}

function chamois(scene:T.Scene){
  const coat=0x8c5c37,black=0x2d211b,cream=0xe6cf9e
  const body=group(scene,-9.2,ground(-9.2,-4.65),4.65)
  const torso=group(body)
  oval(torso,coat,0,.62,0,.43,.207,.16)
  oval(torso,black,0,.792,0,.34,.044,.067)
  oval(torso,cream,-.34,.62,0,.128,.154,.14)
  oval(torso,black,-.455,.665,0,.05,.106,.045).rotation.z=.62
  for(const s of [-1,1])for(const f of [-1,1]){
    const x=f*.29,z=.092*s,k=x+f*.045,foot=k+.044*s
    oval(torso,coat,x,.53,z,.106,.177,.071)
    line(torso,coat,[x,.52,z],[k,.285,z],.04,.073)
    line(torso,black,[k,.285,z],[foot,.04,z],.024,.039)
    oval(torso,black,foot,.029,z,.055,.041,.039)
  }
  batch(torso)
  const neck=group(body,.28,.66,0)
  oval(neck,coat,.055,.123,0,.123,.23,.117).rotation.z=-.49
  oval(neck,cream,.202,.303,0,.165,.108,.096).rotation.z=-.34
  oval(neck,black,.355,.235,0,.045,.054,.062)
  for(const s of [-1,1]){
    oval(neck,black,.248,.291,.073*s,.121,.043,.019).rotation.z=-.36
    oval(neck,0x141211,.222,.32,.088*s,.023,.02,.014)
    oval(neck,coat,.069,.401,.085*s,.041,.104,.038).rotation.z=.77
    line(neck,black,[.156,.375,.047*s],[.133,.574,.069*s],.014,.028)
    line(neck,black,[.133,.574,.069*s],[.091,.605,.071*s],.012,.016)
    line(neck,black,[.091,.605,.071*s],[.047,.54,.07*s],.002,.013)
  }
  batch(neck)
  body.rotation.y=-.24
  return (p:Pilot,time:number)=>{
    body.visible=p.mode==='walk'
    neck.rotation.z=.045*Math.sin(time*1.6)-.98*Math.max(0,Math.sin(.73*time))**4
    neck.rotation.y=-.32+.28*Math.sin(time*.89)
  }
}

function eagle(scene:T.Scene){
  const bird=group(scene),body=group(bird)
  oval(body,0x4a3226,0,0,0,.115,.1,.32)
  oval(body,0x9b6838,0,.04,-.29,.082,.08,.113)
  oval(body,0xdfa751,0,.024,-.415,.037,.039,.061)
  for(let i=-2;i<=2;i++)oval(body,0x3e3029,i*.04,0,.33,.054,.022,.21).rotation.y=i*.12
  batch(body)
  const wings=[-1,1].map(s=>{
    const arm=group(bird,s*.06,0,0)
    oval(arm,0x52382a,s*.34,0,0,.41,.057,.206)
    oval(arm,0x392c25,s*.74,0,.016,.305,.04,.16)
    for(let i=0;i<7;i++){
      const feather=oval(arm,0x292321,s*(.92-.022*i),0,.05*i-.108,.215,.018,.034)
      feather.rotation.y=s*(.15-.105*i)
    }
    batch(arm)
    return arm
  })
  return {bird,wings}
}

export function scenery(scene:T.Scene){
  const hut=olympus?refuge(scene):null,town=olympus?village(scene):dolomites?bellTower(scene):null
  const animal=olympus?chamois(scene):null
  const birds=[eagle(scene),eagle(scene)]
  let startTime=0,pass=-1,anchorX=0,anchorY=0,anchorZ=0
  return (p:Pilot,time:number)=>{
    animal?.(p,time)
    if(hut)hut.visible=p.z<1850
    if(town)town.visible=dolomites?p.z>8100&&p.z<12700:p.z>4800&&p.z<9000
    // Anchor each encounter once so a banking pilot can fly past it.
    const index=p.z<2500?0:1
    if(p.mode==='walk')pass=-1
    if(index!==pass&&p.mode==='fly'&&p.suit>=0&&p.z>(index?3430:225)){
      startTime=p.clock;pass=index;anchorX=p.x;anchorZ=p.z
      anchorY=p.y-Math.max(13,Math.min(75,p.sink*125/Math.max(20,p.speed)+9))
    }
    const t=p.clock-startTime
    birds.forEach(({bird,wings},i)=>{
      bird.visible=p.mode==='fly'&&index===pass&&t>=0&&t<5
      if(!bird.visible)return
      const side=index?-1:1,beat=t*10+i*2
      bird.position.set(anchorX+side*(t*15-28-i*12),anchorY+i*4+Math.sin(t*1.7+i),
        -anchorZ-137-i*28-t*7)
      bird.rotation.set(.05,-side*1.13,side*(.14+.15*Math.sin(t+i)),'YXZ')
      const flap=.16+.48*Math.sin(beat)*Math.max(0,Math.sin(t*1.75+i))
      wings[0].rotation.z=-flap;wings[1].rotation.z=flap
    })
  }
}
