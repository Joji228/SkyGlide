export const rig={name:'Freefall',style:'Parachute only',color:'#ffbd50',price:0,
  description:'Jump without wings. Deploy over the upper ledge, steer for clear ground and brake before touchdown.'}
export const suits=[
  {name:'Hand-me-down',style:'Patched · forgiving',color:'#66b6b0',price:40,description:'Worn panels leak pressure. Start with the wide west bowl and leave room over the trees.'},
  {name:'Ridge',style:'Agile · tight turns',color:'#5189ff',price:200,description:'Quick to bank and quick to roll level. Make short corrections to slip through the east notch.'},
  {name:'Kestrel',style:'Balanced · all-round',color:'#ff732f',price:740,description:'The original orange suit. Smooth handling and predictable recovery make it a good fit for either route.'},
  {name:'Apex',style:'Race · long range',color:'#ff4444',price:1580,description:'Built for speed and range. Set up turns early and give yourself room to recover from a dive.'}
]
export const gear=(i:number)=>i===-1?rig:suits[i]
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
  // -1 represents the parachute rig. Existing saves own suit zero or higher.
  const highest=Number.isInteger(data?.highest)&&data.highest>=0&&data.highest<suits.length?data.highest:-1
  const equipped=highest<0||data?.equipped===-1?-1:valid(data?.equipped,highest)
  return {
    credits:valid(data?.credits,Number.MAX_SAFE_INTEGER),
    highest,equipped,tuning:highest<0?0:valid(data?.tuning,upgrades.length)
  }
}
export function chooseSuit(c:Career,index:number){
  const suit=gear(index)
  if(!Number.isInteger(index)||!suit||index>c.highest+1)return false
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
  if(c.highest<0||!item||c.credits<item.price)return false
  c.credits-=item.price
  c.tuning++
  return true
}
export function reward(range:number,landed:boolean,line:string,firstCanopy=false){
  // Use the range frozen at deployment. Gliding under the canopy cannot
  // turn a short practice jump into a long-distance payout.
  const meters=valid(Math.floor(range),Number.MAX_SAFE_INTEGER)
  const distance=Math.floor(meters/(landed?10:20))
  // Scale both bonuses from the pass at 900 m to full pay at 2 km.
  const beyondPass=landed?Math.max(0,Math.min(meters,2000)-900):0
  const landing=landed?40+Math.floor(beyondPass/10):0
  const notch=line==='East notch'?Math.floor(beyondPass/11):0
  const starter=firstCanopy?suits[0].price:0
  return {distance,landing,notch,starter,total:distance+landing+notch+starter}
}
export const money=(n:number)=>'$'+n.toLocaleString('en-US')

// Reference distances from neutral west-bowl runs, in metres before
// deployment. Show the real equipment trade-off before spending credits.
const reference=[
  [3080,3110,3150,3180],
  [3400,3450,3500,3550],
  [3740,3790,3840,3890],
  [5060,5170,5280,5400]
]
export const estimate=(suit:number,tuning:number)=>reference[suit][tuning]
export const destinations=[
  {name:'Meadow',z:2900,bonus:0},
  {name:'River bend',z:3300,bonus:25},
  {name:'Lakeshore',z:3700,bonus:75},
  {name:'Far bank',z:5000,bonus:180}
]
export function coursePay(split:number,progress:number,lowPay:number,landed:boolean){
  const place=destinations.filter(d=>progress>=d.z).pop()
  const speed=landed&&split>0?Math.max(0,Math.floor(5*(56-split))):0
  const close=landed?Math.floor(lowPay):0
  const distance=landed&&split>0&&place?place.bonus:0
  return {place,speed,close,distance,total:speed+close+distance}
}
