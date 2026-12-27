import * as T from 'three'
import { board, taxiPontoon } from './models'
import { catchTime, cycle, exitTime } from './paddling'
import { guestOffset, type Dispatch } from './dispatch'
import { station, waitingBoards } from './route'
import { floatBoard } from './stroke'
import { swell } from './sea'
import { passengerRig } from './passenger'
import { riders } from './riders'
import { limbParts } from './sculpt'
import { surface } from './surface'

function stationSign(){
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=192
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#ffbf17'
  ctx.fillRect(0,0,1024,192)
  ctx.fillStyle='#092a43'
  ctx.fillRect(8,8,1008,176)
  ctx.fillStyle='#ffca33'
  for(const x of [36,844])for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    if((i+j)%2===0)ctx.fillRect(x+36*i,42+36*j,36,36)
  }
  ctx.font='900 126px system-ui'
  ctx.textAlign='center'
  ctx.fillText('SUP TAXI',512,140,624)
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return new T.Mesh(new T.PlaneGeometry(3.84,.72),new T.MeshBasicMaterial({map}))
}

export function createStation(scene:T.Scene,dispatch:Dispatch){
  const dock=surface(taxiPontoon(),'land')
  dock.position.set(station.x,0,station.z)
  const sign=stationSign()
  const back=sign.clone()
  sign.position.set(0,2.78,1.26)
  back.position.set(0,2.52,-1.78)
  back.rotation.y=Math.PI
  dock.add(sign,back)
  const ring=new T.Group()
  const red=new T.MeshStandardMaterial({color:0xff491b})
  const white=new T.MeshStandardMaterial({color:0xfff4da})
  const arc=new T.TorusGeometry(.292,.078,8,8,Math.PI/8)
  for(let i=0;i<16;i++){
    const band=new T.Mesh(arc,i%4===0?white:red)
    band.rotation.z=i*Math.PI/8
    ring.add(band)
  }
  ring.position.set(-1.26,.88,.69)
  dock.add(ring)
  scene.add(dock)
  const attendant=passengerRig({...riders[6],shirt:0xfff1cf,vest:0x007882})
  const onBox=passengerRig({...riders[5],vest:0xffbd19,shirt:0x284691})
  const onSup=passengerRig({...riders[1],vest:0xf34c53,shirt:0x178476})
  attendant.root.name='Station attendant'
  attendant.root.rotation.y=Math.PI
  attendant.root.position.set(0,1.207,-.21)
  onBox.root.name='Cooler paddler'
  dock.add(attendant.root,onBox.root)
  onSup.root.name='Waiting SUP paddler'
  const guest=passengerRig({...riders[3],vest:0xac488d,shirt:0xffe6bc})
  guest.root.name='Dispatch passenger'
  scene.add(guest.root)
  const {smoothstep,lerp}=T.MathUtils
  const point=new T.Vector3(),axis=new T.Vector3(),down=new T.Vector3(0,-1,0)
  const facing=new T.Quaternion(),flat=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2)
  const paddle=surface({hard:new Float32Array(),smooth:limbParts().paddle},'joint')
  const drivers=waitingBoards.map(({side},i)=>{
    const mesh=surface(board(),'crew')
    const paddler=dispatch.boards[i]
    if(side<0)mesh.add(onSup.root)
    const stowed=paddle.clone()
    mesh.add(stowed)
    scene.add(mesh)
    return {paddler,mesh,side,stowed}
  })
  return (time:number)=>{
    dock.position.y=.6*swell(station.x,station.z,time)
    attendant.stationIdle('counter',time)
    drivers.forEach(({paddler,mesh,side,stowed},i)=>{
      floatBoard(mesh,paddler,time)
      const rise=i===dispatch.driver?dispatch.standing:0
      const person=side<0?onSup:onBox
      const root=person.root
      if(side<0){
        root.position.set(0,lerp(.324,.96,rise),lerp(-.38,.49,rise))
        root.rotation.y=(Math.PI+.23)*(1-rise)
      }else{
        // Cross from the cooler to the bobbing deck in dock coordinates.
        const step=smoothstep(rise,.32,1)
        const end=dock.worldToLocal(mesh.localToWorld(point.set(0,.96,.49)))
        root.position.set(2.4,1.16+.5*smoothstep(rise,0,.32),.684).lerp(end,step)
        root.position.y+=.21*Math.sin(Math.PI*step)
        facing.copy(dock.quaternion).invert().multiply(mesh.quaternion)
        root.rotation.set(0,Math.PI-.18,0)
        root.quaternion.slerp(facing,step)
      }
      const age=paddler.strokeAge,hand=paddler.side==='right'?1:-1
      const reach=smoothstep(age,0,catchTime),draw=smoothstep(age,catchTime,exitTime)
      const load=reach-smoothstep(age,exitTime,cycle)
      const lift=smoothstep(rise,.68,1)
      const swing=paddler.side===paddler.previousSide?1:2*smoothstep(age,-.1,catchTime)-1
      const x=hand*swing
      stowed.position.set(side*.31,.263,-1.05).lerp(point.set(.17*x,1.86-.17*load,.1-.19*(reach-draw)),lift)
      axis.set(.33*x,-1,.2-.49*load+.52*draw*load-.9*(1-swing*swing)).normalize()
      stowed.quaternion.copy(flat).slerp(facing.setFromUnitVectors(down,axis),lift)
      person.stationIdle(side<0?'board':'box',time+i*2,rise,stowed,hand,reach-draw)
    })
    if(Number.isFinite(dispatch.walkTime)){
      guest.root.visible=guest.depart(dispatch.walkTime,time,dispatch.destination,guestOffset)
      if(!guest.root.visible)dispatch.walkTime=Infinity
    }else{
      guest.root.visible=dispatch.collecting || dispatch.onboard
      if(guest.root.visible)guest.update(dispatch.target,drivers[dispatch.driver].mesh,time,dispatch.onboard,dispatch.docking)
    }
  }
}
