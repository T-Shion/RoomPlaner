import { OrthographicCamera, PerspectiveCamera, Vector3, Box3 } from 'three'
import { bounds, clamp, add } from './polygon.ts'
import { placement, sweep, walker } from './collision.ts'
import { eyeLevel, standingHeight } from './viewSettings.ts'
import { check, type CameraAction, type Point, type Room, type View } from './types.ts'

const rad=Math.PI/180
const entryPitch=-5

export class Cameras {
  ortho=new OrthographicCamera(-5,5,5,-5,.01,1000)
  eye=new PerspectiveCamera(60,1,.025,1000)
  azimuth=32
  elevation=38
  zoom=1
  pan={x:0,z:0}
  feet:Point={x:0,z:0}
  yaw=0
  pitch=entryPitch
  aspect=1
  half=5
  home() {
    this.zoom=1
    this.pan={x:0,z:0}
    this.azimuth=32
    this.elevation=38
  }
  enter(room:Room) {
    const box=bounds(room.vertices)
    const spawn=placement(walker,room.vertices,{x:box.center.x,z:box.b+Math.max(.21,box.d*.085)})
    check(spawn,'歩行できる広さがありません。')
    this.feet=spawn
    this.pitch=entryPitch
    this.yaw=0
  }
  look(x:number,y:number) {
    this.yaw=(this.yaw+x*.16)%360
    this.pitch=clamp(this.pitch-y*.16,-84,84)
  }
  walk(keys:Set<string>,dt:number,room:Room) {
    const x=+keys.has('KeyD')-+keys.has('KeyA'), z=+keys.has('KeyW')-+keys.has('KeyS')
    const s=1.4*dt/Math.max(1,Math.hypot(x,z))
    const c=Math.cos(this.yaw*rad), k=Math.sin(this.yaw*rad)
    const dest=add(this.feet,{x:(x*c+z*k)*s,z:(z*c-x*k)*s})
    this.feet=sweep(walker,this.feet,dest,room.vertices)
  }
  orbit(dx:number,dy:number) {
    this.azimuth=(this.azimuth-dx*.38)%360
    this.elevation=clamp(this.elevation+dy*.38,8,85)
  }
  action(action:CameraAction) {
    switch(action) {
      case 'home': this.home();break
      case 'in': this.zoom=clamp(this.zoom*1.22,.25,12);break
      case 'out': this.zoom=clamp(this.zoom/1.22,.25,12);break
      case 'left': this.orbit(40,0);break
      case 'right':this.orbit(-40,0);break
      case 'up':this.orbit(0,25);break
      case 'down':this.orbit(0,-25);break
    }
  }
  apply(view:View,room:Room,preview:boolean,eyeHeight=standingHeight) {
    if(view==='walk') {
      this.eye.aspect=this.aspect
      this.eye.position.set(this.feet.x,eyeLevel(room,eyeHeight),-this.feet.z)
      this.eye.rotation.set(this.pitch*rad,-this.yaw*rad,0,'YXZ')
      this.eye.updateProjectionMatrix()
      this.eye.updateMatrixWorld()
      return this.eye
    }
    const cam=this.ortho, plan=view==='plan'
    const {center,w,d}=bounds(room.vertices)
    const height=room.ceilingHeight
    const radius=Math.max(w,d,height,1)*3
    const theta=(plan?0:this.azimuth)*rad, phi=(plan?90:this.elevation)*rad
    cam.up.set(0,plan?0:1,plan?-1:0)
    const target=new Vector3(center.x,plan?0:height*.4,-center.z)
    cam.position.set(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi)).multiplyScalar(radius).add(target)
    cam.lookAt(target)
    cam.updateMatrixWorld()
    // Fit the projected floor and the tops of the visible walls at any aspect.
    const extent=new Box3()
    for(const p of room.vertices) for(const y of [0,height]) {
      extent.expandByPoint(new Vector3(p.x,y,-p.z).applyMatrix4(cam.matrixWorldInverse))
    }
    const mid=extent.getCenter(new Vector3()), size=extent.getSize(new Vector3())
    cam.translateX(mid.x)
    cam.translateY(mid.y)
    cam.position.add(new Vector3(this.pan.x,0,-this.pan.z))
    this.half=Math.max(size.y/2,size.x/2/this.aspect,.01)*(preview?1.12:1.23)/this.zoom
    Object.assign(cam,{left:-this.half*this.aspect,right:this.half*this.aspect,top:this.half,bottom:-this.half,far:radius*3})
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    return cam
  }
}
