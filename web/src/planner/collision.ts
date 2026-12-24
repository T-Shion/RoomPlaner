import { add, clamp, distance, dot, epsilon, frame, inside, magnitude, next, normal, project, sub, times, bounds, centroid } from './polygon.ts'
import type { Design, Fixture, Item, Point, Wall } from './types.ts'
import { elliptical } from './variants.ts'

export interface Hull {
  width:number, depth:number, rotation:number, modelId:string
}
const origin={x:0,z:0}
function axes(h:Hull) {
  const angle=h.rotation*Math.PI/180
  const u={x:Math.cos(angle),z:Math.sin(angle)}
  return [u,normal(u)]
}

// Swept separating axes of a translated oriented rectangle and a wall segment.
// Intersect the time intervals on all three axes, including the wall normal.
// Only strict interior overlap blocks motion, so sliding along a wall stays possible.
function boxHit(h:Hull,p:Point,v:Point,a:Point,b:Point) {
  const [u,w]=axes(h)
  const edge=sub(b,a)
  let enter=0, leave=1
  for(const axis of [u,w,normal(times(edge,1/magnitude(edge)))]) {
    const r=(Math.abs(dot(axis,u))*h.width+Math.abs(dot(axis,w))*h.depth)/2
    const x=dot(sub(a,p),axis), y=dot(sub(b,p),axis), speed=dot(axis,v)
    const low=Math.min(x,y)-r, high=Math.max(x,y)+r
    if (Math.abs(speed)<epsilon) {
      if(low>=-epsilon || high<=epsilon) return 1
    } else {
      const t=low/speed, s=high/speed
      enter=Math.max(enter,Math.min(t,s))
      leave=Math.min(leave,Math.max(t,s))
      if (enter>=leave || leave* Math.abs(speed)<epsilon) return 1
    }
  }
  return enter
}

// Transform an elliptical footprint into a unit disk. The first contact is on
// either the line segment's side or one of its two circular endpoint caps.
function diskHit(h:Hull,p:Point,v:Point,a:Point,b:Point) {
  const [u,w]=axes(h)
  const local=(q:Point)=>({x:2*dot(q,u)/h.width,z:2*dot(q,w)/h.depth})
  const l=local(sub(a,p)), r=local(sub(b,p)), velocity=local(v)
  if (magnitude(project(origin,l,r))<1-epsilon) return 0
  const speed2=dot(velocity,velocity)
  if (speed2<epsilon*epsilon) return 1
  let hit=1
  for(const q of [l,r]) {
    const k=dot(q,velocity), disc=k*k-speed2*(dot(q,q)-1)
    if (k>0 && disc>0) hit=Math.min(hit,Math.max(0,(k-Math.sqrt(disc))/speed2))
  }
  const length=distance(l,r), dir=times(sub(r,l),1/length), n=normal(dir)
  const start=dot(l,n), speed=dot(velocity,n)
  if(Math.abs(start)>=1-epsilon && start*speed>0) {
    const t=Math.max(0,(start-Math.sign(start))/speed)
    const s=dot(sub(times(velocity,t),l),dir)
    if(s>=0 && s<=length) hit=Math.min(hit,t)
  }
  return hit
}

function contact(h:Hull,p:Point,v:Point,poly:Point[]) {
  const hit=['cylinder','round','ottoman','lamp',...elliptical].includes(h.modelId)?diskHit:boxHit
  let time=1
  for (let i=0;i<poly.length && time>0;i++) time=Math.min(time,hit(h,p,v,poly[i],next(poly,i)))
  return time
}
export function fits(h:Hull,p:Point,poly:Point[]) {
  return inside(p,poly) && contact(h,p,origin,poly)===1
}
export function sweep(h:Hull,from:Point,to:Point,poly:Point[]) {
  const v=sub(to,from)
  const t=contact(h,from,v,poly)
  return add(from,times(v, t<1 ? Math.max(0,t-epsilon/Math.max(magnitude(v),epsilon)) : 1))
}
function extent(h:Hull,axis:Point) {
  const [u,v]=axes(h)
  return (Math.abs(dot(u,axis))*h.width+Math.abs(dot(v,axis))*h.depth)/2
}
function* candidates(h:Hull,poly:Point[],preferred:Point|undefined,objects:Item[]) {
  const {l,b,w,d,center}=bounds(poly)
  if(preferred) yield preferred
  yield centroid(poly)
  yield center
  for(const obj of objects) for(const dir of axes(obj)) {
    const spacing=extent(h,dir)+extent(obj,dir)+.08
    for(const sign of [1,-1]) yield add(obj.position,times(dir,sign*spacing))
  }
  if(objects.length) {
    const hw=extent(h,{x:1,z:0}), hd=extent(h,{x:0,z:1})
    for(const gap of [.06,0]) for(const x of [l+hw+gap,l+w-hw-gap])
      for(const z of [b+hd+gap,b+d-hd-gap]) yield {x,z}
  }
  // Test wall-aligned candidates as well as the interior for narrow or concave plans.
  for (const [i,p] of poly.entries()) {
    const q=next(poly,i), dir=sub(q,p), n=normal(times(dir,1/magnitude(dir)))
    const [u,v]=axes(h)
    const extent=(Math.abs(dot(u,n))*h.width+Math.abs(dot(v,n))*h.depth)/2
    for(const t of [.5,.25,.75]) {
      yield add(add(p,times(dir,t)),times(n,extent))
    }
  }
  for(let count=4;count<=32;count*=2) {
    for(let i=1;i<count;i++) for(let j=1;j<count;j++) {
      yield {x:l+w*i/count,z:b+d*j/count}
    }
  }
}

// Occupancy only ranks initial positions. Manual movement may still overlap.
function leastOverlap(h:Hull,poly:Point[],objects:Item[],positions:Iterable<Point>):Point|undefined {
  const occupied=objects.map(obj=>({
    center:obj.position,
    spans:[...axes(h),...axes(obj)].map(axis=>({axis,r:extent(h,axis)+extent(obj,axis)}))
  }))
  let fallback:Point|undefined,best=Infinity
  for(const p of positions) {
    if(!fits(h,p,poly)) continue
    let score=0
    for(const other of occupied) {
      const diff=sub(p,other.center)
      const overlap=Math.min(...other.spans.map(({axis,r})=>r-Math.abs(dot(diff,axis))))
      if(overlap>epsilon) score+=overlap
      if(score>=best) break
    }
    if(!score) return p
    if(score<best) {fallback=p;best=score}
  }
  return fallback
}

export function placement(h:Hull,poly:Point[],preferred?:Point,objects:Item[]=[]):Point|undefined {
  return leastOverlap(h,poly,objects,candidates(h,poly,preferred,objects))
}

// A user-selected tabletop sets the starting height and direction once.
// Keep the entire footprint over the top, including on elliptical tables.
export function onTabletop(item:Item,base:Item,d:Design) {
  const y=base.position.y+base.height
  const [u,v]=axes(base)
  const dx=(base.width-item.width)/2,dz=(base.depth-item.depth)/2
  if(dx<0 || dz<0) return
  const above=d.objects.filter(o=>o.position.y<y+item.height-epsilon && o.position.y+o.height>y+epsilon)
  const hull={...item,rotation:base.rotation}
  function* positions() {
    // Try centered positions before corners, including the edge for a tight fit.
    const offsets=[0,-.76,.76,-.96,.96,-1,1,-.5,.5,-.25,.25]
    for(const a of offsets) for(const b of offsets) {
      const x=a*dx,z=b*dz
      if((base.modelId==='round'||elliptical.includes(base.modelId)) && Math.hypot((2*Math.abs(x)+item.width)/base.width,
        (2*Math.abs(z)+item.depth)/base.depth)>1+epsilon) continue
      yield add(add(base.position,times(u,x)),times(v,z))
    }
  }
  const p=leastOverlap(hull,d.room.vertices,above,positions())
  return p && {...p,y}
}

// Wall decorations and appliances face into the room and remain freely editable.
export function initialWallPosition(item:Item,d:Design) {
  const walls=d.walls.map(wall=>({wall,...frame(wall)})).sort((a,b)=>a.inward.z-b.inward.z)
  const y=item.position.y
  const nearby=d.objects.filter(o=>o.position.y<y+item.height && y<o.position.y+o.height)
  for(const {wall,dir,inward,point,length} of walls) {
    if(length<item.width) continue
    const rotation=(Math.atan2(-dir.z,-dir.x)*180/Math.PI+360)%360
    const hull={...item,rotation}
    const offsets=[length/2,length/4,length*.75,item.width/2,length-item.width/2]
    for(const offset of offsets) {
      const span={wallId:wall.id,offset,width:item.width,height:item.height,bottomHeight:y}
      if(!fixtureFits(span,wall,d.fixtures)) continue
      const p=add(point(offset),times(inward,item.depth/2))
      if(fits(hull,p,d.room.vertices) && nearby.every(o=>
        [...axes(hull),...axes(o)].some(axis=>Math.abs(dot(sub(o.position,p),axis))>=extent(o,axis)+extent(hull,axis)-epsilon)))
        return {rotation,position:{...p,y}}
    }
  }
}

export function fixtureFits(f:Omit<Fixture,'type'|'color'|'id'> & {id?:string},wall:Wall,others:Fixture[]) {
  return f.offset>=f.width/2-epsilon && f.offset+f.width/2<=frame(wall).length+epsilon &&
    others.every(q=>q.id===f.id || q.wallId!==f.wallId ||
      Math.abs(q.offset-f.offset)>=(q.width+f.width)/2-epsilon ||
      q.bottomHeight>=f.bottomHeight+f.height-epsilon || f.bottomHeight>=q.bottomHeight+q.height-epsilon)
}

export function attach(f:Fixture,walls:Wall[],others:Fixture[],target?:Point) {
  let best:Fixture|undefined, score=Infinity
  for(const wall of walls) {
    const { length,point,dir }=frame(wall)
    if(length<f.width) continue
    const offsets=target ? [clamp(dot(sub(target,wall.startVertex),dir), f.width/2,length-f.width/2)] :
      [length/2, f.width/2, length-f.width/2, ...others.filter(q=>q.wallId===wall.id)
        .flatMap(q=>[q.offset+(q.width+f.width)/2,q.offset-(q.width+f.width)/2])]
    for(const offset of offsets) {
      const test={...f,offset,wallId:wall.id}
      const cost=target ? distance(target,point(offset)) : -length+Math.abs(offset-length/2)
      if(cost<score && fixtureFits(test,wall,others)) { best=test; score=cost }
    }
  }
  return target && score>Math.max(.5,f.width/2) ? undefined : best
}
export const walker:Hull={width:.36,depth:.36,modelId:'cylinder',rotation:0}
export function moveItem(item:Item,to:Point,poly:Point[]):Item {
  const pos=sweep(item,item.position,to,poly)
  return {...item,position:{...pos,y:item.position.y}}
}
