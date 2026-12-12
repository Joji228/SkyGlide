import {leftLine} from './course.ts'
import * as T from 'three'
import {Pilot} from './sim'
import {chooseSuit,estimate,gear,money,rig,suits,testSuit,tune,tracks,installed,capacity,challenges,type Career,type Track} from './career'
import {brakeSink,diveReduction,openingTime,pitchResponse,sprintSpeed} from './gear'
import './shop.css'
import {setups} from './conditions'
import {equip,type Journal} from './journal'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const symbols={
  pitchKit:'M2 14l20-8-7 12-4-5z M3 9V4m0 0 4 2 M3 4l-2 4',
  tuning:'M2 5l10 4 10-4-4 9-6 5-6-5z M12 9v10 M3 9l9 5 9-5',
  boots:'M4 3h7l1 7 4 4 5 1v5H3v-6l2-4z M4 17h17 M10 10l3-1 M12 13l3-1',
  diveKit:'M3 4l9 7 9-7 M3 11l9 7 9-7',
  slider:'M2 12a10 9 0 0 1 20 0q-2-2-5 0-5-3-10 0-3-2-5 0z M2 12l9 9h2l9-9 M7 12l4 9m2 0 4-9',
  brakes:'M3 3l5 13h8l5-13 M6 11h12 M8 16v5m8-5v5'
}
function performanceStat(key:Track['key'],level:number,suit:number){
  switch(key){
    case 'pitchKit':return Math.round(pitchResponse(level)*100)+'% response'
    case 'tuning':return estimate(suit,level).toLocaleString()+' m'
    case 'boots':return (sprintSpeed(level)*3.6).toFixed(1)+' km/h'
    case 'diveKit':return Math.round(100*(1-diveReduction(level)))+'% drag'
    case 'slider':return openingTime(level).toFixed(2)+' s'
    case 'brakes':return brakeSink(level).toFixed(2)+' m/s'
  }
}

// Use the actual avatar and the existing WebGL context. This scene renders
// only on a selection, resize or drag. No second set of textures is needed.
export function createShop(renderer:T.WebGLRenderer,hero:T.Scene,model:(p:Pilot,time:number)=>void,
  career:Career,log:Journal,save:()=>boolean,close:(trial:boolean)=>void,onPurchase:()=>void){
  const shop=get('shop'),stage=get('studio'),list=get('catalogue')
  const preview=Object.assign(new Pilot(),{clock:20,y:0,z:0,clear:100,airspeed:54,speed:51,sink:17,
    lift:1,left:.93,right:.93,tail:.93,travel:10})
  preview.mode='fly'
  const lens=new T.PerspectiveCamera(33,1,.1,15)
  const lights=new T.Group()
  const key=new T.DirectionalLight(0xfff6e5,2.4),rim=new T.DirectionalLight(0xc9ebff,1.4)
  key.position.set(3,4,2);rim.position.set(-2,1,-3)
  lights.add(key,rim,new T.HemisphereLight(0xeaf5ff,0xaac7dd,1.55))
  const backdrop=new T.Color('#101e29')
  let setup=log.setup,selected=0,upgrade=0,goal=0,angle=0,tilt=1.19
  type Page='setup'|'suits'|'parts'|'goals'
  let page:Page='suits'
  let drag:number|undefined,prevX=0,prevY=0
  function resetView(){
    const key=page==='parts'?tracks[upgrade].key:'tuning'
    const canopy=key==='slider'||key==='brakes',running=key==='boots'
    preview.mode=canopy?'chute':running?'walk':'fly'
    preview.opening=canopy?1:0
    preview.trim=key==='brakes'?-1:key==='pitchKit'?-.75:key==='diveKit'?.9:0
    preview.canopyPitch=preview.trim<0?-.17:0
    preview.motion=preview.run=running?1:0
    preview.push=running?6:0
    preview.stride=1.98
    preview.left=preview.right=preview.tail=canopy||running?0:.93
    angle=running?1.24:canopy?.34:key==='pitchKit'?1.36:key==='diveKit'?.81:0
    tilt=running?.08:canopy?.27:key==='pitchKit'?.31:key==='diveKit'?.62:1.19
  }
  function render(){
    if(shop.hidden)return
    const box=stage.getBoundingClientRect()
    if(!box.width||!box.height)return
    const compact=box.height<360
    const height=box.height-(compact?70:0)
    if(height<=0)return
    lens.aspect=box.width/height
    const canopy=preview.mode==='chute',running=preview.mode==='walk'
    const center=canopy?2.95:running?.94:0
    const dist=(canopy?16.8:running?4.05:4.26)/Math.min(1,lens.aspect)
    lens.far=Math.max(15,dist+7)
    lens.updateProjectionMatrix()
    lens.position.set(dist*Math.cos(tilt)*Math.sin(angle),center+dist*Math.sin(tilt),dist*Math.cos(tilt)*Math.cos(angle))
    lens.lookAt(0,center,0)
    preview.suit=selected
    preview.paint=log.paint
    model(preview,0)
    renderer.setViewport(box.left,innerHeight-box.bottom+(compact?25:0),box.width,height)
    renderer.render(hero,lens)
    renderer.setViewport(0,0,innerWidth,innerHeight)
  }
  function frame(){
    get('shopMessage').textContent=''
    get('balance').textContent=money(career.credits)
    get('edition').textContent=gear(selected).style
    get('modelName').textContent=gear(selected).name
    const description=get('shopDescription')
    const parts=page==='parts',goals=page==='goals'
    const track=tracks[upgrade],level=career[track.key],task=challenges[goal]
    const action=button('purchase'),trial=button('trial')
    trial.hidden=page!=='suits'||career.highest>=testSuit
    for(const id of ['suits','parts','setup','goals'])get(id+'Tab').setAttribute('aria-pressed',String(page===id))
    get('partsCount').textContent=installed(career)+'/'+capacity
    get('shopNote').textContent=goals?'Land to collect each reward once. All challenges are active, even without a pin.':
      parts?'Upgrades work on all your suits. Practice flights use no upgrades.':
      'First parachute jump +$40. Land to double distance pay and keep bonuses.'
    const item=parts?track.items[level]:gear(selected)
    const owned=!parts&&selected<=career.highest
    const locked=parts?career.highest<0:selected>career.highest+1
    const price=owned||!item?0:item.price
    const short=price-career.credits
    action.disabled=!item||locked||short>0||(!parts&&selected===career.equipped)
    action.textContent=!item?'Fully upgraded':locked?'Unlock '+(parts?suits[0]:suits[selected-1]).name+' first':
      owned?(action.disabled?'Equipped':'Equip '+item.name):short>0?'Earn '+money(short)+' more':
      (parts?'Install ':'Buy & equip · ')+(parts?item.name+' · ':'')+money(price)
    list.replaceChildren()
    const stat=document.createElement('strong')
    if(page==='setup'){
      const option=setups[setup],owned=!!(log.owned&(1<<setup))
      get('shopNote').textContent='Equip one setup at a time. Your upgrades stay installed. Earn new colours in the flight log.'
      stat.textContent=option.name
      description.textContent=option.info
      action.disabled=career.highest<0||setup===log.setup||!owned&&career.credits<option.price
      action.textContent=career.highest<0?'Buy a suit first':setup===log.setup?'Equipped':owned?'Equip '+option.name:
        action.disabled?'Earn '+money(option.price-career.credits)+' more':'Buy & equip · '+money(option.price)
      setups.forEach((s,i)=>{
        const row=document.createElement('button')
        row.className='rackRow mod'
        row.id='setup'+i
        row.setAttribute('aria-pressed',String(setup===i))
        row.innerHTML='<span class="rank">0'+i+'</span><span>'+s.name+'</span><b>'+
          (log.setup===i?'Equipped':log.owned&(1<<i)?'Owned':money(s.price))+'</b>'
        row.onclick=()=>{setup=i;frame();render();button('setup'+i).focus({preventScroll:true})}
        list.append(row)
      })
    }else if(goals){
      const complete=!!(career.badges&(1<<goal))
      action.disabled=complete
      action.textContent=complete?'Reward collected':career.pin===goal?'Hide during flight':'Show during flight'
      stat.textContent=task.name+' · '+money(task.prize)
      description.textContent=task.goal
      challenges.forEach((c,i)=>{
        const done=!!(career.badges&(1<<i))
        const row=document.createElement('button')
        row.className='rackRow mod mission'+(done?' complete':'')
        row.id='goal'+i
        row.setAttribute('aria-pressed',String(goal===i))
        row.innerHTML='<span class="rank">'+(done?'✓':String(i+1).padStart(2,'0'))+'</span><span>'+c.name+'</span><b>'+
          (done?'Paid':career.pin===i?'Pinned':'+'+money(c.prize))+'</b>'
        row.onclick=()=>{goal=i;frame();render();button('goal'+i).focus({preventScroll:true})}
        list.append(row)
      })
    }else if(parts){
      const metric=(n:number)=>performanceStat(track.key,n,selected)
      description.textContent=track.effect+(track.key==='tuning'?' · '+leftLine+' estimate':'')
      stat.textContent=metric(level)+(item?' → '+metric(level+1):' · Max level')
      tracks.forEach((t,i)=>{
        const rank=career[t.key],next=t.items[rank]
        const row=document.createElement('button')
        row.className='rackRow mod'
        row.id='part'+i
        row.setAttribute('aria-pressed',String(i===upgrade))
        row.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+symbols[t.key]+'"/></svg>'+
          '<span>'+t.name+'<small>'+(next?.name??'Fully upgraded')+'</small></span><span class="levels" aria-label="Level '+rank+' of '+t.items.length+'">'+
          t.items.map((_,n)=>'<i class="'+(n<rank?'filled':'')+'"></i>').join('')+'</span><b>'+(next?money(next.price):'Max')+'</b>'
        row.onclick=()=>{upgrade=i;resetView();frame();render();button('part'+i).focus({preventScroll:true})}
        list.append(row)
      })
    }else{
      description.textContent=gear(selected).description
      if(selected>=0){
        const current=estimate(selected,career.tuning)
        const compare=career.equipped>=0?current-estimate(career.equipped,career.tuning):0
        stat.textContent=leftLine+' · '+current.toLocaleString()+' m stock setup'+
          (compare?'  ('+(compare>0?'+':'')+compare.toLocaleString()+' m)':'')
      }
      ;[rig,...suits].forEach((s,index)=>{
        const i=index-1
        const row=document.createElement('button')
        row.className='rackRow'
        row.id='suit'+i
        row.style.setProperty('--swatch',s.color)
        row.setAttribute('aria-pressed',String(i===selected))
        row.innerHTML='<svg viewBox="0 0 42 36" aria-hidden="true"><path fill="currentColor" d="M1 9 16 3 21 9 26 3 41 9 35 21 30 18 32 33 21 29 10 33 12 18 7 21Z"/><path fill="#10212a" d="m16 3 5 6 5-6-2 17-3 5-3-5Z"/><path fill="#fff" d="m3 13 12 8-2 2-9-7zm36 0-12 8 2 2 9-7z"/></svg>'+
          '<span>'+s.name+'</span><b>'+(i===career.equipped?'Equipped':i<=career.highest?'Owned':money(s.price))+'</b>'
        if(i===-1)row.querySelector('svg')!.innerHTML='<path fill="currentColor" d="M2 16a19 16 0 0 1 38 0q-5-5-10 0-9-5-18 0-5-5-10 0"/><path stroke="currentColor" fill="none" stroke-width="2" d="m3 16 16 16h4l16-16m-27 0 7 16m4 0 7-16"/>'
        row.onclick=()=>{selected=i;frame();render();button('suit'+i).focus({preventScroll:true})}
        list.append(row)
      })
    }
    if(stat.textContent)description.prepend(stat)
  }
  function tab(value:Page){
    page=value
    resetView()
    selected=value==='suits'?(career.highest<0&&career.credits>=suits[0].price?0:career.equipped):
      Math.max(0,career.equipped<0?career.highest:career.equipped)
    frame();render()
  }
  button('suitsTab').onclick=()=>tab('suits')
  button('partsTab').onclick=()=>tab('parts')
  button('setupTab').onclick=()=>{setup=log.setup;tab('setup')}
  button('goalsTab').onclick=()=>tab('goals')
  button('purchase').onclick=()=>{
    const balance=career.credits
    let message=''
    if(page==='setup'){
      if(!equip(log,career,setup))return
      message=setups[setup].name+' equipped'
    }else if(page==='goals'){
      career.pin=career.pin===goal?-1:goal
      message=career.pin<0?'Pin removed':challenges[goal].name+' pinned'
    }else if(page==='parts'){
      const track=tracks[upgrade]
      if(!tune(career,track))return
      message=track.items[career[track.key]-1].name+' installed'
    }else{
      if(!chooseSuit(career,selected))return
      message=gear(selected).name+' equipped'
    }
    if(career.credits<balance)onPurchase()
    const persistent=save()
    frame()
    if(button('purchase').disabled)button(page==='setup'?'setup'+setup:page==='parts'?'part'+upgrade:'suit'+selected).focus({preventScroll:true})
    get('shopMessage').textContent=persistent?message:'Saved for this session only'
    render()
  }
  stage.onpointerdown=e=>{
    if(drag!==undefined||button('rotateSuit').contains(e.target as Node))return
    drag=e.pointerId;prevX=e.clientX;prevY=e.clientY
    stage.setPointerCapture(drag)
  }
  stage.onpointermove=e=>{
    if(drag!==e.pointerId)return
    angle-=(e.clientX-prevX)*.017
    tilt=T.MathUtils.clamp(tilt+(e.clientY-prevY)*.009,-.9,1.53)
    prevX=e.clientX;prevY=e.clientY
    render()
  }
  stage.onlostpointercapture=e=>{if(e.pointerId===drag)drag=undefined}
  button('rotateSuit').onclick=()=>{angle+=Math.PI/2;tilt=.72;render()}
  function leave(trial=false){
    shop.hidden=true
    hero.remove(lights)
    hero.background=null
    document.body.classList.remove('shopping')
    close(trial)
  }
  button('exitShop').onclick=()=>leave()
  button('trial').onclick=()=>leave(true)
  shop.onscroll=render
  document.addEventListener('keydown',e=>{
    if(shop.hidden)return
    if(e.key==='Escape'||e.code==='KeyG'){e.preventDefault();e.stopPropagation();if(!e.repeat)leave()}
    if(e.key==='Tab'){
      const options=Array.from(shop.querySelectorAll<HTMLButtonElement>('button:not([disabled]):not([hidden])'))
      const i=options.indexOf(document.activeElement as HTMLButtonElement)
      e.preventDefault()
      options[(i+(e.shiftKey?-1:1)+options.length)%options.length].focus()
    }
  })
  return {
    render,
    open(){
      hero.add(lights);hero.background=backdrop
      get('shopMessage').textContent=''
      document.body.classList.add('shopping')
      shop.hidden=false
      shop.scrollTop=0
      upgrade=0;goal=career.pin>=0?career.pin:Math.max(0,challenges.findIndex((_,i)=>!(career.badges&(1<<i))))
      tab('suits')
      // The summit shadow pass can still own the previous fabric buffers
      // for one render. Refresh once after switching to the spread pose.
      render()
      button('exitShop').focus({preventScroll:true})
    }
  }
}
