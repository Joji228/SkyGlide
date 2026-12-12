import {chromium,devices} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'

const online=process.argv.includes('online')
const base=online?'https://joji228.github.io/SkyGlide/':new URL('../dist/index.html',import.meta.url).href
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-gpu','--mute-audio']})
mkdirSync('test-output',{recursive:true})
try{
  for(const mobile of [false,true]){
    const page=await browser.newPage(mobile?{...devices['Pixel 7'],viewport:{width:740,height:360}}:{viewport:{width:1280,height:720}})
    const errors=[]
    page.on('pageerror',err=>errors.push(err.message))
    await page.addInitScript(()=>{
      window.paints=[]
      function sample(){
        const bar=document.querySelector('#loadTrack')
        if(bar&&bar.hasAttribute('aria-valuenow')){
          const value=Number(bar.getAttribute('aria-valuenow'))
          const fill=document.querySelector('#loadFill').getBoundingClientRect()
          if(fill.width&&window.paints.at(-1)?.value!==value)window.paints.push({
            value,fraction:fill.width/bar.getBoundingClientRect().width,
            label:document.querySelector('#loadStage').textContent,
            map:document.querySelector('#loadMap').textContent
          })
        }
        if(!document.querySelector('#load')?.hidden)requestAnimationFrame(sample)
      }
      requestAnimationFrame(sample)
    })
    for(const [id,title,country] of [['olympus','Mount Olympus','Greece'],['kestrel','Kestrel Pass','Switzerland'],['dolomites','Cima Rossa','Italy']]){
      const url=new URL(base)
      if(id!=='olympus')url.searchParams.set('map',id)
      await page.goto(url.href,{waitUntil:'commit'})
      await page.waitForFunction(()=>window.paints?.length>=3,null,{timeout:15000})
      if(!online)await page.screenshot({path:'test-output/loading-'+id+(mobile?'-mobile':'')+'.jpg',quality:90,scale:'css'})
      await page.waitForSelector('#load',{state:'hidden',timeout:15000})
      const paints=await page.evaluate(()=>window.paints)
      console.log(title,mobile?'phone':'PC',paints.map(p=>p.value).join(' → '))
      assert.ok(paints.length>=10)
      assert.equal(paints.at(-1).value,100)
      assert.ok(paints.every((p,i)=>p.label&&p.map===title+' · '+country&&Math.abs(p.fraction-p.value/100)<.01&&(!i||p.value>paints[i-1].value)))
      assert.equal(await page.textContent('#name'),title.toUpperCase())
      assert.ok((await page.textContent('#phase')).endsWith(' · '+country))
      await page.click('#maps',{timeout:4000})
      assert.ok(await page.locator('#mapSelect').isVisible())
      const current=page.locator('#mapSelect [aria-current="page"]')
      assert.equal(await current.locator('strong').textContent(),title)
      assert.equal((await current.locator('small').textContent()).split(' · ')[0],country)
      if(!online&&id==='kestrel')await page.screenshot({path:'test-output/countries'+(mobile?'-mobile':'')+'.jpg',scale:'css'})
      assert.deepEqual(errors,[])
    }
    await page.close()
  }
}finally{await browser.close()}
