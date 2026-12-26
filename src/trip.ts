import { landings } from './route'
import type { Paddleboard } from './paddling'

const [west,east]=landings
// Aim at the gap in the seaward rail, not the centre of the platform.
const pickup={x:east.x,z:east.z+2.2}
const destination={x:west.x,z:west.z+2.2}

export class Trip {
  onboard=false
  get target(){return this.onboard?destination:pickup}
  distance(board:Pick<Paddleboard,'x'|'z'>){
    return Math.hypot(board.x-this.target.x,board.z-this.target.z)
  }
  status(board:Pick<Paddleboard,'x'|'z'|'speed'>){
    if(this.onboard || this.distance(board)>3.25 || board.z<pickup.z)return 'away'
    return Math.abs(board.speed)>.5?'slow':'ready'
  }
  board(player:Paddleboard){
    if(this.status(player)!=='ready')return false
    this.onboard=true
    return true
  }
}
