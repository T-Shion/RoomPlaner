import test from 'node:test'
import assert from 'node:assert/strict'
import { PlannerBridge } from '../src/planner/bridge.ts'
import { makeScene } from '../src/planner/scene.ts'

test('planner starts in isolation, delivers one JSON response per command, and disconnects', () => {
  const source = { version: 0, selected: '', design: null }
  const events = []
  const bridge = new PlannerBridge(event => events.push(event))
  assert.throws(() => bridge.send({ type: 'GetState' }))
  bridge.connect(() => source, cmd => {
    if (cmd.type !== 'Select') throw new Error('拒否')
    source.selected = cmd.payload
  })
  assert.equal(events[0].type, 'Ready')
  assert.equal(bridge.send({ type: 'Select', payload: 'room' }), true)
  assert.equal(events[0].payload.selected, '')
  events.at(-1).payload.selected = 'untrusted'
  assert.equal(bridge.send({ type: 'Undo' }), false)
  assert.equal(events.at(-1).payload.selected, 'room')
  assert.equal(events.at(-1).requestId, 2)
  bridge.disconnect()
  assert.throws(() => bridge.send({ type: 'GetState' }))
})

test('scene builds independent architecture, furniture and editor overlays', () => {
  const world = makeScene()
  assert.equal(world.scene.children.filter(c => c.isGroup).length, 3)
  assert.equal(world.sun.castShadow, true)
  world.dispose()
})

import { area, centroid, makeRoom, wallsFor, bounds } from '../src/planner/polygon.ts'
import { makeFloor, makeWall } from '../src/planner/architecture.ts'

const polygon = pairs => pairs.map(([x,z],i)=>({id:String(i), x,z}))
const simple = (input={}) => {
  const room = makeRoom(input)
  return { room, walls:wallsFor(room), fixtures:[], objects:[] }
}
test('floor area, winding, centroid and triangulation hold for templates and an oblique concave plan',()=>{
  for (const shape of ['square','rectangle','ell','custom']) {
    const design = simple({ shape,floorArea:31.7,vertices:polygon([[0,4],[1,2],[4,4],[4,0],[0,0]]) })
    const v=design.room.vertices
    assert.ok(Math.abs(area(v)-31.7)<1e-8)
    assert.ok(Math.abs(centroid(v).x)<1e-8 && Math.abs(centroid(v).z)<1e-8)
    if (shape==='rectangle') assert.ok(Math.abs(bounds(v).w/bounds(v).d-1.5)<1e-8)
    const mesh=makeFloor(design)
    const pos=mesh.geometry.attributes.position
    let total=0
    for(let i=0;i<pos.count;i+=3) {
      if (![i,i+1,i+2].every(k=>Math.abs(pos.getZ(k))<1e-6)) continue
      total+=Math.abs(area([i,i+1,i+2].map(k=>({x:pos.getX(k),z:pos.getY(k)}))))
    }
    assert.ok(Math.abs(total-31.7)<.0001)
    assert.equal(makeWall(design.walls[0],design).position.x,v[0].x)
  }
})
test('crossings, duplicate points, zero area and non-positive dimensions are rejected',()=>{
  for (const pairs of [[[0,0],[2,2],[0,2],[2,0]],[[0,0],[1,0],[1,0],[0,1]],[[0,0],[2,0],[1,0]]]) {
    assert.throws(()=>makeRoom({shape:'custom',vertices:polygon(pairs)}))
  }
  for (const floorArea of [NaN,Infinity,0,-1]) assert.throws(()=>makeRoom({floorArea}))
})

import { Planner, validate } from '../src/planner/model.ts'
import { fits, sweep, attach, walker } from '../src/planner/collision.ts'
import { itemFor, library, opening } from '../src/planner/catalog.ts'
import { objectMesh } from '../src/planner/meshes.ts'
import { Box3, Vector3 } from 'three'

function planner() {
  const m = new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  return m
}
test('every catalog mesh fits its specified width, height and depth after resizing',()=>{
  for (const id of Object.keys(library)) {
    const item=itemFor(id)
    item.width*=1.7
    const size=new Box3().setFromObject(objectMesh(item),true).getSize(new Vector3())
    assert.ok(size.distanceTo(new Vector3(item.width,item.height,item.depth))<1e-5,id)
  }
})
test('a fast drag cannot teleport across an exterior notch, including a rotated item or a cylinder',()=>{
  const poly=polygon([[0,0],[8,0],[8,5],[5,5],[5,2],[3,2],[3,5],[0,5]])
  for(const hull of [itemFor('box'),{...itemFor('box'),rotation:37},itemFor('cylinder'),walker]) {
    const from={x:1,z:4},to={x:7,z:4}
    assert.ok(fits(hull,from,poly) && fits(hull,to,poly))
    const end=sweep(hull,from,to,poly)
    assert.ok(end.x>2 && end.x<3)
    assert.ok(fits(hull,end,poly))
    assert.ok(sweep(hull,end,from,poly).x<1.01)
  }
})
test('edits are atomic, furniture may overlap and keeps its real size during room resize',()=>{
  const m=planner()
  m.edit({type:'AddObject',payload:'sofa'})
  m.edit({type:'Duplicate'})
  m.edit({type:'UpdateObject',payload:{position:{x:0,z:0,y:.5},rotation:-90}})
  assert.equal(m.item.rotation,270)
  const copy=structuredClone(m.design.objects)
  m.edit({type:'UpdateRoom',payload:{floorArea:40}})
  assert.deepEqual(m.design.objects,copy)
  const before=m.design
  assert.throws(()=>m.edit({type:'UpdateRoom',payload:{floorArea:.01}}))
  assert.throws(()=>m.edit({type:'UpdateRoom',payload:{ceilingHeight:.6}}))
  assert.equal(m.design,before)
  m.edit({type:'Select',payload:copy[1].id})
  assert.throws(()=>m.edit({type:'UpdateObject',payload:{width:-1}}))
  m.edit({type:'Delete'})
  assert.equal(m.design.objects.length,1)
})
test('openings snap, reject overlaps and preserve attached edges on resize, refusing a split',()=>{
  const m=planner()
  m.edit({type:'AddFixture',payload:'door'})
  const door=m.fixture
  m.edit({type:'AddFixture',payload:'window'})
  assert.throws(()=>m.edit({type:'UpdateFixture',payload:{wallId:door.wallId,offset:door.offset}}))
  assert.throws(()=>m.edit({type:'UpdateFixture',payload:{offset:0}}))
  m.edit({type:'UpdateRoom',payload:{floorArea:46}})
  assert.equal(m.design.fixtures[0].wallId,door.wallId)
  const before=m.design
  const vertices=structuredClone(before.room.vertices)
  const a=vertices[0],b=vertices[1]
  vertices.splice(1,0,{x:(a.x+b.x)/2,z:a.z,id:'split'})
  assert.throws(()=>m.edit({type:'UpdateRoom',payload:{shape:'custom',vertices}}))
  assert.equal(m.design,before)
  const snap=attach(opening('door'),before.walls,[],a)
  assert.equal(snap.offset,.4)
  validate(before)
})

import { Cameras } from '../src/planner/camera.ts'
import { illustration } from '../src/planner/sample.ts'
test('each camera frames the room and walking stops at the window wall',()=>{
  const cam=new Cameras(), design=illustration()
  validate(design)
  assert.ok(cam.apply('plan',design.room,false).isOrthographicCamera)
  cam.action('in')
  assert.ok(cam.zoom>1)
  cam.action('home')
  assert.equal(cam.zoom,1)
  assert.equal(cam.apply('orbit',design.room,false).isOrthographicCamera,true)
  cam.enter(design.room)
  cam.walk(new Set(['KeyW']),20,design.room)
  assert.ok(Math.abs(cam.feet.z-1.82)<1e-5)
  assert.equal(cam.apply('walk',design.room,false).position.y,1.5)
  const m=planner()
  m.view='walk'
  assert.throws(()=>m.edit({type:'AddObject',payload:'chair'}))
  assert.equal(m.version,1)
})

test('commit once for a drag, skip selection and rejection, drop redo on branch and retain 30 edits',()=>{
  const m=planner()
  m.edit({type:'AddObject',payload:'chair'})
  const id=m.item.id
  m.edit({type:'UpdateObject',payload:{position:{x:1,y:0,z:0}}})
  m.edit({type:'Select',payload:'room'})
  assert.throws(()=>m.edit({type:'UpdateRoom',payload:{floorArea:.1}}))
  m.edit({type:'Undo'})
  assert.equal(m.design.objects[0].position.x,0)
  m.edit({type:'Redo'})
  assert.equal(m.design.objects[0].position.x,1)
  m.edit({type:'Undo'})
  m.edit({type:'Select',payload:id})
  for(let step=1;step<=35;step++) m.edit({type:'UpdateObject',payload:{rotation:step}})
  assert.equal(m.snapshot().canRedo,false)
  for(let step=0;step<30;step++) m.edit({type:'Undo'})
  assert.equal(m.item.rotation,5)
  assert.equal(m.snapshot().canUndo,false)
  for(let step=0;step<30;step++) m.edit({type:'Redo'})
  assert.equal(m.item.rotation,35)
})

import { Raycaster, Vector3 as Vec } from 'three'
import { frame } from '../src/planner/polygon.ts'
import { moveItem } from '../src/planner/collision.ts'

test('a window leaves an actual hole in an oblique wall, with solid geometry on either side',()=>{
  const design=simple({shape:'custom',vertices:polygon([[0,0],[6,2],[5,5],[0,4]])})
  const wall=design.walls[0]
  const {length}=frame(wall)
  design.fixtures=[{...opening('window'),wallId:wall.id,offset:length/2}]
  const group=makeWall(wall,design)
  group.updateMatrixWorld(true)
  const ray=new Raycaster()
  function intersectsWall(x,y) {
    const start=group.localToWorld(new Vec(x,y,-1))
    const end=group.localToWorld(new Vec(x,y,1))
    ray.set(start,end.sub(start).normalize())
    return ray.intersectObjects(group.children).some(h=>h.object.userData.key==='room')
  }
  assert.ok(!intersectsWall(length/2,1.5))
  assert.ok(intersectsWall(length/2,.5))
  assert.ok(intersectsWall(length/2,2.2))
  assert.ok(intersectsWall(length/2+.9,1.5))
})
test('rotation, width, elevation and placement at wall contact are all validated',()=>{
  const m=planner()
  m.edit({type:'AddObject',payload:'bed'})
  m.edit({type:'UpdateObject',payload:{position:{x:2.3,y:0,z:0}}})
  const original=structuredClone(m.snapshot())
  for(const payload of [{rotation:90},{width:1.41},{position:{x:2.3,y:-.2,z:0}},{position:{x:2.3,y:2,z:0}}]) {
    assert.throws(()=>m.edit({type:'UpdateObject',payload}))
    assert.deepEqual(m.snapshot(),original)
  }
  const slid=moveItem(m.item,{x:2.3,z:40},m.design.room.vertices)
  assert.ok(Math.abs(slid.position.z-.975)<1e-6)
})
test('multiple placement previews make one undo step, and undo restores wall bindings and properties',()=>{
  const m=planner()
  m.edit({type:'AddFixture',payload:'window'})
  const window=m.fixture
  m.edit({type:'UpdateFixture',payload:{height:1.1,color:'#cb8392'}})
  m.edit({type:'AddObject',payload:'table'})
  const before=structuredClone(m.design)
  let obj=m.item
  for(let i=0;i<100;i++) obj=moveItem(obj,{x:i*.01,z:i*.005},m.design.room.vertices)
  m.edit({type:'UpdateObject',payload:{position:obj.position}})
  m.edit({type:'Undo'})
  assert.deepEqual(m.design,before)
  m.edit({type:'Undo'})
  m.edit({type:'Undo'})
  assert.deepEqual(m.design.fixtures,[window])
})
test('accelerated walking cannot cross sloping walls, and elliptical furniture respects its rotation',()=>{
  const poly=polygon([[-3,-2],[3,-2],[0,3]])
  const h={...itemFor('cylinder'),width:1.2,depth:.4,rotation:23}
  for(const shape of [h,walker,itemFor('chair')]) {
    const start={x:0,z:0}
    for(let i=0;i<60;i++) {
      const p=sweep(shape,start,{x:Math.cos(i)*90,z:Math.sin(i)*90},poly)
      assert.ok(fits(shape,p,poly))
      const reversed=sweep(shape,p,start,poly)
      assert.ok(Math.hypot(reversed.x,reversed.z)<1e-5)
    }
  }
})
