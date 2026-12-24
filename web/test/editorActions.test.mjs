import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Planner,restoreDesign} from '../src/planner/model.ts'
import {frame} from '../src/planner/polygon.ts'
import {fixtureFits} from '../src/planner/collision.ts'
import {span} from '../src/planner/art.ts'

function editor(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{wallColor:'#776655'}})
  return m
}
test('clipboard retains independent box colour, lock safety and history',()=>{
  const m=editor()
  m.edit({type:'AddObject',payload:'box'})
  const box=m.item
  assert.equal(box.color,'#776655')
  m.edit({type:'Copy'})
  m.edit({type:'UpdateObject',payload:{color:'#123456'}})
  m.edit({type:'Paste'})
  assert.notEqual(m.item.id,box.id)
  assert.equal(m.item.color,box.color)
  m.edit({type:'LockObject',payload:true})
  assert.throws(()=>m.edit({type:'Cut'}))
  m.edit({type:'LockObject',payload:false})
  m.edit({type:'Cut'})
  assert.equal(m.design.objects.length,1)
  m.edit({type:'Undo'})
  assert.equal(m.design.objects.length,2)
  m.edit({type:'Redo'})
  m.edit({type:'Paste'})
  assert.equal(m.design.objects.length,2)
})
test('art follows its wall after resizing, transfer, paste and reopening',()=>{
  const m=editor()
  m.edit({type:'AddFixture',payload:'window',treatment:'J04'})
  m.edit({type:'Copy'})
  m.edit({type:'Paste'})
  assert.equal(m.fixture.treatment,'J04')
  for(const id of ['poster','landscape','M05','M06']){
    m.edit({type:'AddObject',payload:id})
    assert.ok(m.item.mount)
  }
  const wall=m.design.walls.find(w=>w.id!==m.item.mount.wallId)
  m.edit({type:'UpdateObject',payload:{mount:{wallId:wall.id,offset:0}}})
  m.edit({type:'UpdateObject',payload:{depth:.09}})
  assert.equal(m.item.mount.wallId,wall.id)
  m.edit({type:'Copy'})
  m.edit({type:'Paste'})
  const d=restoreDesign(JSON.parse(JSON.stringify(m.design)))
  for(const o of d.objects){
    const w=d.walls.find(w=>w.id===o.mount.wallId)
    const p=frame(w).point(o.mount.offset)
    assert.ok(Math.abs(Math.hypot(o.position.x-p.x,o.position.z-p.z)-o.depth/2)<1e-6)
    assert.ok(fixtureFits(span(o),w,[...d.fixtures,...d.objects.map(span)]))
  }
})
