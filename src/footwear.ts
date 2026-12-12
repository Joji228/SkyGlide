import * as T from 'three'
import {mesh} from './models'

// Trail boot last in millimetres. Each row gives the distance aft of the
// ankle, lateral centre of the foot, half-width, sole rise, and instep.
// The big toe is medial. The outside edge bows out below the little toe,
// then narrows under the arch before opening into the heel cup.
const last=[
  [-214,-14,  1,23,-47],[-213,-14, 10,22,-42],[-210,-13, 23,20,-38],
  [-203,-10, 36,15,-32],[-192, -6, 48,10,-27],[-178, -2, 56, 5,-25],
  [-160,  1, 61, 2,-24],[-139,  3, 63, 0,-21],[-118,  5, 62, 0,-14],
  [ -99,  7, 59, 2, -3],[ -80,  8, 55, 6, 13],[ -61,  8, 50,11, 40],
  [ -42,  6, 49,13, 65],[ -22,  3, 50, 9, 75],[  -2,  1, 52, 4, 76],
  [  17,  0, 54, 0, 75],[  36,  0, 54, 0, 68],[  55,  0, 51, 0, 52],
  [  69,  0, 44, 1, 26],[  79,  0, 35, 4,  3],[  86,  0, 23, 8,-21],
  [  89,  0, 12,11,-37],[  90,  0,  1,12,-46]
]
const rand=0x141d2a, carbon=0x222e3b, toe=0x11151c, grip=0x090d14
type Point=[number,number,number]

// Find the lowest point of the curved tread when rolling from heel to toe.
// Returned height includes the tiny shoe/deck separation used for contacts.
export function ankleHeight(pitch:number){
  const c=Math.cos(pitch),s=Math.sin(pitch)
  let low=0
  for(const [z,,,rise] of last)low=Math.max(low,(119-rise)*c+z*s)
  return low*.001
}

export function trailBoot(boot:T.Group,s:number,accent:number){
  function shell(colour:number,vertices:number[],indices:number[]){
    const g=new T.BufferGeometry()
    g.setIndex(indices)
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    g.scale(.001,.001,.001)
    g.computeVertexNormals()
    mesh(boot,g,colour,0,0,0)
  }
  // Loft the two sidewalls around the full perimeter, with a separate
  // edge at each change of material so the welt catches the light.
  function welt(colour:number,rings:number[][],bottom=false){
    const xyz:number[]=[],tri:number[]=[]
    const n=last.length,loop=n*2
    for(let k=0;k<rings.length;k++){
      const [y,scale]=rings[k]
      for(let j=0;j<loop;j++){
        const [z,c,w,rise]=last[j<n?j:loop-j-1]
        xyz.push(c*s+(j<n?1:-1)*scale*w,y+rise,z)
        const a=k*loop+j,b=k*loop+(j+1)%loop
        if(k)tri.push(a-loop,a,b-loop,b-loop,a,b)
      }
    }
    if(bottom)for(let j=0;j<n-1;j++){
      const b=loop-j-1
      tri.push(j,j+1,b,b,j+1,b-1)
    }
    shell(colour,xyz,tri)
  }
  welt(grip,[[-111,.94],[-108,.991],[-101,1]],true)
  welt(0x5d6972,[[-101,1],[-97,1.016],[-87,1.017],[-84,.98]])
  welt(rand,[[-84,.98],[-79,.98],[-75,.95]])

  // The reinforced toe, flexible vamp and heel cup meet at matching
  // sections. Their different curvature is most visible from the side.
  function upper(colour:number,start:number,end:number){
    const xyz:number[]=[],tri:number[]=[],steps=16
    for(let k=start;k<=end;k++){
      const [z,c,w,rise,top]=last[k]
      const base=-75+rise
      for(let i=0;i<=steps;i++){
        const a=(i/steps-.5)*Math.PI
        const x=Math.sin(a),round=Math.cos(a)**.74
        const y=base+(top-base)*round
        xyz.push(c*s+.95*w*x*(1+.1*round),y,z)
        const p=xyz.length/3-1,q=p-steps-1
        if(i&&k>start)tri.push(q-1,p-1,q,q,p-1,p)
      }
    }
    if(!start)for(let i=1;i<steps;i++)tri.push(0,i,i+1)
    if(end===last.length-1){
      const heel=(end-start)*(steps+1)
      for(let i=1;i<steps;i++)tri.push(heel,heel+i+1,heel+i)
    }
    shell(colour,xyz,tri)
  }
  upper(toe,0,5)
  upper(carbon,5,17)
  upper(rand,17,last.length-1)

  // One moulded pair of bevelled lugs for each contact strip. The
  // shallow channels follow both the rocker and the asymmetry of the last.
  for(const j of [2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19]){
    const xyz:number[]=[],tri:number[]=[]
    const [z,c,w,rise]=last[j],[z2,c2,w2,rise2]=last[j+1]
    for(const dir of [-1,1]){
      const start=xyz.length/3
      const bend=j<10?-.17:.17
      for(let layer=0;layer<2;layer++){
        const inset=layer*.052
        for(const [u,v] of [[.06+inset,.13],[.82-inset,.07],[.97-inset,.33],
          [.91-inset,.83],[.27+inset,.86],[.055+inset,.66]]){
          const t=v+bend*(u-.5)
          const x=s*(c+(c2-c)*t)+dir*u*(w+(w2-w)*t)
          xyz.push(x,rise+(rise2-rise)*t-(layer?119:108),z+(z2-z)*t)
        }
      }
      const push=(a:number,b:number,c:number)=>{
        if(dir>0)tri.push(start+a,start+b,start+c)
        else tri.push(start+c,start+b,start+a)
      }
      for(let k=0;k<6;k++){
        const b=(k+1)%6
        push(k,b,k+6);push(b,b+6,k+6)
        if(k>0&&k<5)push(6,k+6,k+7)
      }
    }
    shell(j===11||j===12?accent:j===4||j===16?carbon:toe,xyz,tri)
  }

  function seam(colour:number,r:number,...pts:Point[]){
    const path=new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(x*s,y,z).multiplyScalar(.001)))
    mesh(boot,new T.TubeGeometry(path,pts.length*2,r*.001,5),colour,0,0,0)
  }
  // Place trim on the same curved last as the uppers. The two sides of
  // a shoe have different radii at the arch and the ball of the foot.
  function side(dir:number,j:number,y:number):Point{
    const [z,c,w,rise,top]=last[j],base=rise-75
    const round=(y-base)/(top-base)
    const x=.95*w*Math.sqrt(1-round**(2/.74))*(1+.1*round)
    return [c+dir*x,y,z]
  }
  function eye(dir:number,j:number):Point{
    const [z,c,w,rise,top]=last[j],base=rise-75
    const theta=dir*.57
    const round=Math.cos(theta)**.74
    return [c+.95*w*Math.sin(theta)*(1+.1*round),base+(top-base)*round+1,z]
  }
  // Padded collar, heel loop, webbing and low-profile crossing laces.
  seam(accent,5,[-14,36,60],[0,59,76],[13,36,60])
  seam(0x8c99a1,3,[-17,-49,88],[0,-44,90],[17,-49,88])
  for(const dir of [-1,1]){
    seam(rand,7,side(dir,12,30),side(dir,14,28),side(dir,16,20),side(dir,17,16),side(dir,18,14),[0,14,75])
    seam(accent,4,side(dir,9,-67),side(dir,12,-35),side(dir,14,-44),side(dir,16,-13))
    seam(0x415163,4,eye(dir,7),eye(dir,9),eye(dir,10),eye(dir,11),eye(dir,12))
    const lace:Point[]=[eye(dir,8),eye(-dir,9),eye(dir,10),eye(-dir,11),eye(dir,12)]
    for(let j=0;j<lace.length-1;j++){
      const [x,,z]=lace[j],[x2,,z2]=lace[j+1]
      const peak=(last[j+8][4]+last[j+9][4])/2
      seam(0xacb9bc,2.4,lace[j],[(x+x2)/2,peak+3+dir*2,(z+z2)/2],lace[j+1])
    }
  }
}
