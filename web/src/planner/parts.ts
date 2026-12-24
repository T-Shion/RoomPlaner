import type { Zone } from './types.ts'
import { BoxGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three'
import { Model } from '../room/geometry.ts'

// Keep material boundaries independent of color. Repainting or switching a palette
// must not turn wood into metal. Ranges use the original unindexed vertex order.
export type Finish='wood'|'linen'|'metal'|'glass'|'ceramic'|'leaf'|'paint'|'shade'|'carpet'
export type Run={first:number,end:number,finish:Finish,zone:Zone}

export class Parts extends Model {
  private zone:Zone='paint'
  private finish:Finish='paint'
  private runs:Run[]=[]
  private longGrain:{first:number,end:number,axis:'y'|'z'}[]=[]
  use(finish:Finish,zone:Zone=finish) {
    this.zone=zone
    this.finish=finish
  }
  // Four intervals per opening let the back panel carry a soft shadow
  // beneath each shelf without a separate texture, mesh or material.
  backPanel(color:string,x:number,y:number,z:number,w:number,h:number,d:number,rows:number) {
    const board=new BoxGeometry(w,h,d,4,rows*4,1)
    const start=this.positions.length
    this.part(board,color,x,y,z)
    for(let i=start;i<this.positions.length;i+=3){
      if(this.normals[i+2]<.99)continue
      const level=((this.positions[i+1]-y)/h+.5)*rows
      const edge=Math.abs(this.positions[i]-x)*2/w
      const shade=.74-.26*Math.cos(Math.PI*level)**8-.16*edge**4
      for(let k=0;k<3;k++)this.colors[i+k]*=shade
    }
  }
  // Profiles follow the underside, outside, rim and lining in that order.
  turned(color:string,x:number,y:number,z:number,profile:[number,number][],segments=32,aspect=1) {
    const shell=new LatheGeometry(profile.map(([r,h])=>new Vector2(r,h)),segments)
    this.part(shell.scale(1,1,aspect),color,x,y,z)
  }
  override part(...args:Parameters<Model['part']>) {
    const first=this.positions.length/3
    super.part(...args)
    const last=this.runs.at(-1),end=this.positions.length/3
    if(this.finish==='wood'||this.finish==='metal') {
      const part=args[0]
      part.computeBoundingBox()
      const {max,min}=part.boundingBox!
      const w=max.x-min.x,h=max.y-min.y,d=max.z-min.z
      if(Math.max(h,d)>w*1.15) this.longGrain.push({first,end,axis:h>d?'y':'z'})
    }
    if(last?.finish===this.finish && last.zone===this.zone) last.end=end
    else this.runs.push({first,end,finish:this.finish,zone:this.zone})
  }
  override mesh() {
    const mesh=super.mesh()
    mesh.geometry.userData.finishes=this.runs
    mesh.geometry.userData.longGrain=this.longGrain
    return mesh
  }
}

// Index triangles by finish, not by part. E.g. all four legs share one draw.
// Positions, normals and the lamp's switchable vertex colors stay in place.
export function groupFinishes(geometry:BufferGeometry,fallback:Finish) {
  const runs:Run[]|undefined=geometry.userData.finishes
  if(!runs?.length) return [fallback]
  const finishes=Array.from(new Set(runs.map(r=>r.finish)))
  if(finishes.length===1) return finishes
  geometry.clearGroups()
  const indices:number[]=[]
  for(const [slot,finish] of finishes.entries()) {
    const start=indices.length
    for(const run of runs) if(run.finish===finish) {
      for(let i=run.first;i<run.end;i++) indices.push(i)
    }
    geometry.addGroup(start,indices.length-start,slot)
  }
  geometry.setIndex(indices)
  return finishes
}
