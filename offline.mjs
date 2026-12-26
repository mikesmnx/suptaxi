import {readFileSync, writeFileSync} from 'node:fs'
const html=readFileSync('dist/index.html','utf8')
const script=html.match(/<script [^>]*src="\/?(assets\/[^"]+)"[^>]*><\/script>/)
if(!script) throw Error('Expected one Vite entry point')
// The bundled Three.js GLSL chunks contain trailing tabs and spaces.
const js=readFileSync('dist/'+script[1],'utf8').replace(/[ \t]+$/gm,'').replace(/^[ \t]+/gm,'')
writeFileSync('SUP-Taxi.html',html.replace(script[0],'').replace('</body>',()=>'<script type="module">'+js+'</script></body>'))
