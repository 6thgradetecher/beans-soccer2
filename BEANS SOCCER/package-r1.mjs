import {readFileSync as read,writeFileSync as write,copyFileSync} from 'node:fs'
import {build} from 'esbuild'
const dist=path=>read('dist/'+path,'utf8')
copyFileSync('public/sw.js','dist/sw.js')
const html=dist('index.html')
const scripts=html.match(/<script[^>]+src="\/([^"]+)"[^>]*><\/script>/)
const styles=html.match(/<link[^>]+href="\/(assets\/[^"]+\.css)"[^>]*>/)
const js=dist(scripts[1]).replaceAll(/<\/script/gi,'<\\/script')
const css=dist(styles[1]).replaceAll(/url\((["']?)\/(assets\/[^)'"\s]+\.(woff2?))\1\)/g,(_,q,f,ext)=>'url(data:font/'+ext+';base64,'+read('dist/'+f).toString('base64')+')')
write('Beans Soccer R1.html',html.replace(scripts[0],'').replace(styles[0],()=>'<style>'+css+'</style>').replace(/<link rel="manifest"[^>]+>/,'').replace('/ball.svg','data:image/svg+xml;base64,'+read('dist/ball.svg').toString('base64')).replace('</body>',()=>'<script type="module">'+js+'</script></body>'))
await build({entryPoints:['server.ts'],platform:'node',target:'node24',format:'esm',bundle:true,outfile:'beans-server.mjs',banner:{js:"import {createRequire} from 'node:module';const require=createRequire(import.meta.url)"}})
let notices=''
for(const lib of ['three','ws','lucide','@fontsource/barlow','@fontsource/barlow-condensed','@fontsource/anton']){
 for(const f of ['LICENSE','LICENSE.txt','LICENSE.md','OFL.txt'])try{
 notices+=lib+'\n'+read('node_modules/'+lib+'/'+f,'utf8')+'\n\n';break
 }catch{}
}
write('THIRD-PARTY.txt',notices)
