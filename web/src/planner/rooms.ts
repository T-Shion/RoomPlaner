import { restoreDesign } from './model.ts'
import { uid } from './polygon.ts'
import type { RoomData } from './types.ts'

const prefix='roomly.v1.'
export type SavedRoom=RoomData & {id:string,name:string,revision:string,time:number}
export function newRoom(data:RoomData,name:string):SavedRoom {
  return {...data,id:uid(),name:name.trim().slice(0,48)||'新しい部屋',revision:'',time:Date.now()}
}
export function listRooms(storage:Storage) {
  const rooms:SavedRoom[]=[]
  let skipped=0
  for(let i=0;i<storage.length;i++){
    const key=storage.key(i)
    if(!key?.startsWith(prefix))continue
    try {
      const room:SavedRoom=JSON.parse(storage.getItem(key)!)
      if(key!==prefix+room.id || typeof room.name!=='string'||!room.revision ||
        !room.design.room.vertices.length || !Array.isArray(room.design.objects))throw Error()
      room.design=restoreDesign(room.design)
      rooms.push(room)
    }catch{skipped++}
  }
  return {rooms:rooms.sort((a,b)=>b.time-a.time),skipped}
}
export function saveRoom(storage:Storage,room:SavedRoom) {
  const prior=storage.getItem(prefix+room.id)
  const conflict=prior?JSON.parse(prior).revision!==room.revision:!!room.revision
  const target=conflict?newRoom(room,room.name+'（別の編集）'):room
  const saved={...target,revision:uid(),time:Date.now()}
  storage.setItem(prefix+saved.id,JSON.stringify(saved))
  return saved
}
export function removeRoom(storage:Storage,room:SavedRoom) {
  const prior=storage.getItem(prefix+room.id)
  if(prior && JSON.parse(prior).revision!==room.revision)throw Error()
  storage.removeItem(prefix+room.id)
}
