import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3 } from 'three'
import { itemFor, opening } from '../src/planner/catalog.ts'
import { fixtureMesh, objectMesh, transform } from '../src/planner/meshes.ts'
import { release } from '../src/planner/scene.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'

test('door and window hardware fit the opening even at small dimensions',()=>{
  const maps=createSurfaces()
  for(const type of ['window','door']) for(const size of [1,.05,1.9]) {
    const f=opening(type)
    f.width*=size
    f.height*=size
    const mesh=fixtureMesh(f)
    maps.finish(mesh)
    const {min,max}=new Box3().setFromObject(mesh,true)
    assert.ok(Math.abs(min.x+f.width/2)<1e-5 && Math.abs(max.x-f.width/2)<1e-5)
    assert.ok(Math.abs(min.y)<1e-5 && Math.abs(max.y-f.height)<1e-5)
    assert.ok(mesh.material.some(m=>m.name==='metal'))
    assert.ok(mesh.material.some(m=>m.name===(type==='door'?'wood':'paint')))
    if(type==='door') assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite))
    release(mesh)
  }
  maps.dispose()
})

test('the grain along a table leg follows its height through resizing',()=>{
  const maps=createSurfaces(),item=itemFor('table'),mesh=objectMesh(item)
  maps.finish(mesh,item)
  const {position,normal,uv}=mesh.geometry.attributes
  const post=mesh.geometry.userData.longGrain.find(r=>r.axis==='y')
  assert.ok(post)
  for(const height of [.54,1.2]) {
    transform(mesh,{...item,height})
    let count=0
    for(let i=post.first;i<post.end;i++) if(Math.abs(normal.getY(i))<.1) {
      assert.ok(Math.abs(uv.getX(i)-position.getY(i)*height)<1e-6)
      count++
    }
    assert.ok(count>0)
  }
  release(mesh)
  maps.dispose()
})

test('floor joints align with roughness and both maps are released',()=>{
  const maps=createSurfaces()
  const {boards,satin}=maps
  assert.ok(boards.repeat.equals(satin.repeat))
  assert.notEqual(boards.image.data,satin.image.data)
  for(let row=0;row<8;row++) {
    const index=row*64*1024*4
    assert.equal(satin.image.data[index],248)
    assert.ok(boards.image.data[index]<130)
  }
  let freed=0
  for(const map of [boards,satin]) map.addEventListener('dispose',()=>freed++)
  maps.dispose()
  assert.equal(freed,2)
})
