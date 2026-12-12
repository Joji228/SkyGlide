// A shareable map URL keeps a single terrain and forest resident at a time.
export const olympus=new URLSearchParams(globalThis.location?.search).get('map')!=='kestrel'
export const mapId=olympus?'olympus':'kestrel'
export const mapName=olympus?'Mount Olympus':'Kestrel Pass'
export const launchHeight=olympus?2918:3340
export const rise=launchHeight-1650
export const approach=olympus?'Mytikas · Greece':'North ridge · Alps'
export const leftLine=olympus?'Muses bowl':'West bowl'
export const rightLine=olympus?'Skala notch':'East notch'
export const gapName=olympus?'Kakoskala':'Split Crag'
export const landmark=olympus?'Prionia':'High meadow'
export const regions=olympus?
  [[0,'Mytikas'],[700,'Stefani'],[1500,'Spilios Agapitos'],[2650,'Prionia'],[3430,'Enipeas gorge'],[4820,'Agios Dionysios'],[6340,'Myli'],[7800,'Litochoro'],[9800,'Pieria plain'],[13500,'Aegean coast']] as const:
  [[0,'North ridge'],[710,'Twin spurs'],[1700,'Split Crag'],[2490,'High meadow'],[3280,'Pine gorge'],[4600,'The Narrows'],[5890,'Lower valley'],[8200,'River bend'],[10400,'Glacier lake'],[12400,'Far bank']] as const
export function region(z:number){
  for(let i=regions.length-1;i>0;i--)if(z>=regions[i][0])return regions[i][1]
  return regions[0][1]
}

// Centre of the clear passage, with the height and reach of each spur.
// The lake opens out between the last two headlands at Kestrel.
export const bends=olympus?[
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
