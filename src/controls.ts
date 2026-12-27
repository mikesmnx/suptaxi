import type { Paddleboard, Side } from './paddling'

export function bindStrokes(board:Paddleboard){
  const pads=document.querySelectorAll<HTMLButtonElement>('[data-stroke]')
  const keys:Record<string,Side>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
  const active=new Map<string,Side>()
  const backPads=document.querySelectorAll<HTMLButtonElement>('[data-back]')
  let enabled=true,reverse=false
  function highlight(){
    for(const pad of pads)pad.classList.toggle('held',[...active.values()].includes(pad.dataset.stroke as Side))
  }
  function press(id:string,side:Side){
    if(!enabled)return
    active.set(id,side)
    if(reverse){
      board.release('KeyS')
      board.backstroke(side)
    }
    else board.press(id,side)
    highlight()
  }
  function release(id:string){
    const wasSide=active.delete(id)
    board.release(id)
    if(wasSide && reverse && !active.size)board.holdBack('KeyS','both')
    highlight()
  }
  function clear(){
    reverse=false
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
  for(const pad of backPads){
    const side=pad.dataset.back as Side
    pad.onpointerdown=e=>{
      if(!enabled || e.button!==0)return
      pad.setPointerCapture(e.pointerId)
      board.holdBack(String(e.pointerId),side)
    }
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>release(String(e.pointerId))
    pad.onclick=e=>{
      if(enabled && e.detail===0)board.backstroke(side)
    }
    pad.oncontextmenu=e=>e.preventDefault()
  }
  window.addEventListener('keydown',e=>{
    if(enabled && e.code==='KeyS' && !e.ctrlKey && !e.altKey && !e.metaKey){
      e.preventDefault()
      if(!e.repeat){
        reverse=true
        if(!active.size)board.holdBack(e.code,'both')
        for(const id of active.keys())board.reverseHeld(id)
      }
      return
    }
    if(!enabled||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='KeyW'){
      e.preventDefault()
      if(!e.repeat)board.press(e.code,'both')
      return
    }
    if(!keys[e.code])return
    e.preventDefault()
    if(e.repeat)return
    // Only touch combines opposite pads. The latest keyboard side steers.
    for(const id of active.keys()){
      if(keys[id] && keys[id]!==keys[e.code])release(id)
    }
    press(e.code,keys[e.code])
  })
  window.addEventListener('keyup',e=>{
    if(e.code==='KeyS')reverse=false
    release(e.code)
  })
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  return (allow:boolean)=>{
    enabled=allow
    clear()
    for(const pad of pads)pad.disabled=!allow
    for(const pad of backPads)pad.disabled=!allow
  }
}
