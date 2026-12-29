import * as T from 'three'
import { switchTime, catchTime, cycle, exitTime, type Paddleboard } from './paddling'
import { limbParts, paddlerParts, paddleLength } from './sculpt'
import { surface } from './surface'
import { swell } from './sea'

const down=new T.Vector3(0,-1,0)
const {sin,cos,sqrt,PI}=Math
const smooth=(t:number)=>t*t*(3-2*t)

// Fit a rigid plane to paired water samples along the four-metre hull.
// A little draft keeps the bottom wet. A rising crest can lift the board
// before it washes over the pad, even when both ends are in troughs.
const sections=[.22,.39,.45,.39,.22]
const heights=new Float64Array(2*sections.length)
export function floatBoard(group:T.Group,board:Paddleboard,time:number){
  const {x,z,heading}=board
  const s=sin(heading),c=cos(heading)
  let sum=0,pitch=0,roll=0,widthSq=0,lengthSq=0
  for(let i=0;i<sections.length;i++){
    const u=sections[i],v=(i-2)*.86
    const px=x-v*s,pz=z+v*c
    const left=heights[2*i]=swell(px-u*c,pz-u*s,time)
    const right=heights[2*i+1]=swell(px+u*c,pz+u*s,time)
    sum+=left+right
    pitch-=v*(left+right)
    roll+=u*(right-left)
    widthSq+=2*u*u
    lengthSq+=2*v*v
  }
  pitch/=lengthSq
  roll/=widthSq
  let y=sum/heights.length-.045
  for(let i=0;i<sections.length;i++){
    const high=Math.max(heights[2*i]+roll*sections[i],heights[2*i+1]-roll*sections[i])
    y=Math.max(y,high+pitch*(i-2)*.86-.122)
  }
  const centre=swell(x,z,time)
  group.position.set(x,T.MathUtils.clamp(y,centre-.082,centre+.082),z)
  group.rotation.set(Math.atan(pitch),-heading,Math.atan(roll/sqrt(1+pitch*pitch)),'YXZ')
}

// Blend ankle, knee and hip offsets along the continuous leg mesh. Keep
// the shoe line fixed to the pad, even when the board rolls underneath it.
function stanceMesh(mesh:T.Group){
  const leg=mesh.children[0] as T.Mesh
  const attr=leg.geometry.getAttribute('position') as T.InterleavedBufferAttribute
  const data=attr.data
  data.setUsage(T.DynamicDrawUsage)
  const rest=data.array.slice()
  const weights=new Float32Array(attr.count*2)
  for(let i=0;i<attr.count;i++){
    const y=attr.getY(i)
    const hip=T.MathUtils.smoothstep(y,.71,1.05)
    weights[i*2]=hip
    weights[i*2+1]=T.MathUtils.smoothstep(y,.32,.72)*(1-hip)
  }
  return (shift:number,flex:number)=>{
    for(let i=0;i<attr.count;i++){
      const j=i*data.stride,h=weights[2*i],k=weights[2*i+1]
      data.array[j]=rest[j]+shift*(h+.56*k)
      data.array[j+1]=rest[j+1]-flex*(h+.38*k)
      data.array[j+2]=rest[j+2]+flex*(.48*h-1.42*k)
    }
    data.needsUpdate=true
  }
}

export function rig(sup:T.Group,vest?:number,shirt?:number){
  const parts=limbParts(),body=paddlerParts(vest,shirt)
  const mesh=(smooth:typeof parts.upper,kind:'paddler'|'driver'|'vest'|'blade'='paddler')=>
    surface({hard:new Float32Array(),smooth},kind)
  const legs=mesh(body.stance),trunk=mesh(body.trunk,'vest'),head=mesh(body.head,'driver')
  const flexLegs=stanceMesh(legs)
  legs.name='Stance'
  trunk.name='Torso'
  head.name='Head'
  trunk.add(head)
  head.position.set(0,.71,-.027)
  const paddle=mesh(parts.paddle,'blade')
  paddle.name='Paddle'
  const upper=mesh(parts.upper),lower=mesh(parts.lower),hand=mesh(parts.hand)
  const arms=[-1,1].map(side=>({
    side,shoulder:new T.Vector3(),upper:upper.clone(),lower:lower.clone(),hand:hand.clone()
  }))
  sup.add(legs,trunk,paddle)
  for(const arm of arms){
    arm.hand.scale.x=arm.side
    arm.upper.name=arm.side<0?'Left upper arm':'Right upper arm'
    arm.lower.name=arm.side<0?'Left forearm':'Right forearm'
    arm.hand.name=arm.side<0?'Left hand':'Right hand'
    sup.add(arm.upper,arm.lower,arm.hand)
  }
  const axis=new T.Vector3(),elbow=new T.Vector3(),bend=new T.Vector3()
  const wrist=new T.Vector3(),shaft=new T.Vector3(),tip=new T.Vector3()
  function segment(part:T.Group,a:T.Vector3,b:T.Vector3){
    axis.subVectors(b,a)
    part.position.copy(a)
    part.scale.y=axis.length()/.34
    part.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  return (board:Paddleboard,time:number,blade:T.Vector3)=>{
    const {strokeAge:age,side,previousSide}=board
    const sign=side==='right'?1:-1
    const pull=smooth(T.MathUtils.clamp((age-catchTime)/(exitTime-catchTime),0,1))
    const swap=side===previousSide?0:switchTime
    const reach=smooth(Math.min(1,(age+swap)/(catchTime+swap)))
    const lift=smooth(Math.max(0,(age-exitTime)/(cycle-exitTime)))
    const transfer=side!==previousSide && age<catchTime
    const across=transfer?2*reach-1:1
    const arc=transfer?sin(PI*reach):0
    const loaded=reach-lift
    const power=sin(PI*pull)
    const direction=board.reverse?-1:1
    const extension=board.reverse?pull-lift:reach-pull
    const lateral=sign*across
    const breath=.005*sin(2.6*time)
    const flex=.012+.038*extension+.022*power
    const shift=lateral*(.017+.024*loaded)
    flexLegs(shift,flex)
    const hinge=.255+.215*extension+.055*power+breath
    const twist=lateral*(.265*extension-.205*(loaded-extension))
    trunk.position.set(shift,1.055-flex,.54+flex*.48)
    trunk.rotation.set(-hinge,twist,-.067*lateral*(1+loaded),'YXZ')
    // Counter-rotate at the neck to keep the gaze down the course.
    const glance=.19*(1-loaded)*sin(time*1.36)
    head.rotation.set(hinge-.13+.025*sin(2.6*time),-twist*.79-.12*lateral+glance,.05*lateral,'YXZ')

    const grip=paddle.position
    grip.set(.178*lateral,1.854-.141*loaded-.07*power+.025*arc+breath,.034-.149*extension+.052*arc)
    // Keep the shaft rigid. Sweep in front of the paddler during the
    // changeover, with the blade above the passenger's hat.
    const dx=.62-.135*loaded
    const dz=.35*(1-loaded)+direction*.515*(2*pull-reach-lift)
    const drop=sqrt(paddleLength**2-dx**2-dz**2)
    if(transfer){
      const angle=Math.atan2(dz,drop)*(1-arc)-1.49*arc
      const sideways=sign*across*(dx+1.38*arc)/paddleLength
      const span=sqrt(1-sideways**2)
      shaft.set(sideways,-cos(angle)*span,sin(angle)*span)
    }else shaft.set(sign*dx,-drop,dz).normalize()
    paddle.quaternion.setFromUnitVectors(down,shaft)
    for(const arm of arms){
      // The pulling shoulder travels with the chest. The supporting hand
      // slides up to the T-grip as the other hand takes the lower grip.
      const s=arm.side,low=(1+s*lateral)*.5
      arm.shoulder.set(s*.212,.535,0).applyQuaternion(trunk.quaternion).add(trunk.position)
      wrist.copy(grip).addScaledVector(shaft,.575*low*(1-.63*arc))
      wrist.x+=s*.052*arc**4
      axis.subVectors(wrist,arm.shoulder)
      const length=axis.length()
      axis.normalize()
      bend.set(s*.88,-.85+.9*low,.25+.75*low)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      const along=(length*length+.33**2-.364**2)/(2*length)
      elbow.copy(arm.shoulder).addScaledVector(axis,along)
        .addScaledVector(bend,sqrt(Math.max(.0005,.33**2-along**2)))
      segment(arm.upper,arm.shoulder,elbow)
      segment(arm.lower,elbow,wrist)
      arm.hand.position.copy(wrist)
      arm.hand.quaternion.copy(paddle.quaternion)
      arm.hand.rotateZ(-s*(1-low)*PI/2)
    }
    tip.copy(grip).addScaledVector(shaft,paddleLength)
    sup.localToWorld(tip)
    const water=swell(tip.x,tip.z,time)
    const depth=water-tip.y
    const contact=age>=catchTime && age<exitTime && depth>0
    if(contact){
      sup.localToWorld(wrist.copy(grip))
      tip.lerp(wrist,depth/(wrist.y-tip.y))
    }
    blade.set(tip.x,tip.z,contact?Math.min(1,depth*8):0)
  }
}
