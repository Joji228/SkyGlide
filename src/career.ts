import {olympus,rightLine,gapName,landmark} from './course.ts'
export const rig={name:'Freefall',style:'Parachute only',color:'#ffbd50',price:0,
  description:'Jump without wings. Deploy over the upper ledge, steer for clear ground and brake before touchdown.'}
export const suits=[
  {name:'Hand-me-down',style:'Patched · forgiving',color:'#66b6b0',price:40,description:'Worn panels leak pressure. Start with the wide bowl on the left and leave room over the trees.'},
  {name:'Ridge',style:'Agile · tight turns',color:'#5189ff',price:200,description:'Quick to bank and quick to roll level. Make short corrections to slip through the notch on the right.'},
  {name:'Kestrel',style:'Balanced · all-round',color:'#ff732f',price:740,description:'The original orange suit. Smooth handling and predictable recovery make it a good fit for either route.'},
  {name:'Apex',style:'Race · long range',color:'#ff4444',price:1580,description:'Built for speed and range. Set up turns early and give yourself room to recover from a dive.'}
]
export const gear=(i:number)=>i===-1?rig:suits[i]
export const upgrades=[
  {name:'Seam tape',price:40,description:'Seal exposed stitching to reduce drag.'},
  {name:'Flush zippers',price:180,description:'Smooth the airflow over your arms and legs.'},
  {name:'Low-profile rig',price:380,description:'Tuck the harness closer to your back.'},
  {name:'Sealed vents',price:690,description:'Reduce leakage at the inlets.'},
  {name:'Race fairing',price:990,description:'Smooth the airflow past your pack.'}
]
export const tracks=[
  {key:'tuning',name:'Glide',effect:'Less drag at cruising speed',items:upgrades},
  {key:'boots',name:'Sprint',effect:'Faster takeoff from the deck',items:[
    {name:'Grip soles',price:100},{name:'Light boots',price:300},{name:'Carbon plates',price:650},
    {name:'Race spikes',price:860},{name:'Spring soles',price:1120}]},
  {key:'diveKit',name:'Dive',effect:'Less resistance in a full dive',items:[
    {name:'Streamlined cuffs',price:160},{name:'Race sleeves',price:420},{name:'Airfoil grippers',price:850},
    {name:'Flush grips',price:1050},{name:'Speed panels',price:1360}]},
  {key:'slider',name:'Opening',effect:'Faster parachute inflation',items:[
    {name:'Pilot chute',price:140},{name:'Mesh slider',price:380},{name:'Light canopy',price:790},
    {name:'Split slider',price:980},{name:'Vented cells',price:1280}]},
  {key:'brakes',name:'Brakes',effect:'Softer touchdown under full brake',items:[
    {name:'Brake toggles',price:120},{name:'Trim lines',price:320},{name:'Flare canopy',price:710},
    {name:'Deep flaps',price:930},{name:'Split brakes',price:1200}]},
  {key:'pitchKit',name:'Pitch',effect:'Quicker dives and pullouts',items:[
    {name:'Arm grips',price:90},{name:'Stiff ribs',price:250},{name:'Hip straps',price:490},
    {name:'Trim tabs',price:760},{name:'Flex spars',price:1080}]}
] as const
export type Track=typeof tracks[number]
export const testSuit=2
export type Equipment=Record<Track['key'],number>
export type Career=Equipment & {credits:number;highest:number;equipped:number;badges:number;pin:number}
export const installed=(c:Career)=>tracks.reduce((sum,t)=>sum+c[t.key],0)
export const capacity=tracks.reduce((sum,t)=>sum+t.items.length,0)
export function equipment(c:Career):Equipment{
  const {tuning,boots,diveKit,slider,brakes,pitchKit}=c
  return {tuning,boots,diveKit,slider,brakes,pitchKit}
}
type Flight={throughGap:boolean;progress:number;split:number;lowPay:number;line:string}
export const challenges=[
  {name:gapName,goal:'Fly between the spires below 100 m clearance at 2,220 m.',hint:'Crag · Under 100 m',prize:180,
    done:(f:Flight)=>f.throughGap},
  {name:'Needle thread',goal:'Take the right notch and reach '+landmark+' in your suit.',hint:rightLine+' → '+landmark,prize:230,
    done:(f:Flight)=>f.line===rightLine&&f.split>0},
  {name:'Low line',goal:'Earn $90 in proximity pay on one flight.',hint:'Proximity · $90',prize:320,
    done:(f:Flight)=>f.lowPay>=90},
  {name:'Against time',goal:'Reach '+landmark+' in under 46 seconds.',hint:landmark+' · Under 46 s',prize:400,
    done:(f:Flight)=>f.split>0&&f.split<46},
  {name:olympus?'Coastal run':'Lake crossing',goal:'Glide 12,400 m down the valley before opening the chute.',hint:'Glide · 12,400 m',prize:550,
    done:(f:Flight)=>f.progress>=12400}
]
export function collect(c:Career,f:Flight){
  const earned=challenges.filter((task,i)=>!(c.badges&(1<<i))&&task.done(f))
  for(const task of earned)c.badges|=1<<challenges.indexOf(task)
  if(c.pin>=0&&c.badges&(1<<c.pin))c.pin=-1
  return earned
}
export const saveKey='skyglide-career-1'
function valid(value:unknown,max:number){
  return typeof value==='number'&&Number.isSafeInteger(value)&&value>=0&&value<=max?value:0
}
export function readCareer(raw:string|null):Career{
  let data:Partial<Career>={}
  try{data=JSON.parse(raw||'{}')??{}}catch{}
  // -1 represents the parachute rig. Existing saves own suit zero or higher.
  const highest=data.highest!==undefined&&Number.isInteger(data.highest)&&data.highest>=0&&data.highest<suits.length?data.highest:-1
  const equipped=highest<0||data?.equipped===-1?-1:valid(data?.equipped,highest)
  const badges=highest<0?0:valid(data?.badges,(1<<challenges.length)-1)
  const pin=data.pin??-1
  const level=(key:Track['key'])=>highest<0?0:valid(data?.[key],5)
  return {
    credits:valid(data?.credits,Number.MAX_SAFE_INTEGER),
    highest,equipped,badges,
    pin:Number.isInteger(pin)&&pin>=0&&pin<challenges.length&&!(badges&(1<<pin))?pin:-1,
    tuning:level('tuning'),boots:level('boots'),diveKit:level('diveKit'),slider:level('slider'),brakes:level('brakes'),pitchKit:level('pitchKit')
  }
}
export function redeem(c:Career,code:string){
  const award=10000
  if(code.trim()!=='joji'||!Number.isSafeInteger(c.credits+award))return 0
  c.credits+=award
  return award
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
export function tune(c:Career,track:Track=tracks[0]){
  const item=track.items[c[track.key]]
  if(c.highest<0||!item||c.credits<item.price)return false
  c.credits-=item.price
  c[track.key]++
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
  const notch=line===rightLine?Math.floor(beyondPass/11):0
  const starter=firstCanopy?suits[0].price:0
  return {distance,landing,notch,starter,total:distance+landing+notch+starter}
}
export const money=(n:number)=>'$'+n.toLocaleString('en-US')

// Reference distances from neutral left-bowl runs, in metres before
// deployment. Show the real equipment trade-off before spending credits.
const reference=olympus?[
  [7090,7180,7270,7360,7420,7530],
  [7980,8110,8240,8370,8530,8690],
  [8920,9100,9280,9470,9680,9890],
  [13790,14280,14770,15320,15930,16610]
]:[
  [7400,7470,7550,7630,7690,7780],
  [8190,8300,8430,8560,8700,8840],
  [9080,9230,9400,9580,9760,9950],
  [13250,13630,14030,14480,15000,15540]
]
export const estimate=(suit:number,tuning:number)=>reference[suit][tuning]
export const destinations=[
  {name:landmark,z:2900,bonus:0},
  {name:olympus?'Litochoro':'River bend',z:7800,bonus:25},
  {name:olympus?'Pieria plain':'Lake approach',z:8800,bonus:75},
  {name:olympus?'Aegean coast':'Far bank',z:12400,bonus:180}
]
export function coursePay(split:number,progress:number,lowPay:number,landed:boolean){
  const place=destinations.filter(d=>progress>=d.z).pop()
  const speed=landed&&split>0?Math.max(0,Math.floor(5*(56-split))):0
  const close=landed?Math.floor(lowPay):0
  const distance=landed&&split>0&&place?place.bonus:0
  return {place,speed,close,distance,total:speed+close+distance}
}
