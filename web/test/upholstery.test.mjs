import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { itemFor, styleIds } from '../src/planner/catalog.ts'
import { codes, model } from '../src/planner/variants.ts'
import { objectMesh } from '../src/planner/meshes.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'
import { release } from '../src/planner/scene.ts'
import { createLayout } from '../src/room/layout.ts'

test('soft furniture across all styles retains metric dimensions and finite normals',()=>{
  for(const code of codes.filter(c=>'ABE'.includes(c[0])))for(const style of styleIds){
    const item=itemFor(model(code),style),mesh=objectMesh(item)
    const size=new Box3().setFromObject(mesh,true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(item.width,item.height,item.depth))<1e-5,code+style)
    assert.ok(mesh.geometry.attributes.normal.array.every(Number.isFinite))
    release(mesh)
  }
})

test('cotton, fabric and hide share maps per finish and release them at shutdown',()=>{
  const maps=createSurfaces()
  function textile(id,style){
    const item=itemFor(id,style),mesh=objectMesh(item)
    maps.finish(mesh,item)
    const material=[mesh.material].flat().find(m=>m.name==='linen')
    assert.ok(material?.map)
    release(mesh)
    return material
  }
  const cotton=textile('bed'),hide=textile('A03'),cloth=textile('sofa')
  assert.equal(textile('E11').map,cotton.map)
  assert.equal(textile('sofa','industrial').map,hide.map)
  assert.notEqual(cloth.map,hide.map)
  assert.notEqual(cloth.map,cotton.map)
  assert.ok(hide.roughness<cloth.roughness)
  assert.ok(textile('sofa','hotel').sheen>cloth.sheen)
  let freed=0
  for(const mat of [cotton,hide,cloth])mat.map.addEventListener('dispose',()=>freed++)
  maps.dispose()
  assert.equal(freed,3)
})

test('30-piece benchmark stays within original triangle and finish budgets',()=>{
  for(const [style,limit,draws] of [['standard',240224,58],['japandi',196828,56]]){
    let tris=0,calls=0
    for(const {kind} of createLayout()){
      const mesh=objectMesh(itemFor(kind,style))
      tris+=mesh.geometry.attributes.position.count/3
      calls+=new Set(mesh.geometry.userData.finishes?.map(r=>r.finish)??['base']).size
      release(mesh)
    }
    assert.ok(tris<=limit && calls<=draws,style+' '+tris+' / '+calls)
  }
})

test('standard sofas share one neutral fabric and the duvet has no contrasting runner',()=>{
  const sofas=codes.filter(c=>c.startsWith('B')).map(c=>itemFor(model(c)).color)
  assert.deepEqual([...new Set(sofas)],['#b8afa1'])
  for(const id of ['bed','E01','E07','E10','E11']){
    const item=itemFor(id),mesh=objectMesh(item)
    assert.equal(item.color,'#a3a5a8')
    const {position,color}=mesh.geometry.attributes
    let cover=0
    for(const part of mesh.geometry.userData.finishes){
      if(part.finish!=='linen')continue
      for(let i=part.first;i<part.end;i++){
        const rgb=[color.getX(i),color.getY(i),color.getZ(i)]
        assert.ok(Math.max(...rgb)-Math.min(...rgb)<.06,id)
        if(position.getY(i)>.75 && Math.abs(position.getZ(i))<.14)cover++
      }
    }
    assert.ok(cover>0,id)
    release(mesh)
  }
})
