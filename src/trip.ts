import { landings } from './route'
import type { Paddleboard } from './paddling'

export const fareEuros=24
export const autoPercent=30
export const autoFee=fareEuros*autoPercent/100
// Leave the centre of each gap free for the passenger getting off.
export const berths=landings.map(({x,z},i)=>({
  name:i===0?'West pier':'East pier',
  pickup:{x:x+.9,z:z+2.2},
  arrival:{x,z:z+2.2}
}))

export class Trip {
  origin=1
  get destination(){return 1-this.origin}
  get target(){return this.onboard?berths[this.destination].arrival:berths[this.origin].pickup}
  nearest(player:Pick<Paddleboard,'x'|'z'>){
    if(this.onboard)return
    const distance=({pickup:p}:typeof berths[number])=>Math.hypot(p.x-player.x,p.z-player.z)
    this.origin=distance(berths[0])<distance(berths[1])?0:1
  }
  onboard=false
  earnings=0
  private assisted=false
  auto=false
  get payout(){return this.assisted?fareEuros-autoFee:fareEuros}
  toggleAuto(){
    if(!this.onboard)return
    this.auto=!this.auto
    this.assisted=true
  }
  reset(){
    this.origin=1
    this.auto=this.assisted=this.onboard=false
  }
  distance(board:Pick<Paddleboard,'x'|'z'>){
    return Math.hypot(board.x-this.target.x,board.z-this.target.z)
  }
  status(board:Pick<Paddleboard,'x'|'z'|'speed'>){
    if(this.distance(board)>3.25 || board.z<this.target.z)return 'away'
    return Math.abs(board.speed)>.5?'slow':'ready'
  }
  board(player:Paddleboard){
    this.nearest(player)
    if(this.onboard || this.status(player)!=='ready')return false
    this.onboard=true
    return true
  }
  dropOff(player:Paddleboard){
    if(!this.onboard || this.status(player)!=='ready')return false
    this.earnings=Math.round((this.earnings+this.payout)*100)/100
    this.origin=this.destination
    this.auto=this.assisted=this.onboard=false
    return true
  }
}
