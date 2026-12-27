import type { bindAudio } from './audio'
import { loadProgress } from './progress'

type Save=Extract<ReturnType<typeof loadProgress>,{status:'loaded'}>

// The scene draws its first board frame before the buttons become interactive.
export function launchMenu(audio:ReturnType<typeof bindAudio>,quality:HTMLSelectElement,start:(save?:Save)=>void,saved=loadProgress()){
  const root=document.querySelector<HTMLElement>('#launch')!
  const resume=root.querySelector<HTMLButtonElement>('#continueGame')!
  const fresh=root.querySelector<HTMLButtonElement>('#newGame')!
  const sound=root.querySelector<HTMLButtonElement>('#menuSound')!
  const graphics=root.querySelector<HTMLButtonElement>('#menuGraphics')!
  const confirm=root.querySelector<HTMLDialogElement>('#replaceGame')!
  const message=root.querySelector<HTMLElement>('#saveStatus')!
  document.body.classList.add('launching')
  root.hidden=false
  resume.disabled=saved.status!=='loaded'
  if(saved.status==='loaded'){
    message.textContent='€'+(saved.cents/100).toFixed(2)+' · '+saved.completed+(saved.completed===1?' trip':' trips')
  }else if(saved.status!=='new'){
    message.textContent=saved.status==='invalid'?'Unreadable save':'Session only'
  }
  function display(){
    sound.querySelector('strong')!.textContent=audio.muted?'Off':'On'
    document.body.classList.toggle('low',quality.value==='light')
    graphics.querySelector('strong')!.textContent=quality.value==='light'?'Low':'High'
    sound.setAttribute('aria-pressed',String(!audio.muted))
    graphics.setAttribute('aria-pressed',String(quality.value==='full'))
  }
  sound.onclick=()=>{audio.toggleMute();display()}
  graphics.onclick=()=>{
    quality.value=quality.value==='light'?'full':'light'
    quality.dispatchEvent(new Event('change'))
    display()
  }
  function play(save?:Save){
    if(root.hidden)return
    audio.setPaused(false)
    audio.unlock()
    start(save)
    root.hidden=true
    document.body.classList.remove('launching','low')
  }
  fresh.onclick=()=>saved.status==='loaded'?confirm.showModal():play()
  resume.onclick=()=>{if(saved.status==='loaded')play(saved)}
  confirm.querySelector<HTMLButtonElement>('#replaceSave')!.onclick=()=>{
    confirm.close()
    play()
  }
  display()
  document.body.classList.remove('loading')
  root.querySelector<HTMLElement>('#launchActions')!.hidden=false
  root.querySelector<HTMLElement>('#loadState')!.hidden=true
}
