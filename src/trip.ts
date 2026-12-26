import { landings } from './route'
import type { Paddleboard } from './paddling'

export const fareEuros=24
export const autoPercent=30
export const autoFee=fareEuros*autoPercent/100
const [west,east]=landings
// Aim at the gap in the seaward rail, not the centre of the platform.
const pickup={x:east.x,z:east.z+2.2}
const destination={x:west.x,z:west.z+2.2}

export class Trip {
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
    this.auto=this.assisted=this.onboard=false
  }
  get target(){return this.onboard?destination:pickup}
  distance(board:Pick<Paddleboard,'x'|'z'>){
    return Math.hypot(board.x-this.target.x,board.z-this.target.z)
  }
  status(board:Pick<Paddleboard,'x'|'z'|'speed'>){
    if(this.distance(board)>3.25 || board.z<this.target.z)return 'away'
    return Math.abs(board.speed)>.5?'slow':'ready'
  }
  board(player:Paddleboard){
    if(this.onboard || this.status(player)!=='ready')return false
    this.onboard=true
    return true
  }
  dropOff(player:Paddleboard){
    if(!this.onboard || this.status(player)!=='ready')return false
    this.earnings=Math.round((this.earnings+this.payout)*100)/100
    this.reset()
    return true
  }
}
