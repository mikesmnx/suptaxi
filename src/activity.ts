import * as T from 'three'
import { cafes, seawall, offshoreLimit, westLimit } from './route'
import { sailboat } from './models'
import { surface } from './surface'
import { swell } from './sea'

const {sin,cos,PI}=Math
const paint=[0xf36841,0x098485,0xffbb33,0x394680,0xfaf2d8,0xda4867]
const navy=0x20344c

// Keep the pier exits free, including the diagonal branch at East.
export const walks=[[-185,-116],[-104,-19],[21,128],[194,255]]
// Racetrack paths join the lanes with half circles at each end. The
// distance parameter is arc length, including the turns.
export function circuit(start:number,end:number,distance:number,radius:number){
  const straight=end-start,half=straight+PI*radius
  const u=distance%(2*half)
  const dir=u<half?1:-1
  const d=u%half
  const turn=Math.max(0,d-straight)/radius
  const offset=Math.min(d,straight)+radius*sin(turn)
  return {
    x:dir===1?start+offset:end-offset,
    side:dir*radius*cos(turn),
    yaw:(dir===1?0:PI)+turn
  }
}

// Closed courses offshore and outside the west boundary. Orient each bow
// along the tangent so a change of tack never teleports a hull.
export function sailing(i:number,t:number){
  const west=i===0
  const a=t*[.024,.012,.009][i]+[1.9,.7,3.8][i]
  const rx=west?57:195,rz=west?20:28
  const x=(west?westLimit-95:25)+rx*cos(a)
  const z=(west?48:offshoreLimit+52+i*33)+rz*sin(a)
  return {x,z,yaw:Math.atan2(-rz*cos(a),-rx*sin(a))}
}

export function waterfrontLife(parent:T.Group){
  // Pack the visible parts into three reusable buffers for both render passes.
  const material=new T.MeshLambertMaterial()
  function pool(geometry:T.BufferGeometry,capacity:number){
    const mesh=new T.InstancedMesh(geometry,material,capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    parent.add(mesh)
    return mesh
  }
  const block=pool(new T.BoxGeometry(),1024)
  const round=pool(new T.SphereGeometry(.5,6,4),256)
  const wheel=pool(new T.TorusGeometry(.32,.036,4,12),32)
  const pools=[block,round,wheel]
  const root=new T.Object3D(),part=new T.Object3D(),color=new T.Color()
  const bounds=new T.Sphere(),view=new T.Frustum(),matrix=new T.Matrix4()
  function place(x:number,y:number,z:number,yaw:number,r=2){
    bounds.center.set(x,y+1,z)
    bounds.radius=r+y+2 // include the mirrored view below sea level
    if(!view.intersectsSphere(bounds))return false
    root.position.set(x,y,z)
    root.rotation.y=yaw
    root.updateMatrix()
    return true
  }
  function draw(mesh:T.InstancedMesh,c:number,x:number,y:number,z:number,w:number,h:number,d:number,angle=0){
    part.position.set(x,y,z)
    part.rotation.z=angle
    part.scale.set(w,h,d)
    part.updateMatrix()
    mesh.setMatrixAt(mesh.count,part.matrix.premultiply(root.matrix))
    mesh.setColorAt(mesh.count++,color.setHex(c))
  }
  function link(c:number,x:number,y:number,u:number,v:number,z:number,w:number){
    draw(block,c,(x+u)/2,(y+v)/2,z,Math.hypot(u-x,v-y)+.025,w,w,Math.atan2(v-y,u-x))
  }
  function person(id:number,t:number,speed:number){
    const bike=speed>3,run=speed>2 && !bike
    const shirt=paint[id%paint.length],skin=id%3?0xe9a064:0xa85a3b
    const phase=t*(bike?5:run?9:5.3)+id*2.39
    const hip=bike?.92:.89+(speed?.036:.008)*sin(2*phase)
    const lean=bike?.26:run?.13:.025*sin(phase)
    const shoulder=hip+(bike?.41:.52)
    draw(round,shirt,lean/2,hip+.22,0,.37,.65,.44,-lean*1.6)
    draw(round,skin,lean,shoulder+.21,0,.27,.32,.265)
    draw(round,bike?0xffdb79:0x492c2a,lean-.026,shoulder+.31,0,.31,.2,.29)
    if(bike){
      for(const x of [-.51,.56])draw(wheel,navy,x,.36,0,1,1,1)
      link(shirt,-.51,.36,.38,.76,0,.065)
      link(navy,-.51,.36,-.03,.82,0,.061)
      link(navy,.56,.36,.34,1.08,0,.056)
      link(shirt,.38,.76,0,.36,0,.06)
      link(navy,0,.36,-.03,.82,0,.052)
    }
    for(const s of [-1,1]){
      const stride=s*sin(phase)
      const foot=bike?.16*stride:speed?stride*(run?.51:.32):.1*s
      const lift=bike?.39+.16*s*cos(phase):.07+(speed?Math.max(0,s*cos(phase))*(run?.32:.15):0)
      const knee=foot*.48+(bike?.3:.04+lift*.48)
      const mid=bike?.65+lift*.29:(hip+lift)*.5
      link(navy,0,hip,knee,mid,s*.099,.16)
      link(skin,knee,mid,foot,lift,s*.099,.105)
      draw(block,0xffe6c6,foot+.05,lift,s*.099,.22,.094,.12)
      const elbow=lean+(bike?.01:speed?-.21*stride:-.04)
      link(shirt,lean,shoulder,elbow,shoulder-.26,s*.204,.122)
      link(skin,elbow,shoulder-.26,bike?.34:elbow+(run?.28:.06),bike?1.08:shoulder-(run?.19:.51),s*.204,.092)
    }
  }

  const hull=surface(sailboat(),'land')
  const foam=new T.MeshBasicMaterial({color:0xb5eee4,transparent:true,opacity:.46,depthWrite:false,side:T.DoubleSide})
  const wakeShape=new T.PlaneGeometry(6,.16)
  const fleet=[0,1,2].map(i=>{
    const boat=hull.clone()
    boat.scale.setScalar(1.25+i*.27)
    for(const side of [-1,1]){
      const wake=new T.Mesh(wakeShape,foam)
      wake.rotation.set(-PI/2,-side*.22,0,'YXZ')
      wake.position.set(-4,.042,side*1.08)
      boat.add(wake)
    }
    parent.add(boat)
    return boat
  })

  return (time:number,camera:T.Camera)=>{
    view.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for(const mesh of pools)mesh.count=0
    walks.forEach(([a,b],i)=>{
      for(let j=0;j<4;j++){
        const speed=j===3?2.54+i*.12:1.04+.09*i
        const phase=(b-a)*[.19,.19,1.22,.67][j]+(j===1?1.12:0)+i*4.3
        const {x,side,yaw}=circuit(a,b,time*speed+phase,j===3?.79:.28)
        if(place(x,1.14,seawall(x)-2.15+side,yaw))person(4*i+j,time,speed)
      }
    })
    for(const [i,x] of cafes.entries()){
      for(const side of [-1,1]){
        if(place(x+side*.51,1.31,seawall(x)-7.35,side===1?PI:0))person(2*i+(side+1)/2,time,0)
      }
    }
    for(const x of [109,110,117,204,205,216]){
      if(place(x,1.25,seawall(x)+(x<150?19:13),-1.42+.4*sin(x)))person(x,time,0)
    }
    // The median ends before the turning bays. Offset the two streams
    // independently and keep vehicles spaced within each stream.
    for(let i=0;i<12;i++){
      const bike=i<6
      const speed=bike?4.7:9.3
      const phase=(i%6)*219+31*sin(i*3.7)+(bike?86:151)
      const route=circuit(-235,435,time*speed+phase,bike?.48:3.48)
      const px=route.x
      const z=seawall(px)-(bike?17:25)+route.side
      const yaw=route.yaw-Math.atan2(seawall(px+1)-seawall(px-1),2)
      if(!place(px,bike?1.17:1.15,z,yaw,3))continue
      if(bike)person(i+8,time,speed)
      else{
        const body=[0xffede0,0x4777a3,0xba4b32,0xc0c7c9][i%4]
        draw(block,body,0,.63,0,4.24,.76,1.78)
        draw(block,0x294962,-.17,1.21,0,2.4,.51,1.66)
        draw(block,body,-.17,1.51,0,2.32,.12,1.68)
        for(const x of [-1.34,1.34])for(const side of [-1,1])draw(round,navy,x,.34,side*.83,.74,.72,.24)
      }
    }
    for(const mesh of pools){
      mesh.instanceMatrix.needsUpdate=true
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
    }
    fleet.forEach((boat,i)=>{
      const {x,z,yaw}=sailing(i,time)
      boat.position.set(x,swell(x,z,time),z)
      boat.rotation.y=yaw
    })
  }
}
