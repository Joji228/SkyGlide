import {Pilot} from './sim'
import type {Recorder} from './recorder'
import {mapName} from './course'
import {gear} from './career'

const get=(id:string)=>document.getElementById(id)!
const stamp=(n:number)=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
export function playback(tape:Recorder,draw:(pose:Pilot,dt:number,angle:number,playing:boolean)=>void,exit:()=>void){
  const panel=get('playback'),seek=get('seek') as HTMLInputElement
  const pose=new Pilot(),angles=['Chase','Wide','Overhead'],rates=[1,2,4,.5]
  let playing=true,t=0,rate=0,angle=0
  function render(dt:number){
    tape.read(t,pose)
    draw(pose,dt,angle,playing)
    get('replaySpeed').textContent=Math.round(pose.airspeed*3.6)+' km/h'
    get('playTime').textContent=stamp(t)+' / '+stamp(tape.duration)
    seek.value=String(t)
    get('playPause').textContent=playing?'Pause':t>=tape.duration?'Replay':'Play'
  }
  function toggle(){
    if(t>=tape.duration)t=0
    playing=!playing;render(0)
  }
  function close(){
    panel.hidden=true;get('shade').hidden=get('hud').hidden=false
    exit()
  }
  function pause(){
    if(!panel.hidden&&playing){playing=false;render(0)}
  }
  window.addEventListener('blur',pause)
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
  get('playPause').onclick=toggle
  get('rate').onclick=()=>{
    rate=(rate+1)%rates.length
    get('rate').textContent=rates[rate]+'×'
  }
  get('angle').onclick=()=>{
    angle=(angle+1)%angles.length
    get('angle').textContent=angles[angle]
    render(0)
  }
  get('exitReplay').onclick=close
  seek.oninput=()=>{t=Number(seek.value);playing=false;render(0)}
  return {
    get active(){return !panel.hidden},
    start(){
      t=angle=rate=0;playing=true
      panel.hidden=false;get('shade').hidden=get('hud').hidden=true
      get('replayName').textContent=mapName+' / '+gear(tape.frames[0].suit).name
      get('angle').textContent=angles[0];get('rate').textContent='1×'
      seek.max=String(tape.duration)
      get('playPause').focus();render(0)
    },
    tick(dt:number){
      if(!playing&&dt)return
      t=Math.min(tape.duration,t+rates[rate]*dt)
      if(t>=tape.duration)playing=false
      render(dt)
    },close,toggle,pause
  }
}
