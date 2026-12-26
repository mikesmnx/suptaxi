import { landings, routeDistance } from './route'
import type { Paddleboard } from './paddling'

export const autoPercent=30
// Leave the centre of each gap free for the passenger getting off.
export const berths=landings.map(({x,z,name})=>({
  name,
  pickup:{x:x+.9,z:z+2.2},
  arrival:{x,z:z+2.2}
}))

const initialOffers=()=>berths.map((_,i)=>i===1?0:(i+1)%berths.length)

export class Trip {
  origin=1
  // Each pier keeps its offer until completion, then cycles through the other piers.
  private offers=initialOffers()
  get destination(){return this.offers[this.origin]}
  get metres(){return routeDistance(this.origin,this.destination)}
  get fare(){return Math.round(4+this.metres*.1)}
  get autoFee(){return this.fare*autoPercent/100}
  get target(){return this.onboard?berths[this.destination].arrival:berths[this.origin].pickup}
  nearest(player:Pick<Paddleboard,'x'|'z'>){
    if(this.onboard)return
    const distance=({pickup:p}:typeof berths[number])=>Math.hypot(p.x-player.x,p.z-player.z)
    this.origin=berths.reduce((best,b,i)=>distance(b)<distance(berths[best])?i:best,this.origin)
  }
  onboard=false
  earnings=0
  private assisted=false
  auto=false
  get payout(){return this.assisted?this.fare*(100-autoPercent)/100:this.fare}
  toggleAuto(){
    if(!this.onboard)return
    this.auto=!this.auto
    this.assisted=true
  }
  reset(){
    this.origin=1
    this.offers=initialOffers()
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
    const next=(this.destination+1)%berths.length
    const from=this.origin
    this.origin=this.destination
    this.offers[from]=next===from?(next+1)%berths.length:next
    this.auto=this.assisted=this.onboard=false
    return true
  }
}
