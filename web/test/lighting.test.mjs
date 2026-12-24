import test from 'node:test'
import assert from 'node:assert/strict'
import { Planner } from '../src/planner/model.ts'
import { makeScene,release } from '../src/planner/scene.ts'
import { itemFor } from '../src/planner/catalog.ts'
import { lightShade,objectMesh } from '../src/planner/meshes.ts'
import { bulb,mainLight,power } from '../src/planner/viewSettings.ts'

const blue={on:true,brightness:40,color:'#0044ff'}
const off={...blue,on:false}
const set=(m,id,value)=>m.edit({type:'SetBulb',payload:{id,value}})
function room(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  m.edit({type:'AddObject',payload:'I09'})
  return m
}
test('individual settings survive master switch, duplicate, undo and save',()=>{
  const m=room(),id=m.selected
  set(m,id,blue)
  set(m,mainLight,off)
  assert.equal(power(m.lighting,id),0)
  m.edit({type:'SetLighting',payload:{daylight:'night',indoor:true}})
  assert.equal(power(m.lighting,id),.4)
  assert.equal(power(m.lighting,mainLight),0)
  m.edit({type:'Duplicate'})
  const copy=m.selected
  assert.deepEqual(bulb(m.lighting,copy),blue)
  set(m,copy,off)
  m.edit({type:'Delete'})
  assert.equal(m.snapshot().lighting.bulbs[copy],undefined)
  m.edit({type:'Undo'})
  const saved=JSON.parse(JSON.stringify(m.snapshot()))
  const loaded=new Planner()
  loaded.edit({type:'OpenRoom',payload:saved})
  assert.equal(power(loaded.lighting,copy),0)
  assert.equal(power(loaded.lighting,id),.4)
  loaded.view='walk'
  set(loaded,mainLight,blue)
  assert.equal(power(loaded.lighting,mainLight),.4)
})
test('reject invalid lamp settings and accept old rooms',()=>{
  const m=room()
  for(const bad of [{on:1},{brightness:101},{brightness:-1},{color:'red'}])
    assert.throws(()=>set(m,mainLight,{...blue,...bad}))
  assert.throws(()=>set(m,'room',blue))
  const saved=m.snapshot()
  assert.throws(()=>m.edit({type:'OpenRoom',payload:{...saved,lighting:{...saved.lighting,bulbs:{missing:blue}}}}))
  m.edit({type:'OpenRoom',payload:saved})
  assert.equal(bulb(m.lighting,mainLight).brightness,100)
})
test('direct lights skip dark fixtures, respect dimming and stay capped',()=>{
  const world=makeScene(),m=room()
  const lamps=['I09','I02','I12'].map(code=>objectMesh(itemFor(code)))
  const [first,second,third]=lamps.map(l=>l.userData.key)
  const bulbs={[mainLight]:off,[first]:off,[second]:{...blue,brightness:80},[third]:blue}
  const draw=()=>world.illuminate({daylight:'night',indoor:true,bulbs:{...bulbs}},m.design.room,lamps)
  draw()
  const points=world.scene.children.filter(o=>o.isPointLight && o.intensity)
  assert.equal(points.length,2)
  assert.equal(points[0].intensity,2*points[1].intensity)
  assert.equal(points[1].color.getHexString(),'0044ff')
  bulbs[first]=blue
  draw()
  assert.equal(world.scene.children.filter(o=>o.isPointLight && o.intensity).length,2)
  const mesh=lamps[0],colors=mesh.geometry.attributes.color
  lightShade(mesh,true,blue)
  const v=colors.version
  lightShade(mesh,true,blue)
  assert.equal(colors.version,v)
  lightShade(mesh,true,{...blue,color:'#ffffff'})
  assert.ok(colors.version>v)
  lamps.forEach(l=>release(l))
  world.dispose()
})
