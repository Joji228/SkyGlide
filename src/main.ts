import {replayBank} from './replay'
import {loading} from './loading'
import {scenery} from './scenery'
import './style.css'
import * as T from 'three'
import {environment} from './world'
import {summit} from './models'
import {avatar} from './pilot'
import {Pilot,freefallCue,damp,step,wrap} from './sim'
import {clamp,surface,mix,smooth} from './land'
import {Wind} from './wind'
import {readCareer,redeem,reward,coursePay,destinations,suits,gear,money,saveKey,testSuit,capacity,installed,equipment,challenges,collect} from './career'
import {Impact,fatal} from './impact'
import {touchControls,touchDevice} from './touch'
import './touch.css'
import './mountains.css'
import {flightBook,localTrack} from './book'
import {makeGhost} from './ghost'
import {calendar,readJournal,logFlight,recordId} from './journal'
import {Recorder,ghostKey,ghostPrefix,type Point} from './recorder'
import {compareFlight,difference,hundredths,sectionKey,sections} from './sections'
import {bonusRadius,closestMeadow,touchdown} from './landing'
import {playback} from './playback'
import {weather,setups,summitWind} from './conditions'
import {mountains,mapId,mapName,approach,landmark,rightLine,olympus,region,rise,bends} from './course.ts'
import {createShop} from './shop'
import './menus.css'

const el=(id:string)=>document.getElementById(id)!
const input=(id:string)=>el(id) as HTMLInputElement
document.title='SkyGlide · '+mapName
const portrait=matchMedia('(orientation: portrait)')
const maps=el('mapSelect') as HTMLDialogElement
el(mapId).setAttribute('aria-current','page')
for(const [id,mountain] of Object.entries(mountains)){
  const card=el(id)
  card.querySelector('small')!.textContent=mountain.country+' · '+mountain.height.toLocaleString('en-US')+' m'
  card.querySelector('strong')!.textContent=mountain.name
  const url=new URL(location.href)
  if(id==='olympus')url.searchParams.delete('map')
  else url.searchParams.set('map',id)
  card.setAttribute('href',url.href)
}
const cameraView=el('cameraView') as HTMLSelectElement
const prefs={quality:touchDevice?0:1,camera:0,swap:false,stickGain:1,mouse:false,muted:false,gain:1,invert:false,steady:false,assist:false,blood:true,hints:true,master:.85,windLevel:.8,effectsLevel:.9,best:0,record:0}
// Save two splits per suit. Switching gear should not make a personal
// target unreachable. The original all-time record remains intact.
const times=Array<number>(suits.length*2).fill(0)
const routeIndex=(pilot:Pilot)=>pilot.suit*2+Number(pilot.line===rightLine)
const levels=['master','windLevel','effectsLevel'] as const
const qualityNames=['LOW','MEDIUM','HIGH']
type Records={best:number,record:number,times:number[]}
const records:Partial<Record<string,Records>>={}
const preferencesKey='skyglide-1'
try{
  const shared=JSON.parse(localStorage.getItem(preferencesKey)||'{}')
  Object.assign(records,shared.records||{kestrel:{best:shared.best,record:shared.record,times:shared.times}})
  const saved={...shared,best:0,record:0,times:[],...records[mapId]}
  if([0,1,2].includes(saved.quality))prefs.quality=saved.quality
  if(Number.isInteger(saved.camera)&&saved.camera>=0&&saved.camera<cameraView.length)prefs.camera=saved.camera
  if(Number.isFinite(saved.stickGain))prefs.stickGain=clamp(saved.stickGain,.6,1.5)
  if(Number.isFinite(saved.gain))prefs.gain=clamp(saved.gain,.3,2.1)
  if(Number.isFinite(saved.record)&&saved.record>0&&saved.record<300)prefs.record=saved.record
  if(Array.isArray(saved.times))times.forEach((_,i)=>{
    const time=saved.times[i]
    if(Number.isFinite(time)&&time>0&&time<300)times[i]=time
  })
  if(Number.isSafeInteger(saved.best)&&saved.best>=0)prefs.best=saved.best
  for(const name of levels)if(Number.isFinite(saved[name]))prefs[name]=clamp(saved[name])
  for(const name of ['mouse','muted','invert','steady','assist','blood','hints','swap'] as const){
    if(typeof saved[name]==='boolean')prefs[name]=saved[name]
  }
}catch{}
const save=()=>{try{
  records[mapId]={best:prefs.best,record:prefs.record,times}
  localStorage.setItem(preferencesKey,JSON.stringify({...prefs,times,records}))
}catch{}}
let rawCareer=null
try{rawCareer=localStorage.getItem(saveKey)}catch{}
const career=readCareer(rawCareer)
const journal=readJournal(rawCareer)
const tape=new Recorder()
let flightDay=calendar(),track:Point[]=[],lastSky=-1
function forecast(){
  if(journal.forecast<weather.length)return journal.forecast
  if(lastSky<0)return Math.floor(Math.random()*weather.length)
  const choice=Math.floor(Math.random()*(weather.length-1))
  return choice>=lastSky?choice+1:choice
}
function saveCareer(){
  try{localStorage.setItem(saveKey,JSON.stringify({...career,journal}));return true}catch{return false}
}
await loading(56,'Starting graphics')
let renderer:T.WebGLRenderer
try{
  renderer=new T.WebGLRenderer({antialias:!touchDevice,powerPreference:'high-performance'})
}catch(err){
  el('load').innerHTML='WebGL 2 unavailable. Enable browser hardware acceleration and reload.'
  throw err
}
const canvas=renderer.domElement
el('game').prepend(canvas)
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();pause();el('load').hidden=false;el('load').textContent='Graphics interrupted. Restoring…'})
canvas.addEventListener('webglcontextrestored',()=>location.reload())
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1,.075,23500)
renderer.shadowMap.type=T.PCFSoftShadowMap
const hero=new T.Scene()
scene.add(hero)
await loading(60,'Building the mountain')
const world=environment(scene)
await loading(75,'Preparing pilot and equipment')
const model=avatar(hero),deck=summit(scene)
const animateScenery=scenery(scene)
const ghost=makeGhost(scene)
const wind=new Wind(),impact=new Impact(scene,hero)
function resetImpact(){
  impact.reset()
  document.body.classList.remove('crashed')
  el('strike').hidden=true
}
function equippedPilot(trial=false){
  const suit=trial?testSuit:career.equipped
  return Object.assign(new Pilot(),trial?{}:equipment(career),{suit,
    setup:trial||suit<0?0:journal.setup,paint:trial?0:journal.paint,weather:trial?0:forecast()})
}
let p=equippedPilot(),paused=false,view=0,tilt=.168,mouseX=0,mouseY=0,drag=false
let testFlight=false,returnToPause=false
let clock=0,acc=0,last=0,fps=0,lastFps=0,frames=0,display='',elapsed=0
let scripted=0
let takeoffZ=0,takeoffYaw=0
let syncGPU=false
const gl=renderer.getContext(),pixel=new Uint8Array(4)
const prior=new Pilot(),pose=new Pilot()
const interpolated=['x','y','z','yaw','headYaw','heading','roll','stride','motion','clock','opening','run','trim','tuck','left','right','tail','travel','rollRate','buffet','canopyPitch','canopyRoll','swing'] as const
const keys=new Set<string>()
const aim=new T.Vector3(),eye=new T.Vector3(),dir=new T.Vector3()
const touch=touchControls(canvas,()=>p,launch,()=>{
  release();display='';settings();resize()
},(dx,dy)=>{
  view+=dx*.007;tilt=clamp(tilt+dy*.006,-.22,1.08)
},()=>{if(!prefs.muted)wind.start()})
const shop=createShop(renderer,hero,model,career,journal,saveCareer,closeShop,()=>{
  if(!prefs.muted)wind.purchase()
})
let returnFromBook=false
const book=flightBook(journal,tape,()=>p,saveCareer,()=>{
  if(p.mode==='walk'){
    p.paint=journal.paint
    if(journal.forecast!==weather.length)p.weather=journal.forecast
    display='';draw(0)
  }
  if(p.suit>=0&&!testFlight)track=journal.ghost?localTrack(p.suit):[]
})
function openBook(page:string){
  if(impact.playing||book.modal.open)return
  returnFromBook=!paused&&p.mode!=='end'
  paused=true;clear();release();wind.update(p,true)
  book.show(page)
}
book.modal.onclose=()=>{
  if(returnFromBook)resume()
  else if(p.mode==='end')paused=false
}
el('log').onclick=el('forecast').onclick=()=>openBook('conditions')
el('menuLog').onclick=()=>openBook(p.mode==='end'?'routes':'records')
const movie=playback(tape,drawReplay,()=>{
  wind.update(p,true)
  el('watch').focus()
})
function openShop(){
  if(impact.playing||!el('shop').hidden||p.mode!=='walk'&&p.mode!=='end')return
  resetImpact()
  el('codeStatus').textContent=''
  returnToPause=paused
  paused=true;clear();release();wind.update(p,true)
  shop.open()
}
function closeShop(trial:boolean){
  if(trial){restart(true);return}
  paused=returnToPause
  if(p.mode==='walk'){
    testFlight=false
    Object.assign(p,equipment(career),{suit:career.equipped,setup:career.equipped<0?0:journal.setup,paint:journal.paint})
    Object.assign(prior,p)
  }
  display=''
  draw(0)
  if(paused||p.mode==='end'){
    updateMenuBalance()
    if(p.mode==='walk')el('tag').textContent=mapName+' · '+gear(p.suit).name
    el('menuShop').focus()
  }else resume()
}
function resize(){
  if(!innerWidth||!innerHeight||portrait.matches)return
  camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix()
  // Phone pixel ratios can exceed 3. Keep the 3D framebuffer within
  // a per-preset pixel budget while HTML controls stay at native resolution.
  const q=prefs.quality
  const scale=touch.active?Math.min(devicePixelRatio,[1.35,1.8,2.5][q],
    Math.sqrt([640000,1190000,2073600][q]/(innerWidth*innerHeight))):
    Math.min(1.5,devicePixelRatio)*[.75,1,1][q]
  renderer.setDrawingBufferSize(innerWidth,innerHeight,scale)
  renderer.shadowMap.enabled=prefs.quality!==0
  if(movie.active){movie.tick(0);return}
  if(!el('shop').hidden){shop.render();return}
  // Changing the drawing buffer clears it, even when the game clock is stopped.
  if(paused||p.mode==='end'){
    world(camera,prefs.quality,p.mode==='walk',clock,p.weather)
    renderer.render(scene,camera)
  }
}
resize()
addEventListener('resize',resize)
screen.orientation?.addEventListener('change',()=>touch.reset())
if(!document.fullscreenEnabled)el('screen').hidden=el('rotate').hidden=true
async function lockLandscape(){
  if(!touch.active)return
  try{
    const orientation=screen.orientation as ScreenOrientation & {lock?:(mode:string)=>Promise<void>}
    await orientation?.lock?.('landscape')
  }catch{/* Safari and windowed tabs can require manual rotation. */}
}
function orientationChanged(){
  el('game').inert=portrait.matches
  if(portrait.matches){
    movie.pause()
    if(maps.open)maps.close()
    if(book.modal.open)book.modal.close()
    clear();release();wind.update(p,true)
  }else{
    last=lastFps=performance.now();frames=0;resize()
  }
}
portrait.addEventListener('change',orientationChanged)
el('game').inert=portrait.matches
void lockLandscape()
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement)void lockLandscape()})
el('rotate').onclick=()=>{if(document.fullscreenElement)void lockLandscape();else fullscreen()}
let returnToGame=false
el('maps').onclick=el('menuMaps').onclick=()=>{
  returnToGame=!paused&&p.mode!=='end'
  paused=true;clear();release();wind.update(p,true)
  maps.showModal()
}
el('closeMaps').onclick=el(mapId).onclick=e=>{e.preventDefault();maps.close()}
maps.onclose=()=>{if(returnToGame)resume();else if(p.mode==='end')paused=false}
function clear(launching=false){
  // A held sprint key can carry into the tuck, but W must not start a dive.
  const left=launching&&keys.has('ShiftLeft'),right=launching&&keys.has('ShiftRight')
  releaseSteering();touch.reset(launching);acc=0
  if(left)keys.add('ShiftLeft')
  if(right)keys.add('ShiftRight')
}
function setQuality(q:number){
  if(q===prefs.quality)return
  prefs.quality=q;resize();settings();save()
  el('fps').textContent=qualityNames[q]
}
function syncCamera(){
  cameraView.selectedIndex=prefs.camera
  const cameraLabel='Change camera (C) · '+cameraView.options[prefs.camera].text
  el('cameraButton').title=cameraLabel
  el('cameraButton').setAttribute('aria-label',cameraLabel)
}
function settings(){
  syncCamera()
  for(const [id,value] of [['quality',prefs.quality],['steer',Number(prefs.mouse)]] as const){
    Array.from(el(id).children).forEach((btn,i)=>btn.setAttribute('aria-pressed',String(value===i)))
  }
  wind.setLevels(prefs.muted?0:prefs.master,prefs.windLevel,prefs.effectsLevel)
  for(const name of levels){
    const value=Math.round(prefs[name]*100)
    input(name).value=String(value)
    input(name).nextElementSibling!.textContent=value+'%'
  }
  for(const name of ['blood','hints','muted'] as const)input(name).checked=prefs[name]
  el('hint').hidden=!prefs.hints
  document.body.classList.toggle('swapped',prefs.swap)
  input('swap').checked=prefs.swap
  touch.gain=prefs.stickGain
  input('stickGain').value=String(prefs.stickGain)
  input('stickGain').nextElementSibling!.textContent=Math.round(prefs.stickGain*100)+'%'
  input('motion').checked=prefs.steady;input('assist').checked=prefs.assist
  input('gain').nextElementSibling!.textContent=Math.round(prefs.gain*100)+'%'
  input('gain').value=String(prefs.gain);input('invert').checked=prefs.invert
  el('sound').setAttribute('d',prefs.muted?'M16 9l6 6m-6 0 6-6':'M15 8q4 4 0 8m3-11q7 7 0 14')
  el('audio').setAttribute('aria-pressed',String(!prefs.muted))
}
let captured=false,lockPending=false,dragOnly=!canvas.requestPointerLock
function release(){
  if(captured)display=''
  captured=false
  if(document.pointerLockElement===canvas)document.exitPointerLock()
}
function wantsMouse(){
  return !touch.active&&!paused&&!portrait.matches&&
    (p.mode==='walk'||prefs.mouse&&(p.mode==='fly'||p.mode==='chute'))
}
document.addEventListener('pointerlockchange',()=>{
  lockPending=false
  if(document.pointerLockElement===canvas){
    if(!wantsMouse())release()
    else {captured=true;dragOnly=false;display=''}
  }else if(captured){
    // Escape may be consumed by the browser without sending a key event.
    captured=false;display=''
    pause()
  }
})
function lockFailed(){
  lockPending=false
  dragOnly=true
  display=''
}
document.addEventListener('pointerlockerror',lockFailed)
function capture(){
  if(!wantsMouse()||lockPending||!canvas.requestPointerLock||document.pointerLockElement===canvas)return
  lockPending=true
  try{canvas.requestPointerLock()?.catch(lockFailed)}catch{lockFailed()}
}
let resultTitle='',resultDetails=''
function updateMenuBalance(){
  el('menuBalance').textContent=money(career.credits)
  el('careerFlights').textContent=journal.flights.toLocaleString()
  el('careerSuits').textContent=(career.highest+1)+' / '+suits.length
  el('careerUpgrades').textContent=installed(career)+' / '+capacity
  const ready=career.highest<0&&career.credits>=suits[0].price
  el('menuShop').querySelector('span')!.textContent=ready?'First suit':'Suit shop'
  const starter=el('starterTip')
  if(starter)starter.hidden=!ready
}
function showMenu(results:boolean){
  const ended=p.mode==='end'
  el('result').hidden=el('resultSettings').hidden=el('watch').hidden=!results
  el('settings').hidden=el('resume').hidden=results
  el('restart').hidden=ended&&!results
  el('restart').classList.toggle('primary',results)
  el('restart').textContent=results?'Fly again':'Return to summit'
  el('resume').querySelector('span')!.textContent=ended?'Back to results':'Resume'
  el('menuShop').hidden=!ended&&p.mode!=='walk'
  el('modalName').textContent=results?resultTitle:ended?'Settings':'Paused'
  el('tag').textContent=results?resultDetails:mapName+' · '+gear(p.suit).name
  updateMenuBalance()
  if(!results){
    if(!el('careerSettings').hidden)selectCategory('flightSettings')
    settings()
    input('code').value=''
    el('codeStatus').textContent=''
  }
}
function pause(){
  if(paused||p.mode==='end')return
  paused=true;clear();release();wind.update(p,true)
  el('hud').inert=true
  el('shade').hidden=false
  showMenu(false)
  el('resume').focus()
}
function leaveSettings(){
  if(p.mode==='end'){
    showMenu(true)
    el('resultSettings').focus()
  }else resume()
}
function resume(){
  if(p.mode==='end')return
  clear();paused=false;last=lastFps=performance.now();frames=0;el('shade').hidden=true
  el('hud').inert=false
  // Keep the summit toolbar accessible until the player clicks the deck or walks.
  if(p.mode!=='walk')capture()
}
function restart(trial=false){
  resetImpact();release();testFlight=trial;p=equippedPilot(trial);wind.reset()
  tilt=.168;view=0;elapsed=0;display='';scripted=0;resume()
  Object.assign(prior,p)
}
function finish(){
  release();clear();wind.impact(p)
  el('hud').inert=true
  const landed=p.reason==='Landed'
  const first=p.suit<0&&career.highest<0&&career.credits<suits[0].price
  const deployed=p.opening===1
  const pay=reward(p.range,landed,p.line,first&&deployed)
  const course=coursePay(p.split,p.progress,p.lowPay,landed)
  const record=landed&&!testFlight&&p.split>0&&(!prefs.record||p.split<prefs.record)
  if(record)prefs.record=p.split
  const previous=times[routeIndex(p)]
  const improved=landed&&!testFlight&&p.split>0&&(!previous||p.split<previous)
  if(improved)times[routeIndex(p)]=p.split
  const earned=landed&&!testFlight&&p.suit>=0?collect(career,p):[]
  const landing=testFlight?undefined:touchdown(p)
  const old=journal.records[recordId(p.suit)]
  const accurate=landing?.bonus&&old?.accuracy!==undefined&&landing.distance<old.accuracy
  if(landed&&!testFlight&&p.suit>=0){
    // Older saves already know the first split for this suit and line.
    if(previous&&p.split)journal.sections[sectionKey(p)]??=[previous]
    tape.comparison=compareFlight(p,tape.times,journal.sections,old?.distance??0)
  }
  const report=testFlight?null:logFlight(journal,p,flightDay,tape.low)
  const prizes=report?.prizes??[]
  const earnings=pay.total+course.total+earned.reduce((sum,c)=>sum+c.prize,0)+prizes.reduce((sum,c)=>sum+c[1],0)
  if(fatal(p)){
    impact.begin(p,prefs.blood)
    document.body.classList.add('crashed')
    el('strike').hidden=!prefs.blood
  }
  let saved=true
  if(!testFlight){
    if(landed){prefs.best=Math.max(prefs.best,p.range);save()}
    career.credits+=earnings
    saved=saveCareer()
    if(report?.best&&saved){
      try{localStorage.setItem(ghostKey(p.suit),JSON.stringify(tape.compact()))}
      catch{report.notes.push('Not enough storage for the ghost')}
    }
  }
  el('shade').hidden=impact.visible
  resultTitle=impact.visible?'You died':p.reason
  resultDetails=[mapName,gear(p.suit).name,impact.visible?p.reason:p.line].filter(Boolean).join(' · ')
  const bend=bends.find(b=>p.z>b.z-550&&p.z<b.z+340)
  const run=tape.comparison
  const extra=run?p.range-run.distance:0
  const rangeBest=!run?.distance?'First landing in this suit':extra===0?'Matched best distance':
    extra>0?'New suit best · '+extra.toLocaleString()+' m farther':(-extra).toLocaleString()+' m short of suit best'
  const tip=testFlight?'Practice over. Return to the summit to fly in your own suit.':
    p.suit<0&&!deployed?(touch.active?'Tap Deploy when asked. Hold Brake just before landing.':
      'Press Space when asked. Hold S just before landing.'):
    landed?(run?rangeBest:'Safe landing'):
    p.reason==='Water landing'?'Aim for flat grass away from the water.':
    p.reason==='Building contact'?'Keep clear of the rooftops. Land in the open meadow.':
    p.reason==='Canopy contact'?'Your parachute hit something. Give trees and rocks more room.':
    p.reason==='Hard landing'?'Aim for level grass and hold '+(touch.active?'Brake':'S')+' to slow down.':
    p.reason==='Tree contact'?'Fly above the trees. Look for open grass.':
    p.opening>0?'Open your parachute earlier.':
    p.range<1160?'Go left around the first rock. The gap on the right is narrower.':
    bend?'Stay to the '+(bend.x<0?'left':'right')+' of this cliff. Start your next turn as you pass it.':
    p.z<2510?'After the first turn, fly through the gap between the two rocks.':
    p.y<150?'Open your parachute over flat grass.':'Start your turn earlier. Let go when you face the gap.'
  const comparison=testFlight?'Practice':!landed?'Land to save your time':difference(p.split,previous)
  const time=p.split?'<p>'+landmark+' · '+p.split.toFixed(2)+' s · '+comparison+
    (record?' · Overall best':'')+'</p>':''
  let compare=''
  if(run?.times.length){
    let gain=0,section=0
    run.times.forEach((time,i)=>{
      const saved=hundredths(run.previous[i])-hundredths(time)
      if(saved>gain){gain=saved;section=i}
    })
    const text=gain?sections[section].label+' · '+(gain/100).toFixed(2)+' s faster':
      run.previous.length?'Compare sections':'View section times'
    compare='<button id="compare" aria-label="Compare section times">'+text+' ›</button>'
  }
  const precision=landing&&landing.distance<=150?'<p class="accuracy">'+landing.site.name+' · '+
    landing.distance.toFixed(1)+' m from X'+(accurate?' · New best':landing.bonus?'':' · Aim within '+bonusRadius+' m')+'</p>':''
  const notes=report?.notes.length?'<p class="awards">'+report.notes.join(' · ')+'</p>':''
  const stats='<div class="summary"><div class="metrics">'+
    '<div>Distance<strong>'+p.range.toLocaleString()+' <small>m</small></strong></div>'+
    '<div>Flight time<strong>'+p.elapsed.toFixed(1)+' <small>s</small></strong></div>'+
    '<div>Top speed<strong>'+Math.round(p.maxSpeed*3.6)+' <small>km/h</small></strong></div></div>'+
    (pay.starter?'<p id="starterTip">You can now buy the Hand-me-down. Open First suit below.</p>':'')+
    '<p class="flightTip">'+tip+'</p>'+compare+precision+time+notes+'</div>'
  const breakdown:[string,number][]=[
    ['Distance',pay.distance],['First parachute jump',pay.starter],['Safe landing',pay.landing],
    ['Right route',pay.notch],['Close passes',course.close],['Speed bonus',course.speed],
    [course.place?.name||'',course.distance]
  ]
  for(const c of earned)breakdown.push(['✓ '+c.name,c.prize])
  breakdown.push(...prizes)
  const rows=breakdown.filter(([,amount],i)=>i===0||amount>0)
    .map(([label,amount])=>'<div><dt>'+label+'</dt><dd>+'+money(amount)+'</dd></div>').join('')
  el('result').innerHTML=stats+(testFlight?'<div class="receipt">Practice flight · No earnings</div>':
    '<div class="receipt"><div class="payout">Flight earnings <span>+'+money(earnings)+'</span></div>'+
    '<dl>'+rows+'</dl>'+(saved?'':'Saved for this session only')+'</div>')
  showMenu(true)
  if(compare)el('compare').onclick=()=>openBook('routes')
  el('watch').onclick=()=>{
    resetImpact()
    wind.reset()
    if(!prefs.muted)wind.start()
    movie.start()
  }
  if(!impact.visible)el('restart').focus()
}
function launch(){
  const walking=p.mode==='walk'
  if(walking){takeoffZ=p.z;takeoffYaw=wrap(p.yaw)}
  p.action()
  if(walking&&p.mode==='fly'){
    flightDay=calendar();lastSky=p.weather
    tape.start(p)
    track=journal.ghost&&!testFlight&&p.suit>=0?localTrack(p.suit):[]
    clear(true);elapsed=0
    if(prefs.mouse)capture()
    else release()
  }
}
function toggle(){prefs.muted=!prefs.muted;settings();if(!prefs.muted)wind.start();save()}
function fullscreen(){
  if(document.fullscreenElement)void document.exitFullscreen()
  else void document.documentElement.requestFullscreen?.().catch(()=>{})
}
const categories=Array.from(el('categories').querySelectorAll('button'))
function selectCategory(id:string){
  for(const b of categories){
    const group=b.getAttribute('aria-controls')!
    b.setAttribute('aria-pressed',String(group===id))
    el(group).hidden=group!==id
  }
}
el('categories').onkeydown=e=>{
  const index=categories.indexOf(e.target as HTMLButtonElement)
  if(index<0)return
  const next=e.key==='Home'?0:e.key==='End'?categories.length-1:
    e.key==='ArrowDown'?(index+1)%categories.length:
    e.key==='ArrowUp'?(index+categories.length-1)%categories.length:-1
  if(next<0)return
  e.preventDefault()
  categories[next].focus()
  categories[next].click()
}
el('panel').onkeydown=e=>{
  if(e.key!=='Tab')return
  const controls=Array.from(el('panel').querySelectorAll<HTMLElement>('button,input,select,[tabindex="0"]'))
    .filter(item=>item.getClientRects().length)
  const first=controls[0],last=controls[controls.length-1]
  if(document.activeElement===(e.shiftKey?first:last)){
    e.preventDefault()
    const target=e.shiftKey?last:first
    target.focus()
  }
}
for(const button of categories)button.onclick=()=>selectCategory(button.getAttribute('aria-controls')!)
const resetDialog=el('resetDialog') as HTMLDialogElement
el('resetProgress').onclick=()=>{
  el('resetError').hidden=true
  resetDialog.showModal()
}
el('cancelReset').onclick=()=>resetDialog.close()
el('confirmReset').onclick=()=>{
  if(!resetDialog.open)return
  try{
    // Keep preferences, but drop the legacy personal bests and all per-map times.
    const {best,record,...preferences}=prefs
    localStorage.setItem(preferencesKey,JSON.stringify({...preferences,records:{}}))
    for(const key of Object.keys(localStorage)){
      if(key.startsWith(ghostPrefix))localStorage.removeItem(key)
    }
    localStorage.removeItem(saveKey)
  }catch{
    el('resetError').textContent='Couldn’t reset progress. Check that this browser allows site storage and try again.'
    el('resetError').hidden=false
    return
  }
  location.reload()
}
// A game open in another tab must not save the old career over a fresh start.
addEventListener('storage',e=>{
  if(e.key===saveKey&&e.newValue===null&&e.storageArea===localStorage)location.reload()
})
el('codes').onsubmit=e=>{
  e.preventDefault()
  const field=input('code'),status=el('codeStatus')
  const award=redeem(career,field.value)
  if(!award){
    status.textContent='Unknown code. Try again.'
    field.select()
    return
  }
  field.value=''
  const balance=money(career.credits)
  el('wallet').textContent=balance
  updateMenuBalance()
  status.textContent='+'+money(award)+' · Balance '+balance+(saveCareer()?'':' · Session only')
}
el('menu').onclick=pause
let cameraTimer=0
function setCamera(index:number){
  prefs.camera=index
  syncCamera();save()
  const notice=el('cameraNotice')
  if(paused||p.mode==='end'){notice.hidden=true;return}
  notice.textContent=cameraView.options[index].text
  notice.hidden=false
  clearTimeout(cameraTimer)
  cameraTimer=window.setTimeout(()=>notice.hidden=true,1250)
}
function cycleCamera(){
  if(!paused&&p.mode!=='end')setCamera((prefs.camera+1)%cameraView.length)
}
cameraView.onchange=()=>setCamera(cameraView.selectedIndex)
el('cameraButton').onclick=cycleCamera
el('fps').onclick=()=>{selectCategory('displaySettings');pause()}
el('resultSettings').onclick=()=>{showMenu(false);el('resume').focus()}
el('resume').onclick=leaveSettings
el('openShop').onclick=el('menuShop').onclick=openShop
el('audio').onclick=toggle;el('screen').onclick=fullscreen
el('restart').onclick=()=>restart()
for(const id of ['steer','quality'])Array.from(el(id).children).forEach((b,i)=>b.addEventListener('click',()=>{
  if(id==='quality')setQuality(i)
  else {prefs.mouse=i===1;save();settings()}
}))
input('muted').oninput=toggle
input('swap').oninput=()=>{prefs.swap=input('swap').checked;settings();save()}
input('stickGain').oninput=()=>{prefs.stickGain=Number(input('stickGain').value);settings();save()}
for(const name of levels)input(name).oninput=()=>{
  prefs[name]=Number(input(name).value)/100
  settings();save()
}
for(const id of ['motion','gain','invert','assist','blood','hints'])input(id).oninput=()=>{
  Object.assign(prefs,{blood:input('blood').checked,hints:input('hints').checked,steady:input('motion').checked,invert:input('invert').checked,assist:input('assist').checked,gain:Number(input('gain').value)})
  settings();save()
}
settings()
// Back navigation can restore a frozen page with a stale wallet.
addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
addEventListener('blur',pause)
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
addEventListener('keyup',e=>keys.delete(e.code))
addEventListener('keydown',e=>{
  if(!el('load').hidden||portrait.matches||maps.open||book.modal.open||resetDialog.open||e.ctrlKey||e.altKey||e.metaKey)return
  if(movie.active){
    if(e.code==='Escape')movie.close()
    if(e.code==='Space'){e.preventDefault();if(!e.repeat)movie.toggle()}
    return
  }
  if(!el('shop').hidden)return
  if(e.target===cameraView&&e.code!=='Escape')return
  if(e.target===input('code')&&e.code!=='Escape'){
    if(e.repeat&&e.code==='Enter')e.preventDefault()
    return
  }
  if(e.repeat)return
  if(!prefs.muted)wind.start()
  const k=e.code
  if(k==='KeyL'){openBook(p.mode==='walk'?'conditions':'routes');return}
  if(k==='KeyG'){openShop();return}
  if(k==='Escape'){if(!el('shade').hidden&&!el('settings').hidden)leaveSettings();else pause();return}
  if(k==='KeyR'){restart();return}
  if(k==='KeyM'){toggle();return}
  if(k==='KeyF'){fullscreen();return}
  if(paused||p.mode==='end')return
  if(k==='KeyC'){cycleCamera();return}
  if(p.mode==='walk'){
    if(k==='Tab'&&captured){e.preventDefault();release();return}
    if(k==='KeyW'||k==='KeyA'||k==='KeyS'||k==='KeyD')capture()
  }
  if(k==='Space'){e.preventDefault();if(p.canDeploy)launch();return}
  keys.add(k)
})
// A native context menu can consume keyup and pointerup. Neutralise
// steering even when the secondary button was pressed during a drag.
function releaseSteering(){
  keys.clear();drag=false;mouseX=mouseY=0
}
el('game').oncontextmenu=e=>{
  if(paused||p.mode==='end')return
  e.preventDefault()
  releaseSteering()
}
canvas.onpointerdown=e=>{
  if(e.pointerType==='touch'||paused||p.mode==='end')return
  if(e.button!==0){releaseSteering();return}
  if(!prefs.muted)wind.start()
  drag=true
  if(document.pointerLockElement!==canvas)canvas.setPointerCapture(e.pointerId)
  capture()
}
canvas.onpointerup=canvas.onlostpointercapture=()=>{drag=false}
canvas.onpointercancel=e=>{if(e.pointerType!=='touch')releaseSteering()}
addEventListener('mousemove',e=>{
  if(!(e.buttons&1))drag=false
  if(paused||e.buttons&2||(!drag&&!captured))return
  const dx=e.movementX*prefs.gain,dy=e.movementY*prefs.gain*(prefs.invert?-1:1)
  if(p.mode==='walk'){view+=dx*.004;tilt=clamp(tilt+dy*.004,-.22,1.08)}
  else if(prefs.mouse){
    mouseX=clamp(mouseX+dx*.012,-1,1);mouseY=clamp(mouseY-dy*.012,-1,1)
  }
})
const down=(k:string)=>Number(keys.has(k))
function update(){
  prior.mode=p.mode
  for(const key of interpolated)prior[key]=p[key]
  const shift=keys.has('ShiftLeft')||keys.has('ShiftRight')
  const x=touch.x||down('KeyD')-down('KeyA')
  const y=touch.brake||p.mode==='chute'&&down('KeyS')?-1:touch.dive?1:touch.y||down('KeyW')-down('KeyS')
  if(p.mode==='walk'){
    view+=(down('ArrowRight')-down('ArrowLeft'))*step*1.95
    tilt=clamp(tilt+(down('ArrowDown')-down('ArrowUp'))*step,-.22,1.08)
    const forward=touch.run&&!x&&!y?1:y
    const run=touch.run||shift
    if(p.move(forward,x,view,step,run))launch()
  }else{
    mouseX*=.977;mouseY*=.977
    const turn=scripted?replayBank(p,Math.round(p.clock/step)*step,scripted):x||mouseX
    p.tick(turn,scripted?(p.mode==='chute'&&p.clear<15?-1:0):y||mouseY,step,!!scripted||prefs.assist,!scripted&&(touch.tuck||shift))
    tape.sample(p)
    if(p.mode==='end')finish()
  }
}
// Live chase views share an aim point and ease along the same boom. Cut to
// the visor instead of moving the camera through the pilot's body.
const chaseZoom=[0,.54,1]
let zoom=chaseZoom[prefs.camera]??0
function cameraRig(dt:number,p:Pilot,time:number,replayAngle?:number){
  const live=replayAngle===undefined,first=live&&prefs.camera===3
  const targetZoom=live&&!first?chaseZoom[prefs.camera]:0
  if(live)zoom=first||prefs.steady||Math.abs(zoom-targetZoom)<.001?targetZoom:damp(zoom,targetZoom,12,dt)
  const close=live?zoom:0
  const walk=p.mode==='walk'
  // Pull the camera back as the lines extend, before the canopy reaches full height.
  const f=walk?0:smooth(0,1.9,p.clock),chute=smooth(.025,.66,p.opening)
  // Leave the valley floor visible over the pilot's shoulders. Ease into
  // this framing after launch, independently of cliffs passing underneath.
  const glide=walk||p.suit<0?0:smooth(2,7,p.clock)*(1-chute)
  if(!walk){
    view+=wrap(p.heading-view)*(1-Math.exp(-dt*9))
    const target=mix(.23+Math.atan2(p.sink,p.speed)*.63+.058*p.trim,.43+.34*p.canopyPitch,chute)+.081*glide
    tilt=damp(tilt,target,4,dt)
  }
  const bank=prefs.steady?0:p.roll
  const tremor=prefs.steady||walk?0:glide*smooth(62,95,p.airspeed)*(.0014+.001*Math.abs(p.buffet))
  const yaw=view+bank*(.085+.045*glide)*(first?.32:1-.55*close)+tremor*Math.sin(38*p.clock)+(replayAngle===1?.54*Math.sin(.28*p.elapsed):0)
  const pitch=replayAngle===2?1.26:tilt+tremor*Math.sin(31*p.clock)-
    (first?f*(1-chute)*.13:close*mix(.048,.175,f)*(1-chute))
  model(p,time,tilt,first?eye:undefined)
  // On tall screens leave space for the banked wing tips and the canopy.
  const portrait=clamp((.88-camera.aspect)*2)
  const sprint=prefs.steady?0:3.5*smooth(1.9,7.85,p.push)*(1-f)
  const fov=first?74+sprint+(prefs.steady?0:8*smooth(22,85,p.airspeed)):
    59+sprint+f*(prefs.steady?6:clamp((p.airspeed-15)*.335,1,21)+2*p.tuck)-chute*6+portrait*7
  if(first){
    // Let the visor follow the exit and harness swing without copying the
    // helmet's full roll or head-turn animation into the horizon.
    if(prefs.steady&&walk)eye.set(p.x,p.y+1.68,-p.z)
    if(walk||p.clear<4)eye.y=Math.max(eye.y,surface(eye.x,-eye.z)+.24)
  }else{
    dir.set(Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch))
    const span=Math.max(11.85,4.7/(camera.aspect*Math.tan(fov*Math.PI/360))+2.7)
    const distance=mix(3.77-1.26*close,4.14-1.65*close,f)+portrait*.63
    const length=mix(distance,Math.min(span,24)-close*6.8,chute)
      +(.4-.48*close)*glide+(replayAngle===1?8:replayAngle===2?25:0)
    const height=(walk?1:0)+mix(.47-.32*close,.67-.28*close,f)+(.54-.43*close)*glide+(1.52-.81*close)*chute
    aim.set(p.x,p.y+height,-p.z)
    eye.copy(aim).addScaledVector(dir,-length)
    if(replayAngle||walk||p.clock<3||p.clear<60)avoidTerrain(length)
  }
  camera.position.copy(eye)
  camera.rotation.set(-pitch,-yaw,-bank*(first?.38:.19-.045*glide),'YXZ')
  if(Math.abs(camera.fov-fov)>.02){camera.fov=fov;camera.updateProjectionMatrix()}
}
function avoidTerrain(length:number){
  const blocked=(d:number)=>aim.y-dir.y*d<surface(aim.x-dir.x*d,-aim.z+dir.z*d)+.19
  for(let i=1;i<=9;i++){
    let hi=length*i/9,lo=length*(i-1)/9
    if(!blocked(hi))continue
    for(let j=0;j<6;j++){
      const mid=(hi+lo)/2
      if(blocked(mid))hi=mid
      else lo=mid
    }
    eye.copy(aim).addScaledVector(dir,-Math.max(.5,lo))
    break
  }
}
const ticks=el('ticks')
let bearing=-999
const directions=['N','NE','E','SE','S','SW','W','NW']
function compass(){
  const deg=view*180/Math.PI+(olympus?90:0),i=Math.round(deg/5)
  if(i!==bearing){
    bearing=i;ticks.innerHTML=''
    for(let n=i-7;n<=i+7;n++){
      const t=document.createElement('span'),v=((n%72)+72)%72
      t.style.left=(n-i)*26+'px';t.textContent=v%9===0?directions[v/9]:v%3===0?String(v*5):''
      ticks.append(t)
    }
  }
  ticks.style.transform='translateX('+((i*5-deg)*5.2)+'px)'
}
const hint=el('hint')
const paceGap=el('paceGap')
const altitude=(y:number)=>Math.round(y).toLocaleString('en-US')
const windArrow=el('airflow').querySelector('svg')!,windText=el('airflow').querySelector('span')!
const autoCue='Parachute opens automatically'
const key=(k:string,text:string)=>'<b><kbd>'+k+'</kbd>'+text+'</b>'
function courseHud(){
  const deployed=p.mode==='chute'
  const target=destinations.find(d=>p.progress<d.z)
  const gap=target?Math.ceil(target.z-p.progress):0
  const time=p.split||p.elapsed
  const goal=p.split?landmark+' '+time.toFixed(2)+' s':deployed?'Deployed':time.toFixed(1)+' s'
  el('target').textContent=deployed?(testFlight?'Practice':'Land to keep bonuses'):
    target?target.name+' · '+gap.toLocaleString()+' m':destinations[destinations.length-1].name+' reached'
  const best=p.line&&!testFlight?times[routeIndex(p)]:0
  el('timer').textContent=goal+(best&&!p.split&&!deployed?' · Best '+best.toFixed(1):'')
  const i=tape.times.length-1
  if(!testFlight&&!deployed&&i>=0&&p.progress<sections[i].z+360){
    const prior=journal.sections[sectionKey(p)]?.[i]
    if(prior)el('timer').textContent=sections[i].label+' · '+difference(tape.times[i],prior)
  }
  if(!testFlight&&p.progress>6000&&(deployed||p.y<275)){
    const {site,distance}=closestMeadow(p.x,p.z)
    const angle=wrap(Math.atan2(site.x-p.x,site.z-p.z)-p.heading)
    if(distance<=480&&(deployed||Math.abs(angle)<1.4)){
      const arrow=['↑','↗','→','↘','↓','↙','←','↖'][(Math.round(angle*4/Math.PI)+8)%8]
      const guide=prefs.hints&&!p.brakeNow&&distance>5?arrow+' ':''
      el('target').textContent=site.name+' · '+guide+Math.ceil(distance)+' m'
      el('timer').textContent=distance<=bonusRadius?'Inside landing area':'Land within '+bonusRadius+' m of X'
    }
  }
  const near=el('near')
  near.hidden=testFlight||p.lowPay<1
  near.classList.toggle('scoring',p.skim>.015)
  near.textContent='Close passes +'+money(Math.floor(p.lowPay))
  const pinned=el('pinned'),challenge=challenges[career.pin]
  pinned.hidden=!challenge||testFlight
  if(!pinned.hidden){
    const done=challenge.done(p)
    pinned.textContent=done?'✓ '+challenge.name+' · Land to get paid':challenge.hint
    pinned.classList.toggle('scoring',done)
  }
}
function hud(){
  if(!touch.active&&innerWidth>950)compass()
  if(p.mode==='end'){
    el('cue').textContent=hint.textContent=''
    el('course').hidden=true
    el('phase').textContent=p.reason
    el('name').textContent=p.range.toLocaleString()+' M'
    el('alt').textContent=altitude(p.y)+' M  /  ASL'
    el('stats').hidden=true
    return
  }
  const walk=p.mode==='walk',chute=p.mode==='chute'
  const bare=p.suit<0
  const tucked=p.mode==='fly'&&p.tuck>.12
  const state=walk?(p.edge?'edge':'walk'):chute?'chute':tucked?'tuck':p.canDeploy?'fly':'jump'
  const changed=display!==state
  if(changed){
    display=state
    if(touch.active)touch.phase(p)
    el('dial').classList.toggle('tucked',tucked)
    el('speedLabel').textContent=tucked?'Tucked':'Airspeed'
    el('hud').classList.toggle('airborne',!walk)
    el('log').hidden=el('maps').hidden=el('openShop').hidden=el('forecast').hidden=!walk
    if(walk){
      const {x,z}=summitWind(p.weather)
      el('forecast').textContent=weather[p.weather].name+' · '+Math.hypot(x,z).toFixed(1)+' m/s '+(x<0?'←':'→')+'  ›'
    }
    el('course').hidden=walk||bare
    el('wallet').textContent=money(career.credits)
    el('airflow').hidden=walk
    el('loadout').textContent=testFlight?'Kestrel · Test flight':!walk?'':bare?
      (career.highest>=0?'Freefall · Parachute only':career.credits>=suits[0].price?
        'Freefall · '+(touch.active?'Visit shop':'G')+' to buy your first suit':'Open your parachute to earn $40'):
      gear(p.suit).name+' · '+(p.setup?setups[p.setup].name:installed(career)?'Upgrades '+installed(career)+'/'+capacity:'Stock')
    el('cue').classList.toggle('landing',chute)
    hint.classList.toggle('launch',state==='edge')
    if(touch.active){
      hint.textContent=walk?(p.edge?'Hold Run to launch':'Hold Run to launch · Swipe to look'):
        chute?'Use the stick to turn':'← → Turn · ↑ Dive · ↓ Slow down'
    }else hint.innerHTML=walk?(p.edge?key('Shift + W','Run off the edge'):key('Shift + W','Run to launch')+key('W A S D','Walk')+
      (captured?key('Tab','Show cursor'):key(dragOnly?'Drag':'Click','Look around'))):
      chute?key('W','Dive')+key('A / D','Steer')+key('S','Brake'):key('W','Dive')+key('S','Slow down')+key('A / D','Turn')+(bare?'':key('Shift','Speed up'))+(p.canDeploy?key('SPACE','Parachute'):'')
    el('phase').textContent=walk?approach:chute?'Parachute':bare?'Freefall':testFlight?'Kestrel · Practice':gear(p.suit).name
    el('stats').hidden=walk
  }
  if(!changed&&elapsed<.075)return
  elapsed=0
  el('name').textContent=walk?mapName.toUpperCase():p.range.toLocaleString()+' M'
  if(walk)el('phase').textContent=p.run>.1?'Sprint · '+Math.round(Math.hypot(p.walkX,p.walkZ)*3.6)+' km/h':approach
  el('alt').textContent=altitude(p.y)+' M  /  ASL'+(!walk?' · '+region(p.z):'')
  if(!walk){
    windArrow.style.transform='rotate('+(Math.atan2(p.windX,p.windZ)-view)+'rad)'
    windText.textContent=Math.hypot(p.windX,p.windZ).toFixed(1)+' m/s'
    if(!bare)courseHud()
    const kmh=p.airspeed*3.6
    el('speed').textContent=String(Math.round(kmh))
    el('arc').setAttribute('stroke-dashoffset',String(300*(1-clamp(kmh/360))))
    el('height').textContent=String(Math.max(0,Math.round(p.clear)))
    el('sink').textContent=(p.sink>0?'−':'+')+Math.abs(p.sink).toFixed(1)
  }
  const deploy=touch.active?'Tap Deploy':'Press Space to open parachute'
  const brake=touch.active?'Hold Brake':'Hold S to brake'
  const warning=!walk&&!chute&&!bare&&p.clock>4&&p.clear<48
  const ahead=!walk&&!chute&&!bare&&p.terrainAhead()
  const guide=prefs.hints&&!walk&&!chute&&!bare?p.cragHint()||p.bendHint():''
  const turn=guide==='Turn left'||guide==='Turn right'
  const direction=turn&&!touch.active&&!prefs.mouse?(guide==='Turn left'?'A · ':'D · ')+guide:guide
  const cue=walk?'':chute?(p.brakeNow?brake:p.opening<1?'Parachute opening':''):
    bare?(p.y<freefallCue?(prefs.assist?autoCue:deploy):
      p.y<freefallCue+90?'Get ready to open':p.clock>1.3?(prefs.assist?'Aim for flat grass':'Wait to open your parachute'):''):
    p.y<=p.pullCue?(prefs.assist&&p.overMeadow?autoCue:deploy):
    ahead||warning?(turn?direction:ahead?'Rock ahead':'Close to the ground'):
    p.y<p.pullCue+65?'Get ready to open':
    !prefs.hints?'':p.clock>6&&p.clock<15?'Left is wider · Right pays more':direction
  el('cue').classList.toggle('urgent',cue===deploy||cue===brake||warning||ahead)
  if(el('cue').textContent!==cue)el('cue').textContent=cue
}
function drawReplay(sample:Pilot,dt:number,angle:number,playing:boolean){
  wind.update(sample,!playing||prefs.muted)
  if(!dt){view=sample.heading;tilt=.46}
  cameraRig(dt,sample,sample.elapsed,angle)
  ghost(sample,track,false)
  deck(sample.elapsed,Math.hypot(sample.x,sample.z),sample.weather)
  animateScenery(sample,sample.elapsed)
  world(camera,prefs.quality,false,sample.elapsed,sample.weather)
  renderer.render(scene,camera)
}
function draw(dt:number){
  const gap=ghost(p,track,journal.ghost)
  if(paceGap.textContent!==gap)paceGap.textContent=gap
  animateScenery(p,clock)
  if(impact.visible){
    impact.draw(dt,camera,prefs.steady)
    model(impact.pose,clock,tilt)
    world(camera,prefs.quality,false,clock,p.weather)
    renderer.shadowMap.autoUpdate=false
    renderer.render(scene,camera)
    if(!impact.playing&&el('shade').hidden){
      el('shade').hidden=false
      el('restart').focus()
    }
    return
  }
  const walk=p.mode==='walk'
  Object.assign(pose,p)
  if(p.mode===prior.mode){
    const alpha=clamp(acc/step)
    for(const k of interpolated){
      pose[k]=mix(prior[k],p[k],alpha)
    }
  }
  if(!walk&&pose.clock<.42){
    const push=1-smooth(0,.42,pose.clock)
    pose.z+=takeoffZ*push;pose.yaw+=takeoffYaw*push
  }
  cameraRig(dt,pose,clock);deck(clock,Math.hypot(p.x,p.z),p.weather)
  world(camera,prefs.quality,walk,clock,p.weather)
  renderer.shadowMap.autoUpdate=walk||p.clock<2
  renderer.render(scene,camera)
  if(syncGPU)gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  hud()
}
function frame(now:number){
  requestAnimationFrame(frame)
  const dt=clamp((now-last)*.001,0,.1)
  last=now
  if(paused||portrait.matches)return
  if(movie.active){movie.tick(dt);return}
  if(p.mode==='end'){
    if(impact.playing)draw(dt)
    return
  }
  clock+=dt;acc+=dt*p.pace;elapsed+=dt
  while(acc>=step){acc-=step;update()}
  if(!p.reason)wind.update(p,prefs.muted)
  draw(dt)
  if(dt>=.099&&fps===0){lastFps=now;frames=0;return}
  frames++
  if(now-lastFps>=750){
    fps=Math.round(1000*frames/(now-lastFps));frames=0;lastFps=now
    el('fps').textContent=qualityNames[prefs.quality]+'  ·  '+fps+' FPS'
  }
}
function exposeTestControls(){
  Object.assign(window,{study:{
    get pilot(){return p},get info(){return renderer.info.render},get fps(){return fps},
    get memory(){return renderer.info.memory},
    get camera(){return camera},
    setQuality,restart,resume,launch,draw,
    sync(enabled:boolean){syncGPU=enabled},
    joints(){
      return model(p,clock).flatMap(({hip,knee,boot})=>[hip,knee,boot])
    },
    portrait(yaw:number,elevation:number,distance:number){
      // Controlled viewing angles for checking attachments and seams.
      camera.position.set(p.x+distance*Math.sin(yaw)*Math.cos(elevation),
        p.y+(p.mode==='walk'?1:0)+distance*Math.sin(elevation),
        -p.z+distance*Math.cos(yaw)*Math.cos(elevation))
      camera.lookAt(p.x,p.y+(p.mode==='walk'?1:0),-p.z)
      camera.fov=36;camera.updateProjectionMatrix()
      model(p,clock);renderer.render(scene,camera)
      return canvas.toDataURL('image/jpeg',.965)
    },
    run(bank:number,seconds:number){
      restart();scripted=bank;p.z=-.62;p.push=p.sprintSpeed;launch()
      for(let i=0;i<Math.round(seconds/step)&&p.mode!=='end';i++)update()
      view=p.heading;tilt=.49;last=performance.now()
      if(p.mode==='end')draw(0)
    },
    freefall(seconds:number,deployAt=Infinity,brake=true){
      restart();p.z=-.62;launch()
      for(let i=0;i<Math.round(seconds/step)&&p.mode!=='end';i++){
        if(p.mode==='fly'&&p.clock>=deployAt)launch()
        if(brake&&p.mode==='chute'&&p.clear<=22)keys.add('KeyS')
        update()
      }
      last=performance.now()
      draw(.01)
    },
    walk(){restart();keys.add('KeyW');keys.add('ShiftLeft');scripted=-.4}
  }})
}
// Upload the meshes and compile the materials that are hidden on the summit.
// Render once per pose before exposing the game to avoid first-use hitches.
function warmUp(){
  const sample=equippedPilot()
  sample.mode='fly';sample.clock=12;sample.z=320;sample.y=1395+rise;sample.speed=38;sample.sink=14
  for(const suit of [-1,2,null]){
    if(suit!==null)sample.suit=suit
    else{
      sample.mode='chute';sample.opening=1;sample.z=8060;sample.y=72;sample.clock=104
    }
    cameraRig(.5,sample,0,0);world(camera,prefs.quality,false)
    renderer.shadowMap.autoUpdate=false
    renderer.render(scene,camera)
  }
  view=0;tilt=.168
  draw(0)
}
async function start(){
  await loading(83,'Preparing flight graphics')
  warmUp()
  el('fps').textContent=qualityNames[prefs.quality]
  // Finish first-use shader compilation before the clock begins.
  gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  // Let the browser paint the dial once behind the load screen. The first
  // dashed SVG stroke can otherwise stall compositing on the jump frame.
  el('stats').hidden=false
  el('arc').setAttribute('stroke-dashoffset','280')
  // Paint an urgent cue behind the loader. On some GPUs the first alert
  // otherwise stalls compositing precisely when clearance is low.
  el('cue').classList.add('urgent')
  el('cue').textContent=touch.active?'Tap Deploy':'Press Space to open parachute'
  await loading(96,'Setting up instruments')
  await document.fonts.ready
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  el('cue').textContent=''
  el('cue').classList.remove('urgent')
  el('stats').hidden=true
  await loading(100,'Ready to fly')
  if(gl.isContextLost())return
  el('load').hidden=true
  await new Promise(requestAnimationFrame)
  if(location.hash==='#test')exposeTestControls()
  last=lastFps=performance.now()
  requestAnimationFrame(frame)
}
void start()
