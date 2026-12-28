import { beach, dolphin, harbourLine, stops, turtle, yacht, lookouts, quay, reefs, scenePoint, segments, shore, station } from './route'
import { dolphinIcon, turtleIcon } from './wildlife'
import type { Paddleboard } from './paddling'

// Keep the coastline horizontal and show the whole playable bay at one scale.
type Point={x:number,z:number}
const px=(p:Point)=>97+p.x*.36
const py=(p:Point)=>65+p.z*.36
const points=(path:Point[])=>path.map(p=>px(p)+','+py(p)).join(' ')

export function minimap(button:HTMLButtonElement){
  button.innerHTML=`
    <svg viewBox="0 0 262 132" aria-hidden="true">
      <g fill="#458982" stroke="#90d5bb" stroke-width="1.5">
        <polygon points="-100,-100 ${points(shore.map(scenePoint))} 300,-100"/>
        ${[...lookouts,beach,quay].map(p=>`<polygon points="${points(p)}"/>`).join('')}
      </g>
      <g stroke="#c6e4da" stroke-width="2" fill="none" stroke-linecap="round">
        ${segments.map(({a,b})=>`<polyline points="${points([a,b])}"/>`).join('')}
        ${reefs.map(path=>`<polyline stroke="#709faa" points="${points(path)}"/>`).join('')}
      </g>
      <polyline class="harbour-limit" points="${points(harbourLine)}" stroke="#ffbf43" stroke-width="2" stroke-dasharray="2 2"/>
      <line stroke="#ffce42" stroke-width="2" stroke-dasharray="3 4" visibility="hidden"/>
      ${stops.map((p,i)=>p===turtle || p===dolphin?`<g class="wildlife" transform="translate(${px(p)} ${py(p)})">
        <path stroke="#08263d" stroke-width="2" paint-order="stroke" d="${p===turtle?turtleIcon:dolphinIcon}"/>
        <text y="25">${p.name.replace(' Stop','')}</text>
      </g>`:`<g class="${p===yacht?'yacht':'pier'}" transform="translate(${px(p)} 0)">
        ${p===yacht?`<path transform="translate(0 ${py(p)})" stroke="#08263d" stroke-width="2" d="M-11 0H11L6 6H-7ZM-6 0V-6H2L7 0Z"/>`
          :`<circle cy="${py(p)}" r="5" stroke="#08263d" stroke-width="2"/>`}
        <text x="${i===0?-5:i===2?4:0}" y="${p===yacht?py(p)+25:18}">${p.name.replace(' pier','')}</text>
      </g>`).join('')}
      <g class="rank" transform="translate(${px(station)} ${py(station)})">
        <rect x="-7" y="-7" width="14" height="14" rx="3" fill="#42e8db" stroke="#08263d" stroke-width="2"/>
        <text x="54" y="3">Taxi station</text>
      </g>
      <circle class="taxi" r="4" fill="#42e8db" stroke="#08263d" stroke-width="2" visibility="hidden"/>
      <path class="player" d="M0 -10 L7 8 L0 5 L-7 8 Z" fill="white" stroke="#071d34" stroke-linejoin="round" stroke-width="2"/>
      <path d="M237 117h13" stroke="white" stroke-width="3" stroke-linecap="round"/>
    </svg><span>Map +</span>`
  const arrow=button.querySelector('.player')!
  const taxi=button.querySelector('.taxi')!
  const line=button.querySelector('line')!
  const pins=button.querySelectorAll('.pier,.yacht,.wildlife')
  let active=-1
  button.onclick=()=>{
    const expanded=button.getAttribute('aria-expanded')!=='true'
    button.setAttribute('aria-expanded',String(expanded))
  }
  return (player:Paddleboard,destination:number,other?:Paddleboard)=>{
    taxi.setAttribute('visibility',other?'visible':'hidden')
    if(other)taxi.setAttribute('transform',`translate(${px(other)} ${py(other)})`)
    if(destination!==active){
      pins[active]?.classList.remove('destination')
      active=destination
      const target=stops[active]
      line.setAttribute('visibility',target?'visible':'hidden')
      if(target){
        pins[active].classList.add('destination')
        line.setAttribute('x2',String(px(target)))
        line.setAttribute('y2',String(py(target)))
      }
      button.setAttribute('aria-label','Minimap'+(target?', destination '+target.name:''))
    }
    const x=String(px(player)),y=String(py(player))
    arrow.setAttribute('transform',`translate(${x} ${y}) rotate(${player.heading*180/Math.PI})`)
    if(active>=0){
      line.setAttribute('x1',x)
      line.setAttribute('y1',y)
    }
  }
}
