import {chromium} from 'playwright-core'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const arg=process.argv[2]||'views'
const channel=process.argv[3]||'chrome'
const browser=await chromium.launch({channel,headless:!arg.includes('window'),args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
const page=await browser.newPage({viewport:{width:1920,height:1080}})
const failures=[]
page.on('pageerror',e=>{failures.push(e.message);console.log(String(e))})
page.on('console',e=>{if(e.type()==='error'||e.type()==='warning'){console.log(e.text().slice(0,2000));if(e.type()==='error')failures.push(e.text())}})
const hosted=arg.startsWith('online')
if(arg==='audio'){
  await page.addInitScript(()=>{
    // Measure the actual Web Audio output before headless Chrome's mute.
    const make=AudioContext.prototype.createDynamicsCompressor
    AudioContext.prototype.createDynamicsCompressor=function(){
      const out=make.call(this),meter=this.createAnalyser()
      meter.fftSize=4096
      const data=new Float32Array(meter.fftSize)
      out.connect(meter)
      window.rms=()=>{
        meter.getFloatTimeDomainData(data)
        return Math.sqrt(data.reduce((sum,v)=>sum+v*v,0)/data.length)
      }
      return out
    }
  })
}
if(!hosted&&arg!=='shop'&&arg!=='freefall'){
  // Start route and regression cases from a legacy save with the first suit.
  await page.addInitScript(()=>{
    if(!localStorage.getItem('skyglide-career-1'))localStorage.setItem('skyglide-career-1',JSON.stringify({highest:0,equipped:0,credits:0,tuning:0}))
  })
}
const site='https://joji228.github.io/SkyGlide/'
const sprint=async (shot,production=false)=>{
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  if(shot)await shot()
  if(production)await page.waitForSelector('#stats:not([hidden])')
  else await page.waitForFunction(()=>study.pilot.mode==='fly',null,{timeout:5000})
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
}
const atSummit=async()=>{
  await page.waitForTimeout(200)
  assert.deepEqual(await page.evaluate(()=>{
    const {mode,x,z,walkZ,walkX,clock}=study.pilot
    return [mode,x,z,walkZ,walkX,clock]
  }),['walk',0,-12,0,0,0])
  assert.equal(await page.locator('#retry').count(),0)
  assert.ok(await page.locator('#openShop').isVisible())
}
if(hosted){
  const response=await page.goto(site)
  assert.equal(response.status(),200)
  await page.waitForSelector('#load',{state:'hidden',timeout:15000})
  assert.equal(await page.evaluate(()=>typeof window.study),'undefined')
  await page.click('#menu')
  await page.click('[aria-controls="codes"]',{timeout:5000})
  await page.fill('#code','joji')
  await page.click('#codes button')
  assert.match(await page.textContent('#codeStatus'),/\+\$10,000/)
  // Restore the fresh career for the first-jump and shop tests below.
  await page.evaluate(()=>localStorage.removeItem('skyglide-career-1'))
  await page.reload()
  await page.waitForSelector('#load',{state:'hidden',timeout:15000})
  await page.locator('#openShop').click({timeout:5000})
  await page.locator('#exitShop').click()
  await page.keyboard.press('r')
  await page.waitForTimeout(450)
  assert.ok(await page.locator('#openShop').isVisible())
  await sprint(null,true)
  await page.waitForFunction(()=>Number(document.getElementById('speed').textContent)>60,null,{timeout:6000})
  console.log('PASS public URL, cheat code, shop and live launch')
}
const local=arg.startsWith('bench-dolomites')?'../dist/index.html?map=dolomites#test':
  arg.startsWith('bench-kestrel')?'../dist/index.html?map=kestrel#test':'../dist/index.html#test'
await page.goto(hosted?site+'?check='+Date.now()+'#test':new URL(local,import.meta.url).href)
await page.waitForFunction(()=>window.study,{},{timeout:12000})
const gpu=await page.evaluate(()=>{let gl=document.querySelector('canvas').getContext('webgl2');return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)})
console.log(gpu)
const view=async name=>{
  await page.waitForTimeout(600)
  await page.screenshot({path:'test-output/'+name+'.jpg',quality:90})
  console.log(name,await page.evaluate(()=>[study.fps,study.pilot.mode,study.info.calls,study.info.triangles]))
}
if(arg==='audio'){
  await sprint()
  const sample=async()=>{
    await page.waitForTimeout(460)
    return page.evaluate(()=>window.rms())
  }
  const launch=await sample()
  await page.evaluate(()=>study.run(-.4,15))
  const flight=await sample()
  await page.keyboard.press('m')
  const muted=await sample()
  await page.keyboard.press('m')
  const restored=await sample()
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>study.pilot.opening===1)
  const gliding=await sample()
  await page.keyboard.press('Escape')
  const paused=await sample()
  console.log('Final mix RMS', {launch,flight,muted,restored,gliding,paused})
  assert.ok(flight>.005&&restored>.005&&gliding>.001)
  assert.ok(muted<.0001&&paused<.0001)
}
if(arg==='freefall'){
  await page.setViewportSize({width:1280,height:720})
  const key=k=>page.keyboard.press(k)
  const click=id=>page.locator('#'+id).click()
  const tab=name=>page.locator('[aria-controls='+name+'Settings]').click()
  await sprint()
  await view('fall-jump')
  await page.waitForFunction(()=>study.pilot.clock>4)
  await view('fall')
  await page.waitForFunction(()=>document.querySelector('#cue').textContent.includes('Space'))
  await view('deploy-now')
  await key('Space')
  await view('opening')
  await page.waitForFunction(()=>study.pilot.opening===1,null,{timeout:3500})
  await view('open')
  await page.waitForFunction(()=>study.pilot.clear<=22)
  await page.keyboard.down('s')
  await page.waitForFunction(()=>study.pilot.mode==='end')
  await page.keyboard.up('s')
  await view('first-result')
  assert.equal(await page.evaluate(()=>study.pilot.reason),'Landed')
  await key('r')
  await key('Escape')
  await tab('audio')
  await page.locator('#windLevel').press('Home')
  await page.locator('#effectsLevel').press('ArrowLeft')
  await view('audio')
  await click('muted')
  await tab('display')
  await view('display')
  await click('blood')
  await click('hints')
  await page.reload()
  await page.waitForFunction(()=>window.study)
  assert.deepEqual(await page.evaluate(()=>{const s=JSON.parse(localStorage['skyglide-1']);return [s.windLevel,s.effectsLevel,s.muted,s.blood,s.hints]}),[0,.89,true,false,false])
  await page.evaluate(()=>study.freefall(15))
  assert.equal(await page.evaluate(()=>study.pilot.reason),'Terrain impact')
  assert.ok(await page.locator('#strike').isHidden())
  await key('r')
  await key('Escape')
  await tab('display')
  await click('blood')
  await click('hints')
  await key('Escape')
  await key('m')
  await page.evaluate(()=>study.freefall(15))
  await view('impact')
  await page.locator('#restart').waitFor({state:'visible',timeout:4000})
  await view('fatal')
  assert.equal(await page.locator('#modalName').textContent(),'You died')
  await click('menuShop')
  await view('after-crash')
  await click('exitShop')
  await click('restart')
  await atSummit()
  await sprint()
  await page.waitForFunction(()=>study.pilot.canDeploy)
  await key('Space')
  await page.waitForFunction(()=>study.pilot.opening===1)
  await page.keyboard.down('w')
  await page.waitForFunction(()=>study.pilot.sink>20,null,{timeout:4000})
  await view('diving')
  await page.keyboard.up('w')
  await page.keyboard.down('s')
  await page.waitForFunction(()=>study.pilot.sink<6,null,{timeout:4000})
  await page.keyboard.up('s')
  console.log('PASS timed first jump, brake, landing, settings, crash, recovery and canopy dive')
}
if(arg==='shop'||hosted){
  await page.setViewportSize({width:1280,height:720})
  const click=id=>page.locator('#'+id).click({timeout:5000})
  const key=k=>page.keyboard.press(k)
  const career=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('skyglide-career-1')))
  const pilot=()=>page.evaluate(()=>({...study.pilot}))
  assert.equal((await pilot()).suit,-1)
  await view('new-summit')
  await click('openShop')
  await view('shop')
  await click('suit1')
  assert.ok(await page.locator('#purchase').isDisabled())
  await click('suit2')
  await view('shop-kestrel')
  await click('trial')
  await atSummit()
  await sprint()
  assert.equal((await pilot()).suit,2)
  // A precision landing in the trial must not award money or record a best.
  await page.evaluate(()=>Object.assign(study.pilot,{mode:'chute',x:-125,z:7650,y:8,clear:6,
    opening:1,speed:5,sink:3,progress:7400,range:7400,split:36}))
  await page.keyboard.down('s')
  await page.waitForFunction(()=>study.pilot.mode==='end')
  await page.keyboard.up('s')
  assert.equal((await pilot()).reason,'Landed')
  assert.match(await page.innerText('#result'),/No earnings/)
  assert.equal(await page.locator('#compare').count(),0)
  assert.equal(await career(),null)
  await click('menuShop')
  await click('suit2')
  await click('trial')
  await sprint()
  await page.evaluate(()=>{study.pilot.y=0})
  await page.waitForFunction(()=>study.pilot.mode==='end')
  assert.equal(await career(),null)
  await click('restart')
  await atSummit()
  assert.equal((await pilot()).suit,-1)
  await page.evaluate(()=>study.freefall(24,9.7))
  assert.equal((await pilot()).reason,'Landed')
  assert.ok((await career()).credits>=80&&(await career()).credits<100)
  await view('first-earnings')
  await click('menuShop')
  assert.equal(await page.locator('#suit0').getAttribute('aria-pressed'),'true')
  await view('shop-patched')
  await click('purchase')
  assert.equal((await career()).equipped,0)
  await click('partsTab')
  await view('shop-parts')
  await click('purchase')
  assert.equal((await career()).tuning,1)
  await click('goalsTab')
  await click('goal0')
  await click('purchase')
  assert.equal((await career()).pin,0)
  await view('shop-challenges')
  await key('Escape')
  await click('restart')
  await atSummit()
  assert.equal((await pilot()).tuning,1)
  await page.evaluate(()=>study.run(-.4,260))
  assert.equal((await pilot()).reason,'Landed')
  await view('paid-landing')
  assert.ok((await career()).badges&1)
  assert.equal((await career()).pin,-1)
  await key('g')
  await click('suit1')
  await view('shop-ridge')
  await click('purchase')
  await page.reload()
  await page.waitForFunction(()=>window.study)
  assert.equal((await pilot()).suit,1)
  assert.equal((await pilot()).tuning,1)
  await page.evaluate(()=>{for(let i=0;i<8;i++)study.run(.24,260)})
  await click('menuShop')
  for(const i of [2,3]){
    await click('suit'+i)
    await click('purchase')
    assert.equal((await career()).equipped,i)
  }
  await click('partsTab')
  for(let i=0;i<2;i++)await click('purchase')
  assert.equal((await career()).tuning,3)
  for(let i=1;i<=5;i++){
    await click('part'+i)
    await view('gear-'+i)
    await click('purchase')
  }
  await view('shop-upgraded')
  await click('suitsTab')
  await view('shop-apex')
  const before=await page.evaluate(()=>({...study.memory}))
  for(let i=0;i<8;i++)await click('suit'+(i%4))
  assert.deepEqual(await page.evaluate(()=>({...study.memory})),before)
  await click('exitShop')
  await click('restart')
  await atSummit()
  await page.evaluate(()=>study.run(-.4,260))
  assert.equal((await pilot()).reason,'Landed')
  for(const field of ['boots','diveKit','slider','brakes','pitchKit'])assert.equal((await pilot())[field],1)
  console.log('PASS starter, shop, trial, earnings, upgrades, purchasing, persistence, equipping, GPU resources, full landing',await career(),before)
}
if(arg.startsWith('shore')||arg==='lake'){
  await page.evaluate(()=>{localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:3})})
  await page.click('#maps')
  await page.click('#kestrel')
  await page.waitForFunction(()=>window.study?.pilot.y===3340)
}
if(arg.startsWith('shore')){
  // Make a subpixel camera pass across the lake. Count large frame-to-frame
  // changes in the blue/green balance in the meadow and lake, excluding the pilot.
  const rows=await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2')
    const rows=[]
    for(const quality of [0,1,2]){
      study.setQuality(quality)
      const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
      // Follow the Apex over Kestrel's enlarged lake.
      for(const seconds of [131,141,148,155]){
        const dx=Math.round(w*(seconds===131?.40:.34)),dy=Math.round(h*.59)
        const sw=Math.round(w*(seconds===131?.18:.32)),sh=Math.round(h*.22)
        const frame=new Uint8Array(sw*sh*4)
        const prev=new Float32Array(sw*sh)
        let sum=0,worst=0,peak=''
        for(let i=0;i<24;i++){
          study.run(-.4,seconds+i/120)
          if(study.pilot.mode!=='fly')throw Error('Lake pass interrupted at '+seconds)
          study.draw(.3)
          gl.readPixels(dx,dy,sw,sh,gl.RGBA,gl.UNSIGNED_BYTE,frame)
          let changed=0,left=sw,right=0,top=sh,bottom=0
          for(let j=0;j<prev.length;j++){
            const v=frame[4*j+2]-frame[4*j+1]
            if(i&&Math.abs(v-prev[j])>35){
              changed++
              left=Math.min(left,j%sw);right=Math.max(right,j%sw)
              top=Math.min(top,sh-1-Math.floor(j/sw));bottom=Math.max(bottom,sh-1-Math.floor(j/sw))
            }
            prev[j]=v
          }
          if(changed>worst)peak=[i,left,top,right,bottom].join(',')
          sum+=changed;worst=Math.max(worst,changed)
        }
        rows.push({quality,seconds,sum,worst,peak})
      }
    }
    return rows
  })
  console.table(rows)
  writeFileSync('test-output/'+channel+'-'+arg+'.json',JSON.stringify(rows,null,2))
  // Allow for subpixel shoreline motion. The previous overlapping surfaces
  // produced bursts of hundreds of pixels changing in a single frame.
  assert.ok(rows.every(r=>r.worst<60),'Large discontinuity on the lake approach')
}
if(arg==='lake'){
  await page.setViewportSize({width:1000,height:600})
  await page.evaluate(()=>{localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:3})})
  await page.reload()
  await page.waitForFunction(()=>window.study)
  for(const seconds of [131,141,148,155]){
    await page.evaluate(t=>study.run(-.4,t),seconds)
    await view('lake'+seconds)
  }
}
if(arg==='tuck'||hosted){
  await page.evaluate(()=>study.restart())
  await page.setViewportSize({width:1180,height:690})
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('w')
  await page.waitForFunction(()=>study.pilot.mode==='fly')
  await page.keyboard.up('w')
  await page.waitForFunction(()=>study.pilot.tuck>.95,null,{timeout:3500})
  assert.equal(await page.textContent('#speedLabel'),'Tucked')
  await page.keyboard.up('ShiftLeft')
  await page.waitForFunction(()=>study.pilot.tuck<.02)
  await page.evaluate(()=>study.run(0,10))
  await view('wings-open')
  await page.keyboard.down('ShiftRight')
  await page.waitForFunction(()=>study.pilot.tuck>.97,null,{timeout:1500})
  await view('wings-tucked')
  await page.keyboard.up('ShiftRight')
  await page.waitForFunction(()=>study.pilot.tuck<.02)
  assert.equal(await page.textContent('#speedLabel'),'Airspeed')
  await page.keyboard.down('ShiftLeft')
  await page.waitForFunction(()=>study.pilot.tuck>.9)
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>study.pilot.mode==='chute'&&study.pilot.tuck<.01)
  await page.keyboard.up('ShiftLeft')
  assert.equal(await page.textContent('#speedLabel'),'Airspeed')
  console.log('PASS both Shift keys, held sprint, reopening, deployment and HUD')
}
if(arg==='deck'){
  const waitLock=locked=>page.waitForFunction(expected=>
    (document.pointerLockElement===document.querySelector('#game>canvas'))===expected,locked,{timeout:3500})
  const moveMouse=(dx,dy)=>page.evaluate(([movementX,movementY])=>{
    document.querySelector('#game>canvas').dispatchEvent(new MouseEvent('mousemove',{bubbles:true,movementX,movementY}))
  },[dx,dy])
  await atSummit()
  await page.mouse.click(840,480)
  await waitLock(true)
  const bearing=await page.textContent('#ticks')
  await moveMouse(150,25)
  await page.waitForFunction(old=>document.querySelector('#ticks').textContent!==old,bearing,{timeout:2500})
  await page.keyboard.press('Tab')
  await waitLock(false)
  await page.click('#maps',{timeout:3000})
  await page.click('#closeMaps')
  await page.keyboard.press('r')
  await sprint(async()=>{await waitLock(true)})
  await waitLock(false)
  // Wait for the suit to pressurise before comparing the same input in both modes.
  await page.waitForFunction(()=>study.pilot.clock>6)
  await moveMouse(180,100)
  await page.waitForTimeout(300)
  assert.ok(await page.evaluate(()=>Math.abs(study.pilot.roll)<.08&&Math.abs(study.pilot.trim)<.08))
  await page.keyboard.press('Space')
  await page.waitForFunction(()=>study.pilot.opening===1)
  await waitLock(false)
  await page.keyboard.press('r')
  await page.click('#menu')
  assert.equal(await page.textContent('#steer [aria-pressed=true]'),'WASD')
  await page.getByText('WASD + mouse',{exact:true}).click()
  await page.click('#resume')
  await sprint(async()=>{await waitLock(true)})
  await waitLock(true)
  await page.waitForFunction(()=>study.pilot.clock>6)
  await moveMouse(180,0)
  await page.waitForFunction(()=>study.pilot.roll>.13,null,{timeout:2000})
  await page.keyboard.press('r')
  await waitLock(false)
  await atSummit()
  console.log('PASS deck click and WASD look, toolbar release, keyboard-only flight and chute, optional mouse steering')
}
if(arg==='controls'){
  await page.evaluate(()=>{
    document.addEventListener('contextmenu',e=>window.menuBlocked=e.defaultPrevented)
  })
  for(const key of ['a','d']){
    await page.evaluate(()=>study.run(0,8))
    await page.keyboard.down(key)
    await page.waitForFunction(k=>study.pilot.roll*(k==='a'?-1:1)>.25,key,{timeout:2500})
    await page.mouse.click(830,415,{button:'right'})
    // Simulate the missing keyup when a native context menu takes focus.
    await page.waitForTimeout(1250)
    const result=await page.evaluate(()=>[window.menuBlocked,study.pilot.mode,study.pilot.roll])
    await page.keyboard.up(key)
    console.log(key,result)
    assert.ok(result[0]&&result[1]==='fly'&&Math.abs(result[2])<.08)
  }
  await page.evaluate(()=>study.restart())
  await page.keyboard.press('Escape')
  await page.click('[aria-controls="codes"]')
  const field=page.locator('#code')
  for(const [code,credits] of [['wrong',0],['joji',10000],['joji',20000]]){
    await field.fill(code)
    await field.press('Enter')
    assert.equal(await page.evaluate(()=>JSON.parse(localStorage['skyglide-career-1']).credits),credits)
  }
  await view('codes')
  await page.reload()
  await page.waitForFunction(()=>window.study)
  assert.equal(await page.locator('#wallet').textContent(),'$20,000')
  await page.keyboard.press('g')
  await page.click('#partsTab')
  for(let i=0;i<6;i++){
    await page.click('#part'+i)
    for(let n=0;n<5;n++)await page.click('#purchase',{timeout:3000})
    assert.ok(await page.isDisabled('#purchase'))
    assert.equal(await page.locator('#part'+i+' .filled').count(),5)
  }
  await view('all-parts')
  await page.reload()
  await page.waitForFunction(()=>window.study)
  assert.equal(await page.locator('#wallet').textContent(),'$5,070')
  assert.ok(await page.evaluate(()=>['tuning','boots','diveKit','slider','brakes','pitchKit'].every(k=>study.pilot[k]===5)))
  console.log('PASS steering reset, invalid code, two awards, all 30 upgrades and persistence')
}
if(arg==='gait'){
  await page.setViewportSize({width:840,height:600})
  const audit=await page.evaluate(()=>{
    const results=[],shots=[]
    for(let suit=-1;suit<=3;suit++){
      study.restart()
      const p=study.pilot
      p.suit=suit;p.boots=suit===3?5:0
      let previous,peak=0,where='',low=1
      for(let i=0;i<620;i++){
        if(p.mode==='walk'){
          if(p.move(1,0,0,1/120,i>156))p.action()
        }else p.tick(0,0)
        const joints=study.joints()
        for(let j=0;j<joints.length;j++){
          const joint=joints[j]
          if(previous){
            const angle=joint.quaternion.angleTo(previous[j])
            if(!Number.isFinite(angle))throw Error('Invalid pose')
            if(angle>peak){peak=angle;where=[i,j,p.mode,p.clock].join(' ')}
          }
          if(p.mode==='walk'&&j%3===2){
            joint.updateWorldMatrix(true,false)
            low=Math.min(low,joint.matrixWorld.elements[13]-p.y)
          }
        }
        previous=joints.map(j=>j.quaternion.clone())
        if(suit===0&&[100,188,253,301].includes(i))shots.push(['stride'+i,study.portrait(.54,.08,3.8)])
        if(p.clock>1.8)break
      }
      results.push({suit,peak,where,low,clock:p.clock})
    }
    return {results,shots}
  })
  console.table(audit.results)
  for(const [name,url] of audit.shots)writeFileSync('test-output/'+name+'.jpg',Buffer.from(url.split(',')[1],'base64'))
  assert.ok(audit.results.every(v=>v.clock>1.8&&v.peak<.25&&v.low>.10))
}
if(arg==='handling'){
  await page.setViewportSize({width:1024,height:720})
  const shots=await page.evaluate(()=>{
    const poses=[]
    for(const run of [false,true]){
      study.restart()
      const p=study.pilot
      for(let i=0;i<130;i++)p.move(1,0,0,1/120,run)
      for(let i=0;i<4;i++){
        p.stride=Math.PI*i/4
        poses.push([(run?'run':'walk')+i,study.portrait(Math.PI*.5,.04,3.8)])
      }
    }
    study.restart()
    const runner=study.pilot
    for(let i=0;i<400&&!runner.move(1,0,0,1/120,true);i++){}
    if(!runner.edge)throw Error('Runner missed the edge')
    runner.action()
    for(let n=0;n<=200;n++){
      if([0,24,54,94,146,200].includes(n))poses.push(['exit'+n,study.portrait(Math.PI*.5,.1,3.8)])
      runner.tick(0,0)
    }
    study.run(0,10)
    return poses
  })
  for(const [name,url] of shots)writeFileSync('test-output/'+name+'.jpg',Buffer.from(url.split(',')[1],'base64'))
  await page.keyboard.down('w')
  await page.waitForFunction(()=>study.pilot.airspeed*3.6>222)
  await page.keyboard.up('w')
  const dive=await page.evaluate(()=>[study.pilot.airspeed,study.pilot.sink])
  await page.keyboard.down('s')
  await page.waitForFunction(()=>study.pilot.sink<15)
  await page.keyboard.up('s')
  const flare=await page.evaluate(()=>[study.pilot.airspeed,study.pilot.sink])
  assert.ok(flare[0]<dive[0]&&flare[1]<dive[1])
  await page.keyboard.down('a')
  await page.waitForFunction(()=>study.pilot.roll<-.68)
  await page.keyboard.up('a')
  await page.keyboard.down('d')
  await page.waitForFunction(()=>study.pilot.roll>.68)
  await page.keyboard.up('d')
  await page.waitForFunction(()=>Math.abs(study.pilot.roll)<.04)
  assert.equal(await page.evaluate(()=>study.pilot.mode),'fly')
  console.log('PASS dive, recovery and bank reversal. Airspeed and sink in m/s',dive,flare)
}
if(arg==='portraits'){
  await page.setViewportSize({width:840,height:840})
  const portraits=await page.evaluate(()=>{
    const poses=[]
    study.setQuality(2);study.restart()
    const add=(name,...args)=>poses.push([name,study.portrait(...args)])
    add('rear',0,.08,3.35);add('visor',2.93,.035,3.45);add('side',1.64,.1,3.5)
    add('front',2.5,-.05,3.6)
    study.run(.24,14)
    add('top',0,1.43,3.5);add('chase',0,.53,3.75);add('glide',1.47,.65,3.5)
    study.run(.24,25);add('turn',0,.8,3.82)
    study.run(.24,80);add('under',-.1,0,3.84)
    return poses
  })
  for(const [name,url] of portraits)writeFileSync('test-output/pilot-'+name+'.jpg',Buffer.from(url.split(',')[1],'base64'))
}
if(arg==='maps'||arg==='online-maps'){
  await page.setViewportSize({width:1280,height:720})
  await page.evaluate(()=>{localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:3,credits:125})})
  await page.reload()
  await page.waitForFunction(()=>window.study)
  const ready=async(name,height)=>{
    await page.waitForFunction(h=>window.study?.pilot.y===h,height)
    assert.equal(await page.textContent('#name'),name)
    assert.equal(await page.evaluate(()=>study.pilot.suit),3)
  }
  await ready('MOUNT OLYMPUS',2918)
  await view('mytikas')
  await page.click('#maps')
  await view('mountains')
  await page.keyboard.press('Escape')
  await page.waitForSelector('#mapSelect',{state:'hidden'})
  for(const time of [9,20,36,50,59,78,96,115,132,157]){
    await page.evaluate(t=>study.run(-.4,t),time)
    await view('olympus'+time)
    if(time===9){
      assert.equal(await page.textContent('#cue'),'Left is wider · Right pays more')
      assert.match(await page.textContent('#hint'),/Slow down.*Turn.*Speed up.*Parachute/)
      assert.ok(await page.evaluate(()=>study.pilot.pace>=1.5))
    }
  }
  const bank=async()=>{
    const [sum,total,balance]=await page.evaluate(()=>{
      const value=el=>Number(el.textContent.replace(/[^0-9]/g,''))
      return [Array.from(document.querySelectorAll('#result dd')).reduce((n,el)=>n+value(el),0),
        value(document.querySelector('.payout span')),JSON.parse(localStorage['skyglide-career-1']).credits]
    })
    assert.equal(sum,total)
    return {balance,total}
  }
  await page.evaluate(()=>study.run(-.4,260))
  const first=await bank()
  assert.equal(first.balance,125+first.total)
  await view('receipt')
  await page.click('#menuMaps')
  await page.click('#kestrel')
  await ready('KESTREL PASS',3340)
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage['skyglide-career-1']).credits),first.balance)
  await view('north-ridge')
  for(const time of [70,140,159]){
    await page.evaluate(t=>study.run(-.4,t),time)
    await view('kestrel'+time)
  }
  await page.evaluate(()=>study.run(-.4,260))
  const second=await bank()
  assert.equal(second.balance,first.balance+second.total)
  // Coast into the first ridge. Only distance should go into the wallet.
  await page.evaluate(()=>study.run(0,40))
  const crash=await bank()
  const range=await page.evaluate(()=>study.pilot.range)
  assert.ok(range>800&&range<900)
  assert.equal(crash.total,Math.floor(range/10))
  assert.equal(crash.balance,second.balance+crash.total)
  assert.ok(await page.evaluate(()=>{const r=JSON.parse(localStorage['skyglide-1']).records
    return r.olympus.best>12400&&r.kestrel.best>12400&&r.olympus.best!==r.kestrel.best}))
  await page.click('#restart')
  await page.click('#maps')
  await page.click('#olympus')
  await ready('MOUNT OLYMPUS',2918)
  console.log('PASS mountains, independent records, shared gear, earnings and bank',first,second)
}
if(arg==='views'){
  await page.setViewportSize({width:1280,height:720})
  await view('summit')
  await page.keyboard.down('Shift')
  await page.keyboard.down('w')
  await view('sprint')
  assert.ok(await page.evaluate(()=>study.pilot.run>.8))
  await page.keyboard.up('w')
  await page.keyboard.up('Shift')
  await page.keyboard.press('r')
  await atSummit()
  await sprint(()=>view('run-up'))
  await view('jump')
  for(const time of [12,17,23,25,45,65,70,75,80,85]){
    await page.evaluate(t=>study.run(-.4,t),time)
    await view('flight'+time)
  }
  await page.evaluate(()=>study.restart())
  await page.keyboard.press('Escape')
  await view('pause')
}
if(arg.startsWith('start')){
  console.log('Ready in ms',await page.evaluate(()=>performance.now()))
  const report=await page.evaluate(async()=>{
    study.setQuality(2);study.walk()
    const data=[],hitches=[],start=await new Promise(requestAnimationFrame)
    let prev=start
    while(prev-start<9000){
      const t=await new Promise(requestAnimationFrame)
      if(t-prev>30)hitches.push({elapsed:t-start,clock:study.pilot.clock,duration:t-prev})
      data.push(t-prev);prev=t
    }
    data.sort((a,b)=>a-b)
    return {mode:study.pilot.mode,frames:data.length,fps:+(data.length*1000/(prev-start)).toFixed(1),worst:+data.at(-1).toFixed(2),p99:+data[Math.floor(data.length*.99)].toFixed(2),hitches}
  })
  console.log(report)
  assert.equal(report.mode,'fly')
  writeFileSync('test-output/'+channel+'-'+arg+'.json',JSON.stringify({gpu,channel,report},null,2))
}
if(arg.startsWith('full')){
  const report=await page.evaluate(async()=>{
    study.setQuality(2)
    study.walk()
    const data=[],hitches=[],start=await new Promise(requestAnimationFrame)
    let prev=start
    while(study.pilot.mode!=='end'&&prev-start<240000){
      const t=await new Promise(requestAnimationFrame)
      if(t-prev>25)hitches.push({mode:study.pilot.mode,seconds:+((t-start)/1000).toFixed(2),duration:+(t-prev).toFixed(2)})
      data.push(t-prev);prev=t
    }
    data.sort((a,b)=>a-b)
    return {reason:study.pilot.reason,distance:study.pilot.range,frames:data.length,seconds:+((prev-start)/1000).toFixed(2),fps:+(data.length*1000/(prev-start)).toFixed(1),p95:+data[Math.floor(data.length*.95)].toFixed(2),p99:+data[Math.floor(data.length*.99)].toFixed(2),worst:+data.at(-1).toFixed(2),over50:data.filter(v=>v>50).length,hitches}
  })
  console.log(report)
  writeFileSync('test-output/'+channel+'-'+arg+'.json',JSON.stringify({gpu,channel,report},null,2))
  assert.equal(report.reason,'Landed')
}
if(arg==='audit'){
  const key=k=>page.keyboard.press(k)
  await page.evaluate(()=>localStorage.setItem('skyglide-1',JSON.stringify({
    quality:6,gain:19,assist:'no',best:'999999999',mouse:1,steady:true
  })))
  await page.reload()
  await page.waitForFunction(()=>window.study)
  await key('Escape')
  assert.equal(await page.locator('#quality [aria-pressed=true]').textContent(),'Medium')
  assert.equal(await page.locator('#steer [aria-pressed=true]').textContent(),'WASD')
  assert.equal(await page.locator('#gain').inputValue(),'2.1')
  assert.ok(!await page.locator('#assist').isChecked()&&await page.locator('#motion').isChecked())
  await page.setViewportSize({width:1024,height:600})
  const frozen=await page.evaluate(()=>{
    const gl=document.querySelector('canvas').getContext('webgl2'),pixel=new Uint8Array(4)
    study.setQuality(0)
    gl.readPixels(384,375,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
    return [gl.drawingBufferWidth,gl.drawingBufferHeight,pixel[0]+pixel[1]+pixel[2],document.querySelector('#hud').inert]
  })
  assert.deepEqual(frozen.slice(0,2),[768,450])
  assert.ok(frozen[2]>10&&frozen[3])
  await page.locator('#restart').click()
  await atSummit()
  await sprint()
  await page.waitForFunction(()=>study.pilot.mode==='fly'&&!document.querySelector('#hint').textContent.includes('Parachute'))
  await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('Parachute'))
  for(const width of [1280,1024,960,900,800,640]){
    await page.setViewportSize({width,height:600})
    const clashes=await page.evaluate(()=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect()
      const intersect=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
      const pilot={left:innerWidth*.42,right:innerWidth*.58,top:innerHeight*.47,bottom:innerHeight*.72}
      const hits=['place','stats'].filter(id=>intersect(rect(id),rect('hint')))
      if(intersect(pilot,rect('hint')))hits.push('pilot')
      return hits
    })
    assert.deepEqual(clashes,[],'Overlapping HUD at '+width+'px')
  }
  await page.setViewportSize({width:1280,height:720})
  const delta=await page.evaluate(()=>Math.abs(study.pilot.airspeed*3.6-Number(document.getElementById('speed').textContent)))
  assert.ok(delta<5)
  await key('Escape')
  await page.getByText('WASD + mouse',{exact:true}).click()
  await page.locator('#resume').click()
  await page.waitForFunction(()=>document.pointerLockElement===document.querySelector('canvas'),null,{timeout:3000})
  await page.keyboard.down('d')
  await page.waitForFunction(()=>study.pilot.roll>.16,null,{timeout:3500})
  await page.mouse.click(590,310,{button:'right'})
  await page.waitForFunction(()=>Math.abs(study.pilot.roll)<.05,null,{timeout:1800})
  await page.keyboard.up('d')
  assert.ok(await page.evaluate(()=>!!document.pointerLockElement))
  await page.evaluate(()=>document.exitPointerLock())
  await page.locator('#resume').waitFor({state:'visible',timeout:3000})
  const time=await page.evaluate(()=>study.pilot.clock)
  await page.waitForTimeout(150)
  assert.equal(await page.evaluate(()=>study.pilot.clock),time)
  await page.locator('#restart').click()
  await atSummit()
  await page.evaluate(()=>study.run(.24,260))
  assert.equal(await page.locator('#modalName').textContent(),'Landed')
  assert.ok(await page.evaluate(()=>JSON.parse(localStorage['skyglide-1']).record===study.pilot.split&&study.pilot.split>0))
  assert.equal(await page.locator('#cue').textContent(),'')
  assert.equal(await page.locator('#hint').textContent(),'')
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('skyglide-1')).best===study.pilot.range),true)
  const firstTime=await page.evaluate(()=>study.pilot.split)
  await page.evaluate(()=>study.run(-.4,260))
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage['skyglide-1']).times.slice(0,2)),
    [await page.evaluate(()=>study.pilot.split),firstTime])
  await page.reload()
  await page.waitForFunction(()=>window.study)
  await page.evaluate(()=>study.run(.24,260))
  assert.match(await page.locator('#result').innerText(),/Matched best/)
  await view('route-result')
  console.log('PASS saved preferences, paused redraw, HUD layout, mouse release, landing record')
}
if(arg==='smoke'){
  const key=k=>page.keyboard.press(k)
  await page.waitForFunction(()=>study.fps>0)
  await page.keyboard.down('w')
  await page.keyboard.down('Shift')
  await page.waitForFunction(()=>study.pilot.mode==='fly')
  await page.keyboard.up('Shift')
  await page.waitForTimeout(380)
  assert.equal(await page.evaluate(()=>study.pilot.mode),'fly')
  await page.keyboard.up('w')
  await page.keyboard.down('a')
  await page.waitForFunction(()=>study.pilot.roll<-.25)
  await page.keyboard.up('a')
  await key('Escape')
  assert.ok(await page.locator('#panel').isVisible())
  const t=await page.evaluate(()=>study.pilot.clock)
  await page.waitForTimeout(200)
  assert.equal(await page.evaluate(()=>study.pilot.clock),t)
  await page.locator('[aria-controls=displaySettings]').click()
  for(const name of ['Low','Medium','High']){
    const b=page.getByRole('button',{name,exact:true})
    await b.click()
    assert.equal(await b.getAttribute('aria-pressed'),'true')
  }
  await page.locator('[aria-controls=flightSettings]').click()
  await page.getByText('WASD + mouse',{exact:true}).click()
  await page.locator('#invert').check()
  await page.locator('#resume').click()
  await page.waitForFunction(()=>study.pilot.clock>1.5)
  await key('Space')
  await page.waitForFunction(()=>study.pilot.opening===1)
  await key('r')
  assert.equal(await page.evaluate(()=>study.pilot.mode),'walk')
  await page.reload()
  await page.waitForFunction(()=>window.study)
  assert.ok(await page.locator('#invert').isChecked())
  assert.equal(await page.getByText('High',{exact:true}).getAttribute('aria-pressed'),'true')
  const before=await page.evaluate(()=>({...study.memory}))
  for(let i=0;i<20;i++){
    await page.evaluate(()=>study.run(0,4))
    await key('r')
    await atSummit()
  }
  const after=await page.evaluate(()=>({...study.memory}))
  console.log('GPU resources',before,after)
  assert.ok(after.geometries<=before.geometries+4&&after.textures<=before.textures+1)
  await page.evaluate(()=>study.run(0,27))
  assert.equal(await page.evaluate(()=>study.pilot.mode),'end')
  await page.locator('#restart').click()
  await atSummit()
  await page.evaluate(()=>study.run(.24,260))
  assert.equal(await page.evaluate(()=>study.pilot.reason),'Landed')
  await page.locator('#restart').click()
  await atSummit()
  console.log('PASS walk, jump, bank, pause, presets, saved settings, chute, 20 restarts, contact, landing, summit')
}
if(arg.startsWith('bench')){
  assert.match(gpu,/5700 XT/)
  await page.evaluate(sync=>study.sync(sync),arg.includes('sync'))
  const results=[]
  for(const quality of [1,2,0]){
    for(const seconds of [-1,11,45,80]){
      const r=await page.evaluate(async({quality,seconds})=>{
        study.setQuality(quality)
        const canvas=document.querySelector('canvas')
        if(canvas.width!==(quality===0?1440:1920)||canvas.height!==(quality===0?810:1080))throw Error('Incorrect canvas size')
        if(seconds<0)study.restart()
        else study.run(-.4,seconds)
        await new Promise(resolve=>setTimeout(resolve,900))
        const data=[]
        const start=await new Promise(requestAnimationFrame)
        let prev=start
        while(prev-start<5000){
          const t=await new Promise(requestAnimationFrame)
          data.push(t-prev);prev=t
        }
        data.sort((a,b)=>a-b)
        return {quality,seconds,fps:+(data.length*1000/(prev-start)).toFixed(1),p95:+data[Math.floor(data.length*.95)].toFixed(2),p99:+data[Math.floor(data.length*.99)].toFixed(2),worst:+data.at(-1).toFixed(2),calls:study.info.calls,triangles:study.info.triangles,width:canvas.width,height:canvas.height}
      },{quality,seconds})
      results.push(r);console.log(JSON.stringify(r))
    }
  }
  writeFileSync('test-output/'+channel+'-'+arg+'.json',JSON.stringify({gpu,channel,results},null,2))
}
assert.deepEqual(failures,[])
}finally{await browser.close()}
