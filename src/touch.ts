import type {Pilot} from './sim'
import {clamp} from './land'

export const touchDevice=matchMedia('(pointer:coarse)').matches||
  (navigator.maxTouchPoints>0&&!matchMedia('(hover:hover)').matches)

// Separate captures let one thumb keep steering as the other deploys,
// brakes or leaves the edge of a button. No pointer owns two controls.
export function touchControls(canvas:HTMLCanvasElement, pilot:()=>Pilot, launch:()=>void,
  activate:()=>void, look:(dx:number,dy:number)=>void, sound:()=>void){
  const stick=document.getElementById('stick')!,thumb=document.getElementById('thumb')!
  const main=document.getElementById('padAction') as HTMLButtonElement
  const aux=document.getElementById('padHold') as HTMLButtonElement
  const tuck=document.getElementById('padTuck') as HTMLButtonElement
  const pad=document.getElementById('touchPad')!
  const hud=document.getElementById('hud')!
  const state={active:touchDevice,x:0,y:0,run:false,dive:false,tuck:false,brake:false,gain:1,reset,phase}
  let axis=-1,hold=-1,fold=-1,brake=-1,camera=-1
  let cx=0,cy=0,reach=1,lastX=0,lastY=0
  document.body.classList.toggle('touch',state.active)
  const live=()=>!hud.inert&&pilot().mode!=='end'&&document.getElementById('shop')!.hidden
  addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch')return
    if(!state.active){
      state.active=true
      document.body.classList.add('touch')
      activate()
    }
    if(live())sound()
  },true)
  // Mobile browsers may only unlock Web Audio at the end of the gesture.
  addEventListener('pointerup',e=>{if(e.pointerType==='touch'&&live())sound()},true)
  pad.oncontextmenu=e=>e.preventDefault()
  // Flight controls use pointer events. Suppress the synthetic tap a
  // browser can send to Fly again when Brake disappears at touchdown.
  pad.addEventListener('touchstart',e=>e.preventDefault(),{passive:false})
  canvas.oncontextmenu=e=>{if(state.active)e.preventDefault()}

  function phase(p:Pilot){
    pad.dataset.mode=p.mode
    tuck.hidden=p.mode!=='fly'||p.suit<0
    if(tuck.hidden)releaseTuck()
    main.hidden=p.mode==='walk'
    main.disabled=p.mode==='fly'&&!p.canDeploy
    main.querySelector('span')!.textContent=p.mode==='fly'?'Deploy':'Brake'
    aux.querySelector('span')!.textContent=p.mode==='walk'?'Run':'Dive'
  }
  function recenter(){
    state.x=state.y=0;axis=-1
    stick.classList.remove('held')
    thumb.style.transform=''
  }
  function releaseHold(){
    hold=-1;state.run=state.dive=false
    aux.classList.remove('held')
  }
  function releaseTuck(){
    fold=-1;state.tuck=false
    tuck.classList.remove('held')
  }
  function releaseBrake(){
    brake=-1;state.brake=false
    main.classList.remove('held')
  }
  function reset(keepStick=false){
    if(!keepStick)recenter()
    else state.y=0
    releaseBrake();releaseHold();releaseTuck();camera=-1
  }
  function capture(node:HTMLElement,e:PointerEvent){
    node.setPointerCapture(e.pointerId)
    node.classList.add('held')
    e.preventDefault()
  }
  function move(e:PointerEvent){
    if(e.pointerId!==axis)return
    const dx=e.clientX-cx,dy=cy-e.clientY
    const magnitude=Math.hypot(dx,dy)
    const scale=1/Math.max(reach,magnitude)
    thumb.style.transform='translate3d('+dx*scale*reach+'px,'+(-dy*scale*reach)+'px,0)'
    // A soft centre and a narrow dead zone along each axis prevent an
    // unintended dive during a bank and let players walk straight ahead.
    const control=(v:number)=>Math.sign(v)*clamp((Math.abs(v*scale)-.135)*state.gain/.78)
    state.x=control(dx);state.y=control(dy)
  }
  stick.onpointerdown=e=>{
    if(axis!==-1||!live())return
    const rect=stick.getBoundingClientRect()
    cx=rect.left+rect.width/2;cy=rect.top+rect.height/2;reach=rect.width*.31
    axis=e.pointerId
    capture(stick,e);move(e)
  }
  stick.onpointermove=move
  stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{
    if(axis===e.pointerId)recenter()
  }
  aux.onpointerdown=e=>{
    if(hold!==-1||!live())return
    hold=e.pointerId
    capture(aux,e)
    state.run=pilot().mode==='walk'
    state.dive=!state.run
  }
  aux.onpointerup=aux.onpointercancel=aux.onlostpointercapture=e=>{
    if(hold===e.pointerId)releaseHold()
  }
  tuck.onpointerdown=e=>{
    if(tuck.hidden||fold!==-1||!live())return
    fold=e.pointerId;state.tuck=true
    capture(tuck,e)
  }
  tuck.onpointerup=tuck.onpointercancel=tuck.onlostpointercapture=e=>{
    if(fold===e.pointerId)releaseTuck()
  }
  main.onpointerdown=e=>{
    if(main.disabled||!live())return
    if(pilot().mode==='chute'){
      if(brake!==-1)return
      brake=e.pointerId;state.brake=true;capture(main,e)
    }else{
      e.preventDefault()
      launch()
    }
  }
  main.onpointerup=main.onpointercancel=main.onlostpointercapture=e=>{
    if(brake===e.pointerId)releaseBrake()
  }
  canvas.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'||!live()||camera!==-1||pilot().mode!=='walk')return
    camera=e.pointerId;lastX=e.clientX;lastY=e.clientY
    canvas.setPointerCapture(camera)
  })
  canvas.addEventListener('pointermove',e=>{
    if(camera!==e.pointerId||pilot().mode!=='walk')return
    look(e.clientX-lastX,e.clientY-lastY)
    lastX=e.clientX;lastY=e.clientY
  })
  canvas.addEventListener('lostpointercapture',e=>{if(e.pointerId===camera)camera=-1})
  return state
}
