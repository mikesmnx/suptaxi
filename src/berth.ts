import type { Vector4 } from 'three'
import { berthRadius, type Trip } from './trip'

// The ocean shader draws the seaward half of the same circle used by Trip.status.
// Keep the green arc during automatic unloading, which starts on the ready frame.
const cues={away:1,slow:2,ready:3}
export function updateBerth(marker:Vector4,target:Trip['target'],status:ReturnType<Trip['status']>,visible:boolean){
  marker.set(target.x,target.z,berthRadius,visible?cues[status]:0)
}
