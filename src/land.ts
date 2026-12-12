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
export function elevation(x:number,z:number){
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
      y+=500*shoulder(-163,2160,88)+455*shoulder(187,2280,89)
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
  if(z>80&&z<362&&ax<98){
    const shelf=smooth(80,105,z)*(1-smooth(275,362,z))*(1-smooth(31,98,ax))
    y=mix(y,1219-.025*(z-110)+noise(x/30,z/24)*1.8,shelf)
  }
  const radius=Math.max(ax,z-4750,-z)
  const far=smooth(800,3720,radius)
  const high=1690+noise(x/2450,z/2300)*445+ridges(x/2160+4,z/2080)*830
    +610*smooth(2400,6000,radius)+rough*49
  const basin=smooth(4110+noise(x/97,70)*132,4520,z)*(1-smooth(5000,6900,z))
  const spur=bell((z-6300)/860)*bell(x/1300)
  const raw=mix(y,high,far)-basin*70*bell((x+220)/900)-spur*360
  // A low gravel spit under the east approach, a deeper inlet at the
  // river mouth, and a long runout for fast glides on the far bank.
  if(z<=4020||z>=6730||ax>=410)return raw
  const rim=22*noise(x/53,z/61)+8*noise(x/23,z/35)
  const point=bell((x-92)/122)
  const near=4225+265*point+rim+54*noise(x/138,3)
  const shore=smooth(4020,4150,z)*(1-smooth(near,near+100,z))
  const inlet=5080-170*bell((x-166)/105)+rim+74*noise(x/130,30)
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
function axis(ranges:number[][]){
  const a=[ranges[0][0]]
  for(const [end,step] of ranges.slice(1)){
    while(a[a.length-1]<end)a.push(Math.min(end,a[a.length-1]+step))
  }
  return a
}
export const east=axis([[-13500],[-3600,110],[-1200,40],[-400,14],[-28,5],[28,2],[400,5],[1200,14],[3600,40],[13500,110]])
export const north=axis([[-11000],[-1000,105],[-100,24],[-30,5],[16,2],[1200,5],[2600,9],[4800,20],[6500,45],[14500,90]])
export const nx=east.length,nz=north.length
export const heights=new Float32Array(nx*nz)
for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)heights[j*nx+i]=elevation(east[i],north[j])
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
export function isWater(x:number,z:number,bed=ground(x,z)){
  if(bed<lakeLevel)return true
  if(z<=2830||Math.abs(x)>=510||bed>=12)return false
  return riverOffset(x,z)<riverWidth(z)
}

export type Tree={x:number,z:number,y:number,h:number}
export const trees:Tree[]=[]
const cells=new Map<number,Tree[]>()
const key=(x:number,z:number)=>Math.floor(x/32)+Math.floor(z/32)*1024
const roll=rng(4732)
for(let i=0;i<66100;i++){
  // Keep the original seed up to the lake, then frame the landing on
  // the far bank with pine stands. Leave the beaches open.
  const remote=i>=61000
  const x=(roll()-.5)*(remote?1500:2230),z=remote?4150+roll()*2150:roll()*4250-100,y=ground(x,z)
  if(remote&&(y<4||isWater(x,z,y)))continue
  if(y>1420 || z<50 || (z>2770&&Math.abs(x)<265) || noise(x/90,z/110)+roll()*.81<.15)continue
  if(Math.abs(ground(x+4,z)-y)>4||Math.abs(ground(x,z+4)-y)>4)continue
  const h=(8+roll()*15)*(1-.44*smooth(1100,1420,y)),t={x,z,y,h}
  if(z>80&&z<290&&Math.abs(x)<36)continue
  if(z>4000&&isWater(x,z,y))continue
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
export const footing=(x:number,z:number)=>deck(x,z)?1650:ground(x,z)
export const props=[
  {x:-4.7,z:-7,r:.6},{x:4.7,z:-5,r:.65},{x:6.2,z:-12,r:1.55},
  {x:-9,z:-13,r:1.8},{x:-12,z:-7,r:2.1},{x:11,z:-9,r:1.9},{x:4,z:-18,r:1.55}
]
