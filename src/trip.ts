import { landings, routeDistance } from './route'
import { exitTime, type Paddleboard } from './paddling'

export const startingBalance=10

export const berthRadius=3.25
// Leave the centre of each gap free for the passenger getting off.
export const berths=landings.map(({x,z,name})=>({
  name,
  pickup:{x:x+.9,z:z+2.2},
  arrival:{x,z:z+2.2}
}))

const initialOffers=()=>berths.map((_,i)=>i===1?0:(i+1)%berths.length)
const price=(metres:number)=>Math.round(4+metres*.1)

export class Trip {
  origin=1
  // Each pier keeps its offer until completion, then cycles through the other piers.
  private offers=initialOffers()
  reserved=false
  orders(player:Pick<Paddleboard,'x'|'z'>){
    if(this.onboard)return []
    return this.offers.map((destination,origin)=>{
      const {pickup}=berths[origin]
      const approach=Math.hypot(player.x-pickup.x,player.z-pickup.z)
      const metres=routeDistance(origin,destination)
      return {origin,destination,approach,metres,fare:price(metres)}
    }).sort((a,b)=>a.approach-b.approach)
  }
  reserve(origin:number){
    if(this.onboard || this.offers[origin]===undefined)return
    this.origin=origin
    this.reserved=true
  }
  cancel(){
    if(this.reserved)this.auto=false
    this.reserved=false
  }
  get destination(){return this.offers[this.origin]}
  get metres(){return routeDistance(this.origin,this.destination)}
  get fare(){return price(this.metres)}
  license=false
  get autoPercent(){return this.license?15:30}
  get autoFee(){return this.fare*this.autoPercent/100}
  get target(){return this.onboard?berths[this.destination].arrival:berths[this.origin].pickup}
  nearest(player:Pick<Paddleboard,'x'|'z'>){
    if(this.onboard || this.reserved)return
    const distance=({pickup:p}:typeof berths[number])=>Math.hypot(p.x-player.x,p.z-player.z)
    this.origin=berths.reduce((best,b,i)=>distance(b)<distance(berths[best])?i:best,this.origin)
  }
  onboard=false
  earnings=startingBalance
  private assisted=false
  auto=false
  completed=0
  streak=0
  private elapsed=0
  private travelled=0
  private bumped=false
  trackRide(dt:number,board:Pick<Paddleboard,'contact'|'speed'>){
    if(!this.onboard || this.assisted)return
    this.elapsed+=dt
    this.travelled+=Math.abs(board.speed)*dt
    if(board.contact)this.bumped=true
  }
  get smooth(){return !this.bumped}
  get fast(){return this.elapsed>0 && this.elapsed<=this.metres/2.2}
  get tip(){
    // Require a substantial manual passage, not a berth change or reposition.
    if(!this.onboard || this.assisted || this.travelled<this.metres*.7)return 0
    return Math.round(this.fare*5*(Number(this.smooth)+Number(this.fast)))/100
  }
  get payout(){return this.assisted?this.fare*(100-this.autoPercent)/100:this.fare+this.tip}
  toggleAuto(){
    if(!this.onboard && !this.reserved)return
    this.auto=!this.auto
    if(this.onboard)this.assisted=true
  }
  stopAtPickup(player:Paddleboard){
    // Let the blade finish its pull so no residual thrust moves the board away.
    if(!this.reserved || !this.auto || player.strokeAge<exitTime ||
      Math.abs(player.speed)>.3 || this.status(player)!=='ready')return false
    player.speed=player.turn=0
    player.contact=false
    this.auto=false
    return true
  }
  reset(){
    this.streak=0
    this.cancel()
    this.origin=1
    this.offers=initialOffers()
    this.auto=this.assisted=this.onboard=false
  }
  distance(board:Pick<Paddleboard,'x'|'z'>){
    return Math.hypot(board.x-this.target.x,board.z-this.target.z)
  }
  status(board:Pick<Paddleboard,'x'|'z'|'speed'>){
    if(this.distance(board)>berthRadius || board.z<this.target.z)return 'away'
    return Math.abs(board.speed)>.5?'slow':'ready'
  }
  board(player:Paddleboard){
    this.nearest(player)
    if(this.onboard || this.auto || this.status(player)!=='ready')return false
    this.reserved=false
    this.onboard=true
    this.elapsed=this.travelled=0
    this.bumped=false
    return true
  }
  dropOff(player:Paddleboard){
    if(!this.onboard || this.status(player)!=='ready')return false
    this.completed++
    this.streak=this.tip>0?this.streak+1:0
    this.earnings=Math.round((this.earnings+this.payout)*100)/100
    const next=(this.destination+1)%berths.length
    const from=this.origin
    this.origin=this.destination
    this.offers[from]=next===from?(next+1)%berths.length:next
    this.auto=this.assisted=this.onboard=false
    return true
  }
}
