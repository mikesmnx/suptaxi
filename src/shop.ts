import { stationDistance } from './route'
import type { Paddleboard } from './paddling'
import type { Trip } from './trip'

export const atStation=(board:Paddleboard)=>stationDistance(board)<=3.25 && Math.abs(board.speed)<=.5

export const bottleCapacity=4
const prices={water:2,speaker:20,motor:50,cooler:35,license:85}
type Item=keyof typeof prices

export class Shop {
  water=2
  speaker=false
  cooler=false
  get capacity(){return this.cooler?8:bottleCapacity}
  get license(){return this.trip.license}
  get motor(){return this.board.motor}

  constructor(private trip:Trip,private board:Paddleboard,private onChange=()=>{}){}

  useWater(){
    if(!this.water || this.board.stamina>=100)return false
    this.water--
    this.board.stamina=Math.min(100,this.board.stamina+40)
    this.onChange()
    return true
  }

  canBuy(item:Item){
    return !this.trip.onboard && !this.trip.auto && atStation(this.board) &&
      (item==='water'?this.water<this.capacity:!this[item]) && this.trip.earnings>=prices[item]
  }
  buy(item:Item){
    if(!this.canBuy(item))return false
    this.trip.earnings=Math.round((this.trip.earnings-prices[item])*100)/100
    if(item==='water')this.water++
    else if(item==='speaker')this.speaker=true
    else if(item==='license')this.trip.license=true
    else if(item==='cooler')this.cooler=true
    else this.board.motor=true
    this.onChange()
    return true
  }
}

export function bindShop(dialog:HTMLDialogElement,trip:Trip,stock:Shop,saveWarning:HTMLElement,onPurchase:()=>void){
  const cash=dialog.querySelector('#shopCash')!
  const message=dialog.querySelector('#shopMessage')!
  const buttons=dialog.querySelectorAll<HTMLButtonElement>('[data-buy]')
  const quantity=dialog.querySelector('#waterCount')!
  function render(){
    cash.textContent='€'+trip.earnings.toFixed(2)
    quantity.textContent=stock.water+'/'+stock.capacity+' aboard'
    for(const button of buttons){
      const item=button.dataset.buy as Item
      const owned=item!=='water' && stock[item]
      button.disabled=!stock.canBuy(item)
      button.textContent=item==='water' && stock.water>=stock.capacity?'Full':owned?(item==='motor'?'Fitted':'Owned'):'Buy €'+prices[item]
    }
  }
  for(const button of buttons){
    button.onclick=()=>{
      const item=button.dataset.buy as Item
      if(!dialog.open || !stock.buy(item))return
      onPurchase()
      render()
      message.textContent=saveWarning.textContent || {water:'Water added',speaker:'Speaker added',motor:'Motor fitted',cooler:'Cooler added',license:'License active'}[item]+' · −€'+prices[item]
    }
  }
  return ()=>{
    render()
    message.textContent=saveWarning.textContent || (trip.earnings<prices.water?'Complete a fare to earn more.':'Progress saves in this browser.')
    dialog.showModal()
  }
}
