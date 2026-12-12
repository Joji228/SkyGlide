import {mapId,mapName,region,launchHeight} from './course'
import {money,suits} from './career'
import {ground,isWater} from './land'
import {weather} from './conditions'
import {calendar,finishes,recordId,routes,unlocks,weeklyTarget,type Journal} from './journal'
import {ghostKey,parseTrack,type Point,type Recorder} from './recorder'
import {meadows,bonusRadius,precisionMax} from './landing'
import {difference,hundredths,sections,type Comparison} from './sections'
import type {Pilot} from './sim'
import './book.css'

const get=(id:string)=>document.getElementById(id)!
const metres=(n:number)=>Math.round(n).toLocaleString('en-US')+' m'
const time=(s:number)=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')
const backdrop=document.createElement('canvas')
// Build the shaded contour map once on demand, sampling the same terrain
// triangles as flight physics. Down-valley is left to right on the chart.
function chart(canvas:HTMLCanvasElement,track:Point[],best:Point[]){
  const w=canvas.width=800,h=canvas.height=300
  const g=canvas.getContext('2d')!
  if(backdrop.width!==w){
    backdrop.width=w;backdrop.height=h
    const base=backdrop.getContext('2d')!
    const image=base.createImageData(w,h)
    for(let i=0;i<w;i++)for(let j=0;j<h;j++){
      const x=(j-h/2)*7,z=i*20,y=ground(x,z)
      const shade=Math.atan((y-ground(x-23,z-30))*.011)
      const contour=y>20&&y%165<13
      const light=35+Math.max(0,Math.min(70,(y-launchHeight*Math.max(0,1-z/7200))*.063))+shade*22
      const water=isWater(x,z,y),k=4*(j*w+i),v=light+(contour?12:0)
      image.data[k]=water?39:v
      image.data[k+1]=water?99:v+26
      image.data[k+2]=water?140:v+(y>1550?42:25)
      image.data[k+3]=255
    }
    base.putImageData(image,0,0)
    base.font='bold 17px Barlow'
    for(let i=0;i<8;i++){
      base.fillStyle='#f0ffff30';base.fillRect(i*100,0,1,h)
      base.fillStyle='#efffffcc';base.fillText(i?i*2+' km':'Start',i*100+10,h-14)
    }
  }
  g.drawImage(backdrop,0,0)
  function plot(path:Point[],colour:string){
    if(!path.length)return
    g.beginPath()
    for(const p of path)g.lineTo(p.z/20,h/2+p.x/7)
    const bestLine=path===best
    g.lineWidth=bestLine?10:4.5;g.strokeStyle='#04121d80';g.stroke()
    g.lineWidth=bestLine?7:3;g.strokeStyle=colour;g.stroke()
    const last=path.at(-1)!
    g.beginPath();g.arc(last.z/20,h/2+last.x/7,6,0,2*Math.PI);g.fillStyle=colour;g.fill()
  }
  plot(best,'#97f3df');plot(track,'#ff994e')
  for(const meadow of meadows){
    const x=meadow.z/20,y=h/2+meadow.x/7
    g.beginPath();g.moveTo(x-5,y-5);g.lineTo(x+5,y+5)
    g.moveTo(x+5,y-5);g.lineTo(x-5,y+5)
    g.lineWidth=5;g.strokeStyle='#102533';g.stroke()
    g.lineWidth=2.2;g.strokeStyle='#ffffff';g.stroke()
  }
}
function comparison(run:Comparison){
  const rows=run.times.map((t,i)=>{
    const prev=run.previous[i],won=prev&&hundredths(t)<hundredths(prev)
    return `<tr><td>${sections[i].label}</td><td>${t.toFixed(2)} s</td><td>${prev?prev.toFixed(2)+' s':'—'}</td>
      <td class="${won?'faster':''}">${difference(t,prev)}</td></tr>`
  }).join('')
  return `<div class="splits"><small>${suits[run.suit].name} · ${run.line}</small>
    <table aria-label="Section times on your last landing"><thead><tr><th>Section</th><th>This flight</th><th>Prior best</th><th>Change</th></tr></thead><tbody>${rows}</tbody></table>
    <p>Each section is timed separately. Only safe landings in this suit on this route count.</p></div>`
}
export function localTrack(suit:number){
  try{return parseTrack(localStorage.getItem(ghostKey(suit)))}catch{return []}
}
export function flightBook(log:Journal,tape:Recorder,pilot:()=>Pilot,save:()=>boolean,update:()=>void){
  const book=get('book'),modal=get('journal') as HTMLDialogElement
  const nav=Array.from(modal.querySelectorAll('nav button')) as HTMLButtonElement[]
  get('logMap').textContent=mapName
  let page='conditions',selected=0
  function commit(){
    const saved=save()
    update()
    render()
    if(!saved)book.insertAdjacentHTML('beforeend','<small>Changes are only saved for this session.</small>')
  }
  function render(){
    const p=pilot(),date=calendar()
    for(const tab of nav)tab.setAttribute('aria-pressed',String(tab.dataset.page===page))
    const daily=date.mission.text+' and land. Weather · '+weather[date.sky].name
    const done=log.daily>=date.day
    if(page==='conditions'){
      const active=weather[p.weather],disabled=p.mode!=='walk'
      book.innerHTML=`<article class="weatherHero sky${p.weather}"><small>${disabled?'Flight weather':'At the summit'}</small>
        <h3>${active.name}</h3><p>${active.info}</p></article>
        <div class="forecasts">${[...weather.map(w=>w.name),'Change each run'].map((name,i)=>`<button data-sky="${i}" aria-pressed="${log.forecast===i}" ${disabled?'disabled':''}>${name}</button>`).join('')}</div>
        <div class="bookRow"><div><small>Daily flight · ${done?'Completed':'+$280'}</small><p>${daily}</p></div>
        ${disabled?'<span>Change at the summit</span>':'<button id="dailySky">Use '+weather[date.sky].name+'</button>'}</div>`
      const choose=(i:number)=>{log.forecast=i;commit()}
      for(const b of book.querySelectorAll<HTMLButtonElement>('[data-sky]'))b.onclick=()=>choose(Number(b.dataset.sky))
      if(!disabled)get('dailySky').onclick=()=>choose(date.sky)
    }else if(page==='routes'){
      const best=localTrack(selected),t=tape.frames.at(-1)
      const report=tape.comparison
      book.innerHTML=(report?.times.length?comparison(report):'')+`<div class="chartHead"><small>${t?'Last flight · '+region(t.z)+' · '+time(t.elapsed):'Valley map'}</small>
        <select id="bestSuit" aria-label="Best route by suit">${suits.map((s,i)=>'<option value="'+i+'" '+(selected===i?'selected':'')+'>'+s.name+'</option>').join('')}</select></div>
        <canvas id="chart" aria-label="Flight path and landing meadows across the valley"></canvas>
        <div class="key"><b>${t?'Orange · Last path':'Fly to record a path'}</b><span>${best.length?'Mint · Best landing':'No saved landing in this suit'}</span></div>
        <p>White X marks a landing meadow. Land within ${bonusRadius} m in a wingsuit flight to earn up to ${money(precisionMax)}. Closer pays more.</p>
        <div class="discover">${routes.map((r,i)=>`<div><strong>${log.found[mapId]&(1<<i)?'✓ ':''}${r.name}</strong><p>${r.hint}</p></div>`).join('')}</div>`
      chart(get('chart') as HTMLCanvasElement,tape.frames,best)
      get('bestSuit').onchange=e=>{selected=Number((e.target as HTMLSelectElement).value);render()}
    }else if(page==='records'){
      book.innerHTML=`<div class="totals"><div><small>Flights</small><h3>${log.flights}</h3></div><div><small>Landings</small><h3>${log.landings}</h3></div><div><small>Total glide</small><h3>${(log.total/1000).toFixed(1)} km</h3></div></div>
        <small>${mapName} · Safe landings</small><table><thead><tr><th>Suit</th><th>Distance</th><th>Top speed</th><th>Lowest pass</th><th>Closest to X</th></tr></thead>
        <tbody>${suits.map((s,i)=>{
          const r=log.records[recordId(i)]
          return '<tr><td>'+s.name+'</td><td>'+(r?metres(r.distance):'—')+'</td><td>'+(r?Math.round(r.speed)+' km/h':'—')+'</td><td>'+(r?.low?r.low.toFixed(1)+' m':'—')+'</td><td>'+(r?.accuracy!==undefined?r.accuracy.toFixed(1)+' m':'—')+'</td></tr>'
        }).join('')}</tbody></table>
        <label class="bookRow">Show my best glide as a ghost<input id="showGhost" type="checkbox" ${log.ghost?'checked':''}></label>
        <p>Race your longest landed flight on this mountain in the same suit. Records stay in this browser.</p>`
      get('showGhost').onchange=()=>{log.ghost=!log.ghost;commit()}
    }else{
      const week=log.week===date.week?log.weekly:0
      book.innerHTML=`<small>Daily flight · ${done?'Completed':'+$280'}</small><p>${daily}</p>
        <div class="bookRow"><small>Weekly distance · ${week>=weeklyTarget?'Completed':'+'+money(850)}</small><b>${(week/1000).toFixed(1)} / 30 km</b></div>
        <progress value="${week}" max="${weeklyTarget}"></progress><p>Land in any suit to add distance. Daily flights change at midnight UTC. Weeks start on Monday.</p>
        <small>Suit colours</small><div class="paint">${finishes.map((name,i)=>{
          const owned=log.colours&(1<<i)
          return `<button data-paint="${i}" aria-pressed="${log.paint===i}" ${owned?'':'disabled'}><i></i>${name}<span>${owned?log.paint===i?'Equipped':'Equip':unlocks[i]}</span></button>`
        }).join('')}</div>`
      for(const b of book.querySelectorAll<HTMLButtonElement>('[data-paint]'))b.onclick=()=>{log.paint=Number(b.dataset.paint);commit()}
    }
  }
  for(const tab of nav)tab.onclick=()=>{page=tab.dataset.page!;render();book.scrollTop=0}
  get('closeLog').onclick=()=>modal.close()
  return {modal,show(initial:string){
    page=initial;selected=Math.max(0,pilot().suit)
    render();book.scrollTop=0;modal.showModal()
  }}
}
