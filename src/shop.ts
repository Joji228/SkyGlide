import * as T from 'three'
import {Pilot} from './sim'
import {chooseSuit,estimate,gear,money,rig,suits,testSuit,tune,upgrades,type Career} from './career'
import './shop.css'

const get=(id:string)=>document.getElementById(id)!
const button=(id:string)=>get(id) as HTMLButtonElement
const ordinal=(n:number)=>String(n+1).padStart(2,'0')

// Use the actual avatar and the existing WebGL context. This scene renders
// only on a selection, resize or drag. No second set of textures is needed.
export function createShop(renderer:T.WebGLRenderer,hero:T.Scene,model:(p:Pilot,time:number)=>void,
  career:Career,save:()=>boolean,close:(trial:boolean)=>void,onPurchase:()=>void){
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
  let selected=0,parts=false,angle=0,tilt=1.19
  let drag:number|undefined,prevX=0,prevY=0
  function render(){
    if(shop.hidden)return
    const box=stage.getBoundingClientRect()
    if(!box.width||!box.height)return
    const compact=box.height<360
    const height=box.height-(compact?70:0)
    if(height<=0)return
    lens.aspect=box.width/height
    const dist=4.26/Math.min(1,lens.aspect)
    lens.far=Math.max(15,dist+3)
    lens.updateProjectionMatrix()
    lens.position.set(dist*Math.cos(tilt)*Math.sin(angle),dist*Math.sin(tilt),dist*Math.cos(tilt)*Math.cos(angle))
    lens.lookAt(0,0,0)
    preview.suit=selected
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
    description.textContent=parts?'Each upgrade cuts drag on all owned and future wingsuits.':gear(selected).description
    if(selected>=0){
      const current=estimate(selected,career.tuning)
      const compare=parts&&career.tuning<upgrades.length?estimate(selected,career.tuning+1)-current:
        !parts&&career.equipped>=0?current-estimate(career.equipped,career.tuning):0
      const stat=document.createElement('strong')
      stat.textContent='West bowl estimate · '+current.toLocaleString()+' m'+
        (compare?'  ('+(compare>0?'+':'')+compare.toLocaleString()+' m'+(parts?' next':'')+')':'')
      description.prepend(stat)
    }
    get('suitsTab').setAttribute('aria-pressed',String(!parts))
    get('partsTab').setAttribute('aria-pressed',String(parts))
    get('partsCount').textContent=career.tuning+'/'+upgrades.length
    const action=button('purchase')
    const trial=button('trial')
    trial.hidden=career.highest>=testSuit
    const item=parts?upgrades[career.tuning]:gear(selected)
    const owned=!parts&&selected<=career.highest
    const locked=parts?career.highest<0:selected>career.highest+1
    const price=owned||!item?0:item.price
    const short=price-career.credits
    action.disabled=!item||locked||short>0||(!parts&&selected===career.equipped)
    action.textContent=!item?'Fully upgraded':locked?'Unlock '+(parts?suits[0]:suits[selected-1]).name+' first':
      owned?(action.disabled?'Equipped':'Equip '+item.name):short>0?'Earn '+money(short)+' more':
      (parts?'Install ':'Buy & equip · ')+(parts?item.name+' · ':'')+money(price)
    list.replaceChildren()
    if(parts){
      upgrades.forEach((u,i)=>{
        const row=document.createElement('div')
        row.className='rackRow mod'
        row.innerHTML='<span class="rank">'+ordinal(i)+'</span><span>'+u.name+'<small>'+u.description+'</small></span><b>'+
          (i<career.tuning?'Installed':money(u.price))+'</b>'
        if(i===career.tuning)row.classList.add('current')
        list.append(row)
      })
    }else{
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
  }
  function tab(value:boolean){
    parts=value
    selected=!parts&&career.highest<0&&career.credits>=suits[0].price?0:career.equipped
    frame();render()
  }
  button('suitsTab').onclick=()=>tab(false)
  button('partsTab').onclick=()=>tab(true)
  button('purchase').onclick=()=>{
    const balance=career.credits
    if(parts?tune(career):chooseSuit(career,selected)){
      if(career.credits<balance)onPurchase()
      const persistent=save()
      frame()
      if(button('purchase').disabled)button(parts?'partsTab':'suit'+selected).focus({preventScroll:true})
      get('shopMessage').textContent=persistent?(parts?upgrades[career.tuning-1].name+' installed':gear(selected).name+' equipped'):'Saved for this session only'
      render()
    }
  }
  stage.onpointerdown=e=>{
    if(drag!==undefined||button('rotate').contains(e.target as Node))return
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
  button('rotate').onclick=()=>{angle+=Math.PI/2;tilt=.72;render()}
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
      angle=0;tilt=1.19
      hero.add(lights);hero.background=backdrop
      get('shopMessage').textContent=''
      document.body.classList.add('shopping')
      shop.hidden=false
      shop.scrollTop=0
      tab(false)
      // The summit shadow pass can still own the previous fabric buffers
      // for one render. Refresh once after switching to the spread pose.
      render()
      button('exitShop').focus({preventScroll:true})
    }
  }
}
