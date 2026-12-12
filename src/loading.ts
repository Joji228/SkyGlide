import {mapName,country} from './course.ts'

// Weight startup stages by work, with terrain progress based on completed rows.
// Node simulations build the same mountain without scheduling browser frames.
const ui=typeof document==='undefined'?null:{
  map:document.getElementById('loadMap')!,
  stage:document.getElementById('loadStage')!,
  value:document.getElementById('loadValue')!,
  track:document.getElementById('loadTrack')!,
  fill:document.getElementById('loadFill')!
}
if(ui)ui.map.textContent=mapName+' · '+country
export function loading(percent:number,stage:string){
  if(!ui)return
  const n=Math.round(percent)
  if(ui.stage.textContent!==stage)ui.stage.textContent=stage
  ui.value.textContent=n+'%'
  ui.track.setAttribute('aria-valuenow',String(n))
  ui.fill.style.transform='scaleX('+n/100+')'
  // Resume in a task after the next paint, outside the animation callback.
  if(!document.hidden)return new Promise<void>(resolve=>{
    requestAnimationFrame(()=>setTimeout(resolve,0))
  })
}
