import { MathUtils, Vector4 } from 'three'

// Each 30-second window holds a condition for 12 seconds, then eases
// into the next. The game clock pauses and accelerates with the player.
const winds=[.5,1,.5,0]
function automaticWind(time:number){
  const index=Math.floor(time/30)%winds.length
  return MathUtils.lerp(winds[index],winds[(index+1)%winds.length],MathUtils.smoothstep(time%30,12,30))
}

// xy = wave vector, z = phase, w = amplitude in metres. Blend fixed
// travelling waves instead of changing their frequency under the board.
const waves=[new Vector4(.54,1.06),new Vector4(1.48,-.71),new Vector4(.36,-.59)]
let sampledAt=NaN
// An undefined preset returns control to the automatic weather cycle.
let preset:number|undefined
let from=0,changedAt=-1
export function previewWind(value:number|undefined,time:number,paused=false){
  from=windAt(time)
  preset=value
  changedAt=paused?time-1:time
  sampledAt=NaN
}
// Ignore residual manual waves while blending back to automatic weather.
export function fareWind(time:number){
  return preset===undefined?Math.min(automaticWind(time),windAt(time)):undefined
}
export function windAt(time:number){
  return MathUtils.lerp(from,preset??automaticWind(time),MathUtils.smoothstep(time-changedAt,0,.8))
}
export function wavesAt(time:number){
  if(time!==sampledAt){
    sampledAt=time
    // Light uses the original full swell. Above it, build longer waves
    // without doubling the short chop that rolls the board.
    const level=windAt(time)
    const wind=Math.min(1,2*level)
    const gust=MathUtils.smoothstep(level,.5,1)
    waves[0].z=-1.7*time
    waves[0].w=.009+.055*wind
    waves[1].z=2.1*time
    waves[1].w=.004+.029*wind
    waves[2].z=-1.46*time
    waves[2].w=.109*wind**3+.105*gust
  }
  return waves
}

export function swell(x:number,z:number,time:number){
  let height=0
  for(const wave of wavesAt(time))height+=wave.w*Math.sin(wave.x*x+wave.y*z+wave.z)
  return height
}
