import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {readFileSync} from 'node:fs'
const notices = ['three','@fontsource/barlow','@fontsource/barlow-condensed']
  .map(pkg=> pkg+'\n'+readFileSync('node_modules/'+pkg+'/LICENSE','utf8')).join('\n\n')
export default defineConfig({
  plugins:[viteSingleFile(),{
    name:'include-third-party-notices',
    transformIndexHtml:{order:'post',handler(html,ctx){
      // Stream the loader before the single-file game and embedded fonts.
      if(ctx.bundle){
        const tags=[]
        html=html.replace(/<script type="module"[^>]* src="[^"]+"><\/script>|<link rel="stylesheet"[^>]*>/g,tag=>{
          tags.push(tag)
          return ''
        })
        html=html.replace('</body>',()=>tags.join('\n')+'\n</body>')
      }
      return html.replace('</body>','<script type="text/plain" id="licenses">'+notices+'</script></body>')
    }}
  }],
  build:{target:'es2022',assetsInlineLimit:1000000}
})
