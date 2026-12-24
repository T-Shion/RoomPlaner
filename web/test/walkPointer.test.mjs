import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { mount } from '../src/planner/engine.ts'
import { Cameras } from '../src/planner/camera.ts'
import { PlannerBridge } from '../src/planner/bridge.ts'

// Exercise the actual engine listeners without a GPU or browser pointer-lock permission.
function setup(t, from='orbit', locked=true) {
  const canvas=Object.assign(new EventTarget(),{
    style:{},focus(){},setPointerCapture(){},hasPointerCapture(){return false},
    requestPointerLock(){setLock(canvas)}
  })
  const doc=Object.assign(new EventTarget(),{
    pointerLockElement:null,exitPointerLock(){setLock(null)}
  })
  const win=new EventTarget()
  const globals={
    window:win,document:doc,HTMLInputElement:class {},HTMLSelectElement:class {},
    ResizeObserver:class {observe(){} disconnect(){}},
    requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}
  }
  const saved=Object.getOwnPropertyDescriptors(globalThis)
  Object.assign(globalThis,globals)
  const cameras=new Cameras()
  const bridge=new PlannerBridge(()=>{})
  let model
  const dispose=mount(canvas,bridge,(_,planner)=>{
    model=planner
    return {cameras,project:(x,y)=>({x:x*.01,z:y*.01}),wallProjection:()=>({verticalY:-100}),pick:()=>planner.item?.id??"",previewItem(){},previewItems(){},range:()=>planner.design.objects.map(o=>o.id),dispose(){}}
  })
  t.after(()=>{
    dispose()
    for(const k of Object.keys(globals)) {
      if(saved[k]) Object.defineProperty(globalThis,k,saved[k])
      else delete globalThis[k]
    }
  })
  function emit(el,name,fields={}) {
    return el.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),fields))
  }
  function setLock(element) {
    doc.pointerLockElement=element
    emit(doc,'pointerlockchange')
  }
  const send=(type,payload)=>assert.equal(bridge.send({type,payload}),true)
  send('CreateRoom',{})
  send('SetView',from)
  send('SetView','walk')
  if(locked) {
    send('LockPointer')
    assert.equal(doc.pointerLockElement,canvas)
  }
  const esc=(repeat=false)=>emit(win,'keydown',{code:'Escape',repeat})
  const release=()=>emit(win,'keyup',{code:'Escape'})
  return {canvas,doc,model,cameras,send,emit,esc,release}
}

test('the scene follows dragging before and after lock, while a locked mouse steers the camera',t=>{
  const {canvas,doc,model,cameras,send,emit,esc}=setup(t,'orbit',false)
  const start={...cameras.feet}
  const eye=()=>cameras.apply('walk',model.design.room,false)
  const landmark=new Vector3(0,0,0).unproject(eye())
  const screen=()=>landmark.clone().project(eye())
  function drag(dx,dy) {
    const p={pointerId:1,button:0,isPrimary:true,clientX:200,clientY:150}
    emit(canvas,'pointerdown',p)
    emit(canvas,'pointermove',{...p,clientX:200+dx,clientY:150+dy})
    emit(canvas,'pointerup',{...p,clientX:200+dx,clientY:150+dy})
  }
  // Screen-space Y in Three.js is positive upwards.
  drag(60,-30)
  const rightUp=screen()
  assert.ok(rightUp.x>0 && rightUp.y>0,'dragging right and up moves the landmark right and up')
  drag(-60,30)
  assert.ok(Math.hypot(screen().x,screen().y)<1e-8)
  send('LockPointer')
  emit(doc,'mousemove',{movementX:60,movementY:-30})
  const leftDown=screen()
  assert.ok(leftDown.x<0 && leftDown.y<0,'while locked the camera turns right and up')
  esc()
  drag(-60,30)
  const after=screen()
  assert.ok(after.x<leftDown.x && after.y<leftDown.y,'dragging after unlocking moves the landmark left and down')
  assert.deepEqual(cameras.feet,start)
  assert.equal(model.view,'walk')
})

test('Escape releases only the mouse, preserving the walking camera until a second press',t=>{
  const {canvas,doc,model,cameras,emit,esc,release}=setup(t,'plan')
  cameras.walk(new Set(['KeyW']),.5,model.design.room)
  emit(doc,'mousemove',{movementX:40,movementY:20})
  const before=structuredClone({feet:cameras.feet,yaw:cameras.yaw,pitch:cameras.pitch})
  esc()
  assert.equal(doc.pointerLockElement,null)
  esc(true)
  assert.equal(model.view,'walk')
  assert.deepEqual({feet:cameras.feet,yaw:cameras.yaw,pitch:cameras.pitch},before)
  release()
  const pointer={pointerId:1,button:0,isPrimary:true,clientX:30,clientY:20}
  emit(canvas,'pointerdown',pointer)
  emit(canvas,'pointerup',{...pointer,clientX:95})
  assert.notEqual(cameras.yaw,before.yaw)
  esc()
  assert.equal(model.view,'plan')
})

test('locked shortcuts adjust eye level and lighting, and release stops the shortcuts',t=>{
  const {model,emit,esc}=setup(t)
  const key=code=>emit(window,'keydown',{code})
  key('ArrowDown')
  assert.equal(model.eyeHeight,1.45)
  key('ArrowUp')
  assert.equal(model.eyeHeight,1.5)
  key('KeyL')
  assert.equal(model.lighting.indoor,true)
  esc()
  key('ArrowDown')
  key('KeyL')
  assert.equal(model.eyeHeight,1.5)
  assert.equal(model.lighting.indoor,true)
  assert.equal(model.snapshot().canUndo,false)
})

test('Escape leaving fullscreen keeps the walking camera active until another Escape',t=>{
  const {doc,canvas,model,emit,esc,release}=setup(t,'orbit',false)
  doc.fullscreenElement=canvas
  esc()
  assert.equal(model.view,'walk')
  doc.fullscreenElement=null
  emit(doc,'fullscreenchange')
  esc()
  assert.equal(model.view,'walk')
  release()
  esc()
  assert.equal(model.view,'orbit')
})

test('browser-initiated unlock does not exit on the same Escape or its repeats',t=>{
  const {doc,model,esc,release}=setup(t)
  doc.exitPointerLock()
  esc()
  esc(true)
  assert.equal(model.view,'walk')
  release()
  esc()
  assert.equal(model.view,'orbit')
})

test('right click unlocks, allows relocking and leaves the exit button usable',t=>{
  const {canvas,doc,model,emit,send}=setup(t)
  emit(doc,'mousedown',{button:0})
  assert.equal(doc.pointerLockElement,canvas)
  for(let i=0;i<2;i++) {
    if(i) send('LockPointer')
    assert.equal(doc.pointerLockElement,canvas)
    emit(doc,'mousedown',{button:2})
    assert.equal(doc.pointerLockElement,null)
    assert.equal(model.view,'walk')
    assert.equal(emit(doc,'contextmenu'),false)
    emit(doc,'mousedown',{button:2})
    assert.equal(emit(doc,'contextmenu'),true)
  }
  send('ExitWalk')
  assert.equal(model.view,'orbit')
  assert.equal(model.snapshot().canUndo,false)
})

import { MobileQuality } from '../src/planner/mobileQuality.ts'

test('marquee, drag, single click and touch hold use distinct selection gestures',async t=>{
  const env=setup(t,'orbit',false)
  const {send,emit,canvas,doc,model}=env
  doc.createElement=()=>({style:{},remove(){}})
  doc.body={append(){}}
  send('ExitWalk')
  send('AddObject','chair')
  send('AddObject','table')
  send('Select','')
  function mouse(shiftKey,dx){
    const p={pointerId:1,button:0,isPrimary:true,pointerType:'mouse',shiftKey,clientX:20,clientY:20}
    emit(canvas,'pointerdown',p)
    if(dx)emit(canvas,'pointermove',{...p,clientX:20+dx})
    emit(canvas,'pointerup',{...p,clientX:20+dx})
  }
  mouse(true,160)
  assert.equal(model.members.length,2)
  mouse(false,10)
  assert.equal(model.members.length,2)
  mouse(false,0)
  assert.equal(model.members.length,1)
  finger(env,'down',1,100,100)
  await new Promise(resolve=>setTimeout(resolve,530))
  finger(env,'up',1,100,100)
  assert.ok(model.multi)
  finger(env,'down',1,100,100)
  finger(env,'up',1,100,100)
  assert.equal(model.members.length,0)
})

function finger({canvas,emit},type,id,x,y){
  emit(canvas,'pointer'+type,{pointerId:id,button:0,pointerType:'touch',isPrimary:id===1,clientX:x,clientY:y})
}

for(const view of ['orbit','plan']) test(view+' pinch cancels item preview, only 3D twists',t=>{
  const env=setup(t,view,false)
  const {send,cameras,model}=env
  send('ExitWalk')
  send('AddObject','chair')
  const start={...model.item.position},zoom=cameras.zoom,angle=cameras.azimuth
  finger(env,'down',1,100,100)
  finger(env,'move',1,120,100)
  finger(env,'down',2,220,100)
  finger(env,'move',2,120,300)
  assert.equal(cameras.zoom,zoom*2)
  assert.equal(cameras.azimuth,angle+(view==='orbit'?90:0))
  finger(env,'cancel',2,120,300)
  finger(env,'move',1,150,100)
  finger(env,'up',1,150,100)
  assert.deepEqual(model.item.position,start)
  finger(env,'down',1,100,100)
  finger(env,'up',1,140,100)
  assert.notDeepEqual(model.item.position,start)
})

test('second finger can look while walking',t=>{
  const env=setup(t,'orbit',false)
  const before=env.cameras.yaw
  env.send('WalkKeys',['KeyW'])
  finger(env,'down',2,200,100)
  finger(env,'move',2,250,100)
  env.send('WalkKeys',[])
  finger(env,'up',2,250,100)
  assert.notEqual(env.cameras.yaw,before)
  env.send('ExitWalk')
})

test('mobile resolution ignores idle gaps, drops under load and recovers gradually',()=>{
  const quality=new MobileQuality()
  const ratio=()=>quality.ratio(390,700,3)
  assert.equal(ratio(),1.5)
  assert.ok(quality.ratio(1500,1200,2)**2*1500*1200<=1100001)
  let now=0
  const run=(n,ms)=>{for(let i=0;i<n;i++)quality.sample(now+=ms)}
  run(30,500)
  assert.equal(ratio(),1.5)
  run(40,40)
  assert.equal(ratio(),.96)
  run(199,16)
  assert.equal(ratio(),.96)
  run(201,16)
  assert.equal(ratio(),1.5)
})

import { uid } from '../src/planner/polygon.ts'

test('LAN preview can create distinct IDs without randomUUID',t=>{
  const original=Object.getOwnPropertyDescriptor(globalThis,'crypto')
  const getRandomValues=crypto.getRandomValues.bind(crypto)
  Object.defineProperty(globalThis,'crypto',{configurable:true,value:{getRandomValues}})
  t.after(()=>Object.defineProperty(globalThis,'crypto',original))
  const ids=new Set(Array.from({length:100},()=>uid()))
  assert.equal(ids.size,100)
  for(const id of ids)assert.match(id,/^[a-f0-9]{32}$/)
})

test('mobile furniture drag isolates movement, lift and rotation and resets tools',t=>{
  const env=setup(t,'orbit',false)
  const {send,model}=env
  send('ExitWalk')
  model.mobileTool='move'
  send('AddObject','chair')
  const drag=(x,y)=>{
    finger(env,'down',1,100,100)
    finger(env,'move',1,x,y)
    finger(env,'up',1,x,y)
  }
  const initial=structuredClone(model.item)
  drag(118,120)
  const moved=structuredClone(model.item)
  assert.notDeepEqual(moved.position,initial.position)
  assert.equal(moved.position.y,initial.position.y)
  assert.deepEqual({...moved,position:initial.position},initial)
  send('MobileTool','size')
  drag(145,135)
  assert.deepEqual(model.item,moved)
  send('MobileTool','lift')
  drag(140,80)
  assert.deepEqual(model.item,{...moved,position:{...moved.position,y:.2}})
  send('MobileTool','rotate')
  drag(140,65)
  assert.equal(model.item.rotation,moved.rotation+30)
  send('SetView','plan')
  assert.equal(model.mobileTool,'move')
  send('MobileTool','size')
  send('AddObject','sofa')
  assert.equal(model.mobileTool,'move')
})
