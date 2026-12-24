import type { Room } from './types.ts'

export const standingHeight=1.5
export const daylightNames={day:'昼', dusk:'夕方', night:'夜'} as const
export type Lighting={daylight:keyof typeof daylightNames, indoor:boolean,bulbs?:Record<string,Bulb>}
export type Bulb={on:boolean,brightness:number,color:string}
export const mainLight='ceiling'
export const defaultBulb:Bulb={on:true,brightness:100,color:'#ffc077'}
const defaultCeiling={...defaultBulb,color:'#ffdeb2'}
export function bulb(settings:Lighting,id:string):Bulb {
  return settings.bulbs && Object.hasOwn(settings.bulbs,id) ? settings.bulbs[id] :
    id===mainLight ? defaultCeiling : defaultBulb
}
export function power(settings:Lighting,id:string) {
  const value=bulb(settings,id)
  return settings.indoor && value.on ? value.brightness/100 : 0
}
export const daylight:Lighting={daylight:'day',indoor:false}

// Keep the near plane inside the room, even with a custom low ceiling.
export function eyeLimits(room:Room) {
  const max=Math.min(2.2,Math.max(room.ceilingHeight*.5,Math.floor((room.ceilingHeight-.05)*100+1e-7)/100))
  return {min:Math.min(.3,max),max}
}
export function eyeLevel(room:Room,height:number) {
  const {min,max}=eyeLimits(room)
  return Math.max(min,Math.min(max,height))
}
