import type { Paddleboard, Side } from './paddling'

export function bindStrokes(board:Paddleboard){
  const pads=document.querySelectorAll<HTMLButtonElement>('[data-stroke]')
  const keys:Record<string,Side>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
  const active=new Map<string,Side>()
  let enabled=true
  function highlight(){
    for(const pad of pads)pad.classList.toggle('held',[...active.values()].includes(pad.dataset.stroke as Side))
  }
  function press(id:string,side:Side){
    if(!enabled)return
    active.set(id,side)
    board.press(id,side)
    highlight()
  }
  function release(id:string){
    active.delete(id)
    board.release(id)
    highlight()
  }
  function clear(){
    active.clear()
    board.clear()
    highlight()
  }
  for(const pad of pads){
    const side=pad.dataset.stroke as Side
    pad.onpointerdown=e=>{
      if(e.button!==0)return
      pad.setPointerCapture(e.pointerId)
      press(String(e.pointerId),side)
    }
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>release(String(e.pointerId))
    pad.oncontextmenu=e=>e.preventDefault()
    pad.onclick=e=>{
      if(e.detail===0){press('assist',side);release('assist')}
    }
  }
  window.addEventListener('keydown',e=>{
    if(!keys[e.code]||e.ctrlKey||e.altKey||e.metaKey)return
    e.preventDefault()
    if(!e.repeat)press(e.code,keys[e.code])
  })
  window.addEventListener('keyup',e=>release(e.code))
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  return (allow:boolean)=>{
    enabled=allow
    clear()
    for(const pad of pads)pad.disabled=!allow
  }
}
