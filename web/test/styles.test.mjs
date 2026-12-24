import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { itemFor, library, materials, profiles, styleIds } from '../src/planner/catalog.ts'
import { Planner } from '../src/planner/model.ts'
import { lightShade, meshBatch, objectMesh } from '../src/planner/meshes.ts'
import { release } from '../src/planner/scene.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'

function room() {
  const p=new Planner()
  p.edit({type:'CreateRoom',payload:{shape:'rectangle'}})
  return p
}

test('styled insertion is atomic, preserving existing designs and custom colours',()=>{
  const p=room()
  p.edit({type:'AddObject',payload:'sofa',style:'natural'})
  assert.equal(p.item.color,profiles.natural.fabric)
  const original=structuredClone(p.design)
  p.edit({type:'AddObject',payload:'chair',style:'minimal'})
  assert.deepEqual(p.design.objects[0],original.objects[0])
  assert.equal(p.item.style,'minimal')
  p.edit({type:'Undo'})
  assert.deepEqual(p.design,original)
  p.edit({type:'Redo'})
  p.edit({type:'Select',payload:p.design.objects[1].id})
  p.edit({type:'UpdateObject',payload:{color:'#927560'}})
  p.edit({type:'Duplicate'})
  assert.equal(p.item.color,'#927560')
  assert.equal(p.item.style,'minimal')
  p.edit({type:'UpdateObject',payload:{style:'minimal'}})
  assert.equal(p.item.color,profiles.minimal.fabric)
})

test('one transaction coordinates only furniture and restores manual paint and placement on undo',()=>{
  const p=room()
  for(const id of ['table','bed','plant','lamp','rug','fridge','box','cylinder'])
    p.edit({type:'AddObject',payload:id})
  p.edit({type:'AddFixture',payload:'window'})
  p.edit({type:'Select',payload:p.design.objects[0].id})
  p.edit({type:'UpdateObject',payload:{color:'#dc2c44',rotation:20,width:1.13}})
  const old=structuredClone(p.design),selected=p.selected,version=p.version
  p.edit({type:'ApplyFurnitureStyle',payload:'nordic'})
  assert.equal(p.version,version+1)
  assert.equal(p.selected,selected)
  const expected=old.objects.map(o=>o.category==='generic' ?
    {...o,style:'nordic',color:materials(o.modelId,'nordic').main}:o)
  assert.deepEqual(p.design,{...old,objects:expected})
  p.edit({type:'ApplyFurnitureStyle',payload:'nordic'})
  assert.equal(p.version,version+1)
  p.edit({type:'Undo'})
  assert.deepEqual(p.design,old)
  p.edit({type:'Redo'})
  assert.deepEqual(p.design.objects,expected)
})

test('invalid style changes never commit and walkthrough is read only',()=>{
  const p=room()
  p.edit({type:'AddObject',payload:'chair'})
  const before=structuredClone(p.snapshot())
  assert.throws(()=>p.edit({type:'AddObject',payload:'chair',style:'fake'}))
  assert.throws(()=>p.edit({type:'AddObject',payload:'box',style:'modern'}))
  assert.throws(()=>p.edit({type:'ApplyFurnitureStyle',payload:'constructor'}))
  assert.deepEqual(p.snapshot(),before)
  p.view='walk'
  assert.throws(()=>p.edit({type:'ApplyFurnitureStyle',payload:'natural'}))
  assert.deepEqual(p.design,before.design)
})

test('batch copies have independent lamp colours, picking, materials and UVs at different sizes',()=>{
  const maps=createSurfaces(),make=meshBatch(maps)
  const lamp=itemFor('lamp','nordic')
  const larger={...itemFor('lamp','nordic'),height:1.88,position:{x:1,y:.13,z:-2}}
  const a=make(lamp),b=make(larger),reference=objectMesh(larger)
  maps.finish(reference,larger)
  assert.equal(a.userData.key,lamp.id)
  assert.equal(b.userData.key,larger.id)
  assert.deepEqual(b.position,reference.position)
  assert.notDeepEqual(a.geometry.attributes.uv.array,b.geometry.attributes.uv.array)
  assert.deepEqual(b.geometry.attributes.uv.array,reference.geometry.attributes.uv.array)
  lightShade(b,true)
  assert.deepEqual(a.geometry.attributes.color.array,reference.geometry.attributes.color.array)
  assert.notDeepEqual(b.geometry.attributes.color.array,reference.geometry.attributes.color.array)
  assert.notEqual(a.material.at(-1),b.material.at(-1))
  lightShade(b,false)
  assert.deepEqual(b.geometry.attributes.color.array,reference.geometry.attributes.color.array)
  for(const mesh of [a,b,reference]) release(mesh)
  maps.dispose()
})

test('all 18 furniture types have a distinct mesh for each style and a matching catalog image',()=>{
  const maps=createSurfaces()
  const ids=Object.keys(library).filter(id=>library[id][1]==='generic')
  assert.equal(ids.length,18)
  for(const id of ids) {
    const fingerprints=new Set()
    for(const style of styleIds) {
      const item=itemFor(id,style)
      const mesh=objectMesh(item)
      maps.finish(mesh,item)
      const {position,normal,uv}=mesh.geometry.attributes
      for(const attr of [position,normal,uv]) if(attr) assert.ok(attr.array.every(Number.isFinite),id)
      const fingerprint=createHash('sha256').update(position.array).digest('hex')
      assert.ok(!fingerprints.has(fingerprint),id+' '+style)
      fingerprints.add(fingerprint)
      const file=(style==='standard'?'':style+'-')+id+'.png'
      assert.ok(existsSync(new URL('../src/planner/thumbs/'+file,import.meta.url)),file)
      release(mesh)
    }
  }
  maps.dispose()
})
