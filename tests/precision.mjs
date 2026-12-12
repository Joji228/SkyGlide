import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  for(const [map,width,height] of [['dolomites',1280,720],['kestrel',740,360],['olympus',568,320]]){
    const touch=width<1000
    const page=await browser.newPage({isMobile:touch,hasTouch:touch,viewport:{width,height}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const click=id=>touch?page.tap(id):page.click(id)
    const shot=async label=>{
      await page.waitForTimeout(100)
      await page.screenshot({path:'test-output/precision-'+map+'-'+label+'.jpg',quality:90})
    }
    const ready=()=>page.waitForFunction(()=>window.study,null,{timeout:30000})
    const career=()=>page.evaluate(()=>JSON.parse(localStorage['skyglide-career-1']))
    const run=()=>page.evaluate(()=>study.run(-.4,260))
    await page.addInitScript(()=>{
      if(!localStorage['skyglide-career-1'])localStorage['skyglide-career-1']=JSON.stringify({highest:2,equipped:2,credits:1100})
    })
    await page.goto(new URL('../dist/index.html?map='+map+'#test',import.meta.url).href)
    await ready()
    page.setDefaultTimeout(7500)
    await page.evaluate(()=>study.run(-.4,145))
    await page.waitForFunction(()=>study.pilot.mode==='chute'&&study.pilot.opening===1,null,{timeout:25000})
    await shot('approach')
    assert.match(await page.textContent('#timer'),/40 m of X/)
    await page.waitForFunction(()=>study.pilot.clear<=42)
    await shot('target')
    await page.waitForFunction(()=>study.pilot.mode==='end')
    assert.equal(await page.textContent('#modalName'),'Landed')
    await shot('receipt')
    const first=await career()
    const id=map+'-2'
    assert.ok(first.journal.records[id].accuracy<=40)
    assert.match(await page.innerText('#result'),/Precision landing/)
    assert.equal(first.credits,1100+Number((await page.textContent('.payout span')).replace(/\D/g,'')))
    const best=first.journal.sections[id+'-left']
    assert.ok(best.length>=4)
    await page.reload();await ready();await run()
    await click('#compare')
    assert.equal(await page.locator('.splits tbody tr').count(),best.length)
    assert.match(await page.innerText('.splits'),/Matched best/)
    await shot('matched')
    await click('#closeLog')
    await click('#menuShop');await click('#partsTab');await click('#part0');await click('#purchase')
    await click('#exitShop')
    assert.equal((await career()).tuning,1)
    await run()
    await shot('improved')
    await click('#compare')
    assert.match(await page.innerText('.splits'),/faster/)
    await shot('splits')
    await click('[data-page="records"]')
    await shot('records')
    await click('#closeLog')
    const before=await career()
    await page.evaluate(()=>study.run(0,40))
    assert.deepEqual((await career()).journal.sections,before.journal.sections)
    assert.deepEqual((await career()).journal.records,before.journal.records)
    assert.deepEqual(errors,[])
    console.log('PASS',map,'precision, receipt, reload, matched and improved sections, crash')
    await page.close()
  }
}finally{await browser.close()}
