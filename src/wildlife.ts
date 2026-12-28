import * as T from 'three'
import { lookoutDeck } from './models'
import { turtle, dolphin, wildlife } from './route'
import { collect, oval, sweep } from './sculpt'
import { swell } from './sea'
import { surface } from './surface'

const {sin,cos,PI}=Math
const tau=2*PI
const jumpInterval=10

// The same silhouettes appear on the deck signs and the navigation chart.
export const turtleIcon='M-5-3Q-11-8-12-3L-6 0Q-11 0-10 4L-4 3Q0 8 4 3L10 4Q11 0 6 0L12-3Q11-8 5-3L2-5C4-11-4-11-2-5Z'
export const dolphinIcon='M-12 5Q-10-2-3-4L-4-8Q0-8 2-5Q8-5 10 0L13 2L8 2Q5 0 3 0L0 4Q-2 2-1 0Q-6 0-9 5L-6 8L-11 7L-14 3Z'

function lookout(stop:typeof turtle){
  const green=stop===turtle
  const deck=surface(lookoutDeck(green?0x27daae:0x55b9ff),'deck')
  deck.name=stop.name
  deck.position.set(stop.x,0,stop.z)
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=256
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle=green?'#57efb9':'#6dcaff'
  ctx.beginPath()
  ctx.arc(135,128,98,0,tau)
  ctx.fill()
  ctx.save()
  ctx.translate(135,137)
  ctx.scale(6.5,6.5)
  ctx.fillStyle='#063549'
  ctx.fill(new Path2D(green?turtleIcon:dolphinIcon))
  ctx.restore()
  ctx.fillStyle='#fff7e2'
  ctx.font='900 96px system-ui'
  ctx.fillText(stop.name.toUpperCase(),270,163,714)
  const label=new T.CanvasTexture(canvas)
  label.colorSpace=T.SRGBColorSpace
  const sign=new T.Mesh(new T.PlaneGeometry(3.64,.91),new T.MeshBasicMaterial({map:label,transparent:true}))
  sign.position.set(0,2.68,-1.757)
  const back=sign.clone()
  back.rotation.y=PI
  back.position.z=-1.97
  deck.add(sign,back)
  return deck
}

// Raise only the rendered orbit. Leaving the deck restores the user's pitch and zoom.
export function clearLookout(eye:T.Vector3,target:T.Vector3,x:number,z:number){
  for(const stop of wildlife){
    const dx=x-stop.x,dz=z-stop.z
    if(Math.abs(dx)>48 || Math.abs(dz)>48)continue
    const vx=eye.x-x,vz=eye.z-z,reach=Math.hypot(vx,vz)
    if(reach<.01)return
    // Test the whole eye-to-board segment against the 8 × 4.4 m footprint.
    // The separating axes are the deck edges and the normal to the sight line.
    const gap=Math.max(
      Math.abs(dx+vx/2)-Math.abs(vx/2)-4,
      Math.abs(dz+vz/2)-Math.abs(vz/2)-2.2,
      (Math.abs(dx*vz-dz*vx)-4*Math.abs(vz)-2.2*Math.abs(vx))/reach)
    if(gap>=1.9)return
    // Clear the 2.3 m rails and the taller sign at the back, even at low zoom.
    const rail=Math.hypot(Math.max(0,Math.abs(dx)-4),Math.max(0,Math.abs(dz)-2.2))
    const sign=Math.hypot(Math.max(0,Math.abs(dx)-2),Math.max(0,Math.abs(dz+1.84)-.2))
    const minimum=Math.max(Math.atan2(2.75,rail),Math.atan2(3.7,sign))
    const pitch=Math.atan2(eye.y-1,reach)
    if(pitch>=minimum)return
    const angle=T.MathUtils.lerp(minimum,pitch,T.MathUtils.smoothstep(gap,.4,1.9))
    const radius=Math.hypot(reach,eye.y-1),scale=radius*cos(angle)/reach
    eye.set(x+vx*scale,1+radius*sin(angle),z+vz*scale)
    // At close zoom a steep orbit would otherwise crop the paddler's head.
    target.x=x+(target.x-x)*scale
    target.z=z+(target.z-z)*scale
    return
  }
}

const part=()=>surface({hard:new Float32Array(),smooth:collect()},'joint')
function seaTurtle(){
  const skin=0x9baf4e,cream=0xffdb82
  oval(0,0,0,.49,.136,.63,cream,20)
  oval(0,.038,0,.475,.235,.61,0x765122,20)
  // Scutes follow the dome of the shell with a contrasting seam between them.
  for(let i=-2;i<=2;i++){
    const z=i*.207
    oval(0,.259-.355*z*z,z,.161,.035,.133,0xbc8a32,8)
    for(const s of [-1,1])oval(s*(.29-.42*z*z),.207-.3*z*z,z,.134,.044,.112,0xa37a26,8)
  }
  oval(0,.065,-.584,.119,.122,.237,skin)
  oval(0,.155,-.739,.15,.142,.185,skin)
  oval(0,.115,-.79,.139,.076,.156,cream)
  for(const s of [-1,1]){
    oval(s*.118,.196,-.819,.04,.043,.039,0x192321)
    oval(s*.134,.211,-.843,.013,.013,.013,0xfff9cd,8)
    sweep([s*.22,0,.4],[s*.41,-.09,.758],[[0,.055],[.6,.1,.049],[1,.01]],skin)
  }
  const body=part()
  const fins=[-1,1].map(s=>{
    sweep([0,0,0],[s*.59,0,.25],[[0,.077],[.32,.16,.069],[.69,.13,.048],[1,.012]],skin)
    const fin=part()
    fin.position.set(s*.34,0,-.28)
    body.add(fin)
    return fin
  })
  return {body,stroke(t:number){
    fins.forEach((f,i)=>{
      f.rotation.z=(i?1:-1)*(.52*sin(2.4*t)-.18)
      f.rotation.y=(i?1:-1)*.52*cos(2.4*t)
    })
  }}
}

function bottlenose(){
  const slate=0x527897,pearl=0xd4e8e5
  // Streamlined back, pale belly, rounded melon and narrow projecting beak.
  sweep([0,0,-1.05],[0,0,.72],[[0,.02],[.04,.138],[.17,.239],[.36,.282],[.55,.254],[.8,.179],[1,.108]],slate,20)
  sweep([0,-.083,-1.04],[0,-.08,.64],[[0,.03],[.1,.153,.127],[.32,.25,.23],[.58,.22,.186],[1,.06]],pearl,16)
  oval(0,-.075,-1.076,.086,.063,.234,slate)
  oval(0,-.118,-1.072,.075,.039,.216,pearl)
  sweep([0,.164,-.125],[0,.58,.178],[[0,.072,.255],[.4,.048,.155],[.85,.024,.054],[1,.003]],slate)
  for(const s of [-1,1]){
    oval(s*.184,.013,-.837,.027,.028,.034,0x0a2031)
    sweep([s*.18,-.087,-.53],[s*.504,-.32,-.085],[[0,.114,.07],[.4,.125,.043],[1,.007]],slate)
  }
  const body=part()
  sweep([0,0,-.105],[0,0,.636],[[0,.119],[.26,.108,.122],[.78,.058,.079],[1,.03]],slate)
  for(const s of [-1,1]){
    sweep([0,0,.55],[s*.47,0,.744],[[0,.115,.038],[.4,.163,.043],[.76,.098,.028],[1,.004]],slate)
  }
  const tail=part()
  tail.position.z=.664
  body.add(tail)
  return {body,stroke(t:number){tail.rotation.x=.39*sin(t*5)}}
}

// A thin expanding wake follows the actual wave surface, including in Strong wind.
function wake(){
  const geometry=new T.BufferGeometry(),indices:number[]=[]
  const points=new T.BufferAttribute(new Float32Array(33*6),3)
  for(let i=0;i<64;i+=2)indices.push(i,i+1,i+2,i+1,i+3,i+2)
  geometry.setAttribute('position',points)
  geometry.setIndex(indices)
  const mesh=new T.Mesh(geometry,new T.MeshBasicMaterial({
    color:0xd9fff6,side:T.DoubleSide,transparent:true,depthWrite:false
  }))
  mesh.frustumCulled=false
  return {mesh,update(x:number,z:number,t:number,phase:number,strength:number){
    mesh.visible=strength>0
    if(!mesh.visible)return
    mesh.material.opacity=.58*strength*(1-phase)
    for(let i=0;i<=32;i++){
      const a=i*tau/32
      for(let j=0;j<2;j++){
        const r=.34+phase*1.03+.032*sin(5*a+4*t)+.042*j
        const u=x+r*cos(a),v=z+r*sin(a)
        points.setXYZ(2*i+j,u,swell(u,v,t)+.024,v)
      }
    }
    points.needsUpdate=true
  }}
}

export function wildlifeStops(scene:T.Scene,underwater:T.Scene){
  scene.add(lookout(turtle),lookout(dolphin))
  const light=new T.DirectionalLight(0xfff8db,2.4)
  light.position.set(-1,2,1)
  underwater.add(light,new T.HemisphereLight(0xdaffff,0x236b70,1.8))
  const swimmers=[turtle,dolphin].map(stop=>{
    const pod=stop===dolphin
    const group=pod?new T.Group():underwater
    if(pod)scene.add(group)
    const animals=[0,1,2].map((i,_,podMembers)=>{
      const {body,stroke}=pod?bottlenose():seaTurtle()
      const ring=pod?wake():null
      body.scale.setScalar(i===2?.75:1)
      group.add(body)
      if(ring)group.add(ring.mesh)
      return (time:number)=>{
        // One jump per interval across the whole pod, with the first peak at 2 s.
        // Keep the original jump speed and skip submerged dolphins between turns.
        const arc=(time%jumpInterval-2)*.31
        if(ring){
          body.visible=Math.floor(time/jumpInterval)%podMembers.length===i && Math.abs(arc)<.48
          if(!body.visible){
            ring.mesh.visible=false
            return
          }
        }
        const t=time+i*2.15
        const a=time*(pod?.68:.23)+i*1.64
        const side=i===1?-1:1
        const rx=pod?2.45:1.55,rz=pod?5.8:2.55
        const x=stop.x+side*((pod?7.55:6.55)+rx*cos(a)),z=stop.z+rz*sin(a)+i-2
        const phase=(t*.17)%1
        // Swim independently of surface heave. Even the flipper tips stay below
        // the deepest Strong wind trough (0.307 m below mean sea level).
        const y=pod?Math.max(-1.55,1.36-24*arc**2):-1.08+.14*sin(tau*phase)
        const pitch=pod?Math.atan2(-14.88*arc,.68*Math.hypot(rx*sin(a),rz*cos(a)))*
          (1-T.MathUtils.smoothstep(Math.abs(arc),.30,.48)):.13*sin(tau*phase)
        body.position.set(x,pod?swell(x,z,time)+y:y,z)
        body.rotation.set(pitch,Math.atan2(side*rx*sin(a),-rz*cos(a)),.12*cos(a),'YXZ')
        stroke(t)
        ring?.update(x,z,time,(t*.94)%1,Math.max(0,1-Math.abs(y)*1.5))
      }
    })
    return (time:number,x:number,z:number)=>{
      group.visible=Math.hypot(x-stop.x,z-stop.z)<(pod?105:48)
      if(group.visible)for(const swim of animals)swim(time)
    }
  })
  return (time:number,x:number,z:number)=>{for(const update of swimmers)update(time,x,z)}
}
