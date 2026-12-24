import test from 'node:test'
import assert from 'node:assert/strict'
import { beginDraft, editDraft } from '../src/planner/draftHistory.ts'
import { adjustWindow, transferWindow, wallAt, wallDelta } from '../src/planner/windowEdit.ts'
import { template, frame } from '../src/planner/polygon.ts'
import { Planner } from '../src/planner/model.ts'

test('draft insert, move and delete undo and redo separately and leave the source untouched',()=>{
  const original=template('rectangle')
  const added=editDraft(beginDraft(original),{type:'insert',index:3,id:'new'})
  assert.equal(added.current.selected,'new')
  const moved=editDraft(added,{type:'move',vertex:{id:'new',x:-1.25,z:1}})
  const removed=editDraft(moved,{type:'remove'})
  assert.deepEqual(removed.current.vertices,original)
  assert.equal(removed.past.length,3)
  const back=editDraft(removed,{type:'undo'})
  assert.deepEqual(back.current,moved.current)
  assert.deepEqual(editDraft(back,{type:'redo'}).current,removed.current)
  const twice=editDraft(back,{type:'undo'})
  assert.deepEqual(twice.current,added.current)
  assert.equal(editDraft(twice,{type:'remove'}).future.length,0)
  assert.deepEqual(original,template('rectangle'))
})

test('draft selection does not affect history, three corners stay, history limited to 30',()=>{
  let draft=beginDraft(template('square'))
  draft=editDraft(draft,{type:'select',id:'v2'})
  assert.equal(draft.past.length,0)
  draft=editDraft(draft,{type:'remove'})
  assert.equal(draft.current.vertices.length,3)
  assert.equal(editDraft(draft,{type:'remove'}),draft)
  for(let i=0;i<40;i++) draft=editDraft(draft,{type:'move',vertex:{id:draft.current.selected,x:i,z:2}})
  assert.equal(draft.past.length,30)
})

function scene(){
  const m=new Planner()
  m.edit({type:'CreateRoom',payload:{}})
  m.edit({type:'AddFixture',payload:'window'})
  const f=m.fixture
  const wall=m.design.walls.find(w=>w.id===f.wallId)
  const change=(tool,along,up,fixtures=[f])=>adjustWindow(f,wall,fixtures,2.4,tool,along,up)
  return {m,f,wall,change}
}

test('3D window drag respects ceiling, floor, wall ends and other openings',()=>{
  const {f,wall,change}=scene()
  const high=change('window-move',10,20)
  assert.equal(high.bottomHeight,2.4-f.height)
  assert.equal(high.offset,frame(wall).length-f.width/2)
  const low=change('window-move',-30,-3)
  assert.equal(low.bottomHeight,0)
  assert.equal(low.offset,f.width/2)
  assert.equal(low.height,f.height)
  assert.equal(change('window-move',0,-.6,[f,{...f,id:'other',height:.5,bottomHeight:0}]),undefined)
})

test('top and bottom handles anchor opposite edges and commit one undoable change',()=>{
  const {m,f,change}=scene()
  const taller=change('window-top',1,.2)
  assert.equal(taller.height,1.4)
  assert.equal(taller.bottomHeight,f.bottomHeight)
  const bottom=change('window-bottom',1,-.3)
  assert.ok(Math.abs(bottom.bottomHeight+bottom.height-f.bottomHeight-f.height)<1e-7)
  assert.equal(bottom.offset,f.offset)
  assert.ok(change('window-bottom',0,10).height>0)
  assert.equal(change('window-top',0,-10).height,.01)
  const version=m.version
  m.edit({type:'UpdateFixture',payload:{bottomHeight:bottom.bottomHeight,height:bottom.height}})
  assert.equal(m.version,version+1)
  m.edit({type:'Undo'})
  assert.deepEqual(m.fixture,f)
  m.edit({type:'Redo'})
  assert.deepEqual(m.fixture,bottom)
})

test('window drag follows a projected inclined wall and tolerates an edge-on view',()=>{
  const projection={alongX:-75,alongY:15,verticalY:-50}
  assert.deepEqual(wallDelta('window-move',projection,-75,-10),{along:1,vertical:.5})
  assert.deepEqual(wallDelta('window-top',projection,-75,-25),{along:0,vertical:.5})
  assert.deepEqual(wallDelta('window-move',{...projection,alongX:.001},400,-25),{along:0,vertical:.5})
})

test('3D walls accept drops on the face and cutaway floor edge, including sloping walls',()=>{
  const {m,wall}=scene()
  const source={wall,x:100,y:200,dx:300,dy:90,rise:140,depth:.5,depthDelta:.1}
  const front={...source,wall:m.design.walls[0],y:440,rise:0}
  const targets=[source,front]
  assert.equal(wallAt(targets,250,115,16).offset,3)
  assert.equal(wallAt(targets,250,115,16).wall,wall)
  assert.equal(wallAt(targets,250,470,16).wall,front.wall)
  assert.equal(wallAt(targets,250,395,16),undefined)
  assert.equal(wallAt(targets,250,85,16),undefined)
  const closer={...source,wall:front.wall,depth:.1}
  assert.equal(wallAt([source,closer],250,115,16).wall,front.wall)
  const vertical={...front,dx:0,dy:-300}
  assert.equal(wallAt([vertical],116,290,26).offset,3)
})

test('window transfer keeps dimensions and sill, finds closest gap and rejects occupied or short walls',()=>{
  const {m,f}=scene()
  const other=m.design.walls[1]
  const blocker={...f,id:'taken',wallId:other.id,width:1,offset:2}
  const moved=transferWindow(f,other,[f,blocker],2.1)
  assert.deepEqual(moved,{...f,wallId:other.id,offset:3.25})
  assert.equal(transferWindow(f,other,[{...blocker,width:4}],2),undefined)
  assert.equal(transferWindow({...f,width:5},other,[],2),undefined)
  assert.equal(transferWindow(f,other,[],0).offset,.75)
  assert.equal(transferWindow(f,other,[{...blocker,height:.4,bottomHeight:0}],2).offset,2)
  assert.deepEqual(m.fixture,f)
})

test('changing the window wall from properties corrects an out-of-range center in a single undo step',()=>{
  const {m}=scene()
  m.edit({type:'UpdateFixture',payload:{offset:5.2,bottomHeight:.3}})
  const before=m.fixture
  const wallId=m.design.walls[1].id
  m.edit({type:'UpdateFixture',payload:{wallId}})
  assert.deepEqual(m.fixture,{...before,wallId,offset:3.25})
  m.edit({type:'Undo'})
  assert.deepEqual(m.fixture,before)
  m.edit({type:'Redo'})
  assert.equal(m.fixture.wallId,wallId)
})
