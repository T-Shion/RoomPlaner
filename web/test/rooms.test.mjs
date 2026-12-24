import test from 'node:test'
import assert from 'node:assert/strict'
import { baseOf, ceiling } from '../src/planner/variants.ts'
import { existsSync } from 'node:fs'
import { Planner, restoreDesign } from '../src/planner/model.ts'
import { furnish, layouts } from '../src/planner/templates.ts'
import { listRooms, saveRoom, removeRoom, newRoom } from '../src/planner/rooms.ts'

test('every new accessory appears in a room and stays on its supporting surface',()=>{
  const extras=new Set(['breakfast','fruit','carafe','magazine','pens','headset','throw','slippers','tissue','diffuser','vanityTray','remote'])
  const seen=new Set()
  for(const t of layouts){
    const {objects}=furnish(t).design
    for(const a of objects.filter(o=>extras.has(o.modelId))){
      seen.add(a.modelId)
      if(a.modelId==='slippers'){assert.equal(a.position.y,0);continue}
      assert.ok(objects.some(b=>{
        if(Math.abs(b.position.y+b.height-a.position.y)>1e-6)return false
        const r=b.rotation*Math.PI/180,dr=(a.rotation-b.rotation)*Math.PI/180
        const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z
        const x=Math.abs(dx*Math.cos(r)+dz*Math.sin(r))*2+Math.abs(Math.cos(dr))*a.width+Math.abs(Math.sin(dr))*a.depth
        const z=Math.abs(dz*Math.cos(r)-dx*Math.sin(r))*2+Math.abs(Math.sin(dr))*a.width+Math.abs(Math.cos(dr))*a.depth
        return b.modelId==='round'||b.modelId==='C06'?Math.hypot(x/b.width,z/b.depth)<=1:x<=b.width&&z<=b.depth
      }),t.name+' '+a.name)
    }
  }
  assert.deepEqual(seen,extras)
})

function memory(){
  const m=new Map()
  return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,
    setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}
}
for(const t of layouts)test('editable template '+t.name,()=>{
  const data=furnish(t)
  assert.ok(data.design.objects.length>=9)
  assert.ok(existsSync(new URL('../src/planner/rooms/'+layouts.indexOf(t)+'.png',import.meta.url)))
  assert.ok(data.design.fixtures.find(f=>f.type==='window')?.treatment)
  const lamps=data.design.objects.filter(o=>baseOf(o.modelId)==='lamp')
  assert.equal(lamps.length,2)
  for(const lamp of lamps)if(ceiling.includes(lamp.modelId))
    assert.ok(Math.abs(lamp.position.y+lamp.height-data.design.room.ceilingHeight)<1e-8)
  // Reject accidental collisions in the furnished examples only. Rugs may underlay chairs.
  const solid=data.design.objects.filter(o=>baseOf(o.modelId)!=='rug')
  for(const [i,a] of solid.entries())for(const b of solid.slice(0,i)){
    if(a.position.y+a.height<=b.position.y+.001 || b.position.y+b.height<=a.position.y+.001)continue
    const angle=o=>o.rotation*Math.PI/180
    const extent=(o,v)=>(Math.abs(Math.cos(v-angle(o)))*o.width+Math.abs(Math.sin(v-angle(o)))*o.depth)/2
    const dx=a.position.x-b.position.x,dz=a.position.z-b.position.z
    assert.ok([angle(a),angle(b),angle(a)+Math.PI/2,angle(b)+Math.PI/2].some(v=>
      Math.abs(dx*Math.cos(v)+dz*Math.sin(v))>=extent(a,v)+extent(b,v)-.001),a.name+' / '+b.name)
  }
  assert.equal(data.design.fixtures.length,2)
  assert.ok(Math.abs(restoreDesign(data.design).room.floorArea-t.mats*1.62)<.001)
  assert.notEqual(data.design.objects[0].id,furnish(t).design.objects[0].id)
})
test('room archive round trips, forks conflicts and isolates copies',()=>{
  const s=memory()
  const a=saveRoom(s,newRoom(furnish(layouts[0]),'A'))
  const b=saveRoom(s,newRoom(a,'B'))
  assert.notEqual(a.id,b.id)
  const renamed=saveRoom(s,{...a,name:'C'})
  assert.throws(()=>removeRoom(s,a))
  assert.notEqual(saveRoom(s,a).id,renamed.id)
  removeRoom(s,b)
  s.setItem('roomly.v1.bad','{')
  const {rooms,skipped}=listRooms(s)
  assert.equal(skipped,1)
  assert.equal(rooms.length,2)
  assert.deepEqual(rooms.find(r=>r.name==='C'),renamed)
})
test('locks prevent transforms, deletion and bulk changes and survive load',()=>{
  const p=new Planner()
  p.edit({type:'CreateRoom',payload:{}})
  p.edit({type:'AddObject',payload:'chair'})
  p.edit({type:'LockObject',payload:true})
  const before=p.item
  for(const cmd of [{type:'UpdateObject',payload:{width:.99}},{type:'Delete'},{type:'ChangeVariant',payload:'A02'}]){
    assert.throws(()=>p.edit(cmd),/固定/)
  }
  p.edit({type:'ApplyFurnitureStyle',payload:'modern'})
  assert.equal(p.item,before)
  const data=JSON.parse(JSON.stringify(p.snapshot()))
  p.edit({type:'Duplicate'})
  assert.ok(!p.item.isLocked)
  p.edit({type:'OpenRoom',payload:data})
  assert.equal(p.snapshot().canUndo,false)
  p.edit({type:'Select',payload:before.id})
  assert.ok(p.item.isLocked)
  p.edit({type:'LockObject',payload:false})
  p.edit({type:'Undo'})
  assert.ok(p.item.isLocked)
  assert.throws(()=>p.edit({type:'OpenRoom',payload:{...data,design:{}}}))
  assert.ok(p.item.isLocked)
})
