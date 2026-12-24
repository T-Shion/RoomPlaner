import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { decorGroups, itemFor, library, styleIds, wallDecor } from '../src/planner/catalog.ts'
import { Planner } from '../src/planner/model.ts'
import { fits } from '../src/planner/collision.ts'
import { objectMesh, lightShade } from '../src/planner/meshes.ts'
import { createSurfaces } from '../src/planner/surfaces.ts'
import { release } from '../src/planner/scene.ts'

function create() {
  const p=new Planner()
  p.edit({type:'CreateRoom',payload:{shape:'rectangle'}})
  return p
}
const add=(p,payload,style='standard',surfaceId)=>p.edit({type:'AddObject',payload,style,surfaceId})
const change=(p,payload)=>p.edit({type:'UpdateObject',payload})
const decor=Object.keys(library).filter(id=>library[id][1]==='decor')

test('all ornaments have thumbnails, materials and distinct palettes across nine styles',()=>{
  assert.equal(styleIds.length,9)
  assert.equal(decor.length,24)
  assert.deepEqual(Object.values(decorGroups).flat().sort(),[...decor].sort())
  const surfaces=createSurfaces()
  for(const id of decor) {
    const variants=new Set()
    for(const style of styleIds) {
      const item=itemFor(id,style),mesh=objectMesh(item)
      surfaces.finish(mesh,item)
      const {position,normal,uv,color}=mesh.geometry.attributes
      assert.ok(position.count>0 && position.count<60000,id)
      for(const a of [position,normal,uv,color]) if(a) assert.ok(a.array.every(Number.isFinite),id)
      const hash=createHash('sha256').update(position.array).update(color.array).digest('hex')
      assert.ok(!variants.has(hash),id+' '+style)
      variants.add(hash)
      const image=(style==='standard'?'':style+'-')+id+'.png'
      assert.ok(existsSync(new URL('../src/planner/thumbs/'+image,import.meta.url)))
      release(mesh)
    }
  }
  surfaces.dispose()
})

test('a rotated, raised table offers free positions, undo and independent movement',()=>{
  const p=create()
  add(p,'table','japandi')
  change(p,{rotation:37,position:{...p.item.position,y:.21}})
  const base=p.item
  add(p,'books','japandi',base.id)
  const a=p.item
  assert.deepEqual(a.position,{...base.position,y:.95})
  assert.equal(a.rotation,37)
  add(p,'branches','japandi',base.id)
  const b=p.item
  assert.equal(b.position.y,.95)
  assert.notEqual(b.position.x,a.position.x)
  p.edit({type:'Undo'})
  assert.equal(p.design.objects.length,2)
  p.edit({type:'Redo'})
  p.edit({type:'Select',payload:b.id})
  change(p,{follow:false})
  p.edit({type:'Select',payload:base.id})
  change(p,{position:{x:1,z:0,y:.02}})
  assert.deepEqual(p.design.objects[2],{...b,follow:false})
  p.edit({type:'Select',payload:b.id})
  p.edit({type:'Duplicate'})
  assert.notEqual(p.item.id,b.id)
  assert.equal(p.item.position.y,b.position.y)
  assert.equal(p.item.style,b.style)
})

test('books fit beside a central coffee tray, even in the last few centimetres of a rotated low table',()=>{
  for(const rotation of [0,38]) {
    const p=create()
    add(p,'low','japandi')
    change(p,{rotation})
    const table=p.item
    add(p,'coffee','japandi',table.id)
    const tray=p.item
    add(p,'books','japandi',table.id)
    const a=rotation*Math.PI/180
    const dx=p.item.position.x-tray.position.x,dz=p.item.position.z-tray.position.z
    const shift=Math.abs(dx*Math.cos(a)+dz*Math.sin(a))
    assert.ok(shift>=(tray.width+p.item.width)/2-1e-6)
    assert.ok(shift+p.item.width/2<=table.width/2+1e-6)
    assert.equal(p.item.position.y,.4)
  }
})

test('tabletop placement rejects impossible targets, floating references and ceiling overflows atomically',()=>{
  const p=create()
  add(p,'round')
  change(p,{width:.37,depth:.37})
  const id=p.item.id
  const before=p.snapshot()
  for(const [model,target] of [['branches',id],['candle','removed'],['chair',id],['clock',id]]) {
    assert.throws(()=>add(p,model,'korean',target))
    assert.deepEqual(p.snapshot(),before)
  }
  change(p,{height:2.38})
  const raised=p.snapshot()
  assert.throws(()=>add(p,'knot','hotel',id),/天井/)
  assert.deepEqual(p.snapshot(),raised)
})

test('wall decorations face the room, avoid windows and other pictures, and remain editable',()=>{
  const p=create()
  p.edit({type:'AddFixture',payload:'window'})
  p.edit({type:'UpdateFixture',payload:{width:1.9}})
  const wall=p.design.walls.find(w=>w.id===p.fixture.wallId)
  for(const id of wallDecor) {
    add(p,id,'industrial')
    const o=p.item
    assert.ok(o.position.y>1)
    assert.ok(fits(o,o.position,p.design.room.vertices))
    if(id==='landscape') {
      assert.equal(o.rotation,0)
      assert.ok(Math.abs(o.position.z+o.depth/2-wall.startVertex.z)<1e-5)
      assert.ok(Math.abs(o.position.x)>=(o.width+1.9)/2)
    }
  }
  assert.equal(new Set(p.design.objects.map(o=>JSON.stringify([o.position.x,o.position.z]))).size,3)
  change(p,{position:{x:0,z:0,y:1}})
  assert.deepEqual(p.item.position,{x:0,z:0,y:1})
})

test('a single style operation includes decor and restores edited colours without affecting equipment',()=>{
  const p=create()
  for(const id of ['chair','books','pampas','landscape','box','washer']) add(p,id)
  p.edit({type:'Select',payload:p.design.objects[1].id})
  change(p,{color:'#a32845'})
  const original=structuredClone(p.design)
  p.edit({type:'ApplyFurnitureStyle',payload:'hotel'})
  for(const [i,o] of p.design.objects.entries()) {
    if(i>=4) assert.deepEqual(o,original.objects[i])
    else assert.deepEqual(o,{...original.objects[i],style:'hotel',color:itemFor(o.modelId,'hotel').color})
  }
  p.edit({type:'Undo'})
  assert.deepEqual(p.design,original)
})

test('shade colours return exactly after switching off all nine styles',()=>{
  for(const style of styleIds) {
    const mesh=objectMesh(itemFor('lamp',style))
    const original=mesh.geometry.attributes.color.array.slice()
    lightShade(mesh,true)
    assert.notDeepEqual(mesh.geometry.attributes.color.array,original)
    lightShade(mesh,false)
    assert.deepEqual(mesh.geometry.attributes.color.array,original)
    release(mesh)
  }
})
