import {chromium,devices} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const mode=process.argv[2]||'play'
const map=process.argv[3]??'olympus'
if(!['kestrel','dolomites','olympus'].includes(map))throw Error('Unknown course '+map)
const base=mode==='online'?'https://joji228.github.io/SkyGlide/?touch='+Date.now():
  new URL('../dist/index.html',import.meta.url).href+'?map='+map
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  const page=await browser.newPage({...devices['Pixel 7'],isMobile:true,hasTouch:true,
    viewport:{width:390,height:844},deviceScaleFactor:2.75})
  const cdp=await page.context().newCDPSession(page)
  const errors=[]
  page.on('pageerror',err=>{errors.push(err.message);console.error(err)})
  page.on('console',msg=>{if(msg.type()==='error'){errors.push(msg.text());console.error(msg.text().slice(0,800))}})
  page.setDefaultTimeout(7500)
  const find=id=>page.locator('#'+id)
  const tap=id=>find(id).tap()
  const wait=(fn,timeout=6000)=>page.waitForFunction(fn,null,{timeout})
  const shot=async label=>{
    await page.waitForTimeout(140)
    await page.screenshot({path:'test-output/mobile-'+label+'.jpg',quality:90,scale:'css'})
  }
  const pointer=async (id,number=1)=>{
    const box=await find(id).boundingBox()
    assert.ok(box,'Hidden '+id)
    return {x:Math.floor(box.x+box.width/2),y:Math.floor(box.y+box.height/2),id:number}
  }
  const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  const release=()=>send('touchEnd')
  const resize=async(width,height)=>{
    await page.setViewportSize({width,height})
    await page.waitForTimeout(180)
  }
  const visibleButtons=async ids=>{
    const missed=await page.evaluate(ids=>ids.filter(id=>{
      const element=document.getElementById(id)
      const b=element.getBoundingClientRect()
      return b.width<38||b.height<34||b.x<0||b.y<0||b.right>innerWidth||b.bottom>innerHeight||
        !element.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))
    }),ids)
    assert.deepEqual(missed,[],'Unreachable controls at '+JSON.stringify(page.viewportSize())+': '+missed)
  }
  const fromSummit=async(production=false)=>{
    await tap('restart')
    await page.waitForTimeout(300)
    await visibleButtons(['stick','padHold','openShop'])
    assert.equal(await find('retry').count(),0)
    if(!production)assert.ok(await page.evaluate(()=>study.pilot.mode==='walk'&&study.pilot.z===-12&&study.pilot.walkZ===0))
    assert.ok(await find('padTuck').isHidden())
    await send('touchStart',await pointer('padHold'))
    await wait(()=>!document.getElementById('stats').hidden)
    await release()
  }
  if(mode==='route'||mode==='crag'){
    const suit=Number(process.argv[4]??0)
    assert.ok([0,1,2,3].includes(suit))
    await page.addInitScript(index=>localStorage.setItem('skyglide-career-1',JSON.stringify({highest:index,equipped:index,credits:0,tuning:0,pin:0})),suit)
  }
  if(mode==='online'){
    await resize(844,390)
    const response=await page.goto('https://joji228.github.io/SkyGlide/')
    assert.equal(response.status(),200)
    await find('load').waitFor({state:'hidden',timeout:20000})
    assert.equal(await page.evaluate(()=>typeof window.study),'undefined')
    await tap('openShop');await tap('exitShop')
    await tap('menu');await fromSummit(true)
    await wait(()=>Number(document.getElementById('speed').textContent)>60)
    console.log('PASS production URL, shop, summit, launch and acceleration')
  }
  await page.goto(base+'#test')
  await wait(()=>!!window.study,20000)
  if(mode!=='online'){
    assert.ok(await find('rotateDevice').isVisible())
    assert.ok(await find('game').evaluate(game=>game.inert))
    await resize(844,390)
    assert.ok(await find('rotateDevice').isHidden())
  }
  const info=await page.evaluate(()=>{
    const canvas=document.querySelector('canvas')
    return [document.body.classList.contains('touch'),canvas.width,canvas.height,
      document.querySelector('#quality [aria-pressed=true]').textContent,study.info.triangles]
  })
  console.log('Touch, render dimensions, quality and triangles',info)
  assert.ok(info[0]&&info[1]*info[2]<=640000&&info[3]==='Low')
  const controls=['menu','audio','stick','padHold']
  assert.ok(await find('padAction').isHidden()&&await find('padTuck').isHidden())
  await visibleButtons(controls.concat('openShop'))
  await shot('start')

  if(mode==='crag'){
    await tap('maps')
    await visibleButtons(['olympus','kestrel','closeMaps'])
    await tap('closeMaps')
    await page.evaluate(()=>study.run(-.4,45))
    await resize(390,844)
    const freeze=await page.evaluate(()=>study.pilot.clock)
    await page.waitForTimeout(300)
    assert.equal(await page.evaluate(()=>study.pilot.clock),freeze)
    await resize(844,390)
    await wait(()=>study.pilot.clock>45.1)
  }
  if(mode==='brake'){
    await resize(844,390)
    await page.evaluate(()=>study.freefall(11.6,9.7,false))
    await wait(()=>study.pilot.brakeNow)
    await send('touchStart',await pointer('padAction'))
    await wait(()=>study.pilot.mode==='end',15000)
    await release()
    await shot('brake-release')
    assert.equal(await page.evaluate(()=>study.pilot.reason),'Landed')
    await visibleButtons(['restart','menuShop','watch'])
    await tap('restart')
    assert.equal(await page.evaluate(()=>study.pilot.mode),'walk')
    console.log('PASS releasing Brake leaves results visible until Fly again is tapped')
  }else if(mode==='route'){
    // Bank into the west bowl using actual thumb input. No auto-deploy
    // or scripted simulation steps. Only read state for event timing.
    await resize(844,390)
    await tap('menu');await fromSummit()
    await wait(()=>study.pilot.mode==='fly')
    const stick=await pointer('stick')
    for(const [start,dir,duration] of [[12,-1,1.75],[19,1,2.1]]){
      await page.waitForFunction(t=>study.pilot.clock>=t,start,{timeout:20000})
      await send('touchStart',stick)
      await send('touchMove',{...stick,x:stick.x+dir*44})
      await page.waitForFunction(t=>study.pilot.clock>=t,start+duration)
      await release()
    }
    await shot('bowl')
    // Read the same cues a player sees. Use real touches, including
    // release and response time, for the remaining bends and approach.
    await wait(()=>study.pilot.z>=2350||study.pilot.reason,40000)
    let held=0
    const start=Date.now()
    while(Date.now()-start<150000){
      const cue=await find('cue').textContent()
      if(cue==='Tap Deploy'||await page.evaluate(()=>!!study.pilot.reason))break
      const input=cue.endsWith('left')?-1:cue.endsWith('right')?1:0
      if(input!==held){
        if(held)await release()
        if(input){
          await send('touchStart',stick)
          await send('touchMove',{...stick,x:stick.x+input*44})
        }
        held=input
      }
      await page.waitForTimeout(225)
    }
    if(held)await release()
    assert.equal(await page.evaluate(()=>study.pilot.mode),'fly')
    await tap('padAction')
    await wait(()=>study.pilot.clear<=20||study.pilot.reason,22000)
    await send('touchStart',await pointer('padAction'))
    await wait(()=>study.pilot.mode==='end',12000)
    await release()
    await shot('touchdown')
    const result=await page.evaluate(()=>[study.pilot.reason,study.pilot.range,JSON.parse(localStorage['skyglide-career-1']).credits])
    console.log(map,'suit',await page.evaluate(()=>study.pilot.suit),'touch only',result)
    assert.equal(result[0],'Landed')
    assert.ok(result[1]>6100&&result[2]>450)
  }else if(mode==='crag'){
    for(const [w,h] of [[568,320],[740,360],[844,390],[1024,768]]){
      await resize(w,h)
      await page.evaluate(()=>study.run(-.4,49))
      await visibleButtons(controls.concat('padAction','padTuck'))
      await shot('crag-'+w)
      await page.evaluate(()=>study.run(-.4,260))
      await shot('result-'+w)
      await visibleButtons(['menuShop','menuMaps','restart'])
      await page.reload()
      await wait(()=>!!window.study,16000)
    }
  }else if(mode==='views'){
    for(const [w,h] of [[844,390],[740,360],[568,320],[667,375],[1024,768]]){
      await resize(w,h)
      await page.evaluate(()=>study.restart())
      await find('openShop').waitFor({state:'visible'})
      await visibleButtons(controls.concat('openShop'))
      const id=w+'x'+h
      await shot(id)
      await tap('openShop')
      await tap('suit2')
      await shot('store-'+id)
      await tap('partsTab');await tap('part2')
      await shot('parts-'+id)
      await visibleButtons(['part0','part1','part2','part3','part4','part5','purchase'])
      await tap('part5')
      await tap('goalsTab');await tap('goal3')
      await shot('goals-'+id)
      await tap('exitShop')
      await tap('menu')
      await shot('settings-'+id)
      await page.locator('[aria-controls="codes"]').tap()
      await find('code').fill('joji')
      await page.locator('#codes button').tap()
      assert.match(await find('codeStatus').textContent(),/\+\$10,000/)
      await shot('codes-'+id)
      await page.locator('[aria-controls="flightSettings"]').tap()
      await tap('resume')
      await page.evaluate(()=>study.freefall(5))
      await visibleButtons(controls.concat("padAction"))
      await shot('air-'+id)
      await page.evaluate(()=>study.freefall(12,9.7))
      await shot('chute-'+id)
    }
  }else{
    // Use real multi-pointer input, without setting pilot state from the test.
    let stick=await pointer('stick')
    const look={id:2,x:460,y:165}
    await send('touchStart',stick,look)
    await send('touchMove',{...stick,y:stick.y-37},{...look,x:look.x+30})
    await wait(()=>study.pilot.z>-9.55)
    await send('touchCancel')
    await page.waitForTimeout(440)
    assert.ok(await page.evaluate(()=>Math.abs(study.pilot.walkZ)<.03&&study.pilot.x>.02))
    await tap('menu')
    await tap('swap')
    await tap('resume')
    assert.ok((await pointer('stick')).x>200)
    await tap('menu');await tap('swap')
    await tap('restart')
    const run=await pointer('padHold')
    await send('touchStart',run)
    await wait(()=>study.pilot.run>.8)
    await wait(()=>study.pilot.mode==='fly')
    await release()
    await shot('takeoff')
    await wait(()=>study.pilot.clock>4)
    assert.ok(await find('padTuck').isHidden())
    await shot('fall')
    await wait(()=>document.getElementById('cue').textContent==='Tap Deploy',10000)
    await tap('padAction')
    await wait(()=>study.pilot.opening===1)
    await shot('open')
    await wait(()=>study.pilot.clear<=22)
    const brake=await pointer('padAction')
    await send('touchStart',brake)
    await wait(()=>study.pilot.mode==='end',12500)
    await release()
    await shot('result')
    assert.equal(await page.evaluate(()=>study.pilot.reason),'Landed')
    await tap('menuShop')
    assert.equal(await find('suit0').getAttribute('aria-pressed'),'true')
    await tap('purchase')
    await tap('exitShop');await fromSummit()
    assert.equal(await page.evaluate(()=>study.pilot.suit),0)
    await resize(844,390)
    await wait(()=>study.pilot.clock>3)
    stick=await pointer('stick')
    const tuck=await pointer('padTuck',2)
    await send('touchStart',stick,tuck)
    await send('touchMove',{...stick,x:stick.x+38},tuck)
    await wait(()=>study.pilot.tuck>.95&&study.pilot.roll>.16)
    await shot('tuck')
    await send('touchCancel')
    await wait(()=>study.pilot.tuck<.02&&Math.abs(study.pilot.roll)<.05)
    const dive=await pointer('padHold',2)
    await send('touchStart',stick,dive)
    await send('touchMove',{...stick,x:stick.x-38},dive)
    await wait(()=>study.pilot.roll<-.23&&study.pilot.trim>.75)
    await shot('bank')
    await release()
    await wait(()=>Math.abs(study.pilot.roll)<.05&&Math.abs(study.pilot.trim)<.05)
    await tap('padAction')
    await wait(()=>study.pilot.opening===1)
    assert.ok(await find('padTuck').isHidden())
    await send('touchStart',await pointer('padHold'))
    await wait(()=>study.pilot.sink>21)
    await release()
    await tap('menu')
    await tap('restart')
    await tap('openShop')
    await tap('suit3')
    await shot('shop')
    const hit=await pointer('studio')
    await send('touchStart',hit)
    await send('touchMove',{...hit,x:hit.x+92,y:hit.y+34})
    await release()
    await shot('rotate')
    await tap('exitShop')
    await page.reload()
    await wait(()=>!!window.study,16000)
    assert.equal(await page.evaluate(()=>study.pilot.suit),0)
    console.log('PASS swipe, stick, cancel, swap, run, deploy, brake, landing, purchase, rotation, bank + tuck, bank + dive, pause, persistence')
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
