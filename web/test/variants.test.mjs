import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Box3, Vector3 } from 'three'
import { Planner } from '../src/planner/model.ts'
import { makeWall } from '../src/planner/architecture.ts'
import { codes, family, model, treatments, ceiling } from '../src/planner/variants.ts'
import { itemFor, styleIds, coordinated } from '../src/planner/catalog.ts'
import { objectMesh } from '../src/planner/meshes.ts'

function room(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  return m
}

test('selected catalog codes have distinct items, previews and finite geometry in metres',()=>{
  assert.equal(new Set(codes.map(model)).size,114)
  assert.equal(Object.keys(treatments).length,7)
  for(const c of codes){
    const m=room(),id=model(c)
    assert.equal(family(id),c[0])
    m.edit({type:'AddObject',payload:id})
    const o=m.design.objects[0],mesh=objectMesh(o)
    if(ceiling.includes(id))assert.equal(o.position.y,m.design.room.ceilingHeight-o.height)
    const size=new Box3().setFromObject(mesh,true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(o.width,o.height,o.depth))<.0001,c)
    if(c[0]==='I')assert.ok(mesh.userData.shadeStart>=0)
    for(const style of coordinated(o)?styleIds:['standard']){
      const name=(style==='standard'?'':style+'-')+id
      assert.ok(existsSync(new URL('../src/planner/thumbs/'+name+'.png',import.meta.url)),name)
    }
  }
})

test('variant edits keep identity and rotation and reject invalid replacements atomically',()=>{
  const m=room()
  m.edit({type:'AddObject',payload:'chair',style:'modern'})
  m.edit({type:'UpdateObject',payload:{rotation:90}})
  const old=m.design.objects[0]
  m.edit({type:'ChangeVariant',payload:'A03'})
  const next=m.design.objects[0]
  for(const k of ['position','rotation','id','style'])assert.deepEqual(next[k],old[k])
  assert.equal(next.width,itemFor('A03').width)
  assert.throws(()=>m.edit({type:'ChangeVariant',payload:'B04'}))
  m.edit({type:'Undo'})
  assert.deepEqual(m.design.objects[0],old)
  m.edit({type:'Redo'})
  assert.deepEqual(m.design.objects[0],next)
  m.edit({type:'ChangeVariant',payload:'A07'})
  m.edit({type:'UpdateObject',payload:{position:{...next.position,y:m.design.room.ceilingHeight-.46}}})
  assert.throws(()=>m.edit({type:'ChangeVariant',payload:'A03'}))
  assert.equal(m.design.objects[0].modelId,'A07')
})

test('both L shapes mirror, laptop lands on a desk, window treatments follow fixture history',()=>{
  for(const id of ['B04','D03'])assert.ok(objectMesh({...itemFor(id),mirrored:true}).scale.x<0)
  const m=room()
  m.edit({type:'AddObject',payload:'D01'})
  m.edit({type:'AddObject',payload:'L03',surfaceId:m.selected})
  assert.equal(m.design.objects[1].position.y,m.design.objects[0].height)
  m.edit({type:'AddFixture',payload:'window',treatment:'J01'})
  const w=m.design.walls.find(w=>w.id===m.design.fixtures[0].wallId)
  for(const treatment of Object.keys(treatments)){
    m.edit({type:'UpdateFixture',payload:{treatment}})
    assert.ok(makeWall(w,m.design).children.filter(n=>n.userData.key===m.selected).length>=3)
  }
  assert.throws(()=>m.edit({type:'UpdateFixture',payload:{treatment:'J08'}}))
  m.edit({type:'Undo'})
  assert.equal(m.design.fixtures[0].treatment,'J06')
})
