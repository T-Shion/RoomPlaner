import { Color, DirectionalLight, Group, HemisphereLight, Mesh, PointLight, Scene, type Object3D } from 'three'
import { bulb, mainLight, power, type Lighting } from './viewSettings.ts'
import type { Room } from './types.ts'
import { emitter } from './variants.ts'
import { solarPath } from './bounce.ts'
import type { RoomLight } from './interior.ts'
import { bounds } from './polygon.ts'

const outside={
  day:   {sky:0xc8e2ef, sun:0xfff1dc, power:1.86, high:0xfffaff, low:0xffead4, fill:1.96, rise:2, indoorScale:.32},
  dusk:  {sky:0xffc39e, sun:0xffab6a, power:2.1, high:0xffe4dc, low:0xffc9a9, fill:1.28, rise:.65, indoorScale:.6},
  night: {sky:0x19264a, sun:0xa3bfff, power:.54, high:0xbacbff, low:0x899bc9, fill:.57, rise:1.6, indoorScale:.78}
}

export function release(object: Object3D) {
  object.traverse(node => {
    if (node instanceof Mesh) {
      node.geometry.dispose()
      for (const m of [node.material].flat()) m.dispose()
    }
  })
  object.removeFromParent()
}

export function makeScene(reflectedLight=false) {
  const scene = new Scene()
  const architecture = new Group(), contents = new Group(), overlay = new Group()
  const sun = new DirectionalLight(0xfff1dc, 1.86)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -.00025
  sun.shadow.normalBias = .009
  sun.shadow.radius = 3
  const fill=new HemisphereLight(0xfffaff,0xffead4,1.96)
  const ceiling=new PointLight(0xffdeb2,0,0,1.45)
  // The layout is immutable while walking. Reuse all six faces between frames.
  ceiling.shadow.mapSize.set(512,512)
  ceiling.shadow.camera.near=.03
  ceiling.shadow.bias=-.00008
  ceiling.shadow.normalBias=.006
  ceiling.shadow.radius=4.6
  ceiling.shadow.intensity=.75
  const skylight=new PointLight(0xe5f3ff,0,6,1.34)
  const sky=new Color()
  // Keep the number of real-time lights bounded when a layout has many lamps.
  const pools=[new PointLight(0xffc077,0,3.4),new PointLight(0xffc077,0,3.4)]
  scene.add(architecture, contents, overlay, sun, sun.target, fill, ceiling, skylight, ...pools)
  let previous:Lighting|undefined, previousRoom:Room|undefined
  let lastInterior:RoomLight|undefined
  function illuminate(settings:Lighting, room:Room, lamps:Mesh[],interior?:RoomLight) {
    const {indoor,daylight}=settings
    const t=outside[daylight]
    const level=power(settings,mainLight),strength=level*t.indoorScale
    const changed=previous?.daylight!==daylight || previousRoom!==room || lastInterior!==interior ||
      (!!interior && previous?.indoor!==indoor)
    if(changed || previous?.indoor!==indoor || previous?.bulbs!==settings.bulbs) {
      // Adapt exposure so daylight and warm bulbs retain detail on pale surfaces.
      sky.set(t.sky)
      sun.color.set(t.sun)
      sun.intensity=t.power*(1-.15*level)
      const center=sun.target.position
      const {w,d}=bounds(room.vertices)
      const r=Math.hypot(w,d,room.ceilingHeight)*.75
      sun.position.set(center.x+r,r*t.rise,center.z+r*.68)
      skylight.intensity=0
      if(interior) {
        // In the walkthrough the ceiling blocks the sun. Aim across the broadest
        // opening, with a second diffuse source to approximate bounced sky light.
        const win=interior.opening
        sun.intensity=0
        if(win) {
          const {p,inward:n,dir}=win
          const {slant,rise}=solarPath[daylight]
          sun.position.set(center.x+r*(slant*dir.x-n.x),r*rise,
            center.z+r*(n.z-slant*dir.z))
          sun.intensity=t.power*(daylight==='night' ? .23 : daylight==='dusk'?2.54:2.3)
          skylight.color.set(daylight==='day'?0xe2f2ff:t.sun)
          skylight.position.set(p.x-.56*n.x,win.height,-p.z+.56*n.z)
          skylight.intensity=Math.min(5.2,win.area*1.5)*(daylight==='night' ? .12 : 1)
        }
      }
      sun.shadow.radius=interior ? (daylight==='dusk'?5:3.6) : 3
      fill.color.set(t.high)
      fill.groundColor.set(t.low)
      fill.intensity=t.fill+strength*.36
      if(interior) {
        const aperture=interior.opening?.area??0
        const exposure=Math.min(1,Math.sqrt(aperture*11/room.floorArea))
        fill.intensity=t.fill*(interior.opening ? .46+.31*exposure : .43)+strength*.52
        if(daylight==='day')fill.color.set(0xe0efff)
        // Replace part of the uniform fill by the room's own reflected light.
        if(reflectedLight) fill.intensity*=interior.opening ? .66 : .8
        fill.groundColor.set(daylight==='night'?0x9dadde:0xffeedb).lerp(new Color(room.floorColor),.2)
      }
      ceiling.position.set(interior?.center.x??center.x,room.ceilingHeight*.94,interior?-interior.center.z:center.z)
      ceiling.color.set(bulb(settings,mainLight).color)
      ceiling.castShadow=!!interior && indoor
      ceiling.shadow.camera.far=Math.max(4,r*2)
      ceiling.shadow.camera.updateProjectionMatrix()
      ceiling.intensity=strength*Math.min(11,2.3*room.ceilingHeight**1.45)*(interior ? .93 : 1)
      previous=settings
      previousRoom=room
      lastInterior=interior
    }
    let i=0
    for(const pool of pools) {
      while(indoor && i<lamps.length && !power(settings,lamps[i].userData.key)) i++
      const lamp=indoor && lamps[i++]
      pool.intensity=lamp ? 1.6*t.indoorScale*power(settings,lamp.userData.key) : 0
      if(lamp) {
        pool.color.set(bulb(settings,lamp.userData.key).color)
        const source=emitter(lamp.userData.modelId)
        pool.position.set(source.x*lamp.scale.x,source.y*lamp.scale.y,0)
          .applyQuaternion(lamp.quaternion).add(lamp.position)
      }
    }
    return changed
  }
  function dispose() {
    release(scene)
    sun.shadow.dispose()
    ceiling.shadow.dispose()
  }
  return { scene, architecture, contents, overlay, sun, sky, illuminate, dispose }
}
