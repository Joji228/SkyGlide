// Velocity signs match the simulation. Positive crosswind blows to the right.
export const weather=[
  {name:'Clear',cross:0,tail:0,lift:0,gust:0,fog:0,warm:0,info:'Light mountain winds. The same conditions on every retry.'},
  {name:'Sunrise',cross:-1.6,tail:1,lift:.82,gust:.12,fog:.36,warm:1,info:'A breeze pushes left. Look for rising air above sunlit slopes.'},
  {name:'Valley mist',cross:1.9,tail:-.8,lift:.12,gust:.32,fog:1,warm:0,info:'Wind pushes right. Watch the next bend through low cloud.'},
  {name:'Crosswind',cross:-4.3,tail:1.4,lift:.35,gust:.91,fog:.19,warm:.2,info:'Strong gusts and rough air behind ridges. Allow room to recover.'}
]
export const setups=[
  {name:'Standard',info:'Original handling. Your installed upgrades still apply.',price:0},
  {name:'Long wings',info:'More lift and less drag in a glide. Takes longer to bank.',price:670},
  {name:'Race fabric',info:'Faster in a dive. Less lift when you pull up.',price:850},
  {name:'Reinforced panels',info:'Less buffeting in gusts. Extra weight costs height.',price:460},
  {name:'Light canopy',info:'Opens faster. Crosswinds carry you farther under the chute.',price:530},
  {name:'Short wings',info:'Quicker changes of direction. Tight turns cost more height.',price:610}
]
export function summitWind(index:number){
  const w=weather[index]
  return {x:.32+w.cross,z:.75+w.tail}
}
