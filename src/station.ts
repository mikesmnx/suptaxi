import * as T from 'three'
import { board, taxiPontoon } from './models'
import { Paddleboard } from './paddling'
import { station, waitingBoards } from './route'
import { floatBoard, rig, swell } from './stroke'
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

export function createStation(scene:T.Scene){
  const dock=surface(taxiPontoon(),'land')
  dock.position.set(station.x,0,station.z)
  const sign=stationSign()
  const back=sign.clone()
  sign.position.set(0,2.52,1.26)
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
  const blade=new T.Vector3()
  const drivers=waitingBoards.map(({x,z,side})=>{
    const mesh=surface(board(),'crew')
    const paddler=new Paddleboard()
    paddler.x=x
    paddler.z=z
    paddler.side=paddler.previousSide=side>0?'right':'left'
    const pose=rig(mesh,side>0?0xffba12:0xf34c53,side>0?0x284691:0x178476)
    scene.add(mesh)
    return {paddler,mesh,pose,side}
  })
  return (time:number)=>{
    dock.position.y=.6*swell(station.x,station.z,time)
    for(const {paddler,mesh,pose,side} of drivers){
      paddler.heading=-side*.15+.034*Math.sin(time*.66+side)
      floatBoard(mesh,paddler,time)
      pose(paddler,time+side,blade)
    }
  }
}
