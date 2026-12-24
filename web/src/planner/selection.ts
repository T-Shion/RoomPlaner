import {check,type Item,type Design,type Point} from './types.ts'
import {fits,sweep,placement} from './collision.ts'
import {uid,add,sub} from './polygon.ts'
import {artwork} from './art.ts'
import {hanging} from './variants.ts'
export const selectable=(o:Item)=>!o.mount&&!artwork(o.modelId)&&!hanging.includes(o.modelId)&&o.modelId!=='clock'

export function grouped(objects:Item[],ids:string[]){
  const set=new Set(ids)
  const groups=new Set(objects.filter(o=>set.has(o.id)&&o.groupId).map(o=>o.groupId))
  return objects.filter(o=>selectable(o)&&(set.has(o.id)||groups.has(o.groupId)))
}

export function envelope(items:Item[]){
  let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,y=Infinity,top=-Infinity
  for(const o of items){
    const a=o.rotation*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
    const w=(c*o.width+s*o.depth)/2,d=(s*o.width+c*o.depth)/2,p=o.position
    l=Math.min(l,p.x-w);r=Math.max(r,p.x+w);b=Math.min(b,p.z-d);t=Math.max(t,p.z+d)
    y=Math.min(y,p.y);top=Math.max(top,p.y+o.height)
  }
  return {x:(l+r)/2,z:(b+t)/2,y,width:r-l,depth:t-b,height:top-y}
}
function rotate(o:Item,p:Point,angle:number,x:number,z:number,y:number){
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),d=sub(o.position,p)
  return {...o,rotation:((o.rotation+angle)%360+360)%360,position:{
    x:p.x+c*d.x-s*d.z+x,z:p.z+s*d.x+c*d.z+z,y:o.position.y+y}}
}
export function followers(objects:Item[],changed:Item[]){
  const byId=new Map(changed.map(o=>[o.id,o]))
  const before=new Map(objects.map(o=>[o.id,o]))
  for(const o of objects){
    if(!o.surfaceId||o.follow===false||byId.has(o.id))continue
    const next=byId.get(o.surfaceId),old=before.get(o.surfaceId)
    if(!next||!old)continue
    const delta=sub(next.position,old.position),angle=next.rotation-old.rotation
    const y=next.position.y-old.position.y+next.height-old.height
    if(!delta.x&&!delta.z&&!angle&&!y)continue
    check(!o.isLocked,'天板上の小物の固定を解除してください。')
    byId.set(o.id,rotate(o,old.position,angle,delta.x,delta.z,y))
  }
  return [...byId.values()]
}
export function transformSet(d:Design,items:Item[],{x=0,z=0,y=0,angle=0}){
  check(items.length && !items.some(o=>o.isLocked),'固定を解除してから移動してください。')
  // A centroid stays fixed through repeated rotations of asymmetric layouts.
  const pivot=items.reduce((p,o)=>add(p,o.position),{x:0,z:0})
  pivot.x/=items.length
  pivot.z/=items.length
  let changed=followers(d.objects,items.map(o=>rotate(o,pivot,angle,0,0,y)))
  const poly=d.room.vertices
  if(x||z){
    // One travel fraction for every member, including linked accessories.
    let fraction=1
    for(const o of changed){
      const end=sweep(o,o.position,add(o.position,{x,z}),poly)
      fraction=Math.min(fraction,Math.max(0,Math.abs(x)>Math.abs(z)?(end.x-o.position.x)/x:(end.z-o.position.z)/z))
    }
    changed=changed.map(o=>({...o,position:{...o.position,x:o.position.x+fraction*x,z:o.position.z+fraction*z}}))
  }
  check(changed.every(o=>o.position.y>=0 && o.position.y+o.height<=d.room.ceilingHeight+1e-6 && fits(o,o.position,poly)),'壁・床・天井に当たるため移動できません。')
  return changed
}
export function linked(objects:Item[],items:Item[]){
  const ids=new Set(items.map(o=>o.id))
  return objects.filter(o=>ids.has(o.id)||o.surfaceId&&ids.has(o.surfaceId)&&o.follow!==false)
}
export function copies(d:Design,items:Item[]){
  const ids=new Map(items.map(o=>[o.id,uid()]))
  const groups=new Map<string,string>()
  const size=envelope(items)
  const center=placement({modelId:'box',width:size.width,depth:size.depth,rotation:0},d.room.vertices,size,d.objects)??size
  return items.map(o=>{
    const next={...o,id:ids.get(o.id)!,isLocked:false,position:{...o.position,x:o.position.x+center.x-size.x,z:o.position.z+center.z-size.z}}
    if(o.groupId){
      if(!groups.has(o.groupId))groups.set(o.groupId,uid())
      next.groupId=groups.get(o.groupId)
    }
    if(o.surfaceId){
      if(ids.has(o.surfaceId))next.surfaceId=ids.get(o.surfaceId)
      else {delete next.surfaceId;delete next.follow}
    }
    return next
  })
}
