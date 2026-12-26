import { board, coast } from './models'
import ocean from './ocean.frag?raw'
import mesh from './mesh.vert?raw'

const canvas=document.querySelector('canvas')!
const gl=canvas.getContext('webgl2',{antialias:true,alpha:false})!
if(!gl) {
  document.body.innerText='SUP Taxi needs WebGL 2. Enable hardware acceleration and reload.'
  throw Error('WebGL 2 unavailable')
}
function program(v:string,f:string){
  const prog=gl.createProgram()!
  for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]] as const){
    const sh=gl.createShader(type)!
    gl.shaderSource(sh,src);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh)!)
    gl.attachShader(prog,sh)
  }
  gl.linkProgram(prog)
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog)!)
  const uniforms:Record<string,WebGLUniformLocation>={}
  for(let i=0;i<gl.getProgramParameter(prog,gl.ACTIVE_UNIFORMS);i++){
    const name=gl.getActiveUniform(prog,i)!.name
    uniforms[name]=gl.getUniformLocation(prog,name)!
  }
  return {prog,uniforms}
}
const world=program(mesh,`#version 300 es
precision highp float;
in vec3 rgb;
in float height;
out vec4 color;
void main(){if(height<0.)discard;color=vec4(rgb,1.);}`)
const sea=program(`#version 300 es
void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,ocean)
function model(vertices:Float32Array){
  const vao=gl.createVertexArray()
  gl.bindVertexArray(vao)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW)
  for(const i of [0,1]){
    gl.enableVertexAttribArray(i)
    gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12)
  }
  return ()=>{gl.bindVertexArray(vao);gl.drawArrays(gl.TRIANGLES,0,vertices.length/6)}
}
const land=model(coast()),sup=model(board())
const mirror=gl.createFramebuffer(), texture=gl.createTexture(),depth=gl.createRenderbuffer()
gl.bindTexture(gl.TEXTURE_2D,texture)
gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
gl.bindRenderbuffer(gl.RENDERBUFFER,depth)
gl.bindFramebuffer(gl.FRAMEBUFFER,mirror)
gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0)
gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth)
function resize(){
  const scale=Math.min(devicePixelRatio,1600/innerWidth,1080/innerHeight)
  canvas.width=Math.round(innerWidth*scale);canvas.height=Math.round(innerHeight*scale)
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,canvas.width,canvas.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null)
  gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,canvas.width,canvas.height)
}
resize()
window.addEventListener('resize',resize)
const buttons=document.querySelectorAll('button')
let yaw=0,pitch=.178,radius=6.05,time=0,paused=false
function preset(i:number){
  ;[yaw,pitch,radius]=[[0,.178,6.05],[-.95,.19,8.4],[.45,1.12,12]][i]
  buttons.forEach((b,k)=>{if(k<3)b.setAttribute('aria-pressed',String(i===k))})
}
buttons.forEach((b,i)=>b.onclick=()=>{
  if(i<3)return preset(i)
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
  radius=Math.max(3,Math.min(14,radius*Math.exp(e.deltaY*.001)))
}
let previous=performance.now()
function frame(now:number){
  if(!paused)time+=Math.min(.1,(now-previous)/1000)
  previous=now
  const s=Math.sin(yaw),c=Math.cos(yaw),a=Math.sin(pitch),b=Math.cos(pitch)
  const basis=[c,0,-s,-s*a,b,-c*a,-s*b,-a,-c*b]
  const distance=radius*Math.max(1,Math.min(1.6,canvas.height/canvas.width))
  function use({prog,uniforms:u}:typeof world){
    gl.useProgram(prog)
    gl.uniformMatrix3fv(u.basis,false,basis)
    gl.uniform3f(u.eye,s*b*distance+.46*Math.min(1,canvas.width/canvas.height),.78+a*distance,c*b*distance-.93)
    gl.uniform2f(u.size,canvas.width,canvas.height)
    gl.uniform1f(u.time,time)
  }
  function geometry(flip:number){
    use(world)
    gl.enable(gl.DEPTH_TEST)
    gl.uniform1f(world.uniforms.flip,flip)
    gl.uniform1i(world.uniforms.floating,0);land()
    gl.uniform1i(world.uniforms.floating,1);sup()
  }
  // Reflect geometry across the waterline into a transparent texture.
  gl.bindFramebuffer(gl.FRAMEBUFFER,mirror)
  gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
  geometry(-1)
  gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  gl.clear(gl.DEPTH_BUFFER_BIT)
  gl.disable(gl.DEPTH_TEST)
  gl.bindVertexArray(null)
  use(sea)
  gl.drawArrays(gl.TRIANGLES,0,3)
  geometry(1)
  requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
