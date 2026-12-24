import { itemFor, opening } from './catalog.ts'
import { makeRoom, wallsFor } from './polygon.ts'
import type { Design } from './types.ts'

// A separate illustration for the start screen. It never enters user history.
export function illustration():Design {
  const room=makeRoom({floorArea:24})
  const walls=wallsFor(room)
  const objects:Design['objects']=[]
  function place(model:string,x:number,z:number,angle=0,color?:string,width?:number,depth?:number) {
    const item=itemFor(model)
    item.position={x,z,y:0}
    item.rotation=angle
    if(color) item.color=color
    if(width) item.width=width
    if(depth) item.depth=depth
    objects.push(item)
    return item
  }
  place('rug',-1.17,.21,0,'#f3e7cd',2.68,1.65)
  place('sofa',-1.24,1.42,0,'#759a83',2.03)
  place('low',-1.17,.25,0,'#d99b65').position.y=.016
  place('plant',-2.6,1.5)
  place('shelf',-2.74,.39,90)
  place('cabinet',-2.68,-.91,90,'#d9af79')
  place('tv',-2.68,-.91,90).position.y=.8
  place('bed',1.88, .78,180).width=1.55
  place('cabinet',.65,1.52,0,undefined,.57).height=.52
  place('plant',.55,1.53,0,undefined,.32,.32).height=.6
  objects.at(-1)!.position.y=.52
  place('table',.94,-1.42,180,undefined,1.43,.67)
  place('chair',.94,-.76,0,'#b66c4b')
  place('plant',2.49,-1.47)
  const window={...opening('window'),wallId:walls[2].id,offset:4.1,width:2.6,bottomHeight:1,height:1.14}
  return {room,walls,objects,fixtures:[window]}
}
