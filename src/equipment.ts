import type { Group } from 'three'
import { supMotor, waterBottle, wirelessSpeaker } from './models'
import { bottleCapacity, type Shop } from './shop'
import { surface } from './surface'

export function boardEquipment(sup:Group){
  const bottles:Group[]=[]
  let speaker:Group|undefined,motor:Group|undefined
  return ({water,speaker:owned,motor:fitted}:Shop)=>{
    // Four holders on the starboard side. Keep the full count in inventory.
    while(bottles.length<Math.min(bottleCapacity,water)){
      const bottle=bottles.length?bottles[0].clone():surface(waterBottle(),'joint')
      bottle.name='Water bottle'
      bottle.position.set(.117+.126*(bottles.length%2),.213,1.08+.132*Math.floor(bottles.length/2))
      bottles.push(bottle)
      sup.add(bottle)
    }
    bottles.forEach((bottle,i)=>bottle.visible=i<water)
    if(owned && !speaker){
      speaker=surface(wirelessSpeaker(),'joint')
      speaker.name='Wireless speaker'
      speaker.position.set(-.123,.239,1.265)
      sup.add(speaker)
    }
    if(fitted && !motor){
      motor=surface(supMotor(),'joint')
      motor.name='SUP motor'
      sup.add(motor)
    }
  }
}
