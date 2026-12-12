import {dolomites,olympus,rightLine,gapName,landmark} from './course.ts'
export const rig={name:'Freefall',style:'Parachute only',color:'#ffbd50',price:0,
  description:'Open your parachute when asked. Aim for flat grass and brake just before landing.'}
export const suits=[
  {name:'Hand-me-down',style:'Patched · forgiving',color:'#66b6b0',price:40,description:'This worn suit loses height quickly. Go left at the first rock and stay above the trees.'},
  {name:'Ridge',style:'Agile · tight turns',color:'#5189ff',price:200,description:'Turns quickly. Use short taps to fly through the narrow gap on the right.'},
  {name:'Kestrel',style:'Balanced · all-round',color:'#ff732f',price:740,description:'The original orange suit. Smooth handling and predictable recovery make it a good fit for either route.'},
  {name:'Apex',style:'Race · long range',color:'#ff4444',price:1580,description:'Built for speed and range. Set up turns early and give yourself room to recover from a dive.'}
]
export const gear=(i:number)=>i===-1?rig:suits[i]
export const upgrades=[
  {name:'Seam tape',price:40,description:'Seal exposed stitching to reduce drag.'},
  {name:'Flush zippers',price:140,description:'Smooth the airflow over your arms and legs.'},
  {name:'Low-profile rig',price:300,description:'Tuck the harness closer to your back.'},
  {name:'Sealed vents',price:550,description:'Reduce leakage at the inlets.'},
  {name:'Race fairing',price:790,description:'Smooth the airflow past your pack.'}
]
export const tracks=[
  {key:'tuning',name:'Glide',effect:'Less drag at cruising speed',items:upgrades},
  {key:'boots',name:'Sprint',effect:'Faster takeoff from the deck',items:[
    {name:'Grip soles',price:80},{name:'Light boots',price:240},{name:'Carbon plates',price:520},
    {name:'Race spikes',price:690},{name:'Spring soles',price:900}]},
  {key:'diveKit',name:'Dive',effect:'Less resistance in a full dive',items:[
    {name:'Streamlined cuffs',price:130},{name:'Race sleeves',price:340},{name:'Airfoil grippers',price:680},
    {name:'Flush grips',price:840},{name:'Speed panels',price:1090}]},
  {key:'slider',name:'Opening',effect:'Faster parachute inflation',items:[
    {name:'Pilot chute',price:110},{name:'Mesh slider',price:300},{name:'Light canopy',price:630},
    {name:'Split slider',price:780},{name:'Vented cells',price:1020}]},
  {key:'brakes',name:'Brakes',effect:'Softer touchdown under full brake',items:[
    {name:'Brake toggles',price:100},{name:'Trim lines',price:260},{name:'Flare canopy',price:570},
    {name:'Deep flaps',price:740},{name:'Split brakes',price:960}]},
  {key:'pitchKit',name:'Pitch',effect:'Quicker dives and pullouts',items:[
    {name:'Arm grips',price:70},{name:'Stiff ribs',price:200},{name:'Hip straps',price:390},
    {name:'Trim tabs',price:610},{name:'Flex spars',price:860}]}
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
  {name:gapName,goal:'At 2,220 m, fly between the rocks less than 120 m above the ground.',hint:'Stay below 120 m in the gap',prize:180,
    done:(f:Flight)=>f.throughGap},
  {name:'Right turn',goal:'Go right at the first rock and reach '+landmark+' in your suit.',hint:'Go right, then reach '+landmark,prize:230,
    done:(f:Flight)=>f.line===rightLine&&f.split>0},
  {name:'Close passes',goal:'Earn $90 in one flight by flying close to cliffs or the ground.',hint:'Earn $90 from close passes',prize:320,
    done:(f:Flight)=>f.lowPay>=90},
  {name:'Against time',goal:'Reach '+landmark+' in under 35 seconds.',hint:'Reach '+landmark+' in under 35 s',prize:400,
    done:(f:Flight)=>f.split>0&&f.split<35},
  {name:dolomites?'Orchard run':olympus?'Coastal run':'Lake crossing',goal:'Glide 12,400 m down the valley before opening the chute.',hint:'Glide 12,400 m',prize:550,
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
  const distance=Math.floor(meters*(landed?15:10)/100)
  // Scale both bonuses from the pass at 900 m to full pay at 2 km.
  const beyondPass=landed?Math.max(0,Math.min(meters,2000)-900):0
  const landing=landed?40+Math.floor(beyondPass/10):0
  const notch=line===rightLine?Math.floor(beyondPass/11):0
  const starter=firstCanopy?suits[0].price:0
  return {distance,landing,notch,starter,total:distance+landing+notch+starter}
}
export const money=(n:number)=>'$'+n.toLocaleString('en-US')

// Reference distances from banked left-bowl runs, in metres before
// deployment. Show the real equipment trade-off before spending credits.
const reference=dolomites?[
  [7920,8000,8090,8190,8300,8420],
  [9160,9300,9460,9630,9810,9990],
  [10180,10340,10520,10700,10880,11070],
  [12830,13150,13530,13910,14290,14720]
]:olympus?[
  [7430,7520,7630,7740,7850,7960],
  [8760,8900,9030,9170,9330,9520],
  [9710,9920,10140,10340,10530,10740],
  [12670,12980,13420,13910,14320,14810]
]:[
  [7790,7890,7990,8100,8200,8310],
  [9050,9180,9310,9430,9550,9690],
  [9820,9970,10140,10330,10530,10710],
  [12470,12710,13010,13340,13650,13980]
]
export const estimate=(suit:number,tuning:number)=>reference[suit][tuning]
export const destinations=[
  {name:landmark,z:2900,bonus:0},
  {name:dolomites?'Passo Verde':olympus?'Litochoro':'River bend',z:8100,bonus:25},
  {name:dolomites?'Valle Bianca':olympus?'Pieria plain':'Lake approach',z:9400,bonus:75},
  {name:dolomites?'Orchards':olympus?'Aegean coast':'Far bank',z:12400,bonus:180}
]
export function coursePay(split:number,progress:number,lowPay:number,landed:boolean){
  const place=destinations.filter(d=>progress>=d.z).pop()
  const speed=landed&&split>0?Math.max(0,Math.floor(7*(43-split))):0
  const close=landed?Math.floor(lowPay):0
  const distance=landed&&split>0&&place?place.bonus:0
  return {place,speed,close,distance,total:speed+close+distance}
}
