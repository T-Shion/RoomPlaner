import test from 'node:test'
import assert from 'node:assert/strict'
import {Planner,restoreDesign} from '../src/planner/model.ts'
import {fits} from '../src/planner/collision.ts'
function setup(){
 const m=new Planner()
 const send=(type,payload)=>m.edit({type,payload})
 send('CreateRoom',{floorArea:48})
 send('AddObject','table')
 const table=m.item
 m.edit({type:'AddObject',payload:'coffee',surfaceId:table.id})
 const cup=m.item
 send('UpdateObject',{position:{...cup.position,x:cup.position.x+.26}})
 return {m,send,table,cup}
}
test('tabletop follows rotation, height, undo and single editing without double movement',()=>{
 const {m,send,table,cup}=setup()
 send('Select',table.id)
 send('UpdateObject',{height:.91,rotation:90})
 const top=m.design.objects[1]
 assert.ok(Math.abs(top.position.z-table.position.z-.26)<1e-6)
 assert.equal(top.position.y,.91)
 send('ToggleSelection',[cup.id])
 send('Transform',{x:.2,y:.15})
 assert.ok(Math.abs(m.design.objects[1].position.x-top.position.x-.2)<1e-6)
 send('Undo')
 assert.deepEqual(m.design.objects[1],top)
 send('Select',cup.id)
 send('UpdateObject',{follow:false})
 send('Select',table.id)
 send('UpdateObject',{height:1})
 assert.equal(m.design.objects[1].position.y,.91)
})
test('groups persist, stop as one at walls, remap copied links and undo deletion',()=>{
 const {m,send,table}=setup()
 send('AddObject','chair')
 send('AddObject','landscape')
 send('SelectAll')
 assert.equal(m.members.length,3)
 send('Group')
 const original=restoreDesign(JSON.parse(JSON.stringify(m.design)))
 send('OpenRoom',{design:original,lighting:m.lighting,eyeHeight:1.5})
 send('Select',table.id)
 assert.equal(m.members.length,3)
 send('Transform',{angle:32})
 send('Transform',{angle:-32})
 for(const [i,o] of m.members.entries()){
   const p=original.objects[i].position
   assert.ok(Math.hypot(o.position.x-p.x,o.position.z-p.z)<1e-6)
 }
 send('Transform',{x:20})
 const shifts=m.members.map((o,i)=>o.position.x-original.objects[i].position.x)
 assert.ok(Math.max(...shifts)-Math.min(...shifts)<1e-6)
 assert.ok(m.members.every(o=>fits(o,o.position,m.design.room.vertices)))
 send('Copy')
 send('Paste')
 assert.equal(m.members[1].surfaceId,m.members[0].id)
 assert.notEqual(m.members[0].groupId,original.objects[0].groupId)
 send('LockObject',true)
 assert.throws(()=>send('Delete'))
 send('LockObject',false)
 send('Ungroup')
 assert.ok(m.members.every(o=>!o.groupId))
 send('Delete')
 assert.equal(m.design.objects.length,4)
 send('Undo')
 assert.equal(m.design.objects.length,7)
})
