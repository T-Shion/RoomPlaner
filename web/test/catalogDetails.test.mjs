import test from 'node:test'
import assert from 'node:assert/strict'
import {Box3,Vector3} from 'three'
import {itemFor,styleIds} from '../src/planner/catalog.ts'
import {objectMesh,lightShade,meshBatch} from '../src/planner/meshes.ts'
import {createSurfaces} from '../src/planner/surfaces.ts'
import {makeScene,release} from '../src/planner/scene.ts'
import {makeRoom} from '../src/planner/polygon.ts'
import {codes,model} from '../src/planner/variants.ts'
import {partIndex} from '../src/planner/partIndex.ts'

test('catalog variants preserve dimensions and their paint zones in each style',()=>{
  for(const style of styleIds)for(const code of codes.filter(s=>'DGHIKLM'.includes(s[0]) || (style==='standard' && s[0]==='N'))){
    const id=model(code),item=itemFor(id,style)
    const mesh=objectMesh(item),g=mesh.geometry
    const key=style==='standard'?id:style+'-'+id
    const size=new Box3().setFromObject(mesh,true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(item.width,item.height,item.depth))<1e-5,key)
    assert.ok(g.attributes.normal.array.every(Number.isFinite),key)
    const zones=[...new Set(g.userData.finishes.map(r=>r.zone))]
    if(zones.length>1)assert.deepEqual(partIndex[key],zones,key)
    if(code.startsWith('I')){
      const colors=g.attributes.color.array
      const start=mesh.userData.shadeStart,original=colors.slice()
      assert.ok(start>0 && start<colors.length,key)
      lightShade(mesh,true)
      assert.deepEqual(colors.slice(0,start),original.slice(0,start),key)
      lightShade(mesh,false)
      assert.deepEqual(colors,original,key)
    }
    release(mesh)
  }
})

test('the arc lamp casts from the shade after rotating and lifting',()=>{
  const world=makeScene(),room=makeRoom({})
  const item=itemFor('I08')
  item.rotation=90
  item.position={x:.5,y:.12,z:-.25}
  const lamp=objectMesh(item)
  world.illuminate({daylight:'night',indoor:true,bulbs:{ceiling:{on:false,brightness:0,color:'#ffffff'}}},room,[lamp])
  const bulbs=world.scene.children.filter(o=>o.isPointLight && o.intensity>0)
  assert.equal(bulbs.length,1)
  const {x,y,z}=bulbs[0].position
  assert.ok(Math.abs(x-.5)<1e-6 && z<.25-item.width*.25 && y>.12+item.height*.5)
  release(lamp)
  world.dispose()
})

test('new and saved kitchens retain their work surface height in both batch orders',()=>{
  const maps=createSurfaces()
  const current=itemFor('kitchen'),legacy={...current,height:.86}
  delete legacy.raisedTap
  for(const order of [[current,legacy],[legacy,current]]){
    const build=meshBatch(maps)
    for(const item of order){
      const mesh=build(item)
      const work=mesh.geometry.userData.finishes.find(f=>f.zone==='top')
      const p=mesh.geometry.attributes.position
      let h=0
      for(let i=work.first;i<work.end;i++)h=Math.max(h,p.getY(i)*mesh.scale.y)
      assert.ok(h>.83 && h<.87,String(h))
      release(mesh)
    }
  }
  maps.dispose()
})
