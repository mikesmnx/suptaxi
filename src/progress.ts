import type { Shop } from './shop'
import type { Trip } from './trip'

const key='suptaxi.progress.v1'

// Keep cash and equipment in a single snapshot so a purchase restores together.
export function snapshot(trip:Trip,stock:Shop){
  const {water,speaker,motor,cooler,license}=stock
  return {cents:Math.round(trip.earnings*100),water,speaker,motor,cooler,license,completed:trip.completed}
}
export function saveProgress(trip:Trip,stock:Shop){
  try{
    localStorage.setItem(key,JSON.stringify(snapshot(trip,stock)))
    return true
  }catch{
    // Private browsing and storage quotas can block synchronous writes.
    return false
  }
}

export function loadProgress(){
  try{
    const raw=localStorage.getItem(key)
    if(raw===null)return {status:'new'} as const
    const {cents,water,speaker,motor,cooler=false,license=false,completed=0}=JSON.parse(raw) ?? {}
    if(typeof cents==='number' && Number.isSafeInteger(cents) && cents>=0 &&
      typeof water==='number' && Number.isSafeInteger(water) && water>=0 &&
      typeof speaker==='boolean' && typeof motor==='boolean' &&
      typeof cooler==='boolean' && typeof license==='boolean' &&
      Number.isSafeInteger(completed) && completed>=0){
      return {status:'loaded',cents,water,speaker,motor,cooler,license,completed} as const
    }
    return {status:'invalid'} as const
  }catch(error){
    return {status:error instanceof SyntaxError?'invalid':'unavailable'} as const
  }
}
