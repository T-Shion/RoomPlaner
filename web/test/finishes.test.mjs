import test from 'node:test'
import assert from 'node:assert/strict'
import { Planner } from '../src/planner/model.ts'
import { makeWall,makeFloor } from '../src/planner/architecture.ts'
import { ceilingMesh } from '../src/planner/interior.ts'
import { floors,papers } from '../src/planner/types.ts'
import { partIndex } from '../src/planner/partIndex.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'
import { itemFor } from '../src/planner/catalog.ts'
import { meshBatch } from '../src/planner/meshes.ts'
import { release } from '../src/planner/scene.ts'

function room(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  return m
}
test('finishes survive JSON, undo and resize with overrides only on the chosen wall',()=>{
  const m=room(),id=m.design.walls[1].id
  const update=payload=>m.edit({type:'UpdateRoom',payload})
  const accents={[id]:{paper:'stripe',color:'#9ba681'}}
  update({flooring:'tile',floorTurn:true,wallpaper:'cloth',ceilingColor:'#ddccaa',trimColor:'#443322',accents})
  update({floorArea:30})
  const saved=JSON.parse(JSON.stringify(m.snapshot()))
  m.edit({type:'Undo'})
  assert.deepEqual(m.design.room.accents,accents)
  m.edit({type:'OpenRoom',payload:saved})
  const maps=createSurfaces(),d=m.design
  const roof=ceilingMesh(d,maps)
  assert.equal(roof.material.color.getHexString(),'ddccaa')
  const floor=makeFloor(d,maps)
  assert.equal(floor.material.map,maps.pattern('tile'))
  const plain=makeFloor({...d,room:{...d.room,floorTurn:false}},maps)
  assert.notDeepEqual(floor.geometry.attributes.uv.array,plain.geometry.attributes.uv.array)
  assert.deepEqual(floor.geometry.attributes.uv1.array,plain.geometry.attributes.uv1.array)
  for(const wall of d.walls) {
    const group=makeWall(wall,d,maps)
    const solid=group.children.find(c=>c.userData.wallId===wall.id)
    assert.equal(solid.material.map,maps.pattern(wall.id===id?'stripe':'cloth'))
    release(group)
  }
  for(const o of [roof,floor,plain])release(o)
  const unique=new Set([...Object.keys(floors),...Object.keys(papers)])
  const finishes=new Set([...unique].map(k=>maps.pattern(k)))
  assert.equal(unique.size,finishes.size)
  let freed=0
  for(const map of finishes)map.addEventListener('dispose',()=>freed++)
  maps.dispose()
  assert.equal(freed,unique.size)
  assert.throws(()=>update({flooring:'bad'}))
  assert.throws(()=>update({accents:{[id]:{color:'bad'}}}))
})
test('custom seat changes no other zone, no extra draw groups, fabric follows each copy',()=>{
  const maps=createSurfaces(),build=meshBatch(maps)
  const item=itemFor('sofa'),a=build(item)
  const b=build({...item,partColors:{seat:'#205070'},fabric:'leather'})
  assert.deepEqual(a.geometry.groups,b.geometry.groups)
  const runs=a.geometry.userData.finishes
  assert.deepEqual([...new Set(runs.map(r=>r.zone))],partIndex.sofa)
  assert.ok(partIndex.sofa.includes('seat'))
  for(const {zone,first,end} of runs){
    const rgb=mesh=>mesh.geometry.attributes.color.array.slice(3*first,3*end)
    if(zone==='seat')assert.notDeepEqual(rgb(a),rgb(b))
    else assert.deepEqual(rgb(a),rgb(b))
  }
  const upholstery=m=>m.material.find(mat=>mat.name==='linen')
  assert.notEqual(upholstery(a).map,upholstery(b).map)
  release(a);release(b);maps.dispose()
})
test('part overrides follow duplicate, lock, palette and history',()=>{
  const m=room(),edit=payload=>m.edit({type:'UpdateObject',payload})
  m.edit({type:'AddObject',payload:'bed'})
  const partColors={pillow:'#eeddcc',duvet:'#657782'}
  edit({partColors,fabric:'cotton'})
  assert.throws(()=>edit({partColors:{pillow:'oops'}}))
  assert.throws(()=>edit({fabric:'oops'}))
  m.edit({type:'Duplicate'})
  assert.deepEqual(m.item.partColors,partColors)
  edit({style:'hotel'})
  assert.equal(m.item.partColors,undefined)
  m.edit({type:'Undo'})
  const copy=m.design.objects.at(-1)
  assert.deepEqual(copy.partColors,partColors)
  m.edit({type:'Select',payload:copy.id})
  m.edit({type:'LockObject',payload:true})
  assert.throws(()=>edit({fabric:'leather'}))
})
