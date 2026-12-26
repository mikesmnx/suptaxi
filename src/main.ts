import { bearing, drawRoute, mapCenter, mapScale, scenePoint, segments, landings } from './route'
import * as T from 'three'
import { board, coast, scenery, walkways, promenade, horizon, sailboat } from './models'
import ocean from './ocean.frag?raw'
import { surface } from './surface'

const canvas=document.querySelector('canvas')!
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
renderer.clippingPlanes=[new T.Plane(new T.Vector3(0,1,0),0)]
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
const scene=new T.Scene()
scene.fog=new T.Fog(0xb59ac6,58,312)
const land=surface(coast(),'land'),sup=surface(board(),'crew')
const sunlight=new T.Vector3(-.945,.162,-.305).normalize()
const sun=new T.DirectionalLight(0xffd697,3.25)
sun.target.position.set(1,0,-6)
sun.position.copy(sun.target.position).addScaledVector(sunlight,26)
// Diffuse light bouncing back from the sky keeps the shaded facades legible.
const bounce=new T.DirectionalLight(0xffe0c3,1.34)
bounce.position.set(-.37,.68,1)
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-13,right:13,bottom:-7,top:7,near:.1,far:56})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.mapSize.set(1536,1536)
sun.shadow.normalBias=.009
sun.shadow.bias=-.0002
const backdrop=new T.Group()
const distant=surface(horizon(),'land')
distant.traverse(obj=>{
  if(obj instanceof T.Mesh)obj.material.fog=false
})
const boats=[[-55,-29],[-72,-26],[-93,-44]].map(([x,z],i)=>{
  const mesh=surface(sailboat(),'land')
  mesh.scale.setScalar(.78+i*.06)
  return {mesh,x,z}
})
backdrop.add(distant,...boats.map(b=>b.mesh),...scenery().map(mesh=>surface(mesh,'land')))
scene.add(surface(promenade(),'land'))
scene.add(surface(walkways(),'deck'),backdrop,land,sup,bounce,sun,sun.target,new T.HemisphereLight(0xfff4ff,0x939be4,1.94))
const camera=new T.PerspectiveCamera(53.13,1,.04,740)
const reflected=camera.clone()
const mirror=new T.WebGLRenderTarget(1,1)
mirror.texture.colorSpace=T.SRGBColorSpace
const shadows=segments.map(({a,b})=>new T.Vector4(a.x,a.z,b.x,b.z))
const heading=.27
const uniforms={
  sun:{value:sunlight},
  heading:{value:heading},landings:{value:landings.map(p=>new T.Vector2(p.x,p.z))},
  decks:{value:shadows},
  eye:{value:camera.position},basis:{value:new T.Matrix3()},time:{value:0},
  reflection:{value:mirror.texture},size:{value:new T.Vector2()}
}
const sea=new T.Mesh(new T.PlaneGeometry(2,2),new T.RawShaderMaterial({
  uniforms,defines:{DECK_COUNT:shadows.length},glslVersion:T.GLSL3,depthWrite:false,depthTest:false,
  vertexShader:'in vec3 position; void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:ocean
}))
sea.frustumCulled=false
sea.renderOrder=-1
scene.add(sea)
const route=document.querySelector<HTMLElement>('#route')!
const routeMap=route.querySelector('svg')!
const survey=new T.OrthographicCamera(-1,1,1,-1,.1,1000)
const center=scenePoint(mapCenter)
survey.position.set(center.x,500,center.z)
survey.up.set(Math.sin(bearing),0,-Math.cos(bearing))
survey.lookAt(center.x,0,center.z)
const fog=scene.fog
const bay=new T.Color(0x137f98)
let view=0
function resize(){
  const scaleMap=mapScale(innerWidth,innerHeight)
  survey.right=innerWidth/(2*scaleMap)
  survey.left=-survey.right
  survey.top=innerHeight/(2*scaleMap)
  survey.bottom=-survey.top
  survey.updateProjectionMatrix()
  if(view===2||view===3)drawRoute(routeMap,view===2)
  const scale=Math.min(devicePixelRatio,1600/innerWidth,1080/innerHeight)
  renderer.setSize(Math.round(innerWidth*scale),Math.round(innerHeight*scale),false)
  renderer.getDrawingBufferSize(uniforms.size.value)
  mirror.setSize(Math.round(canvas.width*.75),Math.round(canvas.height*.75))
  camera.aspect=canvas.width/canvas.height
  camera.updateProjectionMatrix()
  reflected.copy(camera)
}
resize()
window.addEventListener('resize',resize)
const buttons=document.querySelectorAll('button')
const views=[[.52,.177,5.82],[1.37,.19,11]]
let [yaw,pitch,radius]=views[0],time=0,paused=false
function preset(i:number){
  view=i
  route.hidden=i<2||i===4
  route.classList.toggle('overlay',i===2)
  if(i<2){ [yaw,pitch,radius]=views[i] }
  else if(i===4){ [yaw,pitch,radius]=[1.13,.205,18] }
  else drawRoute(routeMap,i===2)
  buttons.forEach((b,k)=>{if(k<5)b.setAttribute('aria-pressed',String(i===k))})
}
buttons.forEach((b,i)=>b.onclick=()=>{
  if(i<5)return preset(i)
  paused=!paused
  b.textContent=paused?'Resume':'Pause'
})
canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
canvas.onpointermove=e=>{
  if(!canvas.hasPointerCapture(e.pointerId))return
  yaw-=e.movementX*.006
  pitch=Math.max(.025,Math.min(1.52,pitch+e.movementY*.005))
}
canvas.onwheel=e=>{
  e.preventDefault()
  radius=Math.max(3,Math.min(view===4?40:14,radius*Math.exp(e.deltaY*.001)))
}
const target=new T.Vector3(),mirrorTarget=new T.Vector3()
// A paused scene only needs redrawing after camera or viewport changes.
let previous=performance.now(),dirty=true
for(const type of ['pointermove','wheel','click','resize']){
  window.addEventListener(type,()=>{dirty=true})
}
function frame(now:number){
  requestAnimationFrame(frame)
  if(view===3 || ((paused||view===2)&&!dirty)){previous=now;return}
  dirty=false
  if(view===2){
    scene.fog=null
    scene.background=bay
    sea.visible=backdrop.visible=false
    renderer.render(scene,survey)
    sea.visible=backdrop.visible=true
    scene.background=null
    scene.fog=fog
    previous=now
    return
  }
  if(!paused)time+=Math.min(.1,(now-previous)/1000)
  previous=now
  const distance=radius*Math.max(1,Math.min(2.4,.82/camera.aspect))
  const horizontal=distance*Math.cos(pitch)
  target.set(-.16*Math.min(1,camera.aspect),1.28,-.93)
  if(view===4)target.set(-31,2.4,-78)
  camera.position.set(Math.sin(yaw)*horizontal,Math.sin(pitch)*distance,Math.cos(yaw)*horizontal).add(target)
  camera.lookAt(target)
  camera.updateMatrixWorld()
  uniforms.basis.value.setFromMatrix4(camera.matrixWorld)
  // Ocean rays use positive forward, while Three cameras look down -Z.
  const basis=uniforms.basis.value.elements
  for(let i=6;i<9;i++)basis[i]*=-1
  uniforms.time.value=time
  // Both render passes see the same pose, driven by the pausable scene clock.
  boats.forEach(({mesh,x,z},i)=>{
    const phase=time*(.94+.08*i)+2.4*i
    mesh.position.set(x+2.7*Math.sin(time*.057+i),.085*Math.sin(phase),z+.86*Math.sin(time*.09+2*i))
    mesh.rotation.set(.065*Math.cos(phase),.92+.19*i+.12*Math.sin(time*.16+i),.043*Math.sin(phase*.83),'YXZ')
  })
  sup.position.y=.038*Math.sin(time*1.8)
  sup.rotation.set(-.022*Math.sin(time*1.31),-heading,.046*Math.cos(time*2.2),'YXZ')

  // Mirror the eye and target around sea level. Share one shadow pass.
  reflected.position.copy(camera.position)
  reflected.position.y*=-1
  mirrorTarget.copy(target)
  mirrorTarget.y*=-1
  reflected.lookAt(mirrorTarget)
  sea.visible=false
  renderer.shadowMap.needsUpdate=true
  renderer.setRenderTarget(mirror)
  renderer.render(scene,reflected)
  renderer.setRenderTarget(null)
  sea.visible=true
  renderer.render(scene,camera)
}
requestAnimationFrame(frame)
