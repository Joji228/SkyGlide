import {loading} from './loading.ts'
import {archZ,center as archX} from './arch.ts'
import {dolomites,olympus,rise,launchHeight,bends} from './course.ts'
// Simulation coordinates: east, elevation and down-valley. Render at (x, y, -z).
export const clamp=(v:number,a=0,b=1)=>Math.max(a,Math.min(v,b))
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export function smooth(a:number,b:number,x:number){const t=clamp((x-a)/(b-a));return t*t*(3-2*t)}
export function rng(seed:number){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function hash(x:number,z:number){
  let h=Math.imul(x,1597334677)^Math.imul(z,3812015801)
  h=Math.imul(h^(h>>>16),0x7feb352d)
  return ((h^(h>>>15))>>>0)/2147483648-1
}
export function noise(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(0,1,x-i),v=smooth(0,1,z-j)
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)
}
function ridges(x:number,z:number){
  let s=0,k=1
  for(let i=0;i<7;i++){
    s+=k*(.47-Math.abs(noise(x,z)))
    const a=1.84*x+.94*z
    z=1.84*z-.94*x+16;x=a;k*=.51
  }
  return s
}
const bed=[[0,1650],[12,1330],[100,1210],[360,1080],[730,970],[900,915],[1260,665],[1620,510],[1990,400],[2290,325],[2600,124],[2900,0],[4600,0],[6000,320],[6880,710]]
const bell=(v:number)=>Math.exp(-v*v)
function riverOffset(x:number,z:number){
  return Math.abs(x+193.5-43*Math.sin(z*.011)-12*Math.sin(z*.022))
}
function riverWidth(z:number){
  return 10+smooth(3710,4220,z)*36*(1-smooth(5030,5630,z))+2.6*Math.sin(.041*z)
}
function upper(x:number,z:number){
  const ax=Math.abs(x)
  if(z<=0 && ax<24 && z>=-28){
    return 1649.72+smooth(9,22,Math.max(ax,-z*.73))*(.45+noise(x*.36,z*.36)*.38)-smooth(-5,0,z)*2
  }
  let y=1650
  if(z>=0){
    for(let i=1;i<bed.length;i++){
      const [a,b]=bed[i-1],[c,d]=bed[i]
      if(z<=c){y=mix(b,d,(z-a)/(c-a)); break}
    }
    const u=x+noise(x/32,z/52)*8
    const shoulder=u<0 ? 1.35*Math.min(45,-u)+6*Math.max(0,-u-45) : 4.7*u
    const spine=Math.max(0,337-shoulder,Math.min(365+noise(x/83,2)*55,(x-62)*6+115))
    const face=bell((z-900+noise(x*.033,2)*9)/(104+21*noise(x/55,z/120)))
    y+=face*spine+face*noise(x/23,z/22)*19
    // Keep an opening at the faster glide's lower crossing altitude.
    y-=face*55*bell((x-57)/22)
    y+=bell((z-919)/168)*bell((x+87)/116)*34
    y+=(155-27*bell((x-18)/64))*bell((z-1940-x*.22)/145)*(1-.7*bell((x+120)/65))
    // Split Crag. Two offset buttresses form a low, winding saddle.
    // The eroded shelves are part of the same collision and render mesh.
    if(z>1710&&z<2750&&ax<510){
      const ledge=x+noise(x/43,z/55)*12+noise(x/18,z/29)*4
      const shoulder=(center:number,peak:number,width:number)=>{
        const r=Math.hypot((ledge-center)/width,(z-peak-.35*(x-center))/135)
        return (1-smooth(.09,1.55,r))*(.92+.08*noise(x/26,z/40))
      }
      // Recess the two inside faces, leaving room to finish the return
      // turn at lower altitude. The outer line still runs into rock.
      const setback=dolomites?37:olympus?26:31
      y+=500*shoulder(-163-setback,2160,88)+455*shoulder(187+setback,2280,89)
      y+=60*bell((z-2220-.16*x)/82)*bell(x/96)
    }
  }
  const wall=smooth(200,990,ax+108*noise(z*.002,Math.sign(x)*9))
  const rough=ridges(x*.004,z*.004+13)
  const detail=smooth(20,120,z)*(1-smooth(2590,2920,z))
  y+=detail*(rough*48+noise(x*.003,z*.012)*21)
  y+=wall*(420+rough*86+noise(x*.0014,z*.0017)*175+210*ridges(x/850,z/920))
  const back=smooth(24,56,Math.max(ax,-z*.9))*(1-smooth(0,200,z))
  y+=back*(47+rough*46)
  // Leave room for a diving exit, an immediate pull and the longer
  // forward travel of the faster-opening canopy.
  if(z>80&&z<436&&ax<110){
    const shelf=smooth(80,103,z)*(1-smooth(332,436,z))*(1-smooth(46,110,ax))
    y=mix(y,1219-.025*(z-110)+noise(x/30,z/24)*1.8,shelf)
  }
  if(olympus){
    // Stefani's fluted face to the north, the broken Skala ridge to
    // the south, and a high bench below the Plateau of the Muses.
    const rib=x+42*noise(x/80,z/160)
    const north=smooth(135,490,-rib)*(1-smooth(550,1520,-x))
    const throne=bell((z-445)/515)*north
    const plateau=smooth(690,1220,-x)*(1-smooth(1160,2510,z))
    const south=smooth(140,650,rib)
    const teeth=rough*122+noise(x/25,z/68)*41
    const rim=mix(1385,945,smooth(0,2180,z))+teeth*.43
    y=mix(y,rim+throne*(325+teeth)+south*bell((z-555)/470)*220,
      smooth(138,405,ax)*smooth(-30,180,z))
    y=mix(y,1320+rough*88-350*smooth(1100,2300,z),plateau*.87)
    y+=south*(teeth+168*Math.cos(z*.009+x*.004))*smooth(180,530,z)
    y-=90*smooth(92,162,-x)*bell((z-1920)/204)
    y+=smooth(200,380,z)*(1-smooth(630,785,z))*smooth(41,210,ax)*(teeth+125)
    const shoulder=smooth(1080,4900,ax)
    return mix(y,720+rough*360-780*smooth(2600,7300,ax),shoulder)
  }
  if(dolomites){
    // Dolomite spires with talus fans, fluted faces and flat broken caps.
    const r=Math.max(ax,-z)
    const base=600+450*rough+370*noise(x/1650,z/970)
    const terrace=noise(x/325,z/437)+.24*noise(x/43,z/67)
    const towers=540*smooth(-.3,.14,terrace)+460*smooth(.25,.48,terrace)
    const cliff=smooth(158,490,ax+rough*64)*smooth(40,430,z)
    y+=cliff*(310+320*rough+550*smooth(-.28,.34,terrace))
    return mix(y,base+towers,smooth(650,2020,r))
  }
  const radius=Math.max(ax,z-4750,-z)
  const far=smooth(800,3720,radius)
  const high=1690+noise(x/2450,z/2300)*445+ridges(x/2160+4,z/2080)*830
    +610*smooth(2400,6000,radius)+rough*49
  return mix(y,high,far)
}

// Kestrel's original inlet and gravel beaches occupy the lower basin.
function basinFloor(x:number,z:number,y:number){
  const ax=Math.abs(x)
  const basin=smooth(4110+noise(x/97,70)*132,4520,z)*(1-smooth(5000,6900,z))
  const spur=bell((z-6300)/860)*bell(x/1300)
  const raw=y-basin*70*bell((x+220)/900)-spur*360
  // A low gravel spit under the east approach, a deeper inlet at the
  // river mouth, and a long runout for fast glides on the far bank.
  if(z<=4020||z>=6730||ax>=410)return raw
  const rim=22*noise(x/53,z/61)+8*noise(x/23,z/35)
  const point=bell((x-92)/122)
  // Extend the west beach for mid-range wings. Leave the river mouth
  // and open water across the middle of the lake intact.
  const beachEnd=4490+rim-60*smooth(95,180,ax)
  const near=mix(4225+265*point+rim+54*noise(x/138,3),beachEnd,1-smooth(112,180,ax))
  const shore=smooth(4020,4150,z)*(1-smooth(near,near+100,z))
  // A low tongue of grass on the right gives pilots rounding the
  // headland a visible place to aim before they commit to the crossing.
  const inlet=5080-298*bell((x-121)/88)+rim+74*noise(x/130,30)
  const farBank=smooth(inlet-151,inlet,z)*(1-smooth(6260,6730,z))
  const width=196+38*noise(z/150,3)+rim*.45
  const beach=2.4+noise(x/85,z/100)*1.6+.58*noise(x/37,z/41)
  const edge=(shore+farBank)*(1-smooth(width,width+116,ax))
  const coves=smooth(160,280,ax)*(1-smooth(328,410,ax))*smooth(4131,4270,z)*(1-smooth(5000,5250,z))
  const bedHeight=mix(raw,beach,edge)+coves*(28*noise(x/67,z/83)+13*noise(x/36,z/39))
  // Keep the stream below the gravel banks, including at the two
  // junctions with the lake. Ease back into the valley at its source.
  if(x> -65||x< -335)return bedHeight
  const channel=(1-smooth(5,38,riverOffset(x,z)-riverWidth(z)))*smooth(4020,4160,z)*(1-smooth(6190,6520,z))
  return mix(bedHeight,Math.min(bedHeight,-.7+.0031*Math.max(0,z-5050)),channel)
}
// The upper river follows the first four turns, then drains to the
// side of the landing meadows. The trail shader uses the same points.
export const gorge=[{z:2390,x:0},...bends.slice(0,4),{z:7040,x:0}]
export function gorgeOffset(z:number){
  for(let i=1;i<gorge.length;i++){
    const a=gorge[i-1],b=gorge[i]
    if(z<=b.z)return mix(a.x,b.x,smooth(a.z,b.z,z))
  }
  return 0
}

// Alternate rocky ridges on the inside of a turn. A narrow, eroded
// prow gives way to a broader shoulder as it joins the valley wall.
function promontory(x:number,z:number,rough:number){
  let peak=0
  for(const bend of bends){
    const along=z-bend.z
    if(along< -1050)break
    if(along>1050)continue
    const inland=(bend.x-x)*Math.sign(bend.x)
    // Keep the nose of each spur, but taper the downstream shoulder
    // so the next opening comes into view as the pilot rounds the rock.
    const lower=bend.z>=6400
    const shelf=dolomites&&bend.z<=10230?26:0
    const foot=shelf+(lower?72+.48*Math.hypot(28,along):(olympus||dolomites?61:50)+.078*Math.abs(along))
    const toe=foot+(lower ? .24 : .34)*Math.max(0,along-42)
      +smooth(55,230,Math.abs(along))*(16*rough+21*noise(z/108,bend.z))
    if(inland<toe||inland>1460)continue
    const edge=inland+smooth(toe,toe+95,inland)*(noise(x/95,z/77)*16+rough*20)
    const crest=along-(edge-155)*.28*Math.sin(bend.z*.005)-rough*58
    const width=bend.width*.86+smooth(100,670,edge)*178
    const crown=bell(crest/width)
    const foothills=bell((crest+95)/440)
    const relief=1+rough*.12+.092*noise(x/80,z/133)+.07*noise(x/200,z/220)
    // Let the higher, faster suits see past the top of the near wall.
    // At the lake these slopes descend into a broken, shallow shoreline.
    const lake=!olympus&&bend.z===12340
    const slope=142+(lake?325:lower?125:72)*smooth(60,300,Math.abs(along))
    // At the Narrows the two overlapping faces can read as one solid
    // wall from above. Recess the upper cliff, retaining the low crag.
    const narrows=!olympus&&bend.z===5210
    const face=narrows ? .31*smooth(toe,toe+119,edge)+.69*smooth(toe+50,toe+slope+145,edge) :
      smooth(toe,toe+slope,edge)
    const mass=face*(1-smooth(500,1460,inland))
    const reach=lake?1-smooth(295,660,-along):1
    peak=Math.max(peak,bend.height*mass*(.86*crown+.14*foothills)*relief*reach*(1-smooth(760,1050,Math.abs(along))))
  }
  return peak
}

export function stream(z:number){
  return olympus?
    gorgeOffset(z)+48*Math.sin(z*.0042)+18*Math.sin(z*.012)-391*smooth(5850,6980,z):
    3*(-193.5+43*Math.sin((z-2300)*.0055)+12*Math.sin((z-2300)*.011))
}
export function elevation(x:number,z:number){
  if(z<=2390){
    let h=upper(x,z)
    if(Math.abs(z-archZ)<420&&x>50&&x<690){
      // Eroded talus below the freestanding pier, with the opposite
      // end embedded in the ridge. Keep both main approaches clear.
      const u=x-archX+noise(x/26,z/40)*7,v=z-archZ
      const spire=bell((u+84)/24)*bell((v+16)/85)
      const fan=bell((u+86)/45)*bell((v+10)/130)
      const shelf=smooth(39,93,u)*bell((v-20)/139)*(1-smooth(259,428,u))
      const edge=smooth(50,87,x)*(1-smooth(320,420,Math.abs(v)))
      h+=edge*(spire*232+fan*144+shelf*(594+95*noise(x/48,z/34)))
    }
    return h+rise
  }
  const ax=Math.abs(x)
  const rough=ridges(.003*x,.004*z)
  const erosion=rough*72+noise(x/80,z/80)*37
  const ridge=noise(x/310,z/550)
  const bank=stream(z),river=Math.abs(x-bank)
  const out=smooth(5020,6950,z)
  const mid=olympus?-32+82*Math.sin(z*.0042):60*Math.cos(z*.0034)
  const floor=Math.max(0,(6680-z)*.334)+(olympus?0:(dolomites?210:400)*(1-smooth(3460,6640,z)))
  const localX=x-gorgeOffset(z)
  const rock=localX-mid+erosion*.43
  const wall=smooth(178,570,Math.abs(rock)+94*ridge)
  const ramp=smooth(385,870,Math.abs(localX))
  const finger=(center:number,peak:number,width:number,length:number)=>
    bell((rock-center)/width)*bell((z-peak-.46*localX)/length)
  const spurs=olympus?
    430*finger(-238,3230,77,278)+495*finger(382,4110,97,252)+360*finger(-276,5240,92,274)+345*finger(313,5890,83,319):
    295*finger(236,3510,97,325)+450*finger(-307,4240,87,283)+486*finger(346,5030,103,298)+332*finger(-245,5780,73,230)
  const flank=wall*(212+ridge*100+erosion*1.1)+ramp*(366+ridge*300+erosion)
  const channel=olympus?smooth(8,110,river):1
  let y=floor-145*smooth(2580,3780,z)*(1-smooth(4590,6590,z))+(1-out)*((erosion*.57+spurs+flank)*channel-36*(1-channel))
  // Broken ridgelines beyond the flyable valley. Olympus opens out
  // eastwards to the coastal plain, Kestrel stays enclosed by granite.
  const ranges=(olympus?1-smooth(5300,12700,z):1)*smooth(490,2900,ax)*
    (970+erosion*2+ridge*330+410*ridges(x/1720,z/1570))
  const mesa=smooth(570,1480,ax+145*noise(z/245,4))*(270+ridge*175+erosion)
  y+=ranges+out*mesa*(olympus?1-smooth(7300,10700,z):1)
  if(dolomites){
    const strata=noise(x/264,z/295)+.12*noise(x/26,z/64)+rough*.23
    const towers=470*smooth(-.22,.19,strata)+640*smooth(.1,.44,strata)+310*smooth(.52,.61,strata)
    y+=smooth(375,795,Math.abs(localX))*(towers+rough*250+245)
    y+=smooth(345,610,Math.abs(localX))*bell((z-4720)/2730)*620*smooth(-.2,.43,strata)
  }
  if(z<2720)return mix(upper(x,z)+rise,y,smooth(2390,2720,z))
  if(z>5200){
    y+=out*(2.5+1.25*noise(x/116,z/127)+.64*noise(x/52,z/48))
    if(olympus){
      // Karst foothills, then river flats, olive fields and the Aegean.
      const coast=17740+smooth(1050,6100,ax)*1500*Math.sin(x*.0014)+400*noise(x/730,21)+105*noise(x/145,2)
      // Foothills taper into separated coastal headlands. Keep the low
      // central meadows clear for a landing with the slower suits.
      const shelf=smooth(458,1020,ax+70*ridge)*channel
      const hills=bell((z-9630-.38*x)/1520)+.69*bell((z-12800+.27*x)/930)
      y+=out*hills*shelf*(285+erosion*1.35)
      y+=out*smooth(1100,3400,ax)*(1-smooth(14800,18300,z))*(236+148*ridge+erosion)
      y+=out*(1-smooth(16700,17400,z))*smooth(496,810,ax)*Math.max(0,rough*50+ridge*36)
      y-=2.2*(1-smooth(4,31,river))*out
      y=mix(y,-85,smooth(coast-60,coast+410,z))
    }else{
      if(!dolomites){
        const lake=basinFloor(x/3,(z-2300)*.5,y)
        y=mix(y,lake,smooth(9680,10300,z)*(1-smooth(13150,13800,z)))
      }
      y+=smooth(490,820,ax)*(1-smooth(9200,10300,z))*out*(158+117*ridge+erosion)
      // Cut through the lower foothills so the river stays below the banks.
      const cut=smooth(6810,7100,z)*(1-smooth(105,220,river))
      y=mix(y,Math.min(y,1.1+.5*noise(x/86,z/65)),cut)
      y+=smooth(17100,18950,z)*(1390+ridge*345+erosion*3)
    }
  }
  // Join the spurs to the surrounding ridges. The outer valley
  // otherwise becomes a long straight shortcut above the river.
  const side=smooth(460,990,ax+erosion+ridge*68)
  const relief=1290*(1-smooth(6800,15000,z))*(1-smooth(970,2310,ax))
  const outer=side*smooth(3450,6100,z)*relief*(.83+rough*.29+ridge*.23+.22*Math.sin(z*.004+x*.002))
  // The far shore and the coastal hills turn back in towards the river.
  const bluff=smooth(395,730,ax+erosion)*(1-smooth(990,1720,ax))*
    bell((z-12500+.46*x)/580)*(651+erosion*2+ridge*120)
  const crest=Math.max(outer,bluff)
  const rockFace=promontory(x,z,rough)
  const cut=olympus?smooth(12,65,river):
    1-smooth(6950,7050,z)*(1-smooth(20,224,river-57*smooth(10200,10900,z)))
  y+=(Math.max(crest,rockFace)+.12*Math.min(crest,rockFace))*cut
  if(olympus&&z>6830&&z<7830){
    // A broad terrace above the fields supports the village on level rock.
    const terrace=Math.max(Math.abs(x-560)/280,Math.abs(z-7330)/500)
    y=mix(13+.035*(x-560)+noise(x/60,z/70),y,smooth(.6,1,terrace))
  }
  return y
}
function axis(ranges:number[][]){
  const a=[ranges[0][0]]
  for(const [end,step] of ranges.slice(1)){
    while(a[a.length-1]<end)a.push(Math.min(end,a[a.length-1]+step))
  }
  return a
}
export const east=axis([[-13500],[-3600,110],[-1200,40],[-400,14],[-28,5],[28,2],[400,5],[1200,14],[3600,40],[13500,110]])
export const north=axis([[-11000],[-1000,105],[-100,24],[-30,5],[16,2],[1200,5],[2600,9],[5600,14],[10200,26],[14700,36],[17900,46],[21200,110]])
export const nx=east.length,nz=north.length
export const heights=new Float32Array(nx*nz)
for(let j=0;j<nz;j++){
  if(j%80===0)await loading(4+46*j/nz,'Shaping terrain')
  for(let i=0;i<nx;i++)heights[j*nx+i]=elevation(east[i],north[j])
}
function cell(grid:number[],v:number){
  let a=0,b=grid.length-1
  while(b-a>1){const mid=(a+b)>>1;if(grid[mid]>v)b=mid;else a=mid}
  return a
}
export function ground(x:number,z:number){
  const i=cell(east,x),j=cell(north,z),k=j*nx+i
  const u=(x-east[i])/(east[i+1]-east[i]),v=(z-north[j])/(north[j+1]-north[j])
  const h=heights[k],d=heights[k+nx+1]
  return u+v<=1 ? h+u*(heights[k+1]-h)+v*(heights[k+nx]-h)
    : d+(1-u)*(heights[k+nx]-d)+(1-v)*(heights[k+1]-d)
}

// Heights retain the lakebed for depth shading. Flight and shadows use the surface.
export const lakeLevel=-1
export const surface=(x:number,z:number)=>Math.max(lakeLevel,ground(x,z))
// A small settlement tucked against the outside of the seventh turn.
// The rendered eaves and the obstacle footprints use these same sites.
export const hamlet:{x:number,z:number,y:number,h:number}[]=[]
if(dolomites){
  const roll=rng(650)
  hamlet.push({x:-210,z:10638,y:ground(-210,10638),h:35})
  for(let row=0;row<8;row++)for(let col=0;col<6;col++){
    const z=10485+row*41+roll()*9,x=-324+col*33+roll()*8+.14*(z-10485)
    if(Math.hypot(x+210,z-10638)<29||roll()<.31)continue
    hamlet.push({x,z,y:ground(x,z),h:7+roll()*5})
  }
}
export function hitsBuilding(x:number,y:number,z:number){
  if(!dolomites||z<10460||z>10810||x< -350||x> -80)return false
  for(const b of hamlet){
    const dx=Math.abs(b.x-x),dz=Math.abs(b.z-z)
    if(b.h>20){
      if(Math.max(dx,dz)<6&&y<b.y+b.h+14-2.33*Math.max(dx,dz))return true
    }else if(dx<10&&dz<7&&y<b.y+b.h+3-.43*dz)return true
  }
  return false
}
export function isWater(x:number,z:number,bed=ground(x,z)){
  if(bed<lakeLevel)return true
  if(olympus)return z>3090&&Math.abs(x-stream(z))<9+3*Math.sin(z*.012)
  const local=(z-2300)*.5
  return z>7050&&bed<12&&riverOffset(x/3,local)<riverWidth(local)*.55
}

export type Tree={x:number,z:number,y:number,h:number}
export const trees:Tree[]=[]
const cells=new Map<number,Tree[]>()
const key=(x:number,z:number)=>Math.floor(x/32)+Math.floor(z/32)*1024
const roll=rng(dolomites?725:olympus?9153:4732)
await loading(50,'Growing forests')
for(let i=0;i<87000;i++){
  const lower=i>=58000
  const x=(roll()-.5)*(lower?3100:2250),z=lower?6510+roll()*10750:roll()*6510
  const y=ground(x,z)
  const limit=dolomites?2310:olympus?2250:rise+1420
  if(z<55||y>limit||isWater(x,z,y)||z<355&&Math.abs(x)<52)continue
  if(olympus&&z>7030&&z<7630&&Math.abs(x-560)<170)continue
  if(z>6160&&Math.abs(x)<490||z>2790&&z<=6160&&Math.abs(x-gorgeOffset(z))<95)continue
  if(noise(x/90,z/110)+roll()*.81<(lower?.5:.15))continue
  if(Math.abs(ground(x+4,z)-y)>4||Math.abs(ground(x,z+4)-y)>4)continue
  const h=(8+roll()*15)*(1-.44*smooth(limit-320,limit,y)),t={x,z,y,h}
  trees.push(t)
  const id=key(x,z)
  if(!cells.has(id))cells.set(id,[])
  cells.get(id)!.push(t)
}
export function hitsTree(x:number,y:number,z:number){
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
    const list=cells.get(key(x,z)+i+j*1024)
    if(list)for(const t of list){
      const dy=y-t.y
      if(dy>=0&&dy<t.h+.3&& (x-t.x)**2+(z-t.z)**2<(.48+Math.min(t.h*.145,(t.h-dy)*.21))**2)return true
    }
  }
  return false
}
export const deck=(x:number,z:number)=>Math.abs(x)<=2.24 && z>=-12.5 && z<=0
export const footing=(x:number,z:number)=>deck(x,z)?launchHeight:ground(x,z)
export const props=[
  ...(olympus?[{x:-9.2,z:-4.65,r:1.04}]:[]),
  {x:-4.7,z:-7,r:.6},{x:4.7,z:-5,r:.65},{x:6.2,z:-12,r:1.55},
  {x:-9,z:-13,r:1.8},{x:-12,z:-7,r:2.1},{x:11,z:-9,r:1.9},{x:4,z:-18,r:1.55}
]
