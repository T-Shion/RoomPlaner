import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { Planner } from '../src/planner/model.ts'
import { Cameras } from '../src/planner/camera.ts'
import { makeScene, release } from '../src/planner/scene.ts'
import { itemFor, library, materials, styles } from '../src/planner/catalog.ts'
import { objectMesh, lightShade } from '../src/planner/meshes.ts'

function create() {
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  return m
}
const level=(m,payload)=>m.edit({type:'SetEyeHeight',payload})
const lights=(m,daylight,indoor)=>m.edit({type:'SetLighting',payload:{daylight,indoor}})

test('saved eye heights including the previous standing height survive reopening',()=>{
  for(const eyeHeight of [1.6,1.43]) {
    const m=create()
    m.edit({type:'OpenRoom',payload:{design:m.design,lighting:m.lighting,eyeHeight}})
    assert.equal(m.eyeHeight,eyeHeight)
  }
})

test('standing and seated views keep the same location and orientation and respect a low ceiling',()=>{
  const m=create(), cameras=new Cameras(), room=m.design.room
  assert.throws(()=>level(m,1.1))
  m.view='walk'
  cameras.enter(room)
  const initial=cameras.apply('walk',room,false,m.eyeHeight)
  assert.equal(initial.fov,60)
  assert.ok(Math.abs(initial.rotation.x+5*Math.PI/180)<1e-8)
  cameras.look(80,23)
  const eye=()=>cameras.apply(m.view,room,false,m.eyeHeight)
  const original=eye().position.clone(), rotation=eye().quaternion.clone()
  assert.equal(original.y,1.5)
  level(m,1.1)
  assert.deepEqual(eye().position,new Vector3(original.x,1.1,original.z))
  assert.ok(eye().quaternion.equals(rotation))
  for(const h of [-1,null,NaN,Infinity]) assert.throws(()=>level(m,h))
  level(m,4)
  assert.equal(m.snapshot().eyeHeight,2.2)
  m.view='orbit'
  m.edit({type:'UpdateRoom',payload:{ceilingHeight:1.33}})
  assert.equal(m.eyeHeight,1.28)
  m.edit({type:'Undo'})
  assert.equal(m.eyeHeight,2.2)
  m.view='walk'
  level(m,.05)
  assert.equal(m.eyeHeight,.3)
})

test('lighting and eye height are independent of undo history and cannot edit the room while walking',()=>{
  const m=create()
  m.edit({type:'AddObject',payload:'desk'})
  m.edit({type:'Undo'})
  const before=structuredClone(m.design), version=m.version
  lights(m,'night',true)
  m.view='walk'
  level(m,1.23)
  lights(m,'dusk',false)
  assert.throws(()=>lights(m,'rain',true))
  assert.throws(()=>lights(m,'day',1))
  assert.throws(()=>m.edit({type:'AddObject',payload:'washer'}))
  assert.deepEqual(m.design,before)
  assert.equal(m.version,version)
  m.view='orbit'
  m.edit({type:'Redo'})
  assert.equal(m.design.objects[0].modelId,'desk')
  assert.deepEqual(m.snapshot().lighting,{daylight:'dusk',indoor:false})
  assert.equal(m.eyeHeight,1.23)
})

test('new catalog entries and styles fit their envelopes and support duplication, recoloring and undo',()=>{
  const extras=['armchair','desk','bedside','round','bench','ottoman','lamp','media','fridge','washer','vanity','aircon','tub']
  for(const id of extras) {
    const m=create()
    m.edit({type:'AddObject',payload:id})
    if(id==='aircon') assert.ok(Math.abs(m.item.position.y-2)<1e-6)
    m.edit({type:'UpdateObject',payload:{style:'nordic'}})
    m.edit({type:'UpdateObject',payload:{color:'#cc7799'}})
    m.edit({type:'Duplicate'})
    assert.equal(m.item.style,'nordic')
    assert.equal(m.item.color,'#cc7799')
    const key=m.item.id
    m.edit({type:'UpdateObject',payload:{style:'modern'}})
    assert.equal(m.item.color,materials(id,'modern').main)
    m.edit({type:'Undo'})
    assert.equal(m.item.id,key)
    assert.equal(m.item.color,'#cc7799')
    assert.throws(()=>m.edit({type:'UpdateObject',payload:{style:'fake'}}))
  }
  for(const id of Object.keys(library)) for(const style of Object.keys(styles)) {
    const item={...itemFor(id),style,color:materials(id,style).main}
    const mesh=objectMesh(item)
    const box=new Box3().setFromObject(mesh,true)
    assert.ok(box.getSize(new Vector3()).distanceTo(new Vector3(item.width,item.height,item.depth))<1e-5,id)
    assert.ok(Math.abs(box.min.y)<1e-6)
    assert.ok(mesh.geometry.attributes.color.array.every(Number.isFinite))
    release(mesh)
  }
})

test('air conditioners start on a wall clear of a high window and other units',()=>{
  const m=create()
  m.edit({type:'AddFixture',payload:'window'})
  m.edit({type:'UpdateFixture',payload:{bottomHeight:1.2,height:1.1}})
  const opening=m.fixture
  m.edit({type:'AddObject',payload:'aircon'})
  const first=m.item
  const wall=m.design.walls.find(w=>w.id===opening.wallId)
  assert.equal(first.position.z+first.depth/2,wall.startVertex.z)
  assert.ok(Math.abs(first.position.x)>=(opening.width+first.width)/2)
  m.edit({type:'Duplicate'})
  assert.notDeepEqual(m.item.position,first.position)
})

test('time of day and artificial lights work independently, shade changes are reversible',()=>{
  const m=create(), world=makeScene(),lamp=objectMesh(itemFor('lamp'))
  const colors=lamp.geometry.attributes.color.array
  const before=colors.slice()
  lightShade(lamp,true)
  assert.notDeepEqual(colors,before)
  assert.deepEqual(colors.slice(0,lamp.userData.shadeStart),before.slice(0,lamp.userData.shadeStart))
  lightShade(lamp,false)
  assert.deepEqual(colors,before)
  world.sun.position.set(4,8,3)
  const render=()=>world.illuminate(m.lighting,m.design.room,[lamp])
  render()
  const daySky=world.sky.getHex(), power=world.sun.intensity
  lights(m,'night',false)
  render()
  assert.notEqual(world.sky.getHex(),daySky)
  assert.ok(world.sun.intensity<power)
  const points=world.scene.children.filter(o=>o.isPointLight)
  assert.ok(points.every(p=>!p.intensity))
  lights(m,'night',true)
  render()
  assert.equal(points.filter(p=>p.intensity>0).length,2)
  lights(m,'day',false)
  render()
  assert.equal(world.sky.getHex(),daySky)
  assert.ok(points.every(p=>!p.intensity))
  release(lamp)
  world.dispose()
})
