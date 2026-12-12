import * as T from 'three'
import {canvasMap} from './models'
import {rng} from './land'

// The same dyes run through the arm, leg, wing and pack prints.
const colours=[
  {main:'#4b857e',light:'#8bbbb2',dark:'#405653',ink:'#292d2b',edge:'#6d725b',tape:'#e2d3ac'},
  {main:'#1351fc',light:'#37ecfa',dark:'#173b9d',ink:'#0a1735',edge:'#2246b4',tape:'#eefbff'},
  {main:'#ff5513',light:'#ff912a',dark:'#e13412',ink:'#142032',edge:'#344256',tape:'#fff6df'},
  {main:'#f12724',light:'#ff6441',dark:'#b10c21',ink:'#15181e',edge:'#3a3b40',tape:'#fff5da'}
]
export type Dye=typeof colours[number]
export const custom:Dye[]=[
  {main:'#0e9ebb',light:'#b2f6ff',dark:'#16577c',ink:'#0a203d',edge:'#416580',tape:'#edffff'},
  {main:'#f4ab20',light:'#ffe991',dark:'#c34d1d',ink:'#201d2d',edge:'#88532e',tape:'#fff3df'},
  {main:'#6840cf',light:'#f2a0ff',dark:'#20276c',ink:'#151839',edge:'#1c6772',tape:'#62ffc6'}
]
const jacket={main:'#ec9a24',light:'#ffce54',dark:'#b8491d',ink:'#1a2331',edge:'#424b5a',tape:'#eee9d5'}
export const dyeFor=(suit:number)=>colours[suit]??jacket
type Print=(g:CanvasRenderingContext2D,d:Dye,suit:number)=>void

// Reprint into the same canvases on an equipment change. Neither flight
// frames nor retries allocate new textures, geometries or shader variants.
export class Wardrobe {
  private current?:number
  private prints:((d:Dye,suit:number)=>void)[]=[]
  map(w:number,h:number,paint:Print){
    const map=canvasMap(w,h,()=>{})
    const g=(map.image as HTMLCanvasElement).getContext('2d')!
    this.prints.push((d,suit)=>{
      g.clearRect(0,0,w,h)
      g.save()
      paint(g,d,suit)
      g.restore()
      map.needsUpdate=true
    })
    return map
  }
  dress(root:T.Group,suit:number,finish=0){
    const key=suit+finish*8
    if(this.current===key)return
    this.current=key
    const dye=custom[finish-1]??dyeFor(suit)
    for(const paint of this.prints)paint(dye,suit)
    const tint=new T.Color(dye.main)
    root.traverse(o=>{
      if(!(o instanceof T.Mesh)||!o.userData.trim)return
      const rgb=o.geometry.getAttribute('color')
      for(const [start,count] of o.userData.trim){
        for(let i=start;i<start+count;i++)rgb.setXYZ(i,tint.r,tint.g,tint.b)
      }
      rgb.needsUpdate=true
    })
  }
}

// Ripstop threads are baked at the print's native resolution. A half-tone
// grid of heavier yarn catches light where the bias of the panel changes.
export function ripstop(g:CanvasRenderingContext2D,w:number,h:number,seed:number){
  const r=rng(seed)
  g.save()
  for(let i=0;i<Math.max(w,h);i+=2){
    g.fillStyle=r()>.5?'#ffffff0d':'#08132216'
    g.fillRect(i,0,1,h);g.fillRect(0,i,w,1)
  }
  g.fillStyle='#06132222'
  for(let i=0;i<w;i+=17)g.fillRect(i,0,1,w+h)
  for(let i=0;i<h;i+=17)g.fillRect(0,i,w,1)
  g.strokeStyle='#ffffff0f'
  g.beginPath()
  for(let i=-h;i<w;i+=5){g.moveTo(i,0);g.lineTo(i+h,h)}
  g.stroke()
  g.restore()
}

export function patch(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,a:number){
  g.save();g.translate(x,y);g.rotate(a)
  g.fillStyle='#10171bd9';g.fillRect(-w/2-2,-h/2-1,w+5,h+5)
  g.fillStyle='#5e6864';g.fillRect(-w/2,-h/2,w,h)
  g.strokeStyle='#e2d7b1';g.lineWidth=2;g.setLineDash([6,4])
  g.strokeRect(4-w/2,4-h/2,w-8,h-8)
  g.strokeStyle='#11191c8a';g.lineWidth=2;g.setLineDash([])
  g.beginPath();g.moveTo(-w*.32,-h*.32);g.lineTo(w*.32,h*.32)
  g.moveTo(-w*.32,h*.32);g.lineTo(w*.32,-h*.32);g.stroke()
  g.restore()
}

// Irregular, fraying edges. Cut both skins with the same UV outline so
// the scenery shows through instead of a black mark sliding on the cloth.
export function tear(g:CanvasRenderingContext2D,x:number,y:number,w:number,h:number,angle:number){
  const random=rng(x*287+y)
  const outline=new Path2D()
  g.save();g.translate(x,y);g.rotate(angle)
  for(let i=0;i<24;i++){
    const a=2*Math.PI*i/24
    const s=.68+.42*random()
    const dx=Math.cos(a)*w*s,dy=Math.sin(a)*h*s
    outline.lineTo(dx,dy)
    g.strokeStyle='#d9ccaa';g.lineWidth=2
    g.beginPath();g.moveTo(dx,dy);g.lineTo(dx+14*(random()-.5),dy+21*(random()-.5));g.stroke()
  }
  outline.closePath()
  g.lineJoin='round'
  g.strokeStyle='#d9ccaa';g.lineWidth=8;g.stroke(outline)
  g.strokeStyle='#10161b';g.lineWidth=5;g.stroke(outline)
  g.globalCompositeOperation='destination-out'
  g.fillStyle='#000';g.fill(outline)
  g.restore()
}
