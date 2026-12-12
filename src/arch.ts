import {rise,olympus,dolomites} from './course.ts'

// An optional side passage beside the main chute. The renderer and the
// contact test interpolate the same cross sections, including the overhang.
export const archZ=dolomites?1630:olympus?1660:1550
export const archName=dolomites?'Ponte di Pietra':olympus?'Limestone arch':'Granite arch'
export const center=dolomites?188:olympus?181:194
export const arch=Array.from({length:53},(_,i)=>{
  const d=i-26,u=d/13
  const head=934+13*Math.sin(d*.57)-38*u*u
  const collapse=Math.max(0,Math.abs(u)-.79)
  return {
    x:center+d*3,
    z:archZ+Math.sin(d*.28)*6+d*.49,
    depth:24+6*Math.cos(d*.55)+5*Math.sin(d*1.7)+8*Math.abs(u),
    top:rise+head+84+82*Math.sin(d*.13)+27*Math.cos(d*.25)+15*Math.sin(d*.77)+54*u*u,
    bottom:rise+Math.max(180,head-960*collapse*collapse+6*Math.sin(d*2.7))
  }
})
// 0 outside, 1 stone, 2 beneath the bridge
export function archContact(x:number,y:number,z:number){
  if(Math.abs(z-archZ)>80||x<arch[0].x||x>=arch[52].x)return 0
  const at=(x-arch[0].x)/3,i=Math.floor(at),f=at-i,a=arch[i],b=arch[i+1]
  if(Math.abs(z-a.z-(b.z-a.z)*f)>a.depth+(b.depth-a.depth)*f)return 0
  if(y<a.bottom+(b.bottom-a.bottom)*f)return 2
  return y<=a.top+(b.top-a.top)*f?1:0
}
