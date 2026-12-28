import { dolphin, eligibleRoute, landings, stops, turtle, yacht, routeDistance } from './route'
import { exitTime, type Paddleboard } from './paddling'

export const startingBalance=10

export const berthRadius=3.25
// Leave the centre of each gap free for the passenger getting off.
export const berths=stops.map(stop=>({
  name:stop.name,
  pickup:stop===yacht?yacht:{x:stop.x+.9,z:stop.z+2.2},
  arrival:stop===yacht?{x:yacht.x-.9,z:yacht.z}:{x:stop.x,z:stop.z+2.2}
}))

// Keep the familiar East–West opening and offer every offshore stop at the station.
const [west,east,,bay]=landings
const first=[east,west,bay,turtle,west,east,dolphin,yacht]
const routes=stops.map((_,from)=>[first[from],yacht,turtle,dolphin,...landings]
  .map(stop=>stops.indexOf(stop))
  .filter((to,i,all)=>all.indexOf(to)===i && eligibleRoute(from,to)))

const stories:Record<string,string[]>={
  'West pier':[
    'My dad’s fishing off West pier. I promised I’d bring lunch.',
    'West pier, please. That yellow boat out there belongs to my brother.',
    'Could you drop me at West pier? I left my sandals under the bench.'
  ],
  'East pier':[
    'East pier, please. My sister’s waiting there with the car.',
    'First date at East pier. Wish me luck!',
    'Can you get me to East pier? My ice cream’s melting.'
  ],
  'Palm pier':[
    'Palm pier, please. My friends saved me a spot in the shade.',
    'Could we go to Palm pier? I want to sketch those trees.',
    'My little boy’s learning to fish at Palm pier. Let’s see how he’s doing.'
  ],
  'Bay pier':[
    'Bay pier, please. I can see my friends waving from here.',
    'Can we head to Bay pier? I’ve got a kayak booked over there.',
    'I’m meeting my mum for coffee near Bay pier. Mind taking me over?'
  ],
  Beach:[
    'I’ve got an hour before work. Just enough time for a swim at the beach.',
    'To the beach, please. I’m on sandcastle duty.',
    'Can you take me to the beach? My friends started a volleyball game without me.'
  ],
  Yacht:[
    'Could you take me out to the yacht? It’s my sister’s birthday and I’ve got the candles.',
    'See that yacht? I’m supposed to be on it, cutting the cake.',
    'The skipper just called. Can you get me back to the yacht?'
  ],
  'Turtle Stop':[
    'Could we go to Turtle Stop? I’ve never seen a turtle in the wild.',
    'Turtle Stop, please. My daughter wants a photo of a sea turtle.',
    'I spotted a little turtle by the reef yesterday. Can we head to Turtle Stop?'
  ],
  'Dolphin Stop':[
    'Did you see those fins? Let’s head to Dolphin Stop before they swim past.',
    'Dolphin Stop, please. I finally remembered my binoculars.',
    'My brother says he saw three dolphins this morning. Can we try Dolphin Stop?'
  ]
}
const price=(metres:number)=>Math.round(4+metres*.1)

export class Trip {
  origin=1
  private offers=routes.map(options=>options[0])
  private lines=stops.map(()=>'')
  private lastLine=stops.map(()=>'')
  get story(){
    const to=this.destination
    if(!this.lines[this.origin]){
      const options=stories[stops[to].name].filter(line=>line!==this.lastLine[to] && !this.lines.includes(line))
      const pool=options.length?options:stories[stops[to].name].filter(line=>line!==this.lastLine[to])
      this.lines[this.origin]=pool[Math.floor(Math.random()*pool.length)]
    }
    return this.lines[this.origin]
  }
  reserved=false
  private rough=false
  updateWind(level:number){this.rough=level>=.75}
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
    this.offers=routes.map(options=>options[0])
    this.lines.fill('')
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
    const from=this.origin,to=this.destination
    const options=routes[from]
    this.lastLine[to]=this.story
    this.lines[from]=''
    this.origin=to
    this.offers[from]=options[(options.indexOf(to)+1)%options.length]
    this.auto=this.assisted=this.onboard=false
    return true
  }
}
