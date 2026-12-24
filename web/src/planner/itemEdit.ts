import { add, clamp, dot, normal, times } from './polygon.ts'
import { fits } from './collision.ts'
import type { Item, Point, Room } from './types.ts'

export const corners = {
  'corner-ne':[1,1], 'corner-nw':[-1,1], 'corner-sw':[-1,-1], 'corner-se':[1,-1]
} as const
export type ItemTool = keyof typeof corners | 'height' | 'lift'
export function isItemTool(key:string):key is ItemTool {
  return key==='height' || key==='lift' || Object.hasOwn(corners,key)
}
export function corner(item:Item, sx:number, sz:number) {
  const a=item.rotation*Math.PI/180
  const u={x:Math.cos(a),z:Math.sin(a)}
  return add(item.position,add(times(u,item.width*sx/2),times(normal(u),item.depth*sz/2)))
}
const cm=(n:number)=>Math.round(n*100)/100

export function adjustItem(start:Item, tool:ItemTool, delta:Point, dy:number, room:Room):Item {
  const {position:p,height,width,depth}=start
  if(tool==='height') return {...start,
    height:dy?clamp(cm(height+dy),Math.min(height,.01),room.ceilingHeight-p.y):height}
  if(tool==='lift') return {...start,position:{...p,
    y:dy?clamp(cm(p.y+dy),0,room.ceilingHeight-height):p.y}}
  const [sx,sz]=corners[tool]
  const a=start.rotation*Math.PI/180
  const u={x:Math.cos(a),z:Math.sin(a)}, v=normal(u)
  const dx=dot(delta,u)*sx,dz=dot(delta,v)*sz
  function candidate(t:number):Item {
    const w=Math.abs(dx*t)<.00001?width:Math.max(Math.min(width,.01),cm(width+dx*t))
    const d=Math.abs(dz*t)<.00001?depth:Math.max(Math.min(depth,.01),cm(depth+dz*t))
    const center=add(p,add(times(u,sx*(w-width)/2),times(v,sz*(d-depth)/2)))
    return {...start,width:w,depth:d,position:{...center,y:p.y}}
  }
  // Keep the opposite corner fixed. Stop on the last valid size at a wall.
  const target=candidate(1)
  if(fits(target,target.position,room.vertices)) return target
  let lo=0, hi=1, best=start
  for(let i=0;i<16;i++) {
    const mid=(lo+hi)/2, item=candidate(mid)
    if(fits(item,item.position,room.vertices)){best=item;lo=mid}
    else hi=mid
  }
  return best
}
