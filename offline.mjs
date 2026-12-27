import {readFileSync, readdirSync, writeFileSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8').replace(/\r\n?/g,'\n')
const script=html.match(/<script [^>]*src="\/?(assets\/[^"]+)"[^>]*><\/script>/)
if(!script) throw Error('Expected one Vite entry point')
// The bundled Three.js GLSL chunks contain trailing tabs and spaces.
let js=readFileSync('dist/'+script[1],'utf8').replace(/\r\n?/g,'\n').replace(/[ \t]+$/gm,'').replace(/^[ \t]+/gm,'')
// Replace Vite's hashed audio URLs only in the standalone copy.
for(const file of readdirSync('dist/assets').filter(name=>name.endsWith('.mp3'))){
  const url='/assets/'+file
  if(!js.includes(url))throw Error('Missing audio URL: '+url)
  js=js.replaceAll(url,'data:audio/mpeg;base64,'+readFileSync('dist'+url,'base64'))
}
writeFileSync('SUP-Taxi.html',html.replace(script[0],'').replace('</body>',()=>'<script type="module">'+js+'</script></body>'))
