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

// Down-valley distance and lateral position of the open side of each spur.
// The first two follow the gorge. The lower two flank the landing meadows.
export const bends=olympus?[
  {z:3690,x:-245,name:'Enipeas'},
  {z:5570,x:220,name:'Myli bend'},
  {z:8210,x:-168,name:'Foothills'},
  {z:10300,x:185,name:'Pieria ridge'}
]:[
  {z:3850,x:248,name:'Pine bend'},
  {z:5800,x:-230,name:'Narrows'},
  {z:8410,x:178,name:'River bend'},
  {z:10380,x:-168,name:'Lake point'}
]
