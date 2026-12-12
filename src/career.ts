export const suits=[
  {name:'Hand-me-down',color:'#66b6b0',price:0,description:'Patched panels leak air. Take the wide west bowl while you save for a new suit.'},
  {name:'Ridge',color:'#5189ff',price:240,description:'Fresh fabric holds more pressure and carries you farther over the forest.'},
  {name:'Kestrel',color:'#ff732f',price:740,description:'The original orange suit. Cleaner seams reduce drag through the pass.'},
  {name:'Apex',color:'#ff4444',price:1580,description:'High-pressure cells and a streamlined profile give you the longest glide.'}
]
export const upgrades=[
  {name:'Seam tape',price:40,description:'Seal exposed stitching to reduce drag.'},
  {name:'Flush zippers',price:180,description:'Smooth the airflow over your arms and legs.'},
  {name:'Low-profile rig',price:380,description:'Tuck the harness closer to your back.'}
]
export const testSuit=2
export type Career={credits:number;highest:number;equipped:number;tuning:number}
export const saveKey='skyglide-career-1'
function valid(value:unknown,max:number){
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max?value:0
}
export function readCareer(raw:string|null):Career{
  let data
  try{data=JSON.parse(raw||'{}')}catch{}
  const highest=valid(data?.highest,suits.length-1)
  return {
    credits:valid(data?.credits,Number.MAX_SAFE_INTEGER),
    highest,equipped:valid(data?.equipped,highest),tuning:valid(data?.tuning,upgrades.length)
  }
}
export function chooseSuit(c:Career,index:number){
  const suit=suits[index]
  if(!suit||index>c.highest+1)return false
  if(index>c.highest){
    if(c.credits<suit.price)return false
    c.credits-=suit.price
    c.highest=index
  }
  c.equipped=index
  return true
}
export function tune(c:Career){
  const item=upgrades[c.tuning]
  if(!item||c.credits<item.price)return false
  c.credits-=item.price
  c.tuning++
  return true
}
export function reward(range:number,landed:boolean,line:string){
  const distance=Math.floor(range/(landed?10:20))
  const landing=landed?150:0
  const notch=landed&&line==='East notch'?100:0
  return {distance,landing,notch,total:distance+landing+notch}
}
export const money=(n:number)=>'$'+n.toLocaleString('en-US')
