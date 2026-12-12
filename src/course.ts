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
