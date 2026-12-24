import {envelope,followers} from './selection.ts'
import { tapeOverlay, type Mark } from './measure.ts'
import { MobileQuality } from './mobileQuality.ts'
import {
  BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, Plane,
  NeutralToneMapping, NoToneMapping, PMREMGenerator, Raycaster, SphereGeometry, Vector2, Vector3, WebGLRenderer, type Camera
} from 'three'
import { makeFloor, makeWall } from './architecture.ts'
import { createInterior, roomReflections } from './interior.ts'
import { createSurfaces } from './surfaces.ts'
import { appearance, lightShade, meshBatch, transform } from './meshes.ts'
import { bounds, dot, frame } from './polygon.ts'
import { makeScene, release } from './scene.ts'
import { illustration } from './sample.ts'
import { Cameras } from './camera.ts'
import { bulb, daylight } from './viewSettings.ts'
import { corner, corners } from './itemEdit.ts'
import { labelPositions } from './edgeEdit.ts'
import type { Planner } from './model.ts'
import type { Item, Fixture, Design, Wall } from './types.ts'

const floorPlane=new Plane(new Vector3(0,1,0),0)
const paper=new Color('#f3f3ed')
function clear(group:Group) { for(const child of [...group.children]) release(child) }

export function createStage(canvas:HTMLCanvasElement,model:Planner) {
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  const canReflect=renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float')
  const world=makeScene(canReflect)
  const {scene,architecture,contents,overlay,sun}=world
  const surfaces=createSurfaces()
  const interior=createInterior(surfaces,architecture)
  const reflections=canReflect ? roomReflections(scene,new PMREMGenerator(renderer)) : undefined
  scene.add(interior.group)
  let floor:ReturnType<typeof makeFloor>
  const cameras=new Cameras(), ray=new Raycaster()
  const fixtureMarkers=new Group(), wallGuides=new Group()
  scene.add(fixtureMarkers,wallGuides)
  const example=illustration()
  const readout=document.createElement('output')
  readout.className='windowReadout'
  readout.hidden=true
  canvas.after(readout)
  const handles=document.createElement('div')
  handles.className='itemHandles'
  handles.setAttribute('aria-hidden','true')
  canvas.after(handles)
  const grips=[...Object.keys(corners),'height','lift'].map(key=>{
    const node=document.createElement('span')
    node.className='grip '+key
    node.textContent=key==='lift'?'↕ 上下移動':key==='height'?'↕ 高さ':''
    handles.append(node)
    return {key,node,x:0,y:0}
  })
  let pointerX=0,pointerY=0
  let labelStamp=''
  let current:Design|undefined
  let camera:Camera=cameras.ortho
  let lastOverlay=''
  let fixturePreview:Fixture|undefined
  let itemPreview:Item|undefined
  let structure:Design|undefined
  const meshes=new Map<string,Mesh>()
  const lamps:Mesh[]=[]
  function build(d:Design) {
    // Keep unchanged furniture buffers across edits and wall previews.
    const liveIds=new Set(d.objects.map(o=>o.id))
    for(const [id,mesh] of meshes) if(!liveIds.has(id)) {
      release(mesh)
      meshes.delete(id)
    }
    lamps.length=0
    const makeMesh=meshBatch(surfaces)
    for(const item of d.objects) {
      let mesh=meshes.get(item.id)
      const key=appearance(item)
      if(!mesh || mesh.userData.appearance!==key) {
        if(mesh) release(mesh)
        mesh=makeMesh(item)
        mesh.userData.appearance=key
        mesh.userData.color=item.color
        mesh.userData.style=item.style
        mesh.userData.modelId=item.modelId
        meshes.set(item.id,mesh)
        contents.add(mesh)
      } else transform(mesh,item)
      if(mesh.userData.shadeStart!==undefined) lamps.push(mesh)
    }
    renderer.shadowMap.needsUpdate=true
    lastOverlay=''
    const sameWalls=structure?.room===d.room && structure.fixtures===d.fixtures
    structure=d
    if(sameWalls) return
    clear(architecture)
    clear(fixtureMarkers)
    floor=makeFloor(d,surfaces)
    architecture.add(floor)
    for(const wall of d.walls) architecture.add(makeWall(wall,d,surfaces))
    for(const f of d.fixtures) {
      const wall=d.walls.find(w=>w.id===f.wallId)!
      const {point,dir}=frame(wall)
      const pos=point(f.offset)
      const marker=new Mesh(new BoxGeometry(f.width,.02,.165),new MeshBasicMaterial({
        color:f.type==='door'?f.color:'#7dabb7'
      }))
      marker.position.set(pos.x,d.room.ceilingHeight+.018,-pos.z)
      marker.rotation.y=Math.atan2(dir.z,dir.x)
      marker.userData.key=f.id
      fixtureMarkers.add(marker)
    }
    const {w,d:depth,center}=bounds(d.room.vertices)
    const r=Math.hypot(w,depth,d.room.ceilingHeight)*.75
    sun.target.position.set(center.x,0,-center.z)
    sun.position.set(center.x+r,sun.position.y,-center.z+r*.68)
    Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.01,far:5*r})
    sun.shadow.camera.updateProjectionMatrix()
  }
  let previews=new Map<string,Item>()
  function previewItems(items:Item[]=[]){
    const next=new Map(items.map(o=>[o.id,o]))
    for(const id of previews.keys())if(!next.has(id)){
      const old=model.design?.objects.find(o=>o.id===id),mesh=meshes.get(id)
      if(old&&mesh)transform(mesh,old)
    }
    previews=next
    for(const o of items){
      const mesh=meshes.get(o.id)
      if(mesh)transform(mesh,o)
    }
    renderer.shadowMap.needsUpdate=true
  }
  const outlines=document.createElementNS('http://www.w3.org/2000/svg','svg')
  outlines.setAttribute('class','selectionLines')
  canvas.after(outlines)
  const lines=['#167957','#12543f'].map((stroke,i)=>{
    const path=document.createElementNS(outlines.namespaceURI,'path')
    path.setAttribute('fill','none')
    path.setAttribute('stroke',stroke)
    path.setAttribute('stroke-width','2')
    if(i)path.setAttribute('stroke-dasharray','6 4')
    outlines.append(path)
    return path
  })
  function screenPoint(p:{x:number,z:number},y:number){
    const v=new Vector3(p.x,y,-p.z).project(camera)
    return {x:(1+v.x)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2}
  }
  function range(x:number,y:number,X:number,Y:number){
    const r=canvas.getBoundingClientRect()
    return model.design!.objects.filter(o=>{
      const p=screenPoint(o.position,o.position.y+o.height/2)
      return (p.x+r.left-x)*(p.x+r.left-X)<=0 && (p.y+r.top-y)*(p.y+r.top-Y)<=0
    }).map(o=>o.id)
  }
  function outlineSelection(active:boolean){
    const visible=active && model.selection.length>1
    outlines.style.display=visible?'block':'none'
    if(!visible)return
    const items=model.members.map(o=>previews.get(o.id)??o),box=envelope(items)
    function path(o:Item){
      return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,z],i)=>{
        const p=screenPoint(corner(o,x,z),o.position.y+.02)
        return (i?'L':'M')+p.x+' '+p.y
      }).join('')+'Z'
    }
    lines[0].setAttribute('d',items.map(path).join(''))
    lines[1].setAttribute('d',path({...items[0],...box,rotation:0,position:box}))
  }
  function previewItem(obj?:Item, sizing=false) {
    itemPreview=obj
    readout.hidden=!obj || !sizing
    if(obj && sizing) {
      readout.classList.remove('blocked')
      readout.textContent='幅 '+Math.round(obj.width*100)+'　奥行 '+Math.round(obj.depth*100)+
        '　高さ '+Math.round(obj.height*100)+'　床から '+Math.round(obj.position.y*100)+' cm'
    }
    try { previewItems(obj?followers(model.design!.objects,[obj]):[]) }
    catch { previewItems() }
  }
  function previewFixture(f?:Fixture, target?:Wall, blocked=false) {
    fixturePreview=f
    if(f?.type!=='window') {
      clear(wallGuides)
      readout.hidden=true
      return
    }
    const walls=model.design!.walls
    if(target && !wallGuides.children.length) {
      const width=10*cameras.half/Math.max(canvas.clientHeight,1)
      for(const wall of walls) {
        const {dir,point,length}=frame(wall), mid=point(length/2)
        const line=new Mesh(new BoxGeometry(length,width,width),new MeshBasicMaterial({
          transparent:true,depthTest:false,depthWrite:false
        }))
        line.position.set(mid.x,0,-mid.z)
        line.rotation.y=Math.atan2(dir.z,dir.x)
        line.renderOrder=8
        line.userData.wall=wall
        wallGuides.add(line)
      }
    }
    for(const line of wallGuides.children) {
      if(!(line instanceof Mesh)) continue
      const active=line.userData.wall===target
      line.material.color.set(active && blocked?'#b3492f':'#14774e')
      line.material.opacity=active?1:.45
    }
    const label='壁 '+(walls.findIndex(w=>w.id===(target?.id??f.wallId))+1)
    readout.textContent=blocked?label+' に窓が収まる空きがありません':
      label+'　床から '+Math.round(f.bottomHeight*100)+' cm　窓の高さ '+Math.round(f.height*100)+' cm'
    readout.classList.toggle('blocked',blocked)
    readout.hidden=false
  }
  function wallTargets(d:Design) {
    const r=canvas.getBoundingClientRect(), direction=camera.getWorldDirection(new Vector3())
    const project=(p:{x:number,z:number})=>new Vector3(p.x,0,-p.z).project(camera)
    const rise=(new Vector3(0,d.room.ceilingHeight,0).project(camera).y-new Vector3().project(camera).y)*r.height/2
    return d.walls.map(wall=>{
      const a=project(wall.startVertex), b=project(wall.endVertex)
      const visible=dot(frame(wall).inward,{x:direction.x,z:-direction.z})<-.0001
      return {wall,x:r.left+(1+a.x)*r.width/2,y:r.top+(1-a.y)*r.height/2,
        dx:(b.x-a.x)*r.width/2,dy:(a.y-b.y)*r.height/2,
        rise:model.view==='orbit' && visible?rise:0,depth:a.z,depthDelta:b.z-a.z}
    })
  }
  function wallProjection(wall:Wall) {
    const {dir}=frame(wall)
    const zero=new Vector3().project(camera)
    const along=new Vector3(dir.x,0,-dir.z).project(camera).sub(zero)
    const vertical=new Vector3(0,1,0).project(camera).sub(zero)
    return {alongX:along.x*canvas.clientWidth/2, alongY:-along.y*canvas.clientHeight/2,
      verticalY:-vertical.y*canvas.clientHeight/2}
  }
  function controls(d:Design,clean:boolean) {
    const item=itemPreview??model.item
    const active=!clean && !!model.design && model.view!=='walk'
    handles.hidden=model.selection.length>1 || !active || !item || !!item.mount || item.isLocked===true || model.panning || (!!model.mobileTool && model.mobileTool!=='size')
    if(!active) return
    const w=canvas.clientWidth,h=canvas.clientHeight
    const screen=(p:{x:number,z:number},height:number)=>{
      const v=new Vector3(p.x,height,-p.z).project(camera)
      return {x:(1+v.x)*w/2,y:(1-v.y)*h/2}
    }
    if(item && !handles.hidden) placeGrips(item,w,screen)
    if(model.mobileTool){labelStamp='';return}
    const stamp=[model.version,model.view,model.selected,model.panning,cameras.azimuth,cameras.elevation,
      cameras.zoom,cameras.pan.x,cameras.pan.z,w,h].join('|')
    if(labelStamp===stamp) return
    labelStamp=stamp
    const avoid=handles.hidden?[]:grips.filter(g=>!g.node.hidden).map(({x,y})=>({x,y}))
    for(const child of overlay.children) {
      if(!child.userData.key) continue
      const v=child.getWorldPosition(new Vector3()).project(camera)
      avoid.push({x:(1+v.x)*w/2,y:(1-v.y)*h/2})
    }
    const points=labelPositions(d.room.vertices.map(p=>screen(p,0)),false,{w,h,avoid})
    const style=canvas.parentElement!.style
    points.forEach((p,i)=>{
      style.setProperty('--edge-x-'+i,p.x+'px')
      style.setProperty('--edge-y-'+i,p.y+'px')
    })
  }
  function placeGrips(item:Item,w:number,screen:(p:{x:number,z:number},height:number)=>{x:number,y:number}) {
    const top=screen(item.position,item.position.y+item.height)
    const mid=Math.max(80,Math.min(w-80,top.x))
    const base=screen(item.position,item.position.y)
    // Expand each projected axis separately so the short sides of a sofa stay usable.
    function axis(x:number,z:number) {
      const p=screen(corner(item,x,z),item.position.y)
      const dx=p.x-base.x,dy=p.y-base.y
      const scale=Math.max(1,24/Math.max(.001,Math.hypot(dx,dy)))
      return {x:dx*scale,y:dy*scale}
    }
    const axes=model.mobileTool?[axis(1,0),axis(0,1)]:null
    for(const g of grips) {
      const vertical=g.key==='lift'||g.key==='height'
      g.node.hidden=(vertical && model.view!=='orbit') || (!!model.mobileTool && g.key==='lift')
      if(g.node.hidden) continue
      if(vertical) {
        g.x=model.mobileTool?mid:mid+(g.key==='height'?-45:34)
        g.y=Math.max(84,axes?Math.min(top.y-39,base.y-Math.abs(axes[0].y)-Math.abs(axes[1].y)-40):top.y-39)
      } else {
        const [sx,sz]=corners[g.key as keyof typeof corners]
        const point=axes?{x:base.x+sx*axes[0].x+sz*axes[1].x,y:base.y+sx*axes[0].y+sz*axes[1].y}
          :screen(corner(item,sx,sz),item.position.y)
        const angle=Math.atan2(point.y-base.y,point.x-base.x)
        const gap=Math.max(4,(model.mobileTool?30:21)-Math.hypot(point.x-base.x,point.y-base.y))
        g.x=point.x+Math.cos(angle)*gap
        g.y=point.y+Math.sin(angle)*gap
      }
      g.node.style.left=g.x+'px'
      g.node.style.top=g.y+'px'
    }
  }
  function decorate(d:Design) {
    const item=itemPreview??model.item, f=fixturePreview??model.fixture
    const stamp=JSON.stringify([model.selection.length,item,f,model.mobileTool,model.view,cameras.half,canvas.clientHeight])
    if(stamp===lastOverlay) return
    lastOverlay=stamp
    clear(overlay)
    if(model.selection.length>1 || model.view==='walk' || (!item && !f)) return
    const mat=new MeshBasicMaterial({color:'#206844',depthTest:false,depthWrite:false,transparent:true})
    const weight=Math.max(cameras.half*.005,.004)
    function bar(x:number,z:number,w:number,depth:number) {
      const m=new Mesh(new BoxGeometry(w,weight,depth),mat)
      m.position.set(x,0,z)
      m.renderOrder=9
      overlay.add(m)
    }
    if(item) {
      const w=item.width+.055, depth=item.depth+.055
      overlay.position.set(item.position.x,item.position.y+.02,-item.position.z)
      overlay.rotation.y=item.rotation*Math.PI/180
      for(const s of [-1,1]) {
        bar(s*w/2,0,weight,depth)
        bar(0,s*depth/2,w,weight)
      }
      if(model.mobileTool || item.mount || item.isLocked)return
      const arm=cameras.half*.1
      bar(0,depth/2+arm/2,weight,arm)
      const handle=new Mesh(new CylinderGeometry(arm*.36,arm*.36,arm*.2,30),mat)
      handle.position.z=depth/2+arm
      handle.renderOrder=10
      handle.userData.key='rotate'
      overlay.add(handle)
    } else if(f) {
      const wall=d.walls.find(w=>w.id===f.wallId)!
      const {dir,point,inward}=frame(wall)
      const p=point(f.offset)
      overlay.position.set(p.x-inward.x*wall.thickness/2,f.bottomHeight,-p.z+inward.z*wall.thickness/2)
      overlay.rotation.y=Math.atan2(dir.z,dir.x)
      if(f.type!=='window' || model.view!=='orbit') {
        bar(0,0,f.width,weight*3)
        return
      }
      const radius=16*cameras.half/Math.max(canvas.clientHeight,1)
      const white=new MeshBasicMaterial({color:0xffffff,depthTest:false,depthWrite:false,transparent:true})
      for(const sign of [-1,1]) {
        const side=new Mesh(new BoxGeometry(weight,f.height,weight),mat)
        side.position.set(sign*f.width/2,f.height/2,0)
        side.renderOrder=9
        overlay.add(side)
        const y=sign===1?f.height:0
        const rail=new Mesh(new BoxGeometry(f.width,weight,weight),mat)
        rail.position.y=y
        rail.renderOrder=9
        rail.userData.key=sign===1?'window-top':'window-bottom'
        overlay.add(rail)
        for(const outer of [true,false]) {
          const dot=new Mesh(new SphereGeometry(radius*(outer?1.3:1),16,10),outer?white:mat)
          dot.position.y=y
          dot.renderOrder=outer?10:11
          overlay.add(dot)
        }
      }
    }
  }
  function screenMark(p:Mark) {
    const v=new Vector3(p.x,p.y,-p.z).project(camera)
    return {x:(1+v.x)*canvas.clientWidth/2,y:(1-v.y)*canvas.clientHeight/2}
  }
  const ruler=tapeOverlay(canvas,screenMark)
  function measureAt(x:number,y:number,begin:boolean,touch:boolean) {
    const plan=project(x,y)
    if(!plan)return
    let mark:Mark={...plan,y:0}
    if(model.measure==='surface'){
      const hit=ray.intersectObjects([...contents.children,...architecture.children.filter(o=>o.visible)],true)
        .find(h=>h.object.visible && !h.object.userData.glass)
      if(hit)mark={x:hit.point.x,y:hit.point.y,z:-hit.point.z}
    }
    if(begin)ruler.tape.begin(mark,screenMark,{x:pointerX,y:pointerY},touch?23:13)
    else ruler.tape.move(mark,{x:pointerX,y:pointerY})
  }
  function draw(clean=false) {
    const d=model.design??example
    if(current!==d) {
      current=d
      fixturePreview=undefined
      itemPreview=undefined
    }
    // Rebuild the opening at most once per frame, regardless of pointer event rate.
    const preview=fixturePreview
    if(preview && !structure?.fixtures.includes(preview))
      build({...d,fixtures:d.fixtures.map(q=>q.id===preview.id?preview:q)})
    else if(!preview && structure!==d) build(d)
    camera=cameras.apply(model.view,d.room,!model.design,model.eyeHeight)
    const plan=model.view==='plan', walking=model.view==='walk'
    const direction=camera.getWorldDirection(new Vector3())
    for(const node of architecture.children) {
      const n=node.userData.inward
      if(!n) continue
      const visible=plan || walking || dot(n,{x:direction.x,z:-direction.z})<-.0001
      // Show a selected fixture even when its wall is cut away for editing.
      node.visible=visible || (!clean && node.children.some(m=>m.userData.key===model.fixture?.id))
      for(const child of node.children) {
        child.visible=visible || child.userData.key===model.fixture?.id
        if(child.userData.glass && child instanceof Mesh) child.material.visible=walking
        else child.castShadow=walking
      }
    }
    fixtureMarkers.visible=plan
    wallGuides.visible=!clean && !walking
    const lighting=plan || !model.design ? daylight : model.lighting
    const light=interior.sync(d,lighting,walking,floor,meshes)
    if(world.illuminate(lighting,d.room,lamps,light)) renderer.shadowMap.needsUpdate=true
    renderer.toneMapping=walking ? NeutralToneMapping : NoToneMapping
    renderer.toneMappingExposure=lighting.daylight==='night' ? 1.36 : 1.14
    for(const lamp of lamps) lightShade(lamp,lighting.indoor,bulb(lighting,lamp.userData.key))
    scene.background=walking?world.sky:clean?paper:null
    outlineSelection(!clean && !walking && !model.measure)
    decorate(d)
    controls(d,clean || !!model.measure)
    ruler.draw(!clean && !!model.measure)
    overlay.visible=!clean && !walking && !model.measure
    reflections?.update(d,lighting,light)
    renderer.render(scene,camera)
  }
  const quality=typeof matchMedia!=='undefined' && matchMedia('(pointer: coarse) and (hover: none)').matches
    ? new MobileQuality() : null
  function sampleFrame(now:number) {
    if(quality?.sample(now)) renderer.setPixelRatio(quality.ratio(canvas.clientWidth,canvas.clientHeight,devicePixelRatio))
  }
  function resize() {
    const w=Math.max(canvas.clientWidth,1),h=Math.max(canvas.clientHeight,1)
    renderer.setPixelRatio(quality?.ratio(w,h,devicePixelRatio)??Math.min(devicePixelRatio,1.5))
    renderer.setSize(w,h,false)
    cameras.aspect=w/h
    draw()
  }
  function project(x:number,y:number) {
    const rect=canvas.getBoundingClientRect()
    pointerX=x-rect.left
    pointerY=y-rect.top
    ray.setFromCamera(new Vector2((x-rect.left)/rect.width*2-1,1-(y-rect.top)/rect.height*2),camera)
    const p=ray.ray.intersectPlane(floorPlane,new Vector3())
    return p?{x:p.x,z:-p.z}:null
  }
  function pickHandle(touch=false):string {
    if(model.item?.isLocked)return ''
    if(model.mobileTool && model.item && model.mobileTool!=='size')return ''
    if(!handles.hidden && model.item) {
      const grip=grips.filter(g=>!g.node.hidden && Math.abs(g.y-pointerY)<(touch?18:14) &&
        Math.abs(g.x-pointerX)<(g.key==='height'?33:g.key==='lift'?43:touch?17:11)).sort((a,b)=>Math.hypot(a.x-pointerX,a.y-pointerY)-Math.hypot(b.x-pointerX,b.y-pointerY))[0]
      if(grip) return grip.key
    }
    const meshHandles=overlay.children.filter(m=>m.userData.key)
    const f=model.fixture
    if(touch && model.item){
      const rotate=meshHandles.find(m=>m.userData.key==='rotate')
      const reach=36*cameras.half/Math.max(1,canvas.clientHeight)
      if(rotate && ray.ray.distanceToPoint(rotate.getWorldPosition(new Vector3()))<=reach)return 'rotate'
    }
    if(model.view!=='orbit' || f?.type!=='window')
      return ray.intersectObjects(meshHandles,false)[0]?.object.userData.key??''
    // Orthographic view. Keep the hit targets in CSS pixels at any zoom.
    // For short windows choose whichever edge is nearer the pointer.
    const pixel=2*cameras.half/Math.max(canvas.clientHeight,1)
    let key='', best=Infinity
    for(const rail of meshHandles) {
      const center=rail.getWorldPosition(new Vector3())
      const start=rail.localToWorld(new Vector3(-f.width/2,0,0))
      const end=rail.localToWorld(new Vector3(f.width/2,0,0))
      const distance=Math.min(ray.ray.distanceSqToPoint(center)/((touch?21:15)*pixel)**2,
        ray.ray.distanceSqToSegment(start,end)/(5*pixel)**2)
      if(distance<=1 && distance<best) {
        key=rail.userData.key
        best=distance
      }
    }
    return key
  }
  function pick(touch=false,ignoreHandles=false) {
    const handle=!ignoreHandles && pickHandle(touch)
    if(handle) return handle
    const selectable=[...contents.children,
      ...architecture.children.filter(m=>m.visible),...(fixtureMarkers.visible?fixtureMarkers.children:[])]
    const hits=ray.intersectObjects(selectable,true).filter(hit=>hit.object.visible)
    return hits[0]?.object.userData.key??''
  }
  function dispose() {
    ruler.remove()
    readout.remove()
    outlines.remove()
    handles.remove()
    reflections?.dispose()
    interior.dispose()
    surfaces.dispose()
    world.dispose()
    renderer.dispose()
  }
  resize()
  return {draw,range,previewItems,tape:ruler.tape,measureAt,sampleFrame,cameras,project,pick,pickHandle,wallProjection,wallTargets,resize,previewItem,previewFixture,dispose}
}
