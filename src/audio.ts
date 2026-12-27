// Inline the same MP3s in the downloadable game. Only decode the current
// song so phones don't keep the entire playlist in uncompressed memory.
const files=import.meta.glob<string>('./audio/*.mp3',{eager:true,query:'?inline',import:'default'})
const playlist=['Molos','Sunbeds','Citrus','Drift']
const loops=['Sea','Chop','Wind']

export function bindAudio(ownsSpeaker:()=>boolean){
  const panel=document.querySelector<HTMLDialogElement>('#sound')!
  const open=document.querySelector<HTMLButtonElement>('#openSound')!
  const play=panel.querySelector<HTMLButtonElement>('#playMusic')!
  const track=panel.querySelector<HTMLElement>('#track')!
  const mute=panel.querySelector<HTMLButtonElement>('#mute')!
  const sliders=Array.from(panel.querySelectorAll('input'))
  let context:AudioContext|undefined
  let master:GainNode
  const channels:GainNode[]=[],layers:GainNode[]=[]
  const strokes=new Map<string,AudioBuffer>()
  let paused=false,muted=false,wind=.5,index=0,playing=false,offset=0,started=0
  let song:AudioBufferSourceNode|undefined
  let pending:Promise<AudioBuffer>|undefined
  function display(){
    const owned=ownsSpeaker()
    play.disabled=!owned
    play.textContent=playing?'Pause':'Play'
    play.setAttribute('aria-pressed',String(playing))
    track.textContent=owned?playlist[index]:'Available at the station shop'
    mute.textContent=muted?'Unmute':'Mute all'
    open.classList.toggle('muted',muted)
    open.classList.toggle('playing',playing && !muted)
  }
  async function decode(name:string){
    const response=await fetch(files['./audio/'+name+'.mp3'])
    if(!response.ok)throw Error('Missing audio: '+name)
    return context!.decodeAudioData(await response.arrayBuffer())
  }
  function failed(error:unknown){
    console.warn('Audio unavailable',error)
    panel.querySelector<HTMLElement>('#soundError')!.hidden=false
  }
  function gain(out:AudioNode,value:number){
    const node=context!.createGain()
    node.gain.value=value
    node.connect(out)
    return node
  }
  function source(buffer:AudioBuffer,out:AudioNode){
    const node=context!.createBufferSource()
    node.buffer=buffer
    node.connect(out)
    return node
  }
  function volume(){
    if(!context)return
    master.gain.setTargetAtTime(muted?0:.8,context.currentTime,.015)
    channels.forEach((node,i)=>node.gain.setTargetAtTime(sliders[i].valueAsNumber/100,context!.currentTime,.02))
  }
  function mix(level:number){
    wind=level
    if(!context)return
    const amounts=[.85-.44*wind,.78*wind,.73*wind*wind]
    layers.forEach((node,i)=>node.gain.setTargetAtTime(amounts[i],context!.currentTime,.12))
  }
  function init(){
    context=new AudioContext()
    master=gain(context.destination,0)
    for(const input of sliders)channels.push(gain(master,input.valueAsNumber/100))
    volume()
    for(const name of ['Forward','Backward']){
      decode(name).then(buffer=>strokes.set(name,buffer)).catch(failed)
    }
    for(const name of loops){
      const layer=gain(channels[0],0)
      layers.push(layer)
      decode(name).then(buffer=>{
        const node=source(buffer,layer)
        node.loop=true
        node.start()
      }).catch(failed)
    }
    mix(wind)
  }
  // Resume directly in a trusted gesture, including touchend on iOS.
  function sync(){
    if(!context)return
    if(document.hidden || paused)void context.suspend().catch(failed)
    else if(context.state!=='running')void context.resume().catch(failed)
  }
  function unlock(){
    if(paused || document.hidden)return
    try{
      if(!context)init()
      sync()
    }catch(error){failed(error)}
  }
  for(const event of ['pointerdown','touchend','keydown','click']){
    window.addEventListener(event,unlock,{capture:true,passive:true})
  }
  document.addEventListener('visibilitychange',sync)
  async function startSong(){
    if(!context || !ownsSpeaker())return
    playing=true
    display()
    try{
      pending??=decode(playlist[index])
      const buffer=await pending
      if(!playing || song || !ownsSpeaker())return
      song=source(buffer,channels[2])
      started=context.currentTime-offset
      song.onended=()=>{
        song=undefined
        pending=undefined
        offset=0
        index=(index+1)%playlist.length
        void startSong()
      }
      song.start(0,offset)
    }catch(error){
      pending=undefined
      playing=false
      display()
      failed(error)
    }
  }
  play.onclick=()=>{
    if(!playing)return void startSong()
    playing=false
    if(song){
      offset=context!.currentTime-started
      song.onended=null
      song.stop()
      song=undefined
    }
    display()
  }
  mute.onclick=()=>{muted=!muted;volume();display()}
  sliders.forEach(input=>input.oninput=volume)
  display()
  return {
    display,
    setPaused(value:boolean){paused=value;sync()},
    setWind(value:number){if(Math.abs(value-wind)>.001)mix(value)},
    stroke(power:number){
      if(context?.state!=='running' || paused || muted || document.hidden)return
      const buffer=strokes.get(power<0?'Backward':'Forward')
      if(!buffer)return
      const level=gain(channels[1],.25*(.45+.55*Math.abs(power)))
      const splash=source(buffer,level)
      splash.playbackRate.value=.965+Math.random()*.07
      splash.onended=()=>level.disconnect()
      splash.start()
    }
  }
}
