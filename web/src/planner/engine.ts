import type { PlannerBridge } from './bridge.ts'
import { hang, occupied, span } from './art.ts'
import {selectable,transformSet} from './selection.ts'
import { Planner } from './model.ts'
import { adjustItem, isItemTool, type ItemTool } from './itemEdit.ts'
import { createStage } from './stage.ts'
import { add, sub, frame, dot, clamp } from './polygon.ts'
import { attach, fits, moveItem } from './collision.ts'
import { check, message, type Fixture, type Item, type Point, type View, type Wall } from './types.ts'
import { adjustWindow, transferWindow, wallAt, wallDelta, type WallProjection, type WallTarget, type WindowTool } from './windowEdit.ts'

type Drag = {
  batch?:{x?:number,z?:number,angle?:number,y?:number}, box?:HTMLDivElement,
  id:number, mode:'range'|'measure'|'pan'|'orbit'|'move'|'turn'|'wall'|'look'|WindowTool|ItemTool,
  sizeStart?:{y:number,vertical:number},
  menu?:string, clickTarget?:string, windowStart?:{ x:number,y:number,wall:Wall,axes:WallProjection,targets:WallTarget[],grip:number },
  blocked?:boolean,
  prev:Point, offset:Point, x:number, y:number, item?:Item, fixture?:Fixture
}

export function mount(canvas:HTMLCanvasElement,bridge:PlannerBridge,makeStage=createStage) {
  const model=new Planner()
  const mobile=window.matchMedia?.('(max-width:840px), (max-height:540px) and (max-width:1000px), (pointer:coarse) and (hover:none)')
  model.mobileTool=mobile?.matches?'move':null
  const stage=makeStage(canvas,model), cameras=stage.cameras
  const events=new AbortController(), opts={signal:events.signal}
  let drag:Drag|undefined, locked=false, previousView:View='orbit'
  const fingers=new Map<number,{x:number,y:number}>()
  let hold:ReturnType<typeof setTimeout>|undefined
  let gesture=false
  let unlockedAt=-Infinity
  const keys=new Set<string>()
  let loop=0,last=0
  function request() {
    if(!loop) loop=requestAnimationFrame(render)
  }
  function render(now:number) {
    loop=0
    if(model.design && model.view==='walk' && keys.size) {
      cameras.walk(keys,last?Math.min(.08,(now-last)/1000):0,model.design.room)
      last=now
      request()
    } else last=0
    if(drag || gesture || last)stage.sampleFrame(now)
    stage.draw()
  }
  function changeView(next:View) {
    check(['plan','orbit','walk'].includes(next),'表示を選んでください。')
    if(next===model.view) return
    if(next==='walk') {
      cameras.enter(model.design!.room)
      previousView=model.view
      unlockedAt=-Infinity
    } else unlockPointer()
    keys.clear()
    model.multi=false
    model.resetTool()
    model.view=next
    model.panning=false
    canvas.style.cursor=''
    if(next==='walk') canvas.focus({preventScroll:true})
  }

  const post=bridge.connect(()=>model.snapshot(),cmd=>{
    if(cmd.type==='WalkKeys') {
      if(model.view!=='walk') return
      keys.clear()
      for(const code of cmd.payload) keys.add(code)
      request()
      return
    }
    check(!drag && !gesture,'ドラッグを終えてから操作してください。')
    if(cmd.type==='Measure'){
      check(model.design && model.view!=='walk','編集画面で測ってください。')
      if(cmd.payload==='clear')stage.tape.clear()
      else {
        if(!cmd.payload || !model.measure)stage.tape.clear()
        model.measure=cmd.payload
      }
      model.panning=false
      model.resetTool()
      canvas.style.cursor=model.measure?'crosshair':''
      request()
      return
    }
    if(cmd.type==='ExportImage') return exportImage()
    if(model.measure && !['CameraCommand','SetLighting','SetBulb'].includes(cmd.type)){
      stage.tape.clear()
      model.measure=''
      canvas.style.cursor=''
    }
    if(cmd.type==='ExitWalk') {
      if(model.view==='walk') changeView(previousView)
    } else if(cmd.type==='LockPointer') {
      check(model.view==='walk' && canvas.requestPointerLock,'マウスを固定できません。画面をドラッグして見回せます。')
      canvas.focus({preventScroll:true})
      canvas.requestPointerLock()?.catch(()=>{}) // pointerlockerror reports failures, including legacy browsers.
    } else if(cmd.type==='SetView') {
      check(model.design,'部屋を作成してください。')
      changeView(cmd.payload)
    } else if(cmd.type==='CameraCommand') {
      check(model.view!=='walk','室内体験中です。')
      if(cmd.payload==='pan'||cmd.payload==='home')model.resetTool()
      if(cmd.payload==='pan') model.panning=!model.panning
      else {
        cameras.action(cmd.payload)
        if(cmd.payload==='home') model.panning=false
      }
      canvas.style.cursor=model.panning?'move':model.measure?'crosshair':''
    } else {
      model.edit(cmd)
      if(cmd.type==='OpenRoom') { keys.clear(); canvas.style.cursor='' }
      if(cmd.type==='OpenRoom' || cmd.type==='UpdateRoom' || cmd.type==='CreateRoom') cameras.home()
    }
    request()
  })
  function finish(commit:boolean,retainCapture=false) {
    clearTimeout(hold)
    if(!drag) return
    const d=drag
    d.box?.remove()
    if(d.mode==='measure')stage.tape.finish(commit)
    drag=undefined
    if(!retainCapture && canvas.hasPointerCapture(d.id)) canvas.releasePointerCapture(d.id)
    canvas.style.cursor=model.panning?'move':model.measure?'crosshair':''
    try {
      if(commit && d.mode==='range'){
        const ids=d.box?stage.range(d.offset.x,d.offset.z,d.x,d.y):d.clickTarget?[d.clickTarget]:[]
        model.edit({type:d.box?'SelectRange':'ToggleSelection',payload:ids})
        post('SelectionChanged')
      }else if(commit && d.batch){
        model.edit({type:'Transform',payload:d.batch})
        post('StateChanged')
      }else if(commit && d.clickTarget!==undefined && !(d.menu && model.selection.includes(d.menu))) {
        model.edit({type:'Select',payload:d.clickTarget})
        post('SelectionChanged')
      }
      if(commit && d.item) {
        const {position,rotation,width,depth,height}=d.item
        model.edit({type:'UpdateObject',payload:{position,rotation,width,depth,height,...(d.item.mount?{mount:d.item.mount}:{})}})
        post('StateChanged')
      }
      if(commit && d.blocked) post('OperationRejected','この壁には窓が収まる空きがないため、元の位置に戻しました。')
      else if(commit && d.fixture) {
        const {offset,wallId,bottomHeight,height}=d.fixture
        model.edit({type:'UpdateFixture',payload:{offset,wallId,bottomHeight,height}})
        post('StateChanged')
      }
    } catch(e) { post('OperationRejected',message(e)) }
    finally {
      if(d.batch)stage.previewItems()
      if(d.item) stage.previewItem()
      if(d.fixture || d.windowStart) stage.previewFixture()
      request()
    }
  }
  function exit() {
    finish(false)
    if(model.view==='walk') changeView(previousView)
    else model.panning=false
    canvas.style.cursor=''
    post('ViewChanged')
    request()
  }
  function exportImage() {
    check(model.design && !drag,'編集中の操作を終えてから出力してください。')
    const view=model.view
    try {
      stage.draw(true)
      canvas.toBlob(blob=>{
        if(events.signal.aborted) return
        if(!blob) return post('OperationRejected','画像を作成できませんでした。')
        const url=URL.createObjectURL(blob)
        const link=document.createElement('a')
        link.download='madolune-'+view+'.png'
        link.href=url
        link.click()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
        post('ExportCompleted')
      },'image/png')
    } finally { stage.draw() }
  }
  // Unlocking restores the cursor over the previous control. Its context menu
  // can be dispatched outside the canvas, on the same right click.
  let releasingMouse=false
  document.addEventListener('mousedown',e=>{
    releasingMouse=model.view==='walk' && e.button===2 && document.pointerLockElement===canvas
    if(releasingMouse) {
      e.preventDefault()
      unlockPointer()
    }
  },opts)
  document.addEventListener('contextmenu',e=>{
    if(e.target===canvas || releasingMouse) e.preventDefault()
    releasingMouse=false
  },opts)
  // Keep the world point under the moving pinch centre while zooming or twisting.
  function pair(){
    const [a,b]=fingers.values()
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,distance:Math.hypot(b.x-a.x,b.y-a.y),
      angle:Math.atan2(b.y-a.y,b.x-a.x)}
  }
  function releaseFinger(id:number){
    fingers.delete(id)
    if(!fingers.size)gesture=false
  }
  canvas.addEventListener('pointerdown',e=>{
    if(!model.design || e.button>2) return
    if(e.pointerType==='touch' && model.view!=='walk'){
      if(fingers.size>=2 || (drag && !fingers.has(drag.id)))return
      try {canvas.setPointerCapture(e.pointerId)}catch{return}
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      if(fingers.size===2){
        gesture=true
        finish(false,true)
        e.preventDefault()
        return
      }
      if(gesture)return
    }
    if(drag || (!e.isPrimary && e.pointerType!=='touch'))return
    canvas.focus({preventScroll:true})
    const p=stage.project(e.clientX,e.clientY)
    const offset={x:0,z:0}
    let mode:Drag['mode']
    let clickTarget:string|undefined, windowStart:Drag['windowStart']
    if(model.view==='walk') {
      if(locked || e.button!==0) return
      mode='look'
    } else if(e.button===1 || (model.panning && e.button===0)) mode='pan'
    else if(model.measure && e.button===0)mode='measure'
    else if(e.button===2) {
      const hit=stage.pick(false,true)
      if(model.view!=='orbit' && (!hit || hit==='room'))return
      if(hit && hit!=='room' && !model.measure)clickTarget=hit
      mode=model.view==='plan'?'pan':'orbit'
    } else {
      if(!p) return
      const additive=e.shiftKey||e.ctrlKey||e.metaKey||model.multi
      const id=stage.pick(e.pointerType==='touch',additive)
      if(additive){
        mode='range'
        clickTarget=id
        offset.x=e.clientX;offset.z=e.clientY
      } else if(!id || id==='room') {
        // A click selects the room or clears selection. A drag keeps selection intact.
        mode=!id && model.view==='orbit' && e.pointerType==='mouse'?'orbit':'pan'
        clickTarget=id
      } else if(isItemTool(id) && model.item) {
        mode=id
      } else if(id==='rotate' && model.item) {
        mode='turn'
        offset.x=Math.atan2(p.z-model.item.position.z,p.x-model.item.position.x)
      } else {
        const handle=id==='window-top'||id==='window-bottom'
        if(!handle) {
          if(!model.selection.includes(id) && !(model.individual && id===model.selected))
            model.edit({type:'Select',payload:id})
          post('SelectionChanged')
          request()
        }
        if(model.item) {
          if(model.members.some(o=>o.isLocked)||model.item.isLocked || model.mobileTool==='size')return
          if(model.item.mount){
            const wall=model.design.walls.find(w=>w.id===model.item!.mount!.wallId)!
            mode='window-move'
            windowStart={x:e.clientX,y:e.clientY,wall,axes:stage.wallProjection(wall),
              targets:stage.wallTargets(model.design),grip:dot(sub(frame(wall).point(model.item.mount.offset),p),frame(wall).dir)}
          } else if(model.mobileTool==='rotate'){
            mode='turn'
            offset.x=e.clientX
          } else if(model.mobileTool==='lift')mode='lift'
          else {
            mode='move'
            if(model.selection.length>1)clickTarget=id
            Object.assign(offset,sub(model.item.position,p))
          }
        } else if(model.fixture) {
          const wall=model.design.walls.find(w=>w.id===model.fixture!.wallId)!
          if(model.fixture.type==='window') {
            mode=handle?id:'window-move'
            const {dir,point}=frame(wall)
            windowStart={x:e.clientX,y:e.clientY,wall,axes:stage.wallProjection(wall),
              targets:stage.wallTargets(model.design),grip:dot(sub(point(model.fixture.offset),p),dir)}
          } else {
            mode='wall'
            Object.assign(offset,sub(frame(wall).point(model.fixture.offset),p))
          }
        } else return
      }
    }
    e.preventDefault()
    drag={id:e.pointerId,mode,prev:p??offset,offset,x:e.clientX,y:e.clientY,clickTarget,windowStart}
    if(e.pointerType==='touch' && mode==='move' && model.item && selectable(model.item)){
      hold=setTimeout(()=>{
        if(drag?.id!==e.pointerId || gesture)return
        finish(false,true)
        model.edit({type:'MultiMode'})
        post('SelectionChanged')
        request()
      },480)
    }
    if(e.button===2)drag.menu=clickTarget
    if(isItemTool(mode)) drag.sizeStart={y:e.clientY,
      vertical:Math.min(-12,stage.wallProjection(model.design.walls[0]).verticalY)}
    try { canvas.setPointerCapture(e.pointerId) }
    catch { drag=undefined; return }
    if(mode==='measure'){
      stage.measureAt(e.clientX,e.clientY,true,e.pointerType==='touch')
      request()
    }
    canvas.style.cursor=mode==='window-top'||mode==='window-bottom'||mode==='height'||mode==='lift'?'ns-resize':'grabbing'
  },opts)

  function update(e:PointerEvent) {
    const d=drag, design=model.design
    if(!design) return
    if(fingers.has(e.pointerId)){
      const old=fingers.size===2?pair():null
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
      if(gesture){
        if(!old)return
        const now=pair()
        if(old.distance<10||now.distance<10)return
        const anchor=stage.project(old.x,old.y)
        cameras.zoom=clamp(cameras.zoom*now.distance/old.distance,.25,12)
        if(model.view==='orbit'){
          const turn=now.angle-old.angle
          cameras.azimuth=(cameras.azimuth+Math.atan2(Math.sin(turn),Math.cos(turn))*180/Math.PI)%360
        }
        cameras.apply(model.view,design.room,false)
        const current=stage.project(now.x,now.y)
        if(anchor && current)cameras.pan=add(cameras.pan,sub(anchor,current))
        cameras.apply(model.view,design.room,false)
        request()
        return
      }
    }
    if(!d) {
      if(e.pointerType==='touch'||model.measure)return
      if(model.view!=='walk' && !model.panning && stage.project(e.clientX,e.clientY)) {
        const key=stage.pickHandle()
        canvas.style.cursor=key==='rotate'?'crosshair':
          key==='window-top'||key==='window-bottom'||key==='height'||key==='lift'?'ns-resize':
          isItemTool(key)?'nwse-resize':'grab'
      }
      return
    }
    if(e.pointerId!==d.id) return
    const dx=e.clientX-d.x,dy=e.clientY-d.y
    if(!dx && !dy) return
    if(e.pointerType==='touch' && d.mode!=='look' && !d.item && !d.fixture && Math.hypot(dx,dy)<4 && d.mode!=='pan') return
    if(d.mode==='range'){
      if(!d.box && Math.hypot(dx,dy)<5)return
      if(e.pointerType==='touch'){d.clickTarget=undefined;return}
      if(!d.box){
        d.box=document.createElement('div')
        d.box.className='selectBox'
        document.body.append(d.box)
      }
      d.x=e.clientX;d.y=e.clientY
      Object.assign(d.box.style,{left:Math.min(d.offset.x,d.x)+'px',top:Math.min(d.offset.z,d.y)+'px',
        width:Math.abs(d.offset.x-d.x)+'px',height:Math.abs(d.offset.z-d.y)+'px'})
      return
    }
    clearTimeout(hold)
    if(d.clickTarget!==undefined) {
      if(Math.hypot(dx,dy)<4) return
      d.clickTarget=undefined
    }
    d.x=e.clientX
    d.y=e.clientY
    if(d.mode==='measure')stage.measureAt(d.x,d.y,false,e.pointerType==='touch')
    else if(d.mode==='look') {
      // Drag the scene with the cursor. Pointer lock steers the camera directly.
      const speed=e.pointerType==='touch'?1.45:1
      if(!locked) cameras.look(-dx*speed,-dy*speed)
    } else if(d.mode==='orbit') cameras.orbit(dx,dy)
    else if(d.windowStart && model.item?.mount){
      const {x,y,wall,axes,targets,grip}=d.windowStart
      const obj=model.item,start=span(obj),plan=model.view==='plan'
      const target=wallAt(targets,d.x,d.y,plan?26:22)
      const {along,vertical}=wallDelta('window-move',axes,d.x-x,d.y-y)
      const dest=target?.wall??wall
      const f=target && (plan || dest!==wall)?
        transferWindow(start,dest,occupied(design),Math.round((target.offset+(dest===wall?grip:0))*100)/100):
        plan?undefined:adjustWindow(start,wall,occupied(design),design.room.ceilingHeight,'window-move',along,vertical)
      d.item=f?hang(obj,dest,f.offset,f.bottomHeight):undefined
      stage.previewItem(d.item)
    }
    else if(d.windowStart && model.fixture &&
        (d.mode==='window-move' || d.mode==='window-top' || d.mode==='window-bottom')) {
      const {x,y,wall,axes,targets,grip}=d.windowStart
      const moving=d.mode==='window-move', plan=model.view==='plan'
      const start=model.fixture
      if(Math.hypot(d.x-x,d.y-y)<3) {
        d.blocked=false
        d.fixture=undefined
        stage.previewFixture()
        request()
        return
      }
      const target=moving?wallAt(targets,d.x,d.y,plan?26:22):undefined
      const {along,vertical}=wallDelta(d.mode,axes,d.x-x,d.y-y)
      d.blocked=false
      if(target && (plan || target.wall!==wall)) {
        const offset=target.offset+(target.wall===wall?grip:0)
        d.fixture=transferWindow(start,target.wall,occupied(design),Math.round(offset*100)/100)
        d.blocked=!d.fixture
      } else if(!plan) {
        const f=adjustWindow(start,wall,occupied(design),design.room.ceilingHeight,d.mode,along,vertical)
        if(f || d.fixture?.wallId!==wall.id) d.fixture=f
      } else d.fixture=undefined
      stage.previewFixture(d.fixture??start,moving?target?.wall??wall:undefined,d.blocked)
    }
    else {
      const p=stage.project(d.x,d.y)
      if(!p) return
      const obj=model.item
      if(model.selection.length>1 && (d.mode==='move'||d.mode==='turn'||d.mode==='lift')){
        const delta=d.mode==='turn'?{angle:Math.round((d.x-d.offset.x)*.75)}:
          d.mode==='lift'?{y:(d.y-d.sizeStart!.y)/d.sizeStart!.vertical}:sub(p,d.prev)
        try {
          const next=transformSet(design,model.members,delta)
          stage.previewItems(next)
          d.batch=delta
        } catch { /* Keep the last valid preview at the wall or ceiling. */ }
      } else if(d.sizeStart && isItemTool(d.mode) && obj) {
        const dy=(d.y-d.sizeStart.y)/d.sizeStart.vertical
        d.item=adjustItem(obj,d.mode,sub(p,d.prev),dy,design.room)
        stage.previewItem(d.item,true)
      } else if(d.mode==='pan') {
        cameras.pan=add(cameras.pan,sub(d.prev,p))
        cameras.apply(model.view,design.room,false)
      } else if(d.mode==='wall' && model.fixture) {
        const f=attach(model.fixture,design.walls,occupied(design),add(p,d.offset))
        if(f) {
          d.fixture=f
          stage.previewFixture(f)
        }
      } else if(d.mode==='turn' && obj) {
        const angle=Math.atan2(p.z-obj.position.z,p.x-obj.position.x)-d.offset.x
        const rotated={...obj,rotation:obj.rotation+(model.mobileTool==='rotate'?Math.round((d.x-d.offset.x)*.75):angle*180/Math.PI)}
        if(fits(rotated,obj.position,design.room.vertices)) {
          d.item=rotated
          stage.previewItem(rotated)
        }
      } else if(d.mode==='move' && obj) {
        d.item=moveItem(d.item??obj,add(p,d.offset),design.room.vertices)
        stage.previewItem(d.item)
      }
    }
    request()
  }
  canvas.addEventListener('pointermove',update,opts)
  canvas.addEventListener('pointerup',e=>{
    if(drag?.id===e.pointerId) {
      update(e)
      const menu=drag?.menu && drag.clickTarget
      finish(true)
      if(menu)canvas.dispatchEvent(new CustomEvent('objectmenu',{detail:{x:e.clientX,y:e.clientY,id:menu}}))
    }
    releaseFinger(e.pointerId)
  },opts)
  for(const name of ['pointercancel','lostpointercapture'] as const) canvas.addEventListener(name,e=>{
    if(drag?.id===e.pointerId) finish(false)
    releaseFinger(e.pointerId)
  },opts)
  canvas.addEventListener('dblclick',e=>{
    if(model.view==='walk'||!model.design||model.measure||drag||!stage.project(e.clientX,e.clientY))return
    const id=stage.pick(false,true)
    if(!model.design.objects.find(o=>o.id===id)?.groupId)return
    model.edit({type:'Select',payload:id,individual:true})
    post('SelectionChanged')
    request()
  },opts)
  canvas.addEventListener('wheel',e=>{
    if(!model.design || model.view==='walk' || e.ctrlKey || drag) return
    e.preventDefault()
    cameras.action(e.deltaY>0?'out':'in')
    request()
  },{...opts,passive:false})
  // Releasing the mouse must leave the walking camera and position intact.
  function unlockPointer() {
    if(document.pointerLockElement!==canvas) return
    locked=false
    document.exitPointerLock()
  }
  // A browser may dispatch Escape after leaving fullscreen.
  document.addEventListener('fullscreenchange',e=>{
    if(model.view==='walk' && !document.fullscreenElement) unlockedAt=e.timeStamp
  },opts)
  document.addEventListener('pointerlockchange',e=>{
    const wasLocked=locked
    locked=document.pointerLockElement===canvas
    if(locked && drag?.mode==='look') finish(false)
    if(locked && model.view!=='walk') unlockPointer()
    if(wasLocked && !locked && model.view==='walk') unlockedAt=e.timeStamp
  },opts)
  document.addEventListener('pointerlockerror',()=>{
    if(model.view==='walk') post('OperationRejected','マウスを固定できません。画面をドラッグして見回せます。')
  },opts)
  document.addEventListener('mousemove',e=>{
    if(locked && model.view==='walk') {
      cameras.look(e.movementX,e.movementY)
      request()
    }
  },opts)
  window.addEventListener('keydown',e=>{
    if(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return
    if(e.code==='Escape' || e.key==='Escape') {
      if(e.repeat) return
      if(model.view==='walk') {
        if(locked || document.pointerLockElement===canvas) return unlockPointer()
        if(document.fullscreenElement) return
        // A native Escape can unlock the pointer before its keydown reaches the page.
        if(e.timeStamp-unlockedAt<120) return
      }
      if(model.measure) {
        finish(false)
        stage.tape.clear()
        model.measure=''
        canvas.style.cursor=''
        post('ViewChanged')
        request()
        return
      }
      if(drag || model.panning || model.view==='walk') return exit()
    }
    if(model.view==='walk' && locked && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if(e.code==='ArrowUp' || e.code==='ArrowDown') {
        e.preventDefault()
        const cm=Math.round(model.eyeHeight*100)+(e.code==='ArrowUp'?5:-5)
        bridge.send({type:'SetEyeHeight',payload:Math.max(1,cm)/100})
        return
      }
      if(e.code==='KeyL' && !e.repeat) {
        bridge.send({type:'SetLighting',payload:{...model.lighting,indoor:!model.lighting.indoor}})
        return
      }
    }
    if(model.view==='walk' && e.code==='KeyP' &&
       !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      if(!drag) bridge.send({type:'ExportImage'})
      return
    }
  },opts)
  window.addEventListener('keyup',e=>{
    if(e.code==='Escape' || e.key==='Escape') unlockedAt=-Infinity
  },opts)
  window.addEventListener('blur',()=>{ keys.clear(); fingers.clear(); gesture=false; finish(false) },opts)
  mobile?.addEventListener('change',e=>{
    finish(false)
    fingers.clear()
    gesture=false
    model.mobileTool=e.matches?'move':null
    post('StateChanged')
    request()
  },opts)
  const observer=new ResizeObserver(()=>stage.resize())
  observer.observe(canvas)
  return ()=>{
    clearTimeout(hold)
    drag?.box?.remove()
    events.abort()
    observer.disconnect()
    cancelAnimationFrame(loop)
    unlockPointer()
    stage.dispose()
    bridge.disconnect()
  }
}

