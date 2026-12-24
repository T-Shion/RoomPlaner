import { add, area, distance, dot, epsilon, next, normalize, positive, sub, times } from './polygon.ts'
import { check, type Vertex } from './types.ts'

export const tatamiSize=1.62

// Preserve right angles by translating the adjoining perpendicular run.
// With four right angles, move both ends equally so the room stays centered.
export function resizeEdge(vertices:Vertex[],index:number,length:number) {
  check(positive(length),'辺の長さを0より大きい値にしてください。')
  check(index>=0 && index<vertices.length,'変更する辺が見つかりません。')
  const a=vertices[index], b=next(vertices,index)
  const old=distance(a,b)
  check(old>epsilon,'隣り合う角を離してください。')
  const dir=times(sub(b,a),1/old)
  const perpendicular=(p:Vertex,q:Vertex)=>Math.abs(dot(sub(q,p),dir))<epsilon
  const rectangle=vertices.length===4 && vertices.every((p,i)=>{
    const q=next(vertices,i)
    return Math.abs(dot(sub(q,p),sub(next(vertices,i+1),q)))<epsilon
  })
  const moved=new Set([b])
  for(let i=1;i<vertices.length-1;i++) {
    const p=next(vertices,index+i-1), q=next(vertices,index+i)
    if(!perpendicular(p,q)) break
    moved.add(q)
  }
  const result=vertices.map(p=>{
    const scale=(moved.has(p)?1:0)-(rectangle ? .5 : 0)
    return scale ? {...p,...add(p,times(dir,(length-old)*scale))} : p
  })
  check(positive(area(result)) && area(result)>epsilon,'この長さでは部屋の形が反転するか、面積を計算できません。')
  normalize(result)
  return result
}

export type ScreenPoint={x:number,y:number}
// Keep badges apart on short edges, and never cover a draft's insert buttons.
export function labelPositions(points:ScreenPoint[], draft=false, viewport?:{w:number,h:number,avoid?:ScreenPoint[]}) {
  const reserved:ScreenPoint[]=[]
  const mids=points.map((p,i)=>({x:(p.x+next(points,i).x)/2,y:(p.y+next(points,i).y)/2}))
  if(draft) reserved.push(...points,...mids)
  return mids.map((mid,i)=>{
    const p=points[i], q=next(points,i)
    const dx=q.x-p.x,dy=q.y-p.y, length=Math.hypot(dx,dy)||1
    let candidate:ScreenPoint|undefined
    const outside=Math.abs(dy)>Math.abs(dx)?-47:-28
    const offsets=draft?[-32,-50,42,65,-76,92]:[outside,28,58,-64,90,-92,118]
    // Shift along the edge as well as across it when selection handles are near its midpoint.
    search: for(const t of draft?[0]:[0,-.2,.2,-.35,.35]) {
      for(const offset of offsets) {
        const test={x:mid.x+dx*t+dy/length*offset,y:mid.y+dy*t-dx/length*offset}
        if(viewport && (test.x<47 || test.x>viewport.w-47 || test.y<73 || test.y>viewport.h-82)) continue
        if(draft) {
          test.x=Math.max(44,Math.min(476,test.x))
          test.y=Math.max(16,Math.min(314,test.y))
        }
        candidate??=test
        if(viewport?.avoid?.some(g=>Math.abs(g.x-test.x)<90 && Math.abs(g.y-test.y)<31)) continue
        if(reserved.some((r,j)=>Math.abs(r.x-test.x)<=(draft && j<points.length*2?48:88) && Math.abs(r.y-test.y)<=26)) continue
        candidate=test
        break search
      }
    }
    candidate??=mid
    reserved.push(candidate)
    return candidate
  })
}
