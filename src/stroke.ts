import * as T from 'three'
import { catchTime, cycle, exitTime, type Paddleboard } from './paddling'
import { limbParts, paddleLength } from './sculpt'
import { surface } from './surface'

const down=new T.Vector3(0,-1,0)
const {sin,cos,sqrt,PI}=Math
const smooth=(t:number)=>t*t*(3-2*t)

// These long waves are shared with the water shader. Short ripples affect
// highlights but do not kick a four-metre board around.
export function swell(x:number,z:number,t:number){
  return .045*sin(.54*x+1.06*z-1.7*t)+.024*sin(1.48*x-.71*z+2.1*t)
}
export function floatBoard(group:T.Group,board:Paddleboard,time:number){
  const {x,z,heading}=board
  const s=sin(heading),c=cos(heading)
  const bow=swell(x+1.56*s,z-1.56*c,time),tail=swell(x-1.56*s,z+1.56*c,time)
  const left=swell(x-.45*c,z-.45*s,time),right=swell(x+.45*c,z+.45*s,time)
  group.position.set(x,(bow+tail+left+right)/4,z)
  group.rotation.set(Math.atan((bow-tail)/3.12),-heading,Math.atan((right-left)/.9),'YXZ')
}

export function rig(sup:T.Group){
  const parts=limbParts()
  const mesh=(smooth:typeof parts.upper)=>surface({hard:new Float32Array(),smooth},'joint')
  const paddle=mesh(parts.paddle)
  const upper=mesh(parts.upper),lower=mesh(parts.lower),hand=mesh(parts.hand)
  const arms=[-1,1].map(side=>({
    side,shoulder:new T.Vector3(.044+side*.213,1.594,.355+side*.047),
    upper:upper.clone(),lower:lower.clone(),hand:hand.clone()
  }))
  sup.add(paddle)
  for(const arm of arms){
    arm.hand.scale.x=arm.side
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
    const reach=smooth(Math.min(1,age/catchTime))
    const lift=smooth(Math.max(0,(age-exitTime)/(cycle-exitTime)))
    const transfer=side!==previousSide && age<catchTime
    const across=transfer?2*reach-1:1
    const arc=transfer?sin(PI*reach):0
    const push=sin(PI*pull)
    const direction=board.reverse?-1:1
    const front=board.reverse?pull-lift:reach-pull
    const grip=paddle.position
    grip.set(.19*sign*across,1.82+.08*(1-reach+lift)-.08*push-.2*arc,.07-.13*front)
    // Set the rail clearance directly. Solve the vertical drop from the
    // fixed shaft length so the blade stays close throughout the pull.
    const dx=.49
    const dz=.94*(1-reach+lift)+direction*.54*(2*pull-reach-lift)
    const dy=-sqrt(paddleLength**2-dx**2-dz**2)*(1-arc)
    if(transfer){
      // Swing forward above the deck when changing sides.
      const extent=sqrt(paddleLength**2-dy*dy)
      const azimuth=(1-reach)*(-PI-Math.atan2(.94,dx))+reach*Math.atan2(-direction*.54,dx)
      shaft.set(sign*extent*cos(azimuth),dy,extent*sin(azimuth))
    }else shaft.set(sign*dx,dy,dz)
    shaft.normalize()
    paddle.quaternion.setFromUnitVectors(down,shaft)
    for(const arm of arms){
      // The upper and lower grips trade hands during recovery.
      const distance=.325*(1+arm.side*sign*across)
      wrist.copy(grip).addScaledVector(shaft,distance)
      wrist.x+=arm.side*.069*arc
      axis.subVectors(wrist,arm.shoulder)
      const length=axis.length()
      axis.normalize()
      bend.set(arm.side*.76,-.55,.91)
      bend.addScaledVector(axis,-bend.dot(axis)).normalize()
      elbow.lerpVectors(arm.shoulder,wrist,.5)
        .addScaledVector(bend,sqrt(Math.max(.001,.34**2-length**2/4)))
      segment(arm.upper,arm.shoulder,elbow)
      segment(arm.lower,elbow,wrist)
      arm.hand.position.copy(wrist)
      arm.hand.quaternion.copy(paddle.quaternion)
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
