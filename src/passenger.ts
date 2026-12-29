import * as T from 'three'
import { riders, type Rider } from './riders'
import { passengerParts } from './sculpt'
import { decks, extensions, stops, wildlife, yacht } from './route'
import { surface } from './surface'
import { cycle, type Paddleboard } from './paddling'

const {smoothstep,lerp}=T.MathUtils
const {PI,sin,cos}=Math
const down=new T.Vector3(0,-1,0),up=new T.Vector3(0,1,0)
type Pier={x:number,z:number}

// Follow the centre of the west walkway through the dogleg to shore.
// Round the corner inside the unrailed junction, clear of the lamp posts.
const [shore,bendPoint,corner,landing]=decks[0]
const point=({x,z}:Pier)=>new T.Vector3(x,0,z)
const westPath=new T.CatmullRomCurve3([
  point({x:landing.x-.3,z:landing.z+1.79}),
  point({x:landing.x-.8,z:landing.z+1.68}),
  point({x:landing.x-1.85,z:landing.z+.54}),
  point({x:corner.x+1,z:corner.z+.32}),
  point({x:corner.x+.16,z:corner.z-.1}),
  point({x:corner.x+.08,z:corner.z-1.1}),point(bendPoint),point(shore)
])
// The east walkway leaves through the shore-facing opening, then
// joins the diagonal deck back to the promenade.
const east=decks[2].at(-1)!
const eastPath=new T.CatmullRomCurve3([
  point({x:east.x-.3,z:east.z+1.79}),
  point({x:east.x-.7,z:east.z+1.57}),
  point({x:east.x-.78,z:east.z+.76}),
  point({x:east.x-.06,z:east.z-1.6}),
  point(decks[2][2]),point(decks[2][1]),
  // Pass to the west of the diagonal branch's rail end.
  point(decks[2][0]).lerp(point(decks[2][1]),.16),
  point(decks[2][0]).lerp(point(decks[2][1]),.07).setX(decks[2][0].x-.59),
  point(decks[2][0]).setX(decks[2][0].x-.46),
  point(decks[2][0]).lerp(point(decks[1][0]),.16),
  point(decks[1][0]).lerp(point(decks[2][0]),.34),
  point({x:decks[1][0].x+1,z:decks[1][0].z+2.35}),
  point(decks[1][0]),point(decks[5].at(-1)!)
])
const straightPaths=extensions.map(([start,pier])=>new T.CatmullRomCurve3([
  point({x:pier.x-.3,z:pier.z+1.79}),
  point({x:pier.x-.7,z:pier.z+1.57}),
  point({x:pier.x-.7,z:pier.z+.6}),
  point({x:pier.x,z:pier.z-1.6}),
  point(start)
]))
// The stern walk is in hull coordinates. Climb the port steps to the aft deck.
const sternPath=new T.CatmullRomCurve3([
  point({x:-1.2,z:-.41}),point({x:-1.57,z:-.2}),point({x:-1.91,z:-.2}),
  point({x:-2.08,z:-.36}),point({x:-2.08,z:-.76}),point({x:-2.08,z:-1.89}),
  point({x:-2.12,z:-3.86})
])
const lookoutPaths=wildlife.map(({x,z})=>new T.CatmullRomCurve3([
  point({x:x-.3,z:z+1.79}),point({x:x-.85,z:z+1.35}),
  point({x:x-1.42,z}),point({x:x-2.85,z:z-.85})
]))
const walks=[westPath,eastPath,...straightPaths,sternPath,...lookoutPaths].map((path,i)=>{
  path.arcLengthDivisions=1200
  return {path,length:path.getLength(),pier:stops[i],offshore:path===sternPath || lookoutPaths.includes(path)}
})

const seated=3.55
export class Docking {
  elapsed=0
  private start:Pier
  private angle:number
  private turn:number
  constructor(player:Paddleboard,readonly unloading:boolean){
    const {x,z,heading}=player
    this.start={x,z}
    this.angle=heading
    this.turn=Math.atan2(-sin(heading),cos(heading))
    player.speed=player.turn=0
    player.contact=false
  }
  // Bring the bow to the rail opening before either transfer.
  advance(dt:number,player:Paddleboard,pier:Pier){
    this.elapsed+=dt
    const t=smoothstep(this.elapsed,0,1.25)
    player.x=lerp(this.start.x,pier.x,t)
    player.z=lerp(this.start.z,pier.z+2.06,t)
    player.heading=this.angle+this.turn*t
    player.strokeAge=Math.min(cycle,player.strokeAge+dt)
    return this.elapsed>=(this.unloading?4.25:seated)
  }
}

export function passengerRig(rider:Rider=riders[0]){
  const p=passengerParts(rider)
  const {width,height}=rider
  function deckHeight(p:T.Vector3,pier:Pier,foot=false){
    if(pier===yacht){
      // Plant soles on individual treads but raise the hips continuously.
      const step=p.x< -1.65?(-.33-p.z)/.21:0
      return .881+.215*T.MathUtils.clamp(foot?Math.round(step):step,0,7)
    }
    return Math.abs(p.x-pier.x)<4 && Math.abs(p.z-pier.z)<2.2?1.26:1.24
  }
  const mesh=(smooth:typeof p.head)=>surface({hard:new Float32Array(),smooth},
    smooth===p.head?'head':smooth===p.trunk?'life':'joint')
  const root=mesh(p.hips),body=mesh(p.trunk),head=mesh(p.head)
  root.name=rider.style
  body.name='Life jacket'
  head.name='Head'
  body.scale.set(width,height,1)
  head.scale.set(1/width,1/height,1)
  root.add(body)
  body.add(head)
  head.position.set(0,.633,-.044)
  // surface converts vertex colours in place. Share the converted geometry.
  const limbs=[p.thigh,p.shin,p.foot,p.upper,p.lower,p.hand].map(mesh)
  const sides=[-1,1].map(s=>{
    const [thigh,shin,foot,upper,lower,hand]=limbs.map(part=>part.clone())
    foot.name=s<0?'Left foot':'Right foot'
    upper.name=s<0?'Left upper arm':'Right upper arm'
    hand.name=s<0?'Left hand':'Right hand'
    thigh.scale.x=s
    foot.scale.x=s
    hand.scale.x=s
    root.add(thigh,shin,foot,upper,lower,hand)
    return {s,thigh,shin,foot,upper,lower,hand}
  })
  const axis=new T.Vector3(),dir=new T.Vector3(),joint=new T.Vector3()
  const base=new T.Vector3(),pole=new T.Vector3(),seat=new T.Vector3()
  const facing=new T.Quaternion()
  // Keep the pivot in shirt coordinates for every pose, even on stairs.
  function shoulder(side:number){
    base.set(side*.173,.422,-.009).multiply(body.scale).applyQuaternion(body.quaternion)
  }
  function segment(part:T.Group,a:T.Vector3,b:T.Vector3,len:number){
    part.position.copy(a)
    part.scale.y=axis.subVectors(b,a).length()/len
    part.quaternion.setFromUnitVectors(down,axis.normalize())
  }
  // Solve the knee or elbow in the plane between the limb and its bend pole.
  function bend(first:T.Group,second:T.Group,end:T.Vector3,a:number,b:number){
    const d=dir.subVectors(end,base).length()
    dir.normalize()
    const along=(a*a-b*b+d*d)/(2*d)
    pole.addScaledVector(dir,-pole.dot(dir)).normalize()
    joint.copy(base).addScaledVector(dir,along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
    segment(first,base,joint,a)
    segment(second,joint,end,b)
  }
  function update(pier:Pier,sup:T.Group,time:number,onboard:boolean,docking:Docking|null,platform?:T.Group){
    const exit=docking?.unloading?docking.elapsed:0
    // Rise and pivot on the same foot path as boarding. The climb from
    // the bow has its own push-off, supported by both palms on the timber.
    const elapsed=onboard?lerp(seated,2.03,smoothstep(exit,1.25,2.75)):docking?.elapsed??0
    const brace=smoothstep(exit,2.38,3.04)
    const lift=smoothstep(exit,3.04,3.81)
    const settle=smoothstep(exit,3.74,4.25)
    const support=brace*(1-settle)
    const release=1-lift
    const lowerBody=smoothstep(elapsed,1.23,2.24)*(1-brace)
    const turn=smoothstep(elapsed,2.03,3.32)
    const sit=smoothstep(elapsed,2.5,3.55)
    const reach=sin(PI*smoothstep(elapsed,.85,seated))*(1-brace)
    const lean=sin(PI*smoothstep(elapsed,.9,2.92))*(1-brace)+.39*support
    // Start perched on timber. The crouch and final seat are board-local,
    // so the passenger follows pitch, roll and heave through touchdown.
    root.position.set(pier.x,1.38,pier.z-.135)
    root.quaternion.setFromAxisAngle(up,PI)
    if(brace>0){
      root.position.set(pier.x,.939+.477*lift+.06*sin(PI*lift)-.036*settle,
        pier.z+.313-.448*smoothstep(exit,3.36,3.96))
    }
    if(platform){
      root.position.x-=yacht.x
      root.position.z-=yacht.z
      root.position.y-=(1.26-.881)*(brace>0?lift:1)
      root.position.applyQuaternion(platform.quaternion).add(platform.position)
      root.quaternion.premultiply(platform.quaternion)
    }
    if(lowerBody>0){
      const load=sin(PI*smoothstep(elapsed,1.98,2.93))
      sup.position.y-=.036*load
      sup.rotation.x-=.024*load
      seat.set(0,.325+.435*(1-sit),-.875-.54*(1-turn))
      sup.localToWorld(seat)
      if(!brace)root.position.z+=.29*sin(PI*lowerBody)

      root.position.lerp(seat,lowerBody)
      facing.setFromAxisAngle(up,PI*(1-turn)).premultiply(sup.quaternion)
      root.quaternion.slerp(facing,lowerBody)
    }

    body.rotation.set(-.04-.37*lean+.017*sin(time*2.7),-.16*reach,.025*sin(time*1.6)+.09*reach)
    // Follow the approaching taxi, then look down as the transfer begins.
    const dx=sup.position.x-root.position.x,dz=sup.position.z-root.position.z
    const attention=(1-smoothstep(elapsed,0,.85))*(1-smoothstep(dx*dx+dz*dz,16,144))*smoothstep(dz,0,1.5)
    const gaze=lerp(.23*sin(time*.95),T.MathUtils.clamp(Math.atan2(dx,dz),-.78,.78),attention)
    head.rotation.set(-.07-.14*reach+.03*cos(time*1.4),gaze+.48*reach,.054*sin(time*1.7))
    for(const {s,thigh,shin,foot,upper,lower,hand} of sides){
      const step=smoothstep(elapsed,2.42+s*.09,3.49+s*.05)
      base.set(s*.102,0,0)
      foot.position.set(s*(.126+.024*reach),lerp(-.48,-.49,lowerBody)+.432*sit,
        lerp(-.358,-.15,lowerBody)-(.406+s*.034)*step)
      if(support>0){
        // Keep the soles down as the arms take the weight, then tuck
        // the knees toward the chest to clear the lip of the platform.
        foot.position.lerp(seat.set(s*.126,-.655+.097*lift,-.21-.224*lift),support)
      }
      foot.rotation.x=-.58*(1-lowerBody)*(1-support*release)
      pole.set(.34*s,1,-1)
      bend(thigh,shin,foot.position,.36,.35)
      shoulder(s)
      hand.position.set(s*(.271+.268*reach),-.085+.278*reach+s*.064*reach,
        .102+.098*lean-.25*reach*turn)
      if(support>0){
        seat.set(pier.x-s*.271,1.295,pier.z-.11)
        if(platform)seat.set(pier.x-yacht.x-s*.271,.916,-.11).applyQuaternion(platform.quaternion).add(platform.position)
        root.worldToLocal(seat)
        hand.position.lerp(seat,support)
      }
      hand.rotation.set(0,0,s*.62*reach)
      pole.set(.45*s,-.14,1)
      bend(upper,lower,hand.position,.292,.27)
    }
  }
  const tangent=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3()
  function footprint({path,length,pier}:typeof walks[number],distance:number,s:number,out:T.Vector3){
    const u=T.MathUtils.clamp(distance/length,0,1)
    path.getPointAt(u,out)
    path.getTangentAt(u,tangent)
    out.x-=s*.107*tangent.z
    out.z+=s*.107*tangent.x
    out.y=deckHeight(out,pier,true)+.059
  }

  function depart(seconds:number,time:number,destination=0,offset=0,platform?:T.Group){
    const walk=walks[destination]
    const {path,length,pier}=walk
    const tuck=smoothstep(seconds,.18,.84)
    const pivot=smoothstep(seconds,.69,1.31)
    const stand=smoothstep(seconds,1.23,2.1)
    const push=sin(PI*smoothstep(seconds,.92,2.05))
    const stride=pier===yacht?.21:.48
    const steps=Math.max(0,seconds-2.1)/.42
    const distance=Math.min(length,steps*stride)
    const gait=smoothstep(steps,0,1)*(1-smoothstep(distance,length-.8,length))
    const swing=cos(PI*steps)*gait
    path.getPointAt(distance/length,root.position)
    path.getTangentAt(distance/length,tangent)
    const yaw=Math.atan2(-tangent.x,-tangent.z)
    root.rotation.set(0,lerp(PI,yaw,pivot),0)
    root.position.x+=.30*(1-stand)
    root.position.z+=.275*(1-pivot)
    root.position.y=deckHeight(root.position,pier)+.12+.103*tuck+.49*stand
      +.032*gait*sin(PI*steps)**2
    body.rotation.set(-.04-.45*push+.017*sin(time*2.7),.12*swing,.025*sin(time*1.6)+.033*swing)
    head.rotation.set(-.07+.24*push+.03*cos(time*1.4),.23*sin(time*.95)+.43*sin(PI*pivot),.054*sin(time*1.7))
    for(const {s,thigh,shin,foot,upper,lower,hand} of sides){
      // Each foot advances once every two beats. Hold its world-space
      // contact through the other foot's swing, including around corners.
      const offset=s>0?0:1
      const beat=2*Math.floor((steps-offset)/2)+offset
      const phase=smoothstep(steps-beat,0,1)
      // Centre each planted phase on the hips. Start with both feet
      // together, then land half a stride ahead and roll past that foot.
      footprint(walk,(beat<=1?0:beat-.5)*stride,s,from)
      footprint(walk,(beat<0?0:beat+1.5)*stride,s,to)
      // Lift each foot clear of the stair riser before advancing it.
      const rise=to.y-from.y
      const treadY=from.y
      from.lerp(to,phase)
      if(rise>.1)from.y=treadY+rise*smoothstep(phase,0,.4)
      const swingLift=sin(PI*phase)*gait
      from.y+=.075*swingLift
      root.worldToLocal(from)
      const plant=smoothstep(seconds,1.02,1.32)
      foot.position.set(.126*s,-.48+.447*tuck,-.358-.055*tuck).lerp(from,plant)
      foot.rotation.x=-.58*(1-tuck)-(.28+.33*cos(PI*phase))*swingLift
      base.set(s*.102,0,0)
      pole.set(.34*s,1,-1)
      bend(thigh,shin,foot.position,.36,.35)
      shoulder(s)
      // Swing opposite the lead foot. Follow the shoulder in an arc so
      // the elbow keeps a slight bend even at the ends of the stride.
      const pendulum=.33*s*swing
      hand.position.set(s*.271,-.085+.103*push,.102-.32*push)
        .lerp(seat.set(base.x+s*.073,base.y-.54*cos(pendulum),base.z-.036-.54*sin(pendulum)),stand)
      hand.rotation.set((.25+pendulum)*stand,0,-s*(.38*push+1.51*stand))
      pole.set((.45-.29*stand)*s,-.14,1)
      bend(upper,lower,hand.position,.292,.27)
    }
    root.position.x+=offset*(1-smoothstep(seconds,2.1,4.2))
    if(platform){
      root.position.applyQuaternion(platform.quaternion).add(platform.position)
      root.quaternion.premultiply(platform.quaternion)
    }
    // At sea, stay to watch until the next arrival or the rig is needed again.
    return walk.offshore || distance<length
  }
  // The station anchors each figure to its own moving support. Only the
  // upper body idles, with fixed contacts for soles, seat and hands.
  function stationIdle(pose:'board'|'box'|'counter',time:number,rise=0,paddle?:T.Group,side=1,pull=0){
    const standing=pose==='counter',onBoard=pose==='board'
    body.rotation.set((standing?-.09:-.04)+.018*sin(time*2.2),.04*sin(time),.016*sin(time*1.6))
    body.rotation.x-=.32*sin(PI*rise)+rise*(.15+.17*pull)
    body.rotation.y+=side*.22*pull
    head.rotation.set(.03*cos(time*1.4),.25*sin(time*.78),.04*sin(time*1.7))
    for(const {s,thigh,shin,foot,upper,lower,hand} of sides){
      base.set(s*.102,0,0)
      if(standing)foot.position.set(s*.145,-.701,s*.045)
      else if(onBoard)foot.position.set(s*.137,-.061,-.53+s*.064)
      else foot.position.set(s*.164,-.654,-.26)
      foot.position.lerp(seat.set(s*.148,-.695,.09*s),rise)
      pole.set(.25*s,1,-1)
      bend(thigh,shin,foot.position,.36,.35)
      shoulder(s)
      if(standing)hand.position.set(s*.246,.23,-.387)
      else hand.position.set(s*.269,-.084,.055)
      if(paddle && rise>.6){
        seat.set(0,s===side?-.56:0,0)
        root.worldToLocal(paddle.localToWorld(seat))
        hand.position.lerp(seat,smoothstep(rise,.6,1))
      }
      pole.set(.5*s,-.2,1)
      bend(upper,lower,hand.position,.292,.27)
    }
  }
  return {rider,root,update,depart,stationIdle}
}
