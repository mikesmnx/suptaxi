import * as T from 'three'
import { board, taxiPontoon } from './models'
import { Paddleboard } from './paddling'
import { station, waitingBoards } from './route'
import { floatBoard, swell } from './stroke'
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

export function createStation(scene:T.Scene){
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
  onBox.root.position.set(2.4,1.16,.684)
  onBox.root.rotation.y=Math.PI-.18
  dock.add(attendant.root,onBox.root)
  onSup.root.name='Waiting SUP paddler'
  onSup.root.position.set(0,.324,-.38)
  onSup.root.rotation.y=Math.PI+.23
  const paddle=surface({hard:new Float32Array(),smooth:limbParts().paddle},'joint')
  paddle.rotation.x=-Math.PI/2
  const drivers=waitingBoards.map(({x,z,side})=>{
    const mesh=surface(board(),'crew')
    const paddler=new Paddleboard()
    paddler.x=x
    paddler.z=z
    if(side<0)mesh.add(onSup.root)
    const stowed=paddle.clone()
    stowed.position.set(side*.31,.263,-1.05)
    mesh.add(stowed)
    scene.add(mesh)
    return {paddler,mesh,side}
  })
  return (time:number)=>{
    dock.position.y=.6*swell(station.x,station.z,time)
    attendant.stationIdle('counter',time)
    onBox.stationIdle('box',time+2)
    onSup.stationIdle('board',time+4)
    for(const {paddler,mesh,side} of drivers){
      paddler.heading=-side*.15+.034*Math.sin(time*.66+side)
      floatBoard(mesh,paddler,time)
    }
  }
}
