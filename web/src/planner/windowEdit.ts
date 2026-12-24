import { clamp, epsilon, frame } from './polygon.ts'
import { fixtureFits } from './collision.ts'
import type { Fixture, Wall } from './types.ts'

export type WindowTool = 'window-move' | 'window-top' | 'window-bottom'
export type WallProjection = { alongX:number, alongY:number, verticalY:number }
export type WallTarget = {
  wall:Wall, x:number, y:number, dx:number, dy:number, rise:number, depth:number, depthDelta:number
}

// Projected floor edges are targets even when the front walls are cut away.
// Where two visible faces overlap in a concave room, take the nearer one.
export function wallAt(targets:WallTarget[], x:number, y:number, tolerance:number) {
  type Hit = {wall:Wall,offset:number}
  let edge:Hit|undefined, face:Hit|undefined
  let nearest=tolerance, depth=Infinity
  for(const t of targets) {
    const px=x-t.x, py=y-t.y
    const length=frame(t.wall).length
    const u=clamp((px*t.dx+py*t.dy)/Math.max(epsilon,t.dx*t.dx+t.dy*t.dy),0,1)
    const dist=Math.hypot(px-t.dx*u,py-t.dy*u)
    if(dist<nearest) {
      nearest=dist
      edge={wall:t.wall,offset:u*length}
    }
    if(t.rise<=0 || Math.abs(t.dx)<1) continue
    const along=px/t.dx, up=along*t.dy-py
    const z=t.depth+along*t.depthDelta
    if(along>=0 && along<=1 && up>=0 && up<=t.rise && z<depth) {
      depth=z
      face={wall:t.wall,offset:along*length}
    }
  }
  return edge??face
}

// A legal center is either at the pointer or on the boundary of a free interval.
// Never change height or silently switch to a different wall to make a window fit.
export function transferWindow(start:Fixture, wall:Wall, fixtures:Fixture[], offset:number) {
  const half=start.width/2, length=frame(wall).length
  if(length+epsilon<start.width) return
  const centers=[clamp(offset,half,length-half),half,length-half]
  for(const f of fixtures) {
    if(f.wallId!==wall.id || f.id===start.id) continue
    const gap=(start.width+f.width)/2
    centers.push(f.offset-gap,f.offset+gap)
  }
  for(const center of centers.sort((a,b)=>Math.abs(a-offset)-Math.abs(b-offset))) {
    const next={...start,wallId:wall.id,offset:center}
    if(fixtureFits(next,wall,fixtures)) return next
  }
}

// Use the two projected wall axes so dragging follows the pointer on oblique walls.
// At nearly edge-on angles, avoid amplifying a tiny movement into a large jump.
export function wallDelta(tool:WindowTool, axes:WallProjection, dx:number, dy:number) {
  const along = tool==='window-move' && Math.abs(axes.alongX)>4 && Math.abs(dx)>2 ? dx/axes.alongX : 0
  const vertical = (dy-along*axes.alongY)/Math.min(-4,axes.verticalY)
  return { along, vertical }
}

export function adjustWindow(start:Fixture, wall:Wall, fixtures:Fixture[], ceiling:number,
    tool:WindowTool, along:number, vertical:number):Fixture | undefined {
  const top=start.bottomHeight+start.height
  const minimum=Math.min(start.height,.01)
  const candidate={...start}
  const cm=(n:number)=>Math.round(n*100)/100
  if(tool==='window-top') {
    candidate.height=clamp(cm(start.height+vertical),minimum,ceiling-start.bottomHeight)
  } else if(tool==='window-bottom') {
    candidate.bottomHeight=clamp(cm(start.bottomHeight+vertical),0,top-minimum)
    candidate.height=top-candidate.bottomHeight
  } else {
    if(along) candidate.offset=clamp(cm(start.offset+along),start.width/2,frame(wall).length-start.width/2)
    if(vertical) candidate.bottomHeight=clamp(cm(start.bottomHeight+vertical),0,ceiling-start.height)
  }
  if(!fixtureFits(candidate,wall,fixtures)) return
  // A resize that returns to its original height must not add a history entry.
  for (const field of ['bottomHeight','offset','height'] as const) {
    if(Math.abs(candidate[field]-start[field])<epsilon) candidate[field]=start[field]
  }
  return candidate
}
