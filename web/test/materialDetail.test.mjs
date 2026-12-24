import test from 'node:test'
import assert from 'node:assert/strict'
import { itemFor } from '../src/planner/catalog.ts'
import { objectMesh,transform } from '../src/planner/meshes.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'
import { release } from '../src/planner/scene.ts'

test('wood relief, brushed metal and velvet use distinct shared maps released with the stage',()=>{
  const maps=createSurfaces()
  function material(id,name,options={}){
    const item={...itemFor(id),...options}
    const mesh=objectMesh(item)
    maps.finish(mesh,item)
    const result=[mesh.material].flat().find(m=>m.name===name)
    assert.ok(result,id)
    transform(mesh,{...item,width:item.width*1.25})
    assert.ok(mesh.geometry.attributes.uv.array.every(Number.isFinite))
    release(mesh)
    return result
  }
  const oak=material('table','wood')
  assert.notEqual(oak.map,oak.bumpMap)
  assert.equal(oak.bumpMap,oak.roughnessMap)
  assert.deepEqual(oak.map.repeat,oak.bumpMap.repeat)
  assert.equal(oak.bumpMap,material('shelf','wood').bumpMap)
  const metal=material('D05','metal')
  const velvet=material('sofa','linen',{fabric:'velvet'})
  const linen=material('sofa','linen',{fabric:'linen'})
  assert.notEqual(velvet.map,linen.map)
  assert.ok(velvet.sheen>linen.sheen)
  let released=0
  for(const map of [oak.bumpMap,metal.roughnessMap,velvet.map]){
    assert.ok(map.image.data.some(v=>v!==map.image.data[0] && v!==255))
    map.addEventListener('dispose',()=>released++)
  }
  maps.dispose()
  assert.equal(released,3)
})

test('back panel has darker shelf junctions than opening centres after repainting',()=>{
  for(const color of [undefined,'#b9b7a3']){
    const item=itemFor('shelf')
    if(color)item.color=color
    const mesh=objectMesh(item)
    const {position,normal,color:rgb}=mesh.geometry.attributes
    const values=[]
    for(let i=0;i<position.count;i++){
      if(position.getZ(i)<-.4 && normal.getZ(i)>.99 && Math.abs(position.getX(i))<.001)
        values.push(rgb.getX(i))
    }
    assert.ok(values.length>=20)
    assert.ok(Math.min(...values)<.85*Math.max(...values))
    release(mesh)
  }
})
