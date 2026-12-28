import type { Paddleboard, Side } from './paddling'

export function bindStrokes(board:Paddleboard){
  const pads=document.querySelectorAll<HTMLButtonElement>('[data-stroke]')
  const keys:Record<string,Side>={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right'}
  const active=new Map<string,Side>()
  const buttons=document.querySelectorAll<HTMLButtonElement>('#paddles button')
  const drivePads=document.querySelectorAll<HTMLButtonElement>('[data-drive]')
  let drive:{id:string,pad:HTMLButtonElement}|undefined
  const steering=document.querySelector<HTMLSelectElement>('#steering')!
  const storageKey='suptaxi.steering'
  try{
    const saved=localStorage.getItem(storageKey)
    if(saved==='standard'||saved==='realistic')steering.value=saved
  }catch{ /* Storage is optional. */ }
  function showMode(){
    const standard=steering.value==='standard'
    document.querySelector('#steerHint')!.textContent=standard?'A/D - turn':'A turns right · D turns left'
    document.querySelector('#steerGuide')!.textContent=standard
      ? 'A or ← turns left. D or → turns right. Turn in place or hold W or S to steer while moving.'
      : 'A or ← paddles on the left and turns right. D or → paddles on the right and turns left.'
    for(const pad of pads){
      const left=pad.dataset.stroke==='left'
      const turn=left===standard?'left':'right'
      const side=left?'Left':'Right'
      pad.querySelector('b')!.textContent=standard?'Turn '+turn:side+(left?' ↷':' ↶')
      pad.setAttribute('aria-label',standard?'Turn '+turn:side+' stroke, turn '+turn)
    }
  }
  steering.onchange=()=>{
    showMode()
    try{localStorage.setItem(storageKey,steering.value)}catch{ /* Keep the session setting. */ }
  }
  showMode()
  let enabled=true
  // Track physical keys so either Shift can be released independently.
  const held=new Set<string>()
  let turnKey=''
  function updatePlayback(){
    board.manualFast=(held.has('ShiftLeft') || held.has('ShiftRight')) &&
      (held.has('KeyW') || held.has('KeyS'))
  }
  function highlight(){
    for(const pad of pads)pad.classList.toggle('held',keys[turnKey]===pad.dataset.stroke ||
      [...active.values()].includes(pad.dataset.stroke as Side))
    for(const pad of drivePads)pad.classList.toggle('held',drive?.pad===pad)
  }
  function paddleSide(side:Side){
    return steering.value==='standard'?(side==='left'?'right':'left'):side
  }
  function setDrive(){
    const reverse=drive?.pad.dataset.drive==='backward'
    // Keep a thumb already on a turn button steering across direction changes.
    for(const [id,side] of active)board.redirect(id,reverse?side:paddleSide(side),reverse)
    if(drive)board.press(drive.id,'both',reverse)
    highlight()
  }
  function press(id:string,side:Side){
    if(!enabled)return
    active.set(id,side)
    if(drive?.pad.dataset.drive==='backward')board.holdBack(id,side)
    else if(held.has('KeyS')){
      board.release('KeyS')
      board.backstroke(side)
    }
    // Backstrokes already turn toward their paddle side in both modes.
    else board.press(id,paddleSide(side))
    highlight()
  }
  function release(id:string){
    const wasSide=active.delete(id)
    board.release(id)
    if(id===drive?.id){
      drive=undefined
      setDrive()
      return
    }
    if(wasSide && held.has('KeyS') && !active.size)board.holdBack('KeyS','both')
    highlight()
  }
  function clear(){
    held.clear()
    turnKey=''
    drive=undefined
    active.clear()
    board.clear()
    highlight()
  }
  for(const pad of buttons){
    const side=pad.dataset.stroke as Side
    const back=pad.dataset.back as Side
    pad.onpointerdown=e=>{
      if(!enabled || e.button!==0)return
      pad.setPointerCapture(e.pointerId)
      const id=String(e.pointerId)
      if(side)press(id,side)
      else if(back)board.holdBack(id,back)
      else{
        if(drive)board.release(drive.id)
        drive={id,pad}
        setDrive()
      }
    }
    pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>release(String(e.pointerId))
    pad.oncontextmenu=e=>e.preventDefault()
    pad.onclick=e=>{
      if(!enabled || e.detail!==0)return
      if(side)press('assist',side)
      else if(back)board.backstroke(back)
      else board.press('assist','both',pad.dataset.drive==='backward')
      release('assist')
    }
  }
  window.addEventListener('keydown',e=>{
    if(!enabled||e.ctrlKey||e.altKey||e.metaKey)return
    if(e.code==='KeyW'||e.code==='KeyS'||e.code==='ShiftLeft'||e.code==='ShiftRight'){
      if(e.repeat)return
      held.add(e.code)
      updatePlayback()
    }
    if(e.code==='KeyS'){
      e.preventDefault()
      if(!active.size)board.holdBack(e.code,'both')
      for(const [id,side] of active)board.reverseHeld(id,side)
      return
    }
    if(e.code==='KeyW'){
      e.preventDefault()
      board.press(e.code,'both')
      return
    }
    if(!keys[e.code])return
    e.preventDefault()
    if(e.repeat)return
    // Keep keyboard steering independent of W/S and the two touch paddles.
    if(steering.value==='standard'){
      turnKey=e.code
      board.steer(keys[turnKey])
      highlight()
      return
    }
    // Only touch combines opposite pads. The latest keyboard side steers.
    for(const id of active.keys()){
      if(keys[id] && keys[id]!==keys[e.code])release(id)
    }
    press(e.code,keys[e.code])
  })
  window.addEventListener('keyup',e=>{
    if(held.delete(e.code))updatePlayback()
    if(e.code===turnKey){
      turnKey=''
      board.steer(undefined)
    }
    release(e.code)
  })
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',clear)
  return (allow:boolean)=>{
    enabled=allow
    clear()
    for(const pad of buttons)pad.disabled=!allow
  }
}
