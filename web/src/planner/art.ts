import {add,sub,dot,times,frame} from './polygon.ts'
import {fits,fixtureFits} from './collision.ts'
import {transferWindow} from './windowEdit.ts'
import type {Item,Design,Fixture,Wall} from './types.ts'

export const artwork=(id:string)=>['poster','landscape','M05','M06'].includes(id)
export function span(o:Item):Fixture {
  return {id:o.id,type:'window',color:o.color,width:o.width,height:o.height,bottomHeight:o.position.y,...o.mount!}
}
export const occupied=(d:Design)=>[...d.fixtures,...d.objects.filter(o=>o.mount).map(span)]
export function hang(o:Item,w:Wall,offset:number,y=o.position.y):Item {
  const {dir,inward,point}=frame(w)
  const position={...add(point(offset),times(inward,o.depth/2)),y}
  return {...o,mount:{wallId:w.id,offset},position,rotation:(Math.atan2(-dir.z,-dir.x)*180/Math.PI+360)%360}
}
// Old plans stored only world coordinates. Prefer the nearest free span.
export function fitArt(o:Item,d:Design,wallId?:string){
  let best:Item|undefined,cost=Infinity
  const taken=occupied(d)
  for(const w of d.walls){
    if(wallId && w.id!==wallId)continue
    const offset=dot(sub(o.position,w.startVertex),frame(w).dir)
    const f=transferWindow(span(o),w,taken,offset)
    if(!f)continue
    const next=hang(o,w,f.offset)
    const dist=Math.hypot(next.position.x-o.position.x,next.position.z-o.position.z)
    if(dist<cost && fits(next,next.position,d.room.vertices)){best=next;cost=dist}
  }
  return best
}
export function remount(d:Design,legacy=false){
  const result={...d,objects:[...d.objects]}
  for(const [i,o] of result.objects.entries()){
    if(!artwork(o.modelId)||(!legacy&&!o.mount))continue
    const wall=d.walls.find(w=>w.id===o.mount?.wallId)
    if(wall && o.mount && fixtureFits(span(o),wall,occupied(result))){
      result.objects[i]=hang(o,wall,o.mount.offset)
      continue
    }
    if(o.mount && wall)throw new Error('絵が壁からはみ出すか、窓・ドア・別の絵に重なります。')
    const next=fitArt(o,result)
    if(next)result.objects[i]=next
    else if(!legacy || o.mount)throw new Error('絵を取り付けられる壁がありません。')
  }
  return result
}
