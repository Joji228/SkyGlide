import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const url=new URL('../dist/index.html?map=kestrel#test',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  for(const mobile of [false,true]){
    const viewport=mobile?{width:568,height:320}:{width:1280,height:720}
    const page=await browser.newPage({isMobile:mobile,hasTouch:mobile,viewport})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click()
    const ready=()=>page.waitForFunction(()=>window.study,null,{timeout:35000})
    const storage=()=>page.evaluate(()=>({...localStorage}))
    const snapshot=name=>page.screenshot({path:'test-output/reset-'+viewport.width+'-'+name+'.jpg',quality:90})
    await page.addInitScript(()=>{
      if(sessionStorage.seeded)return
      sessionStorage.seeded='yes'
      localStorage['unrelated']='keep'
      localStorage['skyglide-1']=JSON.stringify({quality:0,muted:true,invert:true,windLevel:.32,best:5000,record:45,
        times:[42],records:{kestrel:{best:7200,times:[45]},olympus:{best:9100}}})
      localStorage['skyglide-career-1']=JSON.stringify({highest:3,equipped:3,credits:12000,badges:3,
        tuning:5,boots:2,diveKit:3,slider:4,brakes:1,pitchKit:1,
        journal:{flights:20,landings:10,paint:1,colours:3,setup:2,owned:7,ghost:true,forecast:1}})
      for(const id of ['olympus','dolomites','kestrel'])localStorage['skyglide-ghost-1-'+id+'-3']='[]'
    })
    await page.goto(url)
    await ready()
    page.setDefaultTimeout(5000)
    if(mobile){
      await click('#menu')
      assert.equal(await page.textContent('#restart'),'Return to summit')
      await click('#restart')
      assert.equal(await page.evaluate(()=>study.pilot.suit),3)
      await click('#menu')
    }else{
      await page.evaluate(()=>study.run(-.4,260))
      await click('#resultSettings')
    }
    const before=await storage()
    assert.equal(await page.isVisible('#resetProgress'),false)
    await click('[aria-controls=careerSettings]')
    assert.equal(await page.textContent('#careerUpgrades'),'16 / 30')
    await snapshot('career')
    await click('#resetProgress')
    assert.ok(await page.isVisible('#resetDialog'))
    assert.equal(await page.evaluate(()=>document.activeElement.id),'cancelReset')
    await snapshot('confirm')
    await page.keyboard.press('r')
    assert.ok(await page.isVisible('#resetDialog'))
    await page.keyboard.press('Escape')
    await page.waitForSelector('#resetDialog',{state:'hidden'})
    assert.ok(await page.isVisible('#careerSettings'))
    await click('#resetProgress')
    await click('#cancelReset')
    assert.deepEqual(await storage(),before)
    await click('#resetProgress')
    await Promise.all([page.waitForEvent('framenavigated',{timeout:15000}),click('#confirmReset')])
    await ready()
    const after=await storage()
    assert.deepEqual(Object.keys(after).sort(),['skyglide-1','unrelated'])
    assert.equal(after.unrelated,'keep')
    const prefs=JSON.parse(after['skyglide-1'])
    assert.deepEqual([prefs.muted,prefs.invert,prefs.windLevel,prefs.quality],[true,true,.32,0])
    assert.deepEqual(prefs.records,{})
    assert.ok(!prefs.best&&!prefs.record&&!prefs.times)
    assert.equal(await page.textContent('#wallet'),'$0')
    const pilot=await page.evaluate(()=>study.pilot)
    assert.equal(pilot.suit,-1)
    assert.equal(pilot.mode,'walk')
    for(const key of ['tuning','boots','diveKit','slider','brakes','pitchKit','setup','paint'])assert.equal(pilot[key],0)
    await click('#menu')
    await click('[aria-controls=careerSettings]')
    assert.equal(await page.textContent('#careerFlights'),'0')
    assert.equal(await page.textContent('#careerSuits'),'0 / 4')
    assert.equal(await page.textContent('#careerUpgrades'),'0 / 30')
    assert.deepEqual(errors,[])
    console.log('PASS',viewport.width,'cancel, shortcuts, reset, reload, settings and unrelated storage')
    await page.close()
  }
}finally{await browser.close()}
