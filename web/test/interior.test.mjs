import test from 'node:test'
import assert from 'node:assert/strict'
import { BackSide, MeshStandardMaterial, Raycaster, Vector3 } from 'three'
import { makeFloor, makeWall } from '../src/planner/architecture.ts'
import { itemFor, library, opening } from '../src/planner/catalog.ts'
import { roomLight, ceilingMesh, roomReflections } from '../src/planner/interior.ts'
import { lightShade, objectMesh, transform } from '../src/planner/meshes.ts'
import { makeScene, release } from '../src/planner/scene.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'
import { inside, makeRoom, wallsFor } from '../src/planner/polygon.ts'

function design(shape='rectangle') {
  const room=makeRoom({shape})
  return {room,walls:wallsFor(room),fixtures:[],objects:[]}
}

test('the ceiling follows a concave footprint and the light stays in the room',()=>{
  const d=design('ell'),maps=createSurfaces(),ceiling=ceilingMesh(d,maps)
  assert.ok(inside(roomLight(d).center,d.room.vertices))
  assert.equal(ceiling.position.y,d.room.ceilingHeight)
  assert.equal(ceiling.material.side,BackSide)
  assert.ok(ceiling.castShadow)
  ceiling.updateMatrixWorld()
  const ray=new Raycaster()
  for(const p of [{x:0,z:0},{x:-1,z:1},{x:2,z:-1},{x:2,z:1},{x:10,z:0}]) {
    ray.set(new Vector3(p.x,.5,-p.z),new Vector3(0,1,0))
    assert.equal(ray.intersectObject(ceiling).length>0,inside(p,d.room.vertices))
  }
  release(ceiling)
  maps.dispose()
})

test('walkthrough sun follows the largest window, resets in orbit and is blocked in a sealed room',()=>{
  const d=design(),world=makeScene(),day={daylight:'day',indoor:false}
  world.illuminate(day,d.room,[])
  const initial=world.sun.position.clone()
  world.illuminate(day,d.room,[],roomLight(d))
  assert.equal(world.sun.intensity,0)
  d.fixtures.push({...opening('window'),wallId:d.walls[2].id,width:2,offset:3})
  const lighting=roomLight(d)
  assert.ok(world.illuminate(day,d.room,[],lighting))
  assert.ok(world.sun.position.z<0 && world.sun.intensity>0)
  assert.equal(world.illuminate(day,d.room,[],lighting),false)
  const bulbs=world.scene.children.filter(o=>o.isPointLight)
  const on={...day,indoor:true}
  assert.ok(world.illuminate(on,d.room,[],lighting))
  assert.equal(bulbs.filter(b=>b.castShadow).length,1)
  assert.equal(world.illuminate(on,d.room,[],lighting),false)
  world.illuminate(day,d.room,[],lighting)
  assert.ok(bulbs.every(b=>!b.castShadow))
  d.fixtures.push({...opening('window'),wallId:d.walls[1].id,width:2.5,offset:2})
  world.illuminate(day,d.room,[],roomLight(d))
  assert.ok(world.sun.position.x>0)
  world.illuminate(day,d.room,[])
  assert.ok(world.sun.position.equals(initial))
  world.dispose()
})

test('material maps share texture storage, preserve editable colors and avoid invalid UVs',()=>{
  const d=design(),maps=createSurfaces()
  const floor=makeFloor(d,maps),wall=makeWall(d.walls[0],d,maps)
  const sofa=itemFor('sofa'),chair=objectMesh(sofa),second=objectMesh(sofa)
  const original=chair.geometry.attributes.color.array.slice()
  maps.finish(chair,sofa)
  maps.finish(second,sofa)
  assert.ok(Array.isArray(chair.material))
  assert.ok(chair.material.every(m=>m instanceof MeshStandardMaterial))
  assert.deepEqual(chair.material.map(m=>m.name),['wood','linen'])
  assert.notEqual(chair.material[0].map,chair.material[1].map)
  chair.material.forEach((m,i)=>assert.equal(m.map,second.material[i].map))
  assert.deepEqual(chair.geometry.attributes.color.array,original)
  for(const mesh of [chair,floor,...wall.children]){
    const {position,uv,uv1}=mesh.geometry.attributes
    assert.ok(uv.array.every(Number.isFinite))
    assert.equal(uv.count,position.count)
    if(mesh!==chair) assert.ok(uv1.array.every(Number.isFinite))
  }
  for(const mesh of [chair,second,wall,floor]) release(mesh)
  maps.dispose()
})

test('each catalog part is drawn once with its own finish, even after repainting',()=>{
  const maps=createSurfaces()
  for(const modelId of Object.keys(library)) {
    const item={...itemFor(modelId),color:'#456789'},mesh=objectMesh(item)
    maps.finish(mesh,item)
    const {groups,index,attributes,userData}=mesh.geometry
    if(Array.isArray(mesh.material)) {
      const names=mesh.material.map(m=>m.name)
      assert.equal(groups.length,new Set(names).size,modelId)
      const assigned=new Array(attributes.position.count)
      for(const {start,count,materialIndex} of groups) {
        assert.equal(count%3,0)
        for(let i=start;i<start+count;i++){
          const v=index.getX(i)
          assert.equal(assigned[v],undefined,modelId)
          assigned[v]=names[materialIndex]
        }
      }
      for(const {first,end,finish} of userData.finishes)
        for(let i=first;i<end;i++) assert.equal(assigned[i],finish,modelId)
    } else assert.equal(index,null,modelId)
    release(mesh)
  }
  maps.dispose()
})

test('changing dimensions updates grain scale in place without shifting the pattern on moves',()=>{
  const maps=createSurfaces(),item=itemFor('table'),mesh=objectMesh(item)
  maps.finish(mesh,item)
  const {uv}=mesh.geometry.attributes,initial=uv.array.slice()
  item.position.x+=1
  transform(mesh,item)
  assert.deepEqual(uv.array,initial)
  item.width*=2
  transform(mesh,item)
  assert.equal(mesh.geometry.attributes.uv,uv)
  assert.ok(uv.array.some((v,i)=>i%2===0 && Math.abs(v)>.01 && v===2*initial[i]))
  assert.ok(uv.array.every(Number.isFinite))
  release(mesh)
  maps.dispose()
})

test('a floor lamp emits only through its shade and switches off without altering the tint',()=>{
  const maps=createSurfaces(),item=itemFor('lamp'),mesh=objectMesh(item)
  maps.finish(mesh,item)
  const original=mesh.geometry.attributes.color.array.slice()
  lightShade(mesh,true)
  assert.deepEqual(mesh.material.filter(m=>m.emissive.getHex()).map(m=>m.name),['shade'])
  lightShade(mesh,false)
  assert.ok(mesh.material.every(m=>!m.emissive.getHex()))
  assert.deepEqual(mesh.geometry.attributes.color.array,original)
  release(mesh)
  maps.dispose()
})

test('room probe is reused during movement, isolated from edits and invalidated by lighting or layout',()=>{
  const d=design('ell'),room=roomLight(d),world=makeScene()
  let renders=0,released=0,disposed=false
  const reflections=roomReflections(world.scene,{
    fromScene(scene,sigma,near,far,{size,position}) {
      assert.equal(scene.environment,null)
      assert.ok(inside({x:position.x,z:-position.z},d.room.vertices))
      assert.ok(position.y>near && position.y<d.room.ceilingHeight)
      assert.equal(size,64)
      return {texture:{id:++renders},dispose(){released++}}
    },
    dispose(){disposed=true}
  })
  const day={daylight:'day',indoor:false}
  reflections.update(d,day)
  assert.equal(renders,0)
  reflections.update(d,day,room)
  const first=world.scene.environment
  reflections.update(d,{...day},room)
  reflections.update(d,day)
  assert.equal(world.scene.environment,null)
  reflections.update(d,day,room)
  assert.equal(world.scene.environment,first)
  assert.equal(renders,1)
  reflections.update(d,{...day,indoor:true},room)
  reflections.update(d,{daylight:'night',indoor:true},room)
  reflections.update(d,{daylight:'night',indoor:true},roomLight(d))
  assert.equal(renders,4)
  assert.equal(released,3)
  reflections.dispose()
  assert.equal(released,4)
  assert.ok(disposed)
  assert.equal(world.scene.environment,null)
  world.dispose()
})
