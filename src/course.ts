// A shareable map URL keeps a single terrain and forest resident at a time.
const selected=new URLSearchParams(globalThis.location?.search).get('map')
export const dolomites=selected==='dolomites'
export const olympus=!dolomites&&selected!=='kestrel'
export const mapId=dolomites?'dolomites':olympus?'olympus':'kestrel'
export const mountains={
  olympus:{name:'Mount Olympus',country:'Greece',area:'Mytikas',height:2918},
  kestrel:{name:'Kestrel Pass',country:'Switzerland',area:'Alps',height:3340},
  dolomites:{name:'Cima Rossa',country:'Italy',area:'Dolomites',height:3170}
}
export const {name:mapName,country,height:launchHeight}=mountains[mapId]
export const rise=launchHeight-1650
export const approach=mountains[mapId].area+' · '+country
export const leftLine=dolomites?'West shelf':olympus?'Muses bowl':'West bowl'
export const rightLine=dolomites?'Sun notch':olympus?'Skala notch':'East notch'
export const gapName=dolomites?'Twin towers':olympus?'Kakoskala':'Split Crag'
export const landmark=dolomites?'Valle Alta':olympus?'Prionia':'High meadow'
export const regions=dolomites?
  [[0,'Cima Rossa'],[740,'Sun notch'],[1380,'Stone bridge'],[1900,'Twin towers'],[2670,'Valle Alta'],[3950,'Cathedral wall'],[5500,'Pine saddle'],[6900,'Passo Verde'],[8200,'Valle Bianca'],[10300,'Bell tower'],[12800,'Orchards']] as const:
  olympus?
  [[0,'Mytikas'],[700,'Stefani'],[1500,'Spilios Agapitos'],[2650,'Prionia'],[3430,'Enipeas gorge'],[4820,'Agios Dionysios'],[6340,'Myli'],[7800,'Litochoro'],[9800,'Pieria plain'],[13500,'Aegean coast']] as const:
  [[0,'North ridge'],[710,'Twin spurs'],[1700,'Split Crag'],[2490,'High meadow'],[3280,'Pine gorge'],[4600,'The Narrows'],[5890,'Lower valley'],[8200,'River bend'],[10400,'Glacier lake'],[12400,'Far bank']] as const
export function region(z:number){
  for(let i=regions.length-1;i>0;i--)if(z>=regions[i][0])return regions[i][1]
  return regions[0][1]
}

// Centre of the clear passage, with the height and reach of each spur.
// The lake opens out between the last two headlands at Kestrel.
export const bends=dolomites?[
  {z:3280,x:-211,height:1190,width:175},
  {z:4260,x:146,height:1460,width:154},
  {z:5520,x:-216,height:1550,width:179},
  {z:6750,x:132,height:1720,width:169},
  {z:7890,x:-172,height:1550,width:180},
  {z:9020,x:206,height:1430,width:220},
  {z:10230,x:-132,height:1210,width:155},
  {z:11480,x:207,height:1010,width:175},
  {z:12510,x:-143,height:680,width:161},
  {z:13910,x:226,height:510,width:226}
]:olympus?[
  {z:3370,x:-205,height:980,width:220},
  {z:4530,x:158,height:1390,width:180},
  {z:5460,x:-124,height:1320,width:150},
  {z:6590,x:184,height:1620,width:188},
  {z:7750,x:-174,height:1480,width:180},
  {z:8870,x:146,height:1320,width:156},
  {z:10260,x:-213,height:1120,width:223},
  {z:11360,x:135,height:920,width:168},
  {z:12690,x:-182,height:650,width:185},
  {z:14170,x:168,height:430,width:220}
]:[
  {z:3180,x:193,height:1090,width:171},
  {z:4140,x:-145,height:1310,width:150},
  {z:5210,x:172,height:1640,width:168},
  {z:6130,x:-133,height:1800,width:146},
  {z:7170,x:172,height:1820,width:190},
  {z:8130,x:-152,height:1560,width:157},
  {z:9400,x:206,height:1380,width:196},
  {z:10570,x:-188,height:1130,width:196},
  {z:12340,x:245,height:875,width:266},
  {z:13630,x:-185,height:490,width:181}
]
