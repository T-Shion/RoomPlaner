import {
  BackSide, Color, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, ShapeGeometry, Vector3, type PMREMGenerator, type Scene
} from 'three'
import { footprint, type makeFloor } from './architecture.ts'
import { bakeLighting, skyThrough } from './bounce.ts'
import { placement, walker } from './collision.ts'
import { bounds, frame } from './polygon.ts'
import { baseOf } from './variants.ts'
import { outsideView } from './outdoors.ts'
import { release } from './scene.ts'
import type { Design } from './types.ts'
import { planarUV, type Surfaces } from './surfaces.ts'
import { bulb, mainLight, power, type Lighting } from './viewSettings.ts'

export function roomLight(d:Design) {
  const box=bounds(d.room.vertices)
  const center=placement(walker,d.room.vertices,box.center)??box.center
  const window=d.fixtures.filter(f=>f.type==='window')
    .sort((a,b)=>b.width*b.height-a.width*a.height)[0]
  if(!window) return {center}
  const {point,dir,inward}=frame(d.walls.find(w=>w.id===window.wallId)!)
  const p=point(window.offset)
  return {center,opening:{p,inward,dir,height:window.bottomHeight+window.height*.5,area:window.width*window.height*skyThrough(window.treatment)}}
}
export type RoomLight=ReturnType<typeof roomLight>

// The probe follows the room, not the viewer. Never include its previous
// contribution in the next capture, even when switching back to daylight.
export function roomReflections(scene:Scene,generator:PMREMGenerator) {
  let probe:ReturnType<PMREMGenerator['fromScene']>|undefined
  let lastRoom:RoomLight|undefined, lastSettings:Lighting|undefined
  function update(d:Design,settings:Lighting,room?:RoomLight) {
    if(!room) {
      scene.environment=null
      return
    }
    if(!probe || lastRoom!==room || lastSettings?.indoor!==settings.indoor ||
        lastSettings.daylight!==settings.daylight || (settings.indoor && lastSettings.bulbs!==settings.bulbs)) {
      const height=Math.min(1.5,d.room.ceilingHeight*.62)
      const obstacles=d.objects.filter(o=>o.position.y<height+.2 && o.position.y+o.height>height-.2)
      const p=placement(walker,d.room.vertices,room.center,obstacles)??room.center
      const position=new Vector3(p.x,height,-p.z)
      scene.environment=null
      probe?.dispose()
      probe=generator.fromScene(scene,0,Math.min(.14,height*.25),128,{position,size:64})
      lastRoom=room
      lastSettings={...settings}
    }
    scene.environment=probe.texture
    scene.environmentIntensity=settings.daylight==='night' ? .25 : .36
  }
  return {update,dispose(){
    scene.environment=null
    probe?.dispose()
    generator.dispose()
  }}
}

export function ceilingMesh(d:Design,maps:Surfaces) {
  const geometry=new ShapeGeometry(footprint(d.room))
  const {l,b,w,d:depth}=bounds(d.room.vertices)
  planarUV(geometry,l,b,w,depth)
  const mesh=new Mesh(geometry,new MeshStandardMaterial({
    color:d.room.ceilingColor??0xf9f7ef,map:maps.plaster,bumpMap:maps.plaster,bumpScale:.0007,
    roughness:.96,side:BackSide,shadowSide:DoubleSide
  }))
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=d.room.ceilingHeight
  mesh.castShadow=true
  mesh.receiveShadow=true
  return mesh
}

// Bake soft contact shading once per layout, never during movement or look-around.
function floorShading(d:Design,meshes:ReadonlyMap<string,Mesh>) {
  const {l,b,w,d:depth}=bounds(d.room.vertices)
  const canvas=document.createElement('canvas')
  const scale=Math.min(160,1024/Math.max(w,depth))
  canvas.width=Math.max(1,Math.round(w*scale))
  canvas.height=Math.max(1,Math.round(depth*scale))
  const c=canvas.getContext('2d')!
  c.fillStyle='#fff'
  c.fillRect(0,0,canvas.width,canvas.height)
  c.scale(canvas.width/w,canvas.height/depth)
  c.translate(-l,-b)
  c.beginPath()
  for(const {x,z} of d.room.vertices) c.lineTo(x,z)
  c.closePath()
  c.shadowColor='#000'
  for(const size of [.18,.038]) {
    c.shadowBlur=size*scale
    c.lineWidth=size*.7
    c.strokeStyle='rgba(0,0,0,.28)'
    c.stroke()
  }
  for(const item of d.objects) {
    const {position:p,width,depth,rotation}=item
    if(p.y>.65 || item.modelId==='rug'||item.modelId.startsWith('F')) continue
    c.save()
    // Only the blurred shadow should fall on the floor, not the solid footprint.
    c.shadowOffsetX=canvas.width*2
    c.translate(p.x-w*2,p.z)
    c.rotate(rotation*Math.PI/180)
    if(item.mirrored)c.scale(-1,1)
    c.beginPath()
    const base=baseOf(item.modelId)
    if(['cylinder','round','ottoman','lamp','plant'].includes(base)||item.modelId==='C06') {
      const r=base==='plant' ? .23 : base==='round' ? .31 : .44
      c.ellipse(0,0,width*r,depth*r,0,0,Math.PI*2)
    } else c.roundRect(-width*.45,-depth*.45,width*.9,depth*.9,.055)
    c.shadowBlur=(.17+p.y*.42)*scale
    const legs=['table','desk','chair','low','bench'].includes(base)
    c.fillStyle='rgba(0,0,0,'+(legs ? .31 : .65)*Math.exp(-p.y*5)+')'
    c.fill()
    // Project only the lowest triangles of the actual model. Each leg or
    // pedestal gets a small soft contact that fades when lifted off the floor.
    const v=meshes.get(item.id)?.geometry.attributes.position
    if(v && p.y<.09) {
      c.beginPath()
      const limit=Math.min(.03,.018/item.height)
      for(let i=0;i<v.count;i+=3) {
        if(v.getY(i)>limit || v.getY(i+1)>limit || v.getY(i+2)>limit) continue
        const x=v.getX(i),z=v.getZ(i)
        const cross=(v.getX(i+1)-x)*(v.getZ(i+2)-z)-(v.getZ(i+1)-z)*(v.getX(i+2)-x)
        if(cross<=0) continue
        c.moveTo(x*width,-z*depth)
        c.lineTo(v.getX(i+1)*width,-v.getZ(i+1)*depth)
        c.lineTo(v.getX(i+2)*width,-v.getZ(i+2)*depth)
        c.closePath()
      }
      // Wide penumbra plus a narrow contact core that disappears first.
      const fade=1-p.y/.09
      c.shadowBlur=(.055+p.y*1.5)*scale
      c.fillStyle='rgba(0,0,0,'+.55*fade+')'
      c.fill()
      c.shadowBlur=(.012+p.y)*scale
      c.fillStyle='rgba(0,0,0,'+.72*fade**3+')'
      c.fill()
    }
    c.restore()
  }
  const texture=new CanvasTexture(canvas)
  texture.channel=1
  texture.flipY=false
  return texture
}

export function createInterior(maps:Surfaces,architecture:Group) {
  const group=new Group()
  const diffuser=new Mesh(new CylinderGeometry(.234,.225,.024,48),new MeshBasicMaterial({toneMapped:false}))
  const rim=new Mesh(new CylinderGeometry(.24,.24,.036,48),new MeshStandardMaterial({color:0xece7df}))
  group.add(rim,diffuser)
  let design:Design|undefined,roof:ReturnType<typeof ceilingMesh>|undefined
  let outdoors:ReturnType<typeof outsideView>|undefined,shade:CanvasTexture|undefined
  let light:RoomLight
  let indirect:ReturnType<typeof bakeLighting>|undefined,bakedFloor:Mesh|undefined
  const glow=new Color(),white=new Color(0xffffff)
  function sync(d:Design,settings:Lighting,walking:boolean,floor:ReturnType<typeof makeFloor>,meshes:ReadonlyMap<string,Mesh>) {
    group.visible=walking
    if(walking && (design!==d || bakedFloor!==floor)) {
      indirect?.dispose()
      if(roof) release(roof)
      roof=ceilingMesh(d,maps)
      group.add(roof)
      shade?.dispose()
      shade=floorShading(d,meshes)
      light=roomLight(d)
      const {center,opening}=light
      const receivers:Parameters<typeof bakeLighting>[1]=[
        {material:floor.material},{material:roof.material,ceiling:true}
      ]
      architecture.traverse(node=>{
        if(node instanceof Mesh && node.userData.wallId) {
          const wall=d.walls.find(w=>w.id===node.userData.wallId)
          if(wall) receivers.push({wall,material:node.material})
        }
      })
      indirect=bakeLighting(d,receivers,center)
      bakedFloor=floor
      rim.position.set(center.x,d.room.ceilingHeight-.018,-center.z)
      diffuser.position.copy(rim.position)
      diffuser.position.y-=.021
      if(opening) {
        outdoors??=outsideView()
        const box=bounds(d.room.vertices)
        outdoors.mesh.position.set(box.center.x,1.45,-box.center.z)
        outdoors.mesh.scale.setScalar(Math.max(24,Math.hypot(box.w,box.d)*1.7))
        group.add(outdoors.mesh)
      } else outdoors?.mesh.removeFromParent()
      design=d
    }
    const ao=walking ? shade! : null
    if(floor.material.aoMap!==ao) {
      floor.material.aoMap=ao
      floor.material.needsUpdate=true
    }
    indirect?.update(walking ? settings : undefined)
    if(!walking) return
    if(light.opening) outdoors!.update(settings.daylight)
    const level=power(settings,mainLight)
    diffuser.material.color.set(settings.daylight==='night'?0x555d70:0xe2e1db)
    if(level) diffuser.material.color.lerp(glow.set(bulb(settings,mainLight).color).lerp(white,.25),level)
    return light
  }
  return {group,sync,dispose(){
    indirect?.dispose()
    shade?.dispose()
    if(outdoors) {outdoors.dispose();release(outdoors.mesh)}
  }}
}
