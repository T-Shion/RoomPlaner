import { check, type Point, type Room, type RoomInput, type Shape, type Vertex, type Wall } from './types.ts'

export const epsilon = 1e-8
export const add = (p: Point, q: Point): Point => ({ x:p.x+q.x, z:p.z+q.z })
export const sub = (p: Point, q: Point): Point => ({ x:p.x-q.x, z:p.z-q.z })
export const times = (p: Point, k: number): Point => ({ x:p.x*k, z:p.z*k })
export const dot = (p: Point, q: Point) => p.x*q.x + p.z*q.z
export const cross = (p: Point, q: Point) => p.x*q.z - p.z*q.x
export const normal = (p: Point): Point => ({ x:-p.z, z:p.x })
export const magnitude = (p: Point) => Math.hypot(p.x, p.z)
export const distance = (a: Point,b: Point) => magnitude(sub(a,b))
export const clamp = (n: number, lo: number, hi: number) => Math.min(hi,Math.max(lo,n))
export const next = <T>(poly: T[], i: number) => poly[(i+1)%poly.length]
export const positive = (n: number) => Number.isFinite(n) && n > 0
export const hex = (s: string) => /^#[\da-f]{6}$/i.test(s)
// Private LAN previews over HTTP may lack randomUUID. IDs stay local to the design.
export const uid = () => crypto.randomUUID?.() ??
  Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')

export function template(shape: Shape): Vertex[] {
  const coords = shape === 'square' ? [[-1,-1],[1,-1],[1,1],[-1,1]]
    : shape === 'ell' ? [[-3,-2],[.5,-2],[.5,0],[3,0],[3,2],[-3,2]]
    : [[-3,-2],[3,-2],[3,2],[-3,2]]
  return coords.map(([x,z], i) => ({ x,z,id:'v'+i }))
}

export function bounds(poly: Point[]) {
  const xs = poly.map(p=>p.x), zs = poly.map(p=>p.z)
  const l=Math.min(...xs), r=Math.max(...xs), b=Math.min(...zs), t=Math.max(...zs)
  return { l,r,b,t,w:r-l,d:t-b,center:{ x:(l+r)/2, z:(b+t)/2 } }
}

export function area(poly: Point[]) {
  return poly.reduce((sum,a,i) => sum + cross(a,next(poly,i)),0)/2
}
export function centroid(poly: Point[]) {
  const weighted = poly.reduce((sum,a,i) => {
    const b = next(poly,i)
    return add(sum, times(add(a,b), cross(a,b)))
  }, { x:0,z:0 })
  return times(weighted,1/(6*area(poly)))
}

export function project(p: Point, a: Point, b: Point) {
  const edge = sub(b,a)
  const t = clamp(dot(sub(p,a),edge)/dot(edge,edge),0,1)
  return add(a,times(edge,t))
}

export function inside(p: Point, poly: Point[]) {
  let inRoom = false
  for (const [i,a] of poly.entries()) {
    const b = next(poly,i)
    if (distance(project(p,a,b),p) < epsilon) return true
    if ((a.z > p.z) !== (b.z > p.z) && p.x < a.x+(b.x-a.x)*(p.z-a.z)/(b.z-a.z)) inRoom = !inRoom
  }
  return inRoom
}

function intersects(a: Point,b: Point,c: Point,d: Point) {
  if (Math.min(distance(c,project(c,a,b)),distance(d,project(d,a,b)),
      distance(a,project(a,c,d)),distance(b,project(b,c,d))) < epsilon) return true
  const opposite = (p:Point,q:Point,u:Point,v:Point) =>
    cross(sub(q,p),sub(u,p))*cross(sub(q,p),sub(v,p)) < 0
  return opposite(a,b,c,d) && opposite(c,d,a,b)
}

export function normalize(vertices: Vertex[]) {
  check(vertices.length >= 3, '頂点は3つ以上必要です。')
  check(new Set(vertices.map(p=>p.id)).size === vertices.length, '同じ頂点が重複しています。')
  for (const [i,a] of vertices.entries()) {
    check(a.id && Number.isFinite(a.x) && Number.isFinite(a.z), '頂点の位置が不正です。')
    const b=next(vertices,i), c=next(vertices,i+1)
    check(distance(a,b)>epsilon,'隣り合う頂点を離してください。')
    check(Math.abs(cross(sub(b,a),sub(c,b))) > epsilon || dot(sub(b,a),sub(c,b)) > 0,
      '折り返して重なる壁があります。')
    for (let j=i+2;j<vertices.length;j++) {
      if (i===0 && j===vertices.length-1) continue
      check(!intersects(a,b,vertices[j],next(vertices,j)), '壁が交差または重複しています。頂点を移動してください。')
    }
  }
  const size=area(vertices)
  check(Number.isFinite(size) && Math.abs(size)>epsilon,'床面積が小さすぎます。')
  return size < 0 ? [...vertices].reverse() : [...vertices]
}

export function makeRoom(input: RoomInput, previous?: Room): Room {
  const shape = input.shape ?? previous?.shape ?? 'rectangle'
  check(['square','rectangle','ell','custom'].includes(shape),'部屋の形を選んでください。')
  const floorArea = input.floorArea ?? previous?.floorArea ?? 24
  const ceilingHeight = input.ceilingHeight ?? previous?.ceilingHeight ?? 2.4
  const finishes:RoomInput={
    flooring:input.flooring??previous?.flooring, floorTurn:input.floorTurn??previous?.floorTurn,
    ceilingColor:input.ceilingColor??previous?.ceilingColor,trimColor:input.trimColor??previous?.trimColor,
    wallpaper:input.wallpaper??previous?.wallpaper,accents:input.accents??previous?.accents
  }
  for(const key of Object.keys(finishes) as (keyof RoomInput)[])
    if(finishes[key]===undefined) delete finishes[key]
  const floorColor = input.floorColor ?? previous?.floorColor ?? '#e5c39d'
  const wallColor = input.wallColor ?? previous?.wallColor ?? '#f8f4e9'
  check(positive(floorArea) && positive(ceilingHeight),'床面積と天井高には正の値を入力してください。')
  check(hex(floorColor) && hex(wallColor),'色が不正です。')
  if(previous && !input.vertices && shape===previous.shape && floorArea===previous.floorArea)
    return {...previous,...finishes,ceilingHeight,floorColor,wallColor}
  const raw = shape === 'custom' ? input.vertices ?? previous?.vertices ?? template(shape)
    : previous?.shape === shape ? previous.vertices : template(shape)
  const poly = normalize(raw)
  const scale = Math.sqrt(floorArea/area(poly))
  const center = centroid(poly)
  const anchor = previous ? center : { x:0, z:0 }
  const vertices = poly.map(p => ({ id:p.id, ...add(anchor,times(sub(p,center),scale)) }))
  normalize(vertices)
  check(Math.abs(area(vertices)-floorArea) <= Math.max(floorArea*1e-8,epsilon),'床面積を計算できません。')
  const room:Room={ ...finishes,id:'room', shape, vertices, ceilingHeight, floorArea:area(vertices), floorColor, wallColor }
  if(room.accents) {
    const ids=new Set(wallsFor(room).map(w=>w.id))
    room.accents=Object.fromEntries(Object.entries(room.accents).filter(([id])=>ids.has(id)))
  }
  return room
}
export function wallsFor(room: Room): Wall[] {
  return room.vertices.map((a,i) => {
    const b=next(room.vertices,i)
    return { id:a.id+'|'+b.id, startVertex:a, endVertex:b, thickness:.1 }
  })
}
export function frame(w: Wall) {
  const a=w.startVertex, b=w.endVertex, length=distance(a,b)
  const dir=times(sub(b,a),1/length)
  return { length, dir, inward:normal(dir), point:(offset:number) => add(a,times(dir,offset)) }
}
