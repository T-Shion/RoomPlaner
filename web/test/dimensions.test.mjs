import test from 'node:test'
import assert from 'node:assert/strict'
import { area, distance, next, template, makeRoom } from '../src/planner/polygon.ts'
import { labelPositions, resizeEdge, tatamiSize } from '../src/planner/edgeEdit.ts'
import { adjustItem, corner } from '../src/planner/itemEdit.ts'
import { Planner } from '../src/planner/model.ts'
import { beginDraft, editDraft } from '../src/planner/draftHistory.ts'
import { fits } from '../src/planner/collision.ts'
import { itemFor, library } from '../src/planner/catalog.ts'
import { objectMesh } from '../src/planner/meshes.ts'

function room(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  return m
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const lengths=poly=>poly.map((p,i)=>distance(p,next(poly,i)))

test('floor dimensions avoid the selected furniture controls in a narrow viewport',()=>{
  const points=[{x:50,y:345},{x:380,y:476},{x:518,y:330},{x:188,y:199}]
  const avoid=[{x:109,y:241},{x:188,y:241},{x:96,y:292},{x:51,y:338},{x:114,y:382}]
  const labels=labelPositions(points,false,{w:574,h:606,avoid})
  assert.equal(labels.length,4)
  for(const label of labels) {
    for(const g of avoid) assert.ok(Math.abs(g.x-label.x)>=90 || Math.abs(g.y-label.y)>=31)
    assert.ok(label.x>=47 && label.x<=527 && label.y>=73 && label.y<=524)
  }
})

test('direct length edit changes actual area without rescaling the other dimension',()=>{
  const m=room()
  const id=m.design.walls[0].id
  m.edit({type:'ResizeEdge',payload:{wallId:id,length:5}})
  assert.deepEqual(lengths(m.design.room.vertices),[5,4,5,4])
  close(m.design.room.floorArea,20)
  assert.equal(m.design.room.shape,'custom')
  m.edit({type:'Undo'})
  close(m.design.room.floorArea,24)
  m.edit({type:'Redo'})
  m.edit({type:'UpdateRoom',payload:{floorArea:8*tatamiSize}})
  close(area(m.design.room.vertices),12.96)
  assert.equal(m.design.walls[0].id,id)
})

test('L-shaped and diagonal edges change in their own direction and keep vertex IDs',()=>{
  const l=template('ell')
  const changed=resizeEdge(l,0,3)
  assert.deepEqual(lengths(changed),[3,2,3,2,6,4])
  const triangle=l.slice(0,3)
  const result=resizeEdge(triangle,2,4)
  close(lengths(result)[2],4)
  assert.deepEqual(result.map(v=>v.id),triangle.map(v=>v.id))
  for(const n of [0,-1,Infinity,NaN]) assert.throws(()=>resizeEdge(l,1,n))
  assert.throws(()=>resizeEdge(l,1,4))
})

test('incompatible edge edits do not alter objects, wall fixtures or history',()=>{
  const m=room()
  m.edit({type:'AddObject',payload:'sofa'})
  m.edit({type:'AddFixture',payload:'window'})
  const before=structuredClone(m.snapshot())
  assert.throws(()=>m.edit({type:'ResizeEdge',payload:{wallId:m.design.walls[0].id,length:1}}))
  assert.deepEqual(m.snapshot(),before)
})

test('draft Undo and Redo preserve the area of an explicit edge edit',()=>{
  const start=beginDraft(template('rectangle'))
  const vertices=resizeEdge(start.current.vertices,1,5)
  const edited=editDraft(start,{type:'resize',vertices,floorArea:area(vertices)})
  const undo=editDraft(edited,{type:'undo'})
  assert.deepEqual(undo.current,start.current)
  assert.equal(editDraft(undo,{type:'redo'}).current.floorArea,30)
})

test('resize in local axes keeps the opposite corner fixed and respects room boundaries',()=>{
  const r=makeRoom({})
  for(const rotation of [0,37,90]) {
    const start={...itemFor('sofa'),rotation}
    const fixed=corner(start,-1,-1)
    for(const delta of [{x:.2,z:.2},{x:20,z:20},{x:-50,z:-40}]) {
      const item=adjustItem(start,'corner-ne',delta,0,r)
      const p=corner(item,-1,-1)
      close(p.x,fixed.x)
      close(p.z,fixed.z)
      assert.ok(fits(item,item.position,r.vertices))
      assert.ok(item.width>0 && item.depth>0)
    }
  }
})

test('height and lift are separate and stop at the floor and ceiling',()=>{
  const r=makeRoom({}), sofa=itemFor('sofa')
  const up=adjustItem(sofa,'lift',{},8,r)
  close(up.position.y,1.55)
  close(up.height,sofa.height)
  const short=adjustItem(up,'height',{},-.25,r)
  close(short.position.y,1.55)
  close(short.height,.6)
  close(adjustItem(short,'lift',{},-4,r).position.y,0)
  close(adjustItem(short,'height',{},6,r).height,.85)
})

test('consecutive items and duplicates seek space, intentional overlap stays allowed',()=>{
  const m=room()
  for(let i=0;i<4;i++) m.edit({type:'AddObject',payload:'sofa'})
  m.edit({type:'Duplicate'})
  for(const [i,a] of m.design.objects.entries()) for(const b of m.design.objects.slice(0,i)) {
    assert.ok(Math.abs(a.position.x-b.position.x)>=a.width-1e-6 ||
      Math.abs(a.position.z-b.position.z)>=a.depth-1e-6)
  }
  const p=m.design.objects[0].position
  m.edit({type:'UpdateObject',payload:{position:p}})
  assert.deepEqual(m.item.position,p)
})

test('color selection tints every component of each model, including trim and cushions',()=>{
  for(const id of Object.keys(library)) {
    const mesh=objectMesh({...itemFor(id),color:'#e00000'})
    const colors=mesh.geometry.attributes.color
    for(let i=0;i<colors.count;i++) {
      assert.ok(colors.getX(i)>colors.getY(i) && colors.getX(i)>colors.getZ(i),id)
    }
    mesh.geometry.dispose()
    mesh.material.dispose()
  }
})
