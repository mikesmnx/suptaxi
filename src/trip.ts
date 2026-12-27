import { landings, stops, yacht, routeDistance } from './route'
import { exitTime, type Paddleboard } from './paddling'

export const startingBalance=10

export const berthRadius=3.25
// Leave the centre of each gap free for the passenger getting off.
export const berths=stops.map(stop=>({
  name:stop.name,
  pickup:stop===yacht?yacht:{x:stop.x+.9,z:stop.z+2.2},
  arrival:{x:stop.x,z:stop.z+2.2}
}))

const initialOffers=()=>berths.map((_,i)=>i===1?0:(i+1)%landings.length)
const price=(metres:number)=>Math.round(4+metres*.1)

export class Trip {
  origin=1
  // Each pier keeps its offer until completion, then cycles through the other piers.
  private offers=initialOffers()
  reserved=false
  private rough=false
  updateWind(automaticLevel:number|undefined){
    this.rough=automaticLevel!==undefined && automaticLevel>=.75
    if(automaticLevel===undefined)this.lockedRough=false
  }
  private lockedRough=false
  get bonus(){return this.reserved || this.onboard?this.lockedRough:this.rough}
  private quote(metres:number,bonus:boolean){return price(metres)*(bonus?1.25:1)}
  orders(player:Pick<Paddleboard,'x'|'z'>){
    if(this.onboard)return []
    return this.offers.map((destination,origin)=>{
      const {pickup}=berths[origin]
      const approach=Math.hypot(player.x-pickup.x,player.z-pickup.z)
      const metres=routeDistance(origin,destination)
      const bonus=this.reserved && this.origin===origin?this.lockedRough:this.rough
      return {origin,destination,approach,metres,bonus,fare:this.quote(metres,bonus)}
    }).sort((a,b)=>a.approach-b.approach)
  }
  reserve(origin:number){
    if(this.onboard || this.offers[origin]===undefined)return
    if(!this.reserved || origin!==this.origin)this.lockedRough=this.rough
    this.origin=origin
    this.reserved=true
  }
  cancel(){
    if(this.reserved)this.auto=false
    this.reserved=false
  }
  get destination(){return this.offers[this.origin]}
  get metres(){return routeDistance(this.origin,this.destination)}
  get fare(){return this.quote(this.metres,this.bonus)}
  license=false
  get autoPercent(){return this.license?15:30}
  get autoFee(){return Math.round(this.fare*this.autoPercent)/100}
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
  recordImpact(){
    if(this.onboard)this.bumped=true
  }
  trackRide(dt:number,board:Pick<Paddleboard,'speed'>){
    if(!this.onboard || this.assisted)return
    this.elapsed+=dt
    this.travelled+=Math.abs(board.speed)*dt
  }
  get smooth(){return !this.bumped}
  get fast(){return this.elapsed>0 && this.elapsed<=this.metres/2.2}
  get tip(){
    // Require a substantial manual passage, not a berth change or reposition.
    if(!this.onboard || this.assisted || this.travelled<this.metres*.7)return 0
    return Math.round(this.fare*5*(Number(this.smooth)+Number(this.fast)))/100
  }
  get payout(){return Math.round((this.fare+(this.assisted?-this.autoFee:this.tip))*100)/100}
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
    this.lockedRough=this.bumped=false
    this.elapsed=this.travelled=0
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
    if(!this.reserved)this.lockedRough=this.rough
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
    const next=(this.destination+1)%landings.length
    const from=this.origin
    this.origin=this.destination
    this.offers[from]=next===from?(next+1)%landings.length:next
    this.auto=this.assisted=this.onboard=false
    return true
  }
}
