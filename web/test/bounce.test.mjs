import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshStandardMaterial} from 'three'
import {makeRoom,wallsFor} from '../src/planner/polygon.ts'
import {itemFor,opening} from '../src/planner/catalog.ts'
import {bakeLighting} from '../src/planner/bounce.ts'

function setup(shape='rectangle') {
  const room=makeRoom({shape})
  return {room,walls:wallsFor(room),fixtures:[],objects:[]}
}
test('third lamp contributes diffuse light only when on',()=>{
  const d=setup()
  const sample=(bulbs)=>{
    const lit=withLight(d)
    lit.baked.update({daylight:'night',indoor:true,bulbs})
    const value=lit.sample(.5,.5)[0]
    lit.dispose()
    return value
  }
  const off=sample()
  d.objects.push(itemFor('I09'))
  const table=sample()
  assert.ok(table>off)
  const pendant=itemFor('I02')
  pendant.position.y=1.8
  d.objects.push(pendant)
  const pair=sample()
  assert.ok(pair>table)
  d.objects.push(itemFor('I12'))
  assert.ok(sample()>pair)
  assert.equal(sample({[d.objects[2].id]:{on:false,color:'#ffffff',brightness:100}}),pair)
})

function withLight(d) {
  const material=new MeshStandardMaterial()
  const baked=bakeLighting(d,[{material}],{x:0,z:0})
  baked.update({daylight:'day',indoor:false})
  function sample(u,v) {
    const {width,height,data}=material.lightMap.image
    const offset=(Math.floor(u*width)+width*Math.floor(v*height))*4
    return data.slice(offset,offset+3)
  }
  return {material,baked,sample,dispose(){baked.dispose();material.dispose()}}
}

test('a sealed room receives no skylight and indoor lighting stays reversible',()=>{
  const {sample,material,baked,dispose}=withLight(setup())
  const off=sample(.5,.5)
  assert.ok(off.every(v=>v===0))
  const texture=material.lightMap
  baked.update({daylight:'night',indoor:true})
  const [r,g,b]=sample(.5,.5)
  assert.ok(r>g && g>b && b>0)
  const version=texture.version
  baked.update({daylight:'night',indoor:true})
  assert.equal(texture.version,version)
  baked.update()
  assert.equal(material.lightMap,null)
  baked.update({daylight:'day',indoor:false})
  assert.equal(material.lightMap,texture)
  assert.deepEqual(sample(.5,.5),off)
  dispose()
  assert.equal(material.lightMap,null)
})

test('two windows illuminate opposite sides and recover the same daytime map after dusk',()=>{
  const d=setup()
  const window={...opening('window'),wallId:d.walls[0].id,offset:3}
  d.fixtures.push(window)
  const first=withLight(d)
  assert.ok(first.sample(.5,.22)[0]>first.sample(.5,.78)[0])
  d.fixtures.push({...window,wallId:d.walls[2].id,id:'other'})
  const second=withLight(d)
  assert.ok(second.sample(.5,.78)[0]>first.sample(.5,.78)[0])
  const day=second.sample(.5,.22)
  second.baked.update({daylight:'dusk',indoor:false})
  const [r,,b]=second.sample(.5,.22)
  assert.ok(r>b)
  second.baked.update({daylight:'day',indoor:false})
  assert.deepEqual(second.sample(.5,.22),day)
  first.dispose()
  second.dispose()
})

test('a concave return wall blocks sky light in the other wing',()=>{
  const d=setup('ell')
  d.fixtures.push({...opening('window'),width:.5,wallId:d.walls[0].id,offset:3})
  const floor=withLight(d)
  assert.ok(floor.sample(.4,.85)[0]>0)
  assert.equal(floor.sample(.92,.77)[0],0)
  floor.dispose()
})

test('floor finish changes the color of bounced light on the ceiling',()=>{
  function brightness(floorColor) {
    const d=setup()
    d.room.floorColor=floorColor
    d.fixtures.push({...opening('window'),wallId:d.walls[0].id,offset:3})
    const material=new MeshStandardMaterial()
    const baked=bakeLighting(d,[{material,ceiling:true}],{x:0,z:0})
    baked.update({daylight:'day',indoor:false})
    const {data}=material.lightMap.image
    let total=0
    for(let i=0;i<data.length;i+=4) total+=data[i]
    baked.dispose()
    material.dispose()
    return total
  }
  assert.ok(brightness('#f6e3c9')>brightness('#302725'))
})
